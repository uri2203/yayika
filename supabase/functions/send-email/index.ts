// ============================================================
// Yayika — send-email Edge Function
// Envía emails transaccionales via Resend
// ============================================================

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY");
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const SUPPORT_INBOX = Deno.env.get("SUPPORT_INBOX") || "hola@yayika.com";
const FROM_EMAIL = "Yayika <hola@yayika.com>";
const DOMAIN = "https://yayika.com";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type, authorization",
};

interface EmailPayload {
  type: "welcome" | "purchase" | "subscription" | "commission" | "withdrawal" | "payment_failed" | "payment_recovered" | "renewal_reminder" | "withdrawal_receipt" | "support" | "custom";
  to: string;
  name?: string;
  product?: string;
  amount?: string;
  plan?: string;
  commission?: string;
  referralName?: string;
  method?: string;
  grace_period_days?: string;
  next_retry?: string;
  subject?: string;
  message?: string;
  user_email?: string;
  user_id?: string;
  customSubject?: string;
  customHtml?: string;
  lang?: string;
  renewal_date?: string;
  ref?: string;
  order?: string;
  received_at?: string;
  next_retry_at?: string;
}

function escapeHtml(value: string): string {
  return String(value).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string)
  );
}

// Best-effort, per-isolate rate limit. It is not a replacement for a shared
// store, but it stops trivial loops from a single client.
const rateBuckets = new Map<string, { count: number; reset: number }>();
function allowRequest(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  for (const [k, bucket] of rateBuckets) {
    if (bucket.reset <= now) rateBuckets.delete(k);
  }
  const bucket = rateBuckets.get(key);
  if (!bucket || bucket.reset <= now) {
    rateBuckets.set(key, { count: 1, reset: now + windowMs });
    return true;
  }
  if (bucket.count >= max) return false;
  bucket.count += 1;
  return true;
}

// --- Email Templates (5 idiomas) ---
//
// Cada correo sale en el idioma de la usuaria: el que manda quien llama
// (payload.lang) o, si no viene, el que guardo al registrarse
// (user_metadata.legal_lang / lang). Por defecto, espanol.

type Lang = "es" | "en" | "pt" | "fr" | "de";
const LANGS: Lang[] = ["es", "en", "pt", "fr", "de"];
const LOCALES: Record<Lang, string> = { es: "es-MX", en: "en-US", pt: "pt-BR", fr: "fr-FR", de: "de-DE" };

function normLang(v: unknown): Lang | null {
  const s = String(v || "").toLowerCase().slice(0, 2);
  return (LANGS as string[]).includes(s) ? (s as Lang) : null;
}

// Precios de los planes en un solo lugar (MXN). Si cambian, solo aqui.
const PLAN_PRICES: Record<string, number> = { semilla: 179, guerrera: 349, diamante: 549 };

