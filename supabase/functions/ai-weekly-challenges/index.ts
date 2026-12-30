import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Los retos de la semana estan guardados en la base solo en español: aqui se
// traducen nombre y descripcion al idioma de la usuaria (app y portal).
const CH_I18N: Record<string, Record<string, [string, string]>> = {
 "Check-in Diario": {
  "es": [
   "Check-in diario",
   "Registra tu ciclo y ánimo todos los días por 7 días."
  ],
  "en": [
   "Daily check-in",
   "Log your cycle and mood every day for 7 days."
  ],
  "pt": [
   "Check-in diário",
   "Registre seu ciclo e humor todos os dias por 7 dias."
  ],
  "fr": [
   "Check-in quotidien",
   "Note ton cycle et ton humeur chaque jour pendant 7 jours."
  ],
  "de": [
   "Täglicher Check-in",
   "Erfasse 7 Tage lang jeden Tag deinen Zyklus und deine Stimmung."
  ]
 },
 "Hidratacion Perfecta": {
  "es": [
   "Hidratación perfecta",
   "Bebe al menos 8 vasos de agua al día por 7 días."
  ],
  "en": [
   "Perfect hydration",
   "Drink at least 8 glasses of water a day for 7 days."
  ],
  "pt": [
   "Hidratação perfeita",
   "Beba pelo menos 8 copos de água por dia durante 7 dias."
  ],
  "fr": [
   "Hydratation parfaite",
   "Bois au moins 8 verres d'eau par jour pendant 7 jours."
  ],
  "de": [
   "Perfekte Hydration",
   "Trink 7 Tage lang mindestens 8 Gläser Wasser am Tag."
  ]
 },
 "Meditacion Matutina": {
  "es": [
   "Meditación matutina",
   "Medita 5 minutos al despertar por 7 días."
  ],
  "en": [
   "Morning meditation",
   "Meditate for 5 minutes after waking up for 7 days."
  ],
  "pt": [
   "Meditação matinal",
   "Medite 5 minutos ao acordar durante 7 dias."
  ],
  "fr": [
   "Méditation du matin",
   "Médite 5 minutes au réveil pendant 7 jours."
  ],
  "de": [
   "Morgenmeditation",
   "Meditiere 7 Tage lang 5 Minuten nach dem Aufwachen."
  ]
 },
 "Sin Compras Impulsivas": {
  "es": [
   "Sin compras impulsivas",
   "No hagas compras no planeadas por 7 días."
  ],
  "en": [
   "No impulse buys",
   "Make no unplanned purchases for 7 days."
  ],
  "pt": [
   "Sem compras por impulso",
   "Não faça compras não planejadas durante 7 dias."
  ],
  "fr": [
   "Zéro achat impulsif",
   "Ne fais aucun achat imprévu pendant 7 jours."
  ],
  "de": [
   "Keine Spontankäufe",
   "Kauf 7 Tage lang nichts Ungeplantes."
  ]
 },
 "Paso a Paso": {
  "es": [
   "Paso a paso",
   "Camina al menos 30 minutos al día por 7 días."
  ],
  "en": [
   "Step by step",
   "Walk at least 30 minutes a day for 7 days."
  ],
  "pt": [
   "Passo a passo",
   "Caminhe pelo menos 30 minutos por dia durante 7 dias."
  ],
  "fr": [
   "Pas à pas",
   "Marche au moins 30 minutes par jour pendant 7 jours."
  ],
  "de": [
   "Schritt für Schritt",
   "Geh 7 Tage lang mindestens 30 Minuten am Tag spazieren."
  ]
 },
 "Gratitud Activa": {
  "es": [
   "Gratitud activa",
   "Escribe 3 cosas por las que estás agradecida cada día."
  ],
  "en": [
   "Active gratitude",
   "Write down 3 things you are grateful for every day."
  ],
  "pt": [
   "Gratidão ativa",
   "Escreva 3 coisas pelas quais é grata todos os dias."
  ],
  "fr": [
   "Gratitude active",
   "Écris chaque jour 3 choses pour lesquelles tu es reconnaissante."
  ],
  "de": [
   "Aktive Dankbarkeit",
   "Schreib jeden Tag 3 Dinge auf, für die du dankbar bist."
  ]
 },
 "Ciclo Consciente": {
  "es": [
   "Ciclo consciente",
   "Registra todos los síntomas de tu ciclo por 7 días."
  ],
  "en": [
   "Mindful cycle",
   "Log every symptom of your cycle for 7 days."
  ],
  "pt": [
   "Ciclo consciente",
   "Registre todos os sintomas do seu ciclo durante 7 dias."
  ],
  "fr": [
   "Cycle conscient",
   "Note tous les symptômes de ton cycle pendant 7 jours."
  ],
  "de": [
   "Bewusster Zyklus",
   "Erfasse 7 Tage lang alle Symptome deines Zyklus."
  ]
 },
 "Ahorro Semanal": {
  "es": [
   "Ahorro semanal",
   "Ahorra una pequeña cantidad cada día por 7 días."
  ],
  "en": [
   "Weekly savings",
   "Save a small amount every day for 7 days."
  ],
  "pt": [
   "Poupança semanal",
   "Guarde um pouco de dinheiro todos os dias durante 7 dias."
  ],
  "fr": [
   "Épargne de la semaine",
   "Mets un peu d'argent de côté chaque jour pendant 7 jours."
  ],
  "de": [
   "Wochensparen",
   "Spar 7 Tage lang jeden Tag einen kleinen Betrag."
  ]
 },
 "Sin Pantallas": {
  "es": [
   "Sin pantallas",
   "Pasa 1 hora sin pantallas cada día por 5 días."
  ],
  "en": [
   "Screen-free",
   "Spend 1 hour without screens every day for 5 days."
  ],
  "pt": [
   "Sem telas",
   "Fique 1 hora sem telas todos os dias durante 5 dias."
  ],
  "fr": [
   "Sans écrans",
   "Passe 1 heure sans écran chaque jour pendant 5 jours."
  ],
  "de": [
   "Bildschirmfrei",
   "Verbring 5 Tage lang jeden Tag 1 Stunde ohne Bildschirm."
  ]
 },
 "Reto Comunitario": {
  "es": [
   "Reto comunitario",
   "Comparte 1 logro o reflexión en la comunidad."
  ],
  "en": [
   "Community challenge",
   "Share 1 win or reflection in the community."
  ],
  "pt": [
   "Desafio da comunidade",
   "Compartilhe 1 conquista ou reflexão na comunidade."
  ],
  "fr": [
   "Défi communautaire",
   "Partage 1 réussite ou réflexion dans la communauté."
  ],
  "de": [
   "Community-Challenge",
   "Teile 1 Erfolg oder Gedanken in der Community."
  ]
 }
};
function translateChallenge(ch: any, lang: string): any {
  if (!ch || typeof ch !== 'object') return ch;
  const out = { ...ch };
  for (const [nameKey, descKey] of [['name', 'description'], ['challenge_name', 'challenge_description'], ['title', 'description']]) {
    const v = CH_I18N[out[nameKey]]?.[lang];
    if (v) { out[nameKey] = v[0]; if (descKey in out) out[descKey] = v[1]; }
  }
  if (out.challenge && typeof out.challenge === 'object') out.challenge = translateChallenge(out.challenge, lang);
  return out;
}
const translateList = (arr: any, lang: string) => Array.isArray(arr) ? arr.map((c) => translateChallenge(c, lang)) : [];

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const token = authHeader.replace("Bearer ", "");
    const userClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const body = await req.json();
    const { action, challenge_id, enrollment_id, notes, lang = "es" } = body;

    const T: Record<string, Record<string, string>> = {
      es: {
        title: "🎯 Retos Semanales", join: "Unirse", checkin: "Check-in",
        daysLeft: "días restantes", completed: "Completado", xpEarned: "XP ganados",
        noActive: "No tienes retos activos. ¡Únete a uno!", progress: "Progreso",
        stats: "Tu estadísticas", activeCount: "Activos", completedCount: "Completados",
        streak: "Racha",
      },
      en: {
        title: "🎯 Weekly Challenges", join: "Join", checkin: "Check-in",
        daysLeft: "days left", completed: "Completed", xpEarned: "XP earned",
        noActive: "No active challenges. Join one!", progress: "Progress",
        stats: "Your stats", activeCount: "Active", completedCount: "Completed",
        streak: "Streak",
      },
      pt: {
        title: "🎯 Desafios Semanais", join: "Participar", checkin: "Check-in",
        daysLeft: "dias restantes", completed: "Concluído", xpEarned: "XP ganhos",
        noActive: "Você não tem desafios ativos. Participe de um!", progress: "Progresso",
        stats: "Suas estatísticas", activeCount: "Ativos", completedCount: "Concluídos",
        streak: "Sequência",
      },
      fr: {
        title: "🎯 Défis Hebdomadaires", join: "Rejoindre", checkin: "Check-in",
        daysLeft: "jours restants", completed: "Terminé", xpEarned: "XP gagnés",
        noActive: "Vous n'avez aucun défi actif. Rejoignez-en un !", progress: "Progression",
        stats: "Vos statistiques", activeCount: "Actifs", completedCount: "Terminés",
        streak: "Série",
      },
      de: {
        title: "🎯 Wöchentliche Herausforderungen", join: "Beitreten", checkin: "Check-in",
        daysLeft: "verbleibende Tage", completed: "Abgeschlossen", xpEarned: "XP verdient",
        noActive: "Du hast keine aktiven Herausforderungen. Tritt einer bei!", progress: "Fortschritt",
        stats: "Deine Statistik", activeCount: "Aktiv", completedCount: "Abgeschlossen",
        streak: "Serie",
      },
    };
    const t = (k: string) => (T[lang] || T.es)[k] || (T.es)[k] || k;

    if (action === "getWeeklyChallenges") {
      const { data, error } = await supabase.rpc("yayika_get_weekly_challenges", { p_user_id: user.id });
      if (error) throw error;

      const result = data?.[0] || {};

      return new Response(JSON.stringify({
        success: true,
        available: translateList(result.available, lang),
        active: translateList(result.active, lang),
        completed: translateList(result.completed, lang),
        stats: result.stats || {},
        translations: {
          title: t("title"), join: t("join"), checkin: t("checkin"),
          daysLeft: t("daysLeft"), completed: t("completed"), xpEarned: t("xpEarned"),
          noActive: t("noActive"), progress: t("progress"), stats: t("stats"),
          activeCount: t("activeCount"), completedCount: t("completedCount"), streak: t("streak"),
        }
      }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    if (action === "enroll") {
      if (!challenge_id) return new Response(JSON.stringify({ error: "challenge_id required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

      const { data, error } = await supabase.rpc("yayika_enroll_challenge", { p_user_id: user.id, p_challenge_id: challenge_id });
      if (error) throw error;

      return new Response(JSON.stringify(data), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    if (action === "checkin") {
      if (!enrollment_id) return new Response(JSON.stringify({ error: "enrollment_id required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

      const { data, error } = await supabase.rpc("yayika_checkin_challenge", { p_user_id: user.id, p_enrollment_id: enrollment_id, p_notes: notes || null });
      if (error) throw error;

      // Award XP if completed
      if (data?.completed && data?.xp_earned > 0) {
        await supabase.from("yayika_xp_events").insert({
          user_id: user.id,
          event_type: "challenge_complete",
          xp_amount: data.xp_earned,
          metadata: { enrollment_id }
        });
      }

      return new Response(JSON.stringify(data), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    return new Response(JSON.stringify({ error: "Invalid action" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