const E: Record<Lang, Record<string, string>> = {
  es: {
    team: "— El equipo de Yayika 💜",
    welcome_subject: "¡Bienvenida a Yayika! 🎉 Tu primer producto gratis te espera",
    welcome_title: "¡Bienvenida, {name}! 🎉",
    welcome_p1: "Estamos encantadas de tenerte aquí. Yayika fue creado para darte las herramientas que necesitas para organizar tu vida, mejorar tus finanzas y negociar con confianza.",
    welcome_p2: "<strong>Tu primer producto gratis ya está esperándote</strong> en el portal. Solo necesitas iniciar sesión:",
    welcome_cta: "Entrar al portal →",
    welcome_foot: "Si tienes alguna pregunta, responde a este correo. Estamos para ayudarte.",
    purchase_subject: "✅ Confirmación de compra — {product}",
    purchase_title: "¡Pago confirmado!",
    purchase_p: "Hola {name}, tu compra ha sido procesada exitosamente.",
    product: "Producto", amount: "Monto", status: "Estado", paid: "Pagado ✓",
    purchase_cta: "Acceder a mi producto →",
    purchase_foot: "Recibiste este correo porque completaste una compra en yayika.com.<br>¿Preguntas? Responde a este correo.",
    sub_subject: "👑 ¡Tu membresía {plan} está activa!",
    sub_title: "¡Bienvenida a tu membresía!",
    sub_p: "Hola {name}, tu membresía <strong>{plan}</strong> está activa.",
    sub_includes: "Tu plan incluye", per_month: "/mes",
    feat_semilla: "3 productos, portal interactivo, sistema XP, círculo de amigas",
    feat_guerrera: "Todos los productos, dashboard, Ciclo Productiva, círculos ilimitados",
    feat_diamante: "Todo lo de Guerrera + sesión grupal, comisión 20%, soporte prioritario",
    sub_cta: "Explorar mi portal →",
    sub_foot: "Puedes cancelar tu membresía en cualquier momento desde tu portal.",
    com_subject: "💰 ¡Nueva comisión ganada — {commission}!",
    com_title: "¡Nueva comisión ganada!",
    com_p: "Hola {name}, ¡buenas noticias! Una persona que refeririste acaba de comprar.",
    referral: "Referida", your_commission: "Tu comisión",
    wallet_cta: "Ver mi billetera →",
    com_foot: "Recibiste este correo porque ganaste una comisión como afiliada Yayika.",
    wd_subject: "💸 Solicitud de retiro — {amount} MXN",
    wd_title: "Solicitud de retiro",
    wd_p: "Hola {name}, recibimos tu solicitud de retiro.",
    method: "Método", st_pending: "Pendiente", st_completed: "Completado", st_failed: "Fallido",
    wd_foot: "Los retiros se procesan dentro de 3-5 días hábiles.",
    pf_subject: "⚠️ Pago fallido — {plan} está en período de gracia",
    pf_title: "Tu pago no se pudo procesar",
    pf_p: "Hola {name}, el pago de tu membresía <strong>{plan}</strong> fue rechazado. No te preocupes: tienes un período de gracia de <strong>{days} días</strong> para actualizar tu método de pago.",
    pf_next: "Próximo intento de cobro",
    pf_soon: "en los próximos días",
    pf_note: "Si el pago falla de nuevo después del período de gracia, tu membresía se pausará hasta que se resuelva.",
    pf_cta: "Actualizar mi método de pago →",
    auto_foot: "Este es un correo automático de tu membresía Yayika.",
    pr_subject: "✅ Pago recuperado — tu membresía sigue activa",
    pr_title: "¡Pago recuperado!",
    pr_p: "Hola {name}, recibimos tu pago y tu membresía sigue <strong>activa</strong>. Todo está en orden.",
    pr_cta: "Volver a mi portal →",
    rr_subject: "Tu membresía {plan} se renueva el {date}",
    rr_title: "Aviso de renovación",
    rr_p: "Hola {name}, tu membresía <strong>{plan}</strong> se renovará automáticamente el <strong>{date}</strong> por <strong>{amount}</strong>. Si quieres seguir, no tienes que hacer nada.",
    rr_cancel: "Si no quieres renovar, puedes cancelar antes de esa fecha desde tu portal, en un clic.",
    rr_cta: "Administrar mi membresía →",
    rr_date: "Fecha de renovación",
    wr_subject: "Recibimos tu desistimiento — {ref}",
    wr_title: "Recibimos tu solicitud de desistimiento",
    wr_p: "Hola {name}, este correo confirma que recibimos tu declaración de desistimiento del contrato con estos datos:",
    wr_name: "Nombre",
    wr_email: "Correo",
    wr_product: "Producto o plan",
    wr_order: "Pedido",
    wr_when: "Recibido el",
    wr_ref: "Folio",
    wr_next: "Te devolvemos lo que pagaste, con el mismo medio de pago, a más tardar 14 días después de hoy. Si tu membresía seguía activa, se cancela.",
    wr_foot: "Guarda este correo: es tu comprobante. ¿Dudas? Responde a este correo.",
    your_membership: "tu membresía", default_name: "Guerrera", default_product: "Producto Yayika",
  },
  en: {
    team: "— The Yayika team 💜",
    welcome_subject: "Welcome to Yayika! 🎉 Your first free product is waiting",
    welcome_title: "Welcome, {name}! 🎉",
    welcome_p1: "We're so glad you're here. Yayika was created to give you the tools you need to organize your life, improve your finances and negotiate with confidence.",
    welcome_p2: "<strong>Your first free product is waiting for you</strong> in the portal. Just sign in:",
    welcome_cta: "Go to the portal →",
    welcome_foot: "If you have any questions, reply to this email. We're here to help.",
    purchase_subject: "✅ Purchase confirmation — {product}",
    purchase_title: "Payment confirmed!",
    purchase_p: "Hi {name}, your purchase was processed successfully.",
    product: "Product", amount: "Amount", status: "Status", paid: "Paid ✓",
    purchase_cta: "Access my product →",
    purchase_foot: "You received this email because you completed a purchase on yayika.com.<br>Questions? Reply to this email.",
    sub_subject: "👑 Your {plan} membership is active!",
    sub_title: "Welcome to your membership!",
    sub_p: "Hi {name}, your <strong>{plan}</strong> membership is active.",
    sub_includes: "Your plan includes", per_month: "/month",
    feat_semilla: "3 products, interactive portal, XP system, friends circle",
    feat_guerrera: "All products, dashboard, Ciclo Productiva, unlimited circles",
    feat_diamante: "Everything in Guerrera + group session, 20% commission, priority support",
    sub_cta: "Explore my portal →",
    sub_foot: "You can cancel your membership at any time from your portal.",
    com_subject: "💰 New commission earned — {commission}!",
    com_title: "New commission earned!",
    com_p: "Hi {name}, good news! Someone you referred just made a purchase.",
    referral: "Referral", your_commission: "Your commission",
    wallet_cta: "View my wallet →",
    com_foot: "You received this email because you earned a commission as a Yayika affiliate.",
    wd_subject: "💸 Withdrawal request — {amount} MXN",
    wd_title: "Withdrawal request",
    wd_p: "Hi {name}, we received your withdrawal request.",
    method: "Method", st_pending: "Pending", st_completed: "Completed", st_failed: "Failed",
    wd_foot: "Withdrawals are processed within 3-5 business days.",
    pf_subject: "⚠️ Payment failed — {plan} is in a grace period",
    pf_title: "Your payment could not be processed",
    pf_p: "Hi {name}, the payment for your <strong>{plan}</strong> membership was declined. Don't worry: you have a <strong>{days}-day</strong> grace period to update your payment method.",
    pf_next: "Next charge attempt",
    pf_soon: "in the next few days",
    pf_note: "If the payment fails again after the grace period, your membership will be paused until it's resolved.",
    pf_cta: "Update my payment method →",
    auto_foot: "This is an automatic email about your Yayika membership.",
    pr_subject: "✅ Payment recovered — your membership is still active",
    pr_title: "Payment recovered!",
    pr_p: "Hi {name}, we received your payment and your membership is still <strong>active</strong>. Everything is in order.",
    pr_cta: "Back to my portal →",
    rr_subject: "Your {plan} membership renews on {date}",
    rr_title: "Renewal notice",
    rr_p: "Hi {name}, your <strong>{plan}</strong> membership will renew automatically on <strong>{date}</strong> for <strong>{amount}</strong>. If you want to keep it, you don't need to do anything.",
    rr_cancel: "If you don't want to renew, you can cancel before that date from your portal in one click.",
    rr_cta: "Manage my membership →",
    rr_date: "Renewal date",
    wr_subject: "We received your withdrawal — {ref}",
    wr_title: "We received your withdrawal request",
    wr_p: "Hi {name}, this email confirms that we received your statement of withdrawal from the contract with these details:",
    wr_name: "Name",
    wr_email: "Email",
    wr_product: "Product or plan",
    wr_order: "Order",
    wr_when: "Received on",
    wr_ref: "Reference",
    wr_next: "We will refund what you paid, using the same payment method, no later than 14 days from today. If your membership was still active, it will be cancelled.",
    wr_foot: "Keep this email as your receipt. Questions? Just reply to this email.",
    your_membership: "your membership", default_name: "Warrior", default_product: "Yayika product",
  },
  pt: {
    team: "— A equipe Yayika 💜",
    welcome_subject: "Boas-vindas à Yayika! 🎉 Seu primeiro produto grátis está te esperando",
    welcome_title: "Boas-vindas, {name}! 🎉",
    welcome_p1: "Estamos muito felizes em ter você aqui. A Yayika foi criada para te dar as ferramentas de que você precisa para organizar sua vida, melhorar suas finanças e negociar com confiança.",
    welcome_p2: "<strong>Seu primeiro produto grátis já está te esperando</strong> no portal. Basta entrar:",
    welcome_cta: "Entrar no portal →",
    welcome_foot: "Se tiver alguma dúvida, responda a este e-mail. Estamos aqui para ajudar.",
    purchase_subject: "✅ Confirmação de compra — {product}",
    purchase_title: "Pagamento confirmado!",
    purchase_p: "Olá {name}, sua compra foi processada com sucesso.",
    product: "Produto", amount: "Valor", status: "Status", paid: "Pago ✓",
    purchase_cta: "Acessar meu produto →",
    purchase_foot: "Você recebeu este e-mail porque concluiu uma compra em yayika.com.<br>Dúvidas? Responda a este e-mail.",
    sub_subject: "👑 Sua assinatura {plan} está ativa!",
    sub_title: "Boas-vindas à sua assinatura!",
    sub_p: "Olá {name}, sua assinatura <strong>{plan}</strong> está ativa.",
    sub_includes: "Seu plano inclui", per_month: "/mês",
    feat_semilla: "3 produtos, portal interativo, sistema de XP, círculo de amigas",
    feat_guerrera: "Todos os produtos, painel, Ciclo Productiva, círculos ilimitados",
    feat_diamante: "Tudo do Guerrera + sessão em grupo, comissão de 20%, suporte prioritário",
    sub_cta: "Explorar meu portal →",
    sub_foot: "Você pode cancelar sua assinatura a qualquer momento pelo seu portal.",
    com_subject: "💰 Nova comissão ganha — {commission}!",
    com_title: "Nova comissão ganha!",
    com_p: "Olá {name}, boas notícias! Uma pessoa que você indicou acabou de comprar.",
    referral: "Indicada", your_commission: "Sua comissão",
    wallet_cta: "Ver minha carteira →",
    com_foot: "Você recebeu este e-mail porque ganhou uma comissão como afiliada Yayika.",
    wd_subject: "💸 Solicitação de saque — {amount} MXN",
    wd_title: "Solicitação de saque",
    wd_p: "Olá {name}, recebemos sua solicitação de saque.",
    method: "Método", st_pending: "Pendente", st_completed: "Concluído", st_failed: "Falhou",
    wd_foot: "Os saques são processados em 3 a 5 dias úteis.",
    pf_subject: "⚠️ Pagamento recusado — {plan} está em período de carência",
    pf_title: "Não foi possível processar seu pagamento",
    pf_p: "Olá {name}, o pagamento da sua assinatura <strong>{plan}</strong> foi recusado. Não se preocupe: você tem um período de carência de <strong>{days} dias</strong> para atualizar sua forma de pagamento.",
    pf_next: "Próxima tentativa de cobrança",
    pf_soon: "nos próximos dias",
    pf_note: "Se o pagamento falhar de novo após o período de carência, sua assinatura será pausada até que seja resolvido.",
    pf_cta: "Atualizar minha forma de pagamento →",
    auto_foot: "Este é um e-mail automático da sua assinatura Yayika.",
    pr_subject: "✅ Pagamento recuperado — sua assinatura continua ativa",
    pr_title: "Pagamento recuperado!",
    pr_p: "Olá {name}, recebemos seu pagamento e sua assinatura continua <strong>ativa</strong>. Está tudo certo.",
    pr_cta: "Voltar ao meu portal →",
    rr_subject: "Sua assinatura {plan} será renovada em {date}",
    rr_title: "Aviso de renovação",
    rr_p: "Olá {name}, sua assinatura <strong>{plan}</strong> será renovada automaticamente em <strong>{date}</strong> por <strong>{amount}</strong>. Se quiser continuar, não precisa fazer nada.",
    rr_cancel: "Se não quiser renovar, você pode cancelar antes dessa data no seu portal, com um clique.",
    rr_cta: "Gerenciar minha assinatura →",
    rr_date: "Data de renovação",
    wr_subject: "Recebemos seu arrependimento — {ref}",
    wr_title: "Recebemos seu pedido de arrependimento",
    wr_p: "Olá {name}, este e-mail confirma que recebemos sua declaração de arrependimento do contrato com estes dados:",
    wr_name: "Nome",
    wr_email: "E-mail",
    wr_product: "Produto ou plano",
    wr_order: "Pedido",
    wr_when: "Recebido em",
    wr_ref: "Protocolo",
    wr_next: "Vamos devolver o que você pagou, pelo mesmo meio de pagamento, em até 14 dias a partir de hoje. Se sua assinatura ainda estava ativa, ela será cancelada.",
    wr_foot: "Guarde este e-mail: é o seu comprovante. Dúvidas? Responda a este e-mail.",
    your_membership: "sua assinatura", default_name: "Guerreira", default_product: "Produto Yayika",
  },
  fr: {
    team: "— L'équipe Yayika 💜",
    welcome_subject: "Bienvenue sur Yayika ! 🎉 Ton premier produit gratuit t'attend",
    welcome_title: "Bienvenue, {name} ! 🎉",
    welcome_p1: "Nous sommes ravies de t'accueillir. Yayika a été créé pour te donner les outils dont tu as besoin pour organiser ta vie, améliorer tes finances et négocier en toute confiance.",
    welcome_p2: "<strong>Ton premier produit gratuit t'attend déjà</strong> sur le portail. Il te suffit de te connecter :",
    welcome_cta: "Accéder au portail →",
    welcome_foot: "Si tu as des questions, réponds à cet e-mail. Nous sommes là pour t'aider.",
    purchase_subject: "✅ Confirmation d'achat — {product}",
    purchase_title: "Paiement confirmé !",
    purchase_p: "Bonjour {name}, ton achat a bien été traité.",
    product: "Produit", amount: "Montant", status: "Statut", paid: "Payé ✓",
    purchase_cta: "Accéder à mon produit →",
    purchase_foot: "Tu as reçu cet e-mail parce que tu as effectué un achat sur yayika.com.<br>Des questions ? Réponds à cet e-mail.",
    sub_subject: "👑 Ton abonnement {plan} est actif !",
    sub_title: "Bienvenue dans ton abonnement !",
    sub_p: "Bonjour {name}, ton abonnement <strong>{plan}</strong> est actif.",
    sub_includes: "Ton forfait comprend", per_month: "/mois",
    feat_semilla: "3 produits, portail interactif, système d'XP, cercle d'amies",
    feat_guerrera: "Tous les produits, tableau de bord, Ciclo Productiva, cercles illimités",
    feat_diamante: "Tout Guerrera + session de groupe, commission de 20 %, support prioritaire",
    sub_cta: "Explorer mon portail →",
    sub_foot: "Tu peux annuler ton abonnement à tout moment depuis ton portail.",
    com_subject: "💰 Nouvelle commission gagnée — {commission} !",
    com_title: "Nouvelle commission gagnée !",
    com_p: "Bonjour {name}, bonne nouvelle ! Une personne que tu as parrainée vient d'acheter.",
    referral: "Filleule", your_commission: "Ta commission",
    wallet_cta: "Voir mon portefeuille →",
    com_foot: "Tu as reçu cet e-mail parce que tu as gagné une commission en tant qu'affiliée Yayika.",
    wd_subject: "💸 Demande de retrait — {amount} MXN",
    wd_title: "Demande de retrait",
    wd_p: "Bonjour {name}, nous avons bien reçu ta demande de retrait.",
    method: "Méthode", st_pending: "En attente", st_completed: "Effectué", st_failed: "Échoué",
    wd_foot: "Les retraits sont traités sous 3 à 5 jours ouvrés.",
    pf_subject: "⚠️ Paiement échoué — {plan} est en période de grâce",
    pf_title: "Ton paiement n'a pas pu être traité",
    pf_p: "Bonjour {name}, le paiement de ton abonnement <strong>{plan}</strong> a été refusé. Pas d'inquiétude : tu as une période de grâce de <strong>{days} jours</strong> pour mettre à jour ton moyen de paiement.",
    pf_next: "Prochaine tentative de prélèvement",
    pf_soon: "dans les prochains jours",
    pf_note: "Si le paiement échoue à nouveau après la période de grâce, ton abonnement sera suspendu jusqu'à ce que ce soit réglé.",
    pf_cta: "Mettre à jour mon moyen de paiement →",
    auto_foot: "Ceci est un e-mail automatique concernant ton abonnement Yayika.",
    pr_subject: "✅ Paiement récupéré — ton abonnement reste actif",
    pr_title: "Paiement récupéré !",
    pr_p: "Bonjour {name}, nous avons reçu ton paiement et ton abonnement reste <strong>actif</strong>. Tout est en ordre.",
    pr_cta: "Retour à mon portail →",
    rr_subject: "Ton abonnement {plan} se renouvelle le {date}",
    rr_title: "Avis de renouvellement",
    rr_p: "Bonjour {name}, ton abonnement <strong>{plan}</strong> sera renouvelé automatiquement le <strong>{date}</strong> pour <strong>{amount}</strong>. Si tu veux continuer, tu n'as rien à faire.",
    rr_cancel: "Si tu ne veux pas renouveler, tu peux résilier avant cette date depuis ton portail, en un clic.",
    rr_cta: "Gérer mon abonnement →",
    rr_date: "Date de renouvellement",
    wr_subject: "Nous avons reçu ta rétractation — {ref}",
    wr_title: "Nous avons reçu ta demande de rétractation",
    wr_p: "Bonjour {name}, cet e-mail confirme que nous avons reçu ta déclaration de rétractation du contrat avec ces informations :",
    wr_name: "Nom",
    wr_email: "E-mail",
    wr_product: "Produit ou abonnement",
    wr_order: "Commande",
    wr_when: "Reçue le",
    wr_ref: "Référence",
    wr_next: "Nous te remboursons ce que tu as payé, avec le même moyen de paiement, au plus tard 14 jours après aujourd'hui. Si ton abonnement était encore actif, il est résilié.",
    wr_foot: "Garde cet e-mail : c'est ton justificatif. Des questions ? Réponds à cet e-mail.",
    your_membership: "ton abonnement", default_name: "Guerrière", default_product: "Produit Yayika",
  },
  de: {
    team: "— Dein Yayika-Team 💜",
    welcome_subject: "Willkommen bei Yayika! 🎉 Dein erstes kostenloses Produkt wartet",
    welcome_title: "Willkommen, {name}! 🎉",
    welcome_p1: "Wir freuen uns sehr, dass du da bist. Yayika wurde geschaffen, um dir die Werkzeuge zu geben, mit denen du dein Leben organisierst, deine Finanzen verbesserst und selbstbewusst verhandelst.",
    welcome_p2: "<strong>Dein erstes kostenloses Produkt wartet schon</strong> im Portal auf dich. Melde dich einfach an:",
    welcome_cta: "Zum Portal →",
    welcome_foot: "Wenn du Fragen hast, antworte einfach auf diese E-Mail. Wir helfen dir gern.",
    purchase_subject: "✅ Kaufbestätigung — {product}",
    purchase_title: "Zahlung bestätigt!",
    purchase_p: "Hallo {name}, dein Kauf wurde erfolgreich verarbeitet.",
    product: "Produkt", amount: "Betrag", status: "Status", paid: "Bezahlt ✓",
    purchase_cta: "Zu meinem Produkt →",
    purchase_foot: "Du erhältst diese E-Mail, weil du auf yayika.com einen Kauf abgeschlossen hast.<br>Fragen? Antworte auf diese E-Mail.",
    sub_subject: "👑 Deine {plan}-Mitgliedschaft ist aktiv!",
    sub_title: "Willkommen in deiner Mitgliedschaft!",
    sub_p: "Hallo {name}, deine <strong>{plan}</strong>-Mitgliedschaft ist aktiv.",
    sub_includes: "Dein Plan enthält", per_month: "/Monat",
    feat_semilla: "3 Produkte, interaktives Portal, XP-System, Freundinnenkreis",
    feat_guerrera: "Alle Produkte, Dashboard, Ciclo Productiva, unbegrenzte Kreise",
    feat_diamante: "Alles aus Guerrera + Gruppensitzung, 20 % Provision, bevorzugter Support",
    sub_cta: "Mein Portal entdecken →",
    sub_foot: "Du kannst deine Mitgliedschaft jederzeit in deinem Portal kündigen.",
    com_subject: "💰 Neue Provision verdient — {commission}!",
    com_title: "Neue Provision verdient!",
    com_p: "Hallo {name}, gute Nachrichten! Eine Person, die du empfohlen hast, hat gerade gekauft.",
    referral: "Empfohlene", your_commission: "Deine Provision",
    wallet_cta: "Meine Brieftasche ansehen →",
    com_foot: "Du erhältst diese E-Mail, weil du als Yayika-Affiliate eine Provision verdient hast.",
    wd_subject: "💸 Auszahlungsanfrage — {amount} MXN",
    wd_title: "Auszahlungsanfrage",
    wd_p: "Hallo {name}, wir haben deine Auszahlungsanfrage erhalten.",
    method: "Methode", st_pending: "Ausstehend", st_completed: "Abgeschlossen", st_failed: "Fehlgeschlagen",
    wd_foot: "Auszahlungen werden innerhalb von 3-5 Werktagen bearbeitet.",
    pf_subject: "⚠️ Zahlung fehlgeschlagen — {plan} ist in der Kulanzfrist",
    pf_title: "Deine Zahlung konnte nicht verarbeitet werden",
    pf_p: "Hallo {name}, die Zahlung für deine <strong>{plan}</strong>-Mitgliedschaft wurde abgelehnt. Keine Sorge: Du hast eine Kulanzfrist von <strong>{days} Tagen</strong>, um deine Zahlungsmethode zu aktualisieren.",
    pf_next: "Nächster Abbuchungsversuch",
    pf_soon: "in den nächsten Tagen",
    pf_note: "Wenn die Zahlung nach der Kulanzfrist erneut fehlschlägt, wird deine Mitgliedschaft pausiert, bis das geklärt ist.",
    pf_cta: "Meine Zahlungsmethode aktualisieren →",
    auto_foot: "Dies ist eine automatische E-Mail zu deiner Yayika-Mitgliedschaft.",
    pr_subject: "✅ Zahlung erhalten — deine Mitgliedschaft bleibt aktiv",
    pr_title: "Zahlung erhalten!",
    pr_p: "Hallo {name}, wir haben deine Zahlung erhalten und deine Mitgliedschaft bleibt <strong>aktiv</strong>. Alles ist in Ordnung.",
    pr_cta: "Zurück zu meinem Portal →",
    rr_subject: "Deine {plan}-Mitgliedschaft verlängert sich am {date}",
    rr_title: "Hinweis zur Verlängerung",
    rr_p: "Hallo {name}, deine <strong>{plan}</strong>-Mitgliedschaft verlängert sich automatisch am <strong>{date}</strong> für <strong>{amount}</strong>. Wenn du sie behalten willst, musst du nichts tun.",
    rr_cancel: "Wenn du nicht verlängern willst, kannst du vor diesem Datum in deinem Portal mit einem Klick kündigen.",
    rr_cta: "Mitgliedschaft verwalten →",
    rr_date: "Verlängerungsdatum",
    wr_subject: "Wir haben deinen Widerruf erhalten — {ref}",
    wr_title: "Wir haben deinen Widerruf erhalten",
    wr_p: "Hallo {name}, diese E-Mail bestätigt, dass wir deine Widerrufserklärung zum Vertrag mit diesen Angaben erhalten haben:",
    wr_name: "Name",
    wr_email: "E-Mail",
    wr_product: "Produkt oder Tarif",
    wr_order: "Bestellung",
    wr_when: "Eingegangen am",
    wr_ref: "Vorgangsnummer",
    wr_next: "Wir erstatten dir den gezahlten Betrag über dasselbe Zahlungsmittel spätestens 14 Tage ab heute. War deine Mitgliedschaft noch aktiv, wird sie beendet.",
    wr_foot: "Bewahre diese E-Mail als Beleg auf. Fragen? Antworte einfach auf diese E-Mail.",
    your_membership: "deine Mitgliedschaft", default_name: "Kriegerin", default_product: "Yayika-Produkt",
  },
};

// Texto traducido con {variables}. Las variables se escapan; el texto fijo
// puede traer <strong>/<br> propios.
function tr(lang: Lang, key: string, vars: Record<string, string> = {}): string {
  const raw = E[lang][key] ?? E.es[key] ?? key;
  return raw.replace(/\{(\w+)\}/g, (_, k) => escapeHtml(vars[k] ?? ""));
}
// Para el asunto: sin HTML, las variables tal cual.
function trPlain(lang: Lang, key: string, vars: Record<string, string> = {}): string {
  const raw = E[lang][key] ?? E.es[key] ?? key;
  return raw.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? "").replace(/[\r\n]/g, " "));
}

function layout(lang: Lang, body: string): string {
  return `
<!DOCTYPE html>
<html lang="${lang}">
<head><meta charset="utf-8"></head>
<body style="font-family:'Helvetica Neue',Arial,sans-serif;background:#FAF7F2;padding:40px 20px;color:#2C2240">
  <div style="max-width:520px;margin:0 auto;background:white;border-radius:16px;padding:36px;box-shadow:0 4px 20px rgba(0,0,0,0.06)">
    <div style="text-align:center;margin-bottom:24px">
      <h1 style="font-family:Georgia,serif;font-size:32px;color:#4E3470;margin:0">Yay<span style="color:#C96B7A">ika</span></h1>
    </div>
${body}
  </div>
</body>
</html>`;
}
const icon = (bg: string, emoji: string) => `    <div style="text-align:center;margin-bottom:20px">
      <div style="width:60px;height:60px;background:${bg};border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:28px">${emoji}</div>
    </div>`;
const h2 = (text: string, center = true) => `    <h2 style="font-size:22px;color:#2C2240;margin-bottom:12px${center ? ";text-align:center" : ""}">${text}</h2>`;
const para = (text: string, center = true) => `    <p style="font-size:15px;color:#6B7280;line-height:1.7;margin-bottom:20px${center ? ";text-align:center" : ""}">${text}</p>`;
const cta = (href: string, color: string, text: string) => `    <div style="text-align:center;margin-bottom:28px">
      <a href="${href}" style="display:inline-block;background:${color};color:white;padding:14px 32px;border-radius:100px;font-size:15px;font-weight:500;text-decoration:none">${text}</a>
    </div>`;
const foot = (lang: Lang, text: string) => `    <p style="font-size:13px;color:#999;line-height:1.6;border-top:1px solid #eee;padding-top:16px;margin:0">
      ${text}<br>
      ${E[lang].team}
    </p>`;
const rows = (bg: string, items: [string, string, string?][]) => `    <div style="background:${bg};border-radius:12px;padding:20px;margin-bottom:24px">
      <table style="width:100%;font-size:14px">
${items.map(([k, v, style]) => `        <tr><td style="color:#6B7280;padding:4px 0">${k}:</td><td style="font-weight:600;text-align:right${style ? ";" + style : ""}">${v}</td></tr>`).join("\n")}
      </table>
    </div>`;
const planName = (plan: string) => plan ? plan.charAt(0).toUpperCase() + plan.slice(1) : "";

function formatDate(lang: Lang, iso: string): string {
  const d = new Date(iso);
  return Number.isFinite(d.getTime()) ? d.toLocaleDateString(LOCALES[lang], { day: "numeric", month: "long", year: "numeric" }) : "";
}

function welcomeTemplate(lang: Lang, name: string): string {
  return layout(lang, [
    h2(tr(lang, "welcome_title", { name }), false),
    para(tr(lang, "welcome_p1"), false),
    para(tr(lang, "welcome_p2"), false),
    cta(`${DOMAIN}/Portales/`, "#1A9E8F", tr(lang, "welcome_cta")),
    foot(lang, tr(lang, "welcome_foot")),
  ].join("\n"));
}

function purchaseTemplate(lang: Lang, name: string, product: string, amount: string): string {
  return layout(lang, [
    icon("#E8F8F5", "✅"),
    h2(tr(lang, "purchase_title")),
    para(tr(lang, "purchase_p", { name })),
    rows("#F8F5FF", [
      [tr(lang, "product"), escapeHtml(product)],
      [tr(lang, "amount"), escapeHtml(amount), "color:#1A9E8F"],
      [tr(lang, "status"), tr(lang, "paid"), "color:#3BAF7A"],
    ]),
    cta(`${DOMAIN}/Portales/`, "#4E3470", tr(lang, "purchase_cta")),
    foot(lang, tr(lang, "purchase_foot")),
  ].join("\n"));
}

function subscriptionTemplate(lang: Lang, name: string, plan: string): string {
  const key = PLAN_PRICES[plan] ? plan : "guerrera";
  const price = `$${PLAN_PRICES[key]} MXN${tr(lang, "per_month")}`;
  return layout(lang, [
    icon("#F0EBF8", "👑"),
    h2(tr(lang, "sub_title")),
    para(tr(lang, "sub_p", { name, plan: planName(plan) })),
    `    <div style="background:#F0EBF8;border-radius:12px;padding:20px;margin-bottom:24px">
      <div style="font-size:11px;font-weight:600;color:#7B5EA7;text-transform:uppercase;letter-spacing:1px;margin-bottom:8px">${tr(lang, "sub_includes")}</div>
      <p style="font-size:14px;color:#2C2240;margin:0 0 8px"><strong>${price}</strong></p>
      <p style="font-size:13px;color:#6B7280;margin:0">${tr(lang, "feat_" + key)}</p>
    </div>`,
    cta(`${DOMAIN}/Portales/`, "#1A9E8F", tr(lang, "sub_cta")),
    foot(lang, tr(lang, "sub_foot")),
  ].join("\n"));
}

function commissionTemplate(lang: Lang, name: string, product: string, commission: string, referralName: string): string {
  return layout(lang, [
    icon("#FBF6E8", "💰"),
    h2(tr(lang, "com_title")),
    para(tr(lang, "com_p", { name })),
    rows("#FBF6E8", [
      [tr(lang, "product"), escapeHtml(product)],
      [tr(lang, "referral"), escapeHtml(referralName)],
      [tr(lang, "your_commission"), "+" + escapeHtml(commission), "color:#B8943A;font-size:16px"],
    ]),
    cta(`${DOMAIN}/billetera.html`, "#B8943A", tr(lang, "wallet_cta")),
    foot(lang, tr(lang, "com_foot")),
  ].join("\n"));
}

function withdrawalTemplate(lang: Lang, name: string, amount: string, method: string, status: string): string {
  const statusColor = status === "completed" ? "#3BAF7A" : (status === "failed" ? "#C96B7A" : "#B8943A");
  const statusLabel = tr(lang, status === "completed" ? "st_completed" : (status === "failed" ? "st_failed" : "st_pending"));
  return layout(lang, [
    icon("#E8F8F1", "💸"),
    h2(tr(lang, "wd_title")),
    para(tr(lang, "wd_p", { name })),
    rows("#E8F8F1", [
      [tr(lang, "amount"), escapeHtml(amount), "font-size:16px"],
      [tr(lang, "method"), escapeHtml(method)],
      [tr(lang, "status"), statusLabel, `color:${statusColor}`],
    ]),
    cta(`${DOMAIN}/billetera.html`, "#4E3470", tr(lang, "wallet_cta")),
    foot(lang, tr(lang, "wd_foot")),
  ].join("\n"));
}

function paymentFailedTemplate(lang: Lang, name: string, plan: string, graceDays: string, nextRetry: string): string {
  return layout(lang, [
    icon("#FDF0E8", "⚠️"),
    h2(tr(lang, "pf_title")),
    para(tr(lang, "pf_p", { name, plan, days: graceDays })),
    `    <div style="background:#FDF0E8;border-radius:12px;padding:20px;margin-bottom:24px">
      <div style="font-size:11px;font-weight:600;color:#C96B7A;text-transform:uppercase;letter-spacing:1px;margin-bottom:8px">${tr(lang, "pf_next")}</div>
      <p style="font-size:15px;color:#2C2240;margin:0;font-weight:600">${escapeHtml(nextRetry)}</p>
      <p style="font-size:13px;color:#6B7280;margin:8px 0 0">${tr(lang, "pf_note")}</p>
    </div>`,
    cta(`${DOMAIN}/Portales/`, "#C96B7A", tr(lang, "pf_cta")),
    foot(lang, tr(lang, "auto_foot")),
  ].join("\n"));
}

function paymentRecoveredTemplate(lang: Lang, name: string): string {
  return layout(lang, [
    icon("#E8F8F1", "✅"),
    h2(tr(lang, "pr_title")),
    para(tr(lang, "pr_p", { name })),
    cta(`${DOMAIN}/Portales/`, "#1A9E8F", tr(lang, "pr_cta")),
    foot(lang, tr(lang, "auto_foot")),
  ].join("\n"));
}

function renewalReminderTemplate(lang: Lang, name: string, plan: string, dateText: string, amount: string): string {
  return layout(lang, `${icon("#EDE8F9", "🔔")}
${h2(tr(lang, "rr_title"))}
${para(tr(lang, "rr_p", { name, plan, date: dateText, amount }))}
${para(tr(lang, "rr_cancel"))}
${cta(`${DOMAIN}/Portales/`, "#7C5CBF", tr(lang, "rr_cta"))}
${foot(lang, tr(lang, "auto_foot"))}`);
}

function withdrawalReceiptTemplate(lang: Lang, name: string, email: string, product: string, order: string, received: string, ref: string): string {
  return layout(lang, `${icon("#E0F7F4", "📄")}
${h2(tr(lang, "wr_title"))}
${para(tr(lang, "wr_p", { name }), false)}
${rows("#F8F5FF", [
    [tr(lang, "wr_ref"), escapeHtml(ref)],
    [tr(lang, "wr_name"), escapeHtml(name)],
    [tr(lang, "wr_email"), escapeHtml(email)],
    [tr(lang, "wr_product"), escapeHtml(product)],
    [tr(lang, "wr_order"), escapeHtml(order || "—")],
    [tr(lang, "wr_when"), escapeHtml(received)],
  ])}
${para(tr(lang, "wr_next"), false)}
${foot(lang, tr(lang, "wr_foot"))}`);
}

function supportTemplate(name: string, email: string, subjectText: string, message: string): string {
  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family:'Helvetica Neue',Arial,sans-serif;background:#FAF7F2;padding:40px 20px;color:#2C2240">
  <div style="max-width:520px;margin:0 auto;background:white;border-radius:16px;padding:36px;box-shadow:0 4px 20px rgba(0,0,0,0.06)">
    <div style="text-align:center;margin-bottom:24px">
      <h1 style="font-family:Georgia,serif;font-size:32px;color:#4E3470;margin:0">Yay<span style="color:#C96B7A">ika</span></h1>
    </div>
    <div style="background:#F0EBF8;border-radius:12px;padding:20px;margin-bottom:20px">
      <div style="font-size:11px;font-weight:600;color:#7B5EA7;text-transform:uppercase;letter-spacing:1px;margin-bottom:8px">De: ${name} &lt;${email}&gt;</div>
      <div style="font-size:15px;font-weight:600;color:#2C2240;margin-bottom:10px">${subjectText}</div>
      <div style="font-size:14px;color:#6B7280;line-height:1.7;white-space:pre-wrap">${message}</div>
    </div>
    <p style="font-size:13px;color:#999;line-height:1.6;border-top:1px solid #eee;padding-top:16px;margin:0">
      Mensaje enviado desde el formulario de soporte de Yayika.<br>
      — El equipo de Yayika 💜
    </p>
  </div>
</body>
</html>`;
}

// --- Main Handler ---

serve(async (req) => {
  // CORS headers
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "content-type, authorization",
      },
    });
  }

  try {
    if (!RESEND_API_KEY) {
      throw new Error("RESEND_API_KEY not configured");
    }

    if (!SUPABASE_URL || !ANON_KEY || !SERVICE_ROLE_KEY) {
      throw new Error("Supabase environment not configured");
    }

    const payload: EmailPayload = await req.json();
    const { type, to, name: rawName, product, amount, plan, commission, referralName, method = "Banco", grace_period_days, next_retry, next_retry_at, subject: supportSubject, message: supportMessage, user_email, user_id, customSubject, customHtml, lang: payloadLang, renewal_date, ref, order, received_at } = payload;

    const authHeader = req.headers.get("Authorization");
    const bearer = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : "";

    // Only the service_role key may send transactional email. Browser sessions
    // and the public anon key are handled explicitly below.
    const isInternal = !!bearer && bearer === SERVICE_ROLE_KEY;

    let caller: any = null;
    if (!isInternal && bearer) {
      const userClient = createClient(SUPABASE_URL, ANON_KEY, {
        global: { headers: { Authorization: `Bearer ${bearer}` } },
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data: { user } } = await userClient.auth.getUser();
      caller = user;
    }

    const clientIp = (req.headers.get("x-forwarded-for") || req.headers.get("cf-connecting-ip") || "unknown")
      .split(",")[0]
      .trim();
    let recipient = to;

    if (isInternal) {
      // Internal callers (stripe-webhook, cron jobs) may send any transactional type.
    } else if (type === "welcome") {
      if (!allowRequest(`welcome:${clientIp}`, 5, 10 * 60 * 1000)) {
        return new Response(JSON.stringify({ error: "Too many requests" }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      if (caller) {
        if (user_id && user_id !== caller.id) {
          return new Response(JSON.stringify({ error: "Forbidden" }), {
            status: 403,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        recipient = caller.email || "";
      } else {
        // Signup happens before a session exists when email confirmation is on.
        // Accept only an existing user whose email matches and was created recently.
        if (!user_id || !to) {
          return new Response(JSON.stringify({ error: "Unauthorized" }), {
            status: 401,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data: { user }, error } = await admin.auth.admin.getUserById(user_id);
        if (error || !user?.email || user.email.toLowerCase() !== to.toLowerCase()) {
          return new Response(JSON.stringify({ error: "Forbidden" }), {
            status: 403,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        const createdAt = new Date(user.created_at).getTime();
        if (!Number.isFinite(createdAt) || Date.now() - createdAt > 15 * 60 * 1000) {
          return new Response(JSON.stringify({ error: "Forbidden" }), {
            status: 403,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        recipient = user.email;
      }
    } else if (type === "support") {
      if (!allowRequest(`support:${clientIp}`, 5, 10 * 60 * 1000)) {
        return new Response(JSON.stringify({ error: "Too many requests" }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      // Never let the public form choose the recipient.
      recipient = SUPPORT_INBOX;
    } else {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!recipient || !emailRegex.test(recipient)) {
      throw new Error("Invalid email address");
    }

    // Restrict custom email type - only allow predefined types
    if (type === "custom") {
      throw new Error("Custom email type is not allowed for security reasons");
    }

    // Idioma: el que manda quien llama; si no, el que la usuaria eligio al
    // registrarse (metadata de Auth); si no, espanol.
    let lang: Lang = normLang(payloadLang) ?? "es";
    if (!normLang(payloadLang) && type !== "support") {
      try {
        const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
        let uid = user_id || caller?.id || null;
        if (!uid && recipient) {
          const { data: prof } = await admin.from("yayika_profiles").select("id").eq("email", recipient).maybeSingle();
          uid = prof?.id ?? null;
        }
        if (uid) {
          const { data: { user: u } } = await admin.auth.admin.getUserById(uid);
          lang = normLang(u?.user_metadata?.legal_lang) ?? normLang(u?.user_metadata?.lang) ?? "es";
        }
      } catch (_) { /* sin idioma guardado: espanol */ }
    }
    const name = rawName || E[lang].default_name;

    let subject: string;
    let html: string;

    switch (type) {
      case "welcome":
        subject = trPlain(lang, "welcome_subject");
        html = welcomeTemplate(lang, name);
        break;

      case "purchase": {
        const prod = product || E[lang].default_product;
        subject = trPlain(lang, "purchase_subject", { product: prod });
        html = purchaseTemplate(lang, name, prod, amount || "$0.00");
        break;
      }

      case "subscription":
        subject = trPlain(lang, "sub_subject", { plan: planName(plan || "guerrera") });
        html = subscriptionTemplate(lang, name, plan || "guerrera");
        break;

      case "commission":
        subject = trPlain(lang, "com_subject", { commission: commission || "$0" });
        html = commissionTemplate(lang, name, product || E[lang].default_product, commission || "$0", referralName || "—");
        break;

      case "withdrawal":
        subject = trPlain(lang, "wd_subject", { amount: amount || "$0" });
        html = withdrawalTemplate(lang, name, amount || "$0", method, "pending");
        break;

      case "payment_failed": {
        const planLabel = plan && plan !== "unknown" ? planName(plan) : E[lang].your_membership;
        const retry = (next_retry_at && formatDate(lang, next_retry_at)) || E[lang].pf_soon;
        subject = trPlain(lang, "pf_subject", { plan: planLabel });
        html = paymentFailedTemplate(lang, name, planLabel, grace_period_days || "7", retry);
        break;
      }

      case "payment_recovered":
        subject = trPlain(lang, "pr_subject");
        html = paymentRecoveredTemplate(lang, name);
        break;

      case "renewal_reminder": {
        const planLabel = plan && plan !== "unknown" ? planName(plan) : E[lang].your_membership;
        const dateText = (renewal_date && formatDate(lang, renewal_date)) || "—";
        subject = trPlain(lang, "rr_subject", { plan: planLabel, date: dateText });
        html = renewalReminderTemplate(lang, name, planLabel, dateText, amount || "—");
        break;
      }

      case "withdrawal_receipt": {
        const rd = new Date(received_at || Date.now());
        const when = (Number.isFinite(rd.getTime()) ? rd : new Date()).toLocaleString(LOCALES[lang], { dateStyle: "long", timeStyle: "short", timeZone: "UTC" }) + " UTC";
        subject = trPlain(lang, "wr_subject", { ref: ref || "—" });
        html = withdrawalReceiptTemplate(lang, name, recipient, product || E[lang].default_product, order || "", when, ref || "—");
        break;
      }

      case "support": {
        const esc = (c: string) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c] as string);
        const cleanSubject = (supportSubject || "Mensaje de soporte").replace(/[<>&"]/g, esc);
        const cleanMessage = (supportMessage || "").replace(/[<>&"]/g, esc);
        const cleanName = (rawName || "").replace(/[<>&"]/g, esc);
        const cleanUserEmail = (user_email || "").replace(/[<>&"]/g, esc);
        subject = `📨 Soporte: ${cleanSubject}`;
        html = supportTemplate(cleanName, cleanUserEmail, cleanSubject, cleanMessage);
        break;
      }

      case "custom":
        subject = customSubject || "Mensaje de Yayika";
        html = customHtml || "<p>Mensaje personalizado</p>";
        break;

      default:
        throw new Error(`Unknown email type: ${type}`);
    }

    // Send via Resend
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: FROM_EMAIL,
        to: [recipient],
        subject,
        html,
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      console.error("Resend error:", result);
      throw new Error(result.message || "Failed to send email");
    }

    console.log(`Email sent: ${type} → ${recipient} (id: ${result.id})`);

    return new Response(
      JSON.stringify({ success: true, id: result.id, type }),
      {
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
        },
      }
    );
  } catch (error) {
    console.error("Email function error:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 400,
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
        },
      }
    );
  }
});
