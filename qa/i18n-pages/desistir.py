#!/usr/bin/env python3
"""Genera desistir.html y sus versiones -en/-pt/-fr/-de (botón de desistimiento).

UE: Directiva 2023/2673 (función de desistimiento en línea, desde 19-jun-2026).
Argentina: Res. 424/2020 (botón de arrepentimiento). Correr y luego
qa/i18n-pages/link_pages.py desistir.html para hreflang y selector de idioma.
"""
import html, json, os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FN = "https://odbhxiymteppgaqqdsoy.supabase.co/functions/v1/withdrawal-request"
L = {
 "es": dict(locale="es_MX", title="Desistir de una compra | Yayika", h1="Desistir de una compra", tag="Botón de arrepentimiento",
   desc="Desiste de tu compra o membresía de Yayika en línea, sin dar razones. Recibes un acuse por correo con fecha y hora.",
   intro="Si compraste en los últimos 14 días (10 días en Argentina), puedes desistir sin dar razones y te devolvemos lo que pagaste. Fuera de ese plazo, revisa la garantía en la <a href=\"/politica-pagos.html\">Política de Pagos y Reembolsos</a>. No necesitas iniciar sesión.",
   name="Nombre completo", email="Correo con el que compraste", product="Producto o plan", order="Número de pedido o recibo (opcional)", date="Fecha de compra (opcional)",
   products=["Membresía Semilla","Membresía Guerrera","Membresía Diamante","Ciclo Productiva","Dinero Sin Pena","La Mujer Que Negocia","Otro producto"],
   step1="Desistir del contrato", review="Revisa tus datos. Al confirmar, declaras que desistes del contrato de compra de:", confirm="Confirmar desistimiento", back="Corregir",
   nomail="Listo. Guardamos tu desistimiento con el folio {ref}, pero no pudimos mandarte el acuse por correo. Guarda este folio como comprobante; también puedes escribirnos a hola@yayika.com.", ok="Listo. Recibimos tu desistimiento con el folio {ref}. Te mandamos el acuse a tu correo.", okmail="Si no lo ves en unos minutos, revisa tu carpeta de spam.",
   err="No pudimos registrar tu solicitud. Escríbenos a hola@yayika.com con estos datos y la atendemos igual.", req="Completa nombre, correo y producto.", sending="Enviando…"),
 "en": dict(locale="en_US", title="Withdraw from a purchase | Yayika", h1="Withdraw from a purchase", tag="Withdrawal button",
   desc="Withdraw from your Yayika purchase or membership online, without giving a reason. You get a receipt by email with date and time.",
   intro="If you bought in the last 14 days (10 days in Argentina), you can withdraw without giving a reason and we refund what you paid. After that, check the guarantee in the <a href=\"/politica-pagos.html\">Payments and Refunds Policy</a>. You don't need to sign in.",
   name="Full name", email="Email you used to buy", product="Product or plan", order="Order or receipt number (optional)", date="Purchase date (optional)",
   products=["Semilla membership","Guerrera membership","Diamante membership","Ciclo Productiva","Dinero Sin Pena","La Mujer Que Negocia","Other product"],
   step1="Withdraw from contract", review="Check your details. By confirming, you declare that you withdraw from the purchase contract for:", confirm="Confirm withdrawal", back="Edit",
   nomail="Done. We saved your withdrawal with reference {ref}, but we could not email you the receipt. Keep this reference as proof; you can also write to hola@yayika.com.", ok="Done. We received your withdrawal with reference {ref}. We sent the receipt to your email.", okmail="If you don't see it in a few minutes, check your spam folder.",
   err="We couldn't register your request. Write to hola@yayika.com with these details and we'll handle it the same way.", req="Fill in name, email and product.", sending="Sending…"),
 "pt": dict(locale="pt_BR", title="Desistir de uma compra | Yayika", h1="Desistir de uma compra", tag="Botão de arrependimento",
   desc="Desista da sua compra ou assinatura da Yayika on-line, sem dar motivos. Você recebe um comprovante por e-mail com data e hora.",
   intro="Se você comprou nos últimos 14 dias (no Brasil a lei dá 7; aqui você tem 14), pode desistir sem dar motivos e devolvemos o que você pagou. Depois disso, veja a garantia na <a href=\"/politica-pagos.html\">Política de Pagamentos e Reembolsos</a>. Não precisa entrar na sua conta.",
   name="Nome completo", email="E-mail usado na compra", product="Produto ou plano", order="Número do pedido ou recibo (opcional)", date="Data da compra (opcional)",
   products=["Assinatura Semilla","Assinatura Guerrera","Assinatura Diamante","Ciclo Productiva","Dinero Sin Pena","La Mujer Que Negocia","Outro produto"],
   step1="Desistir do contrato", review="Confira seus dados. Ao confirmar, você declara que desiste do contrato de compra de:", confirm="Confirmar desistência", back="Corrigir",
   nomail="Pronto. Registramos sua desistência com o protocolo {ref}, mas não conseguimos enviar o comprovante por e-mail. Guarde este protocolo como comprovante; você também pode escrever para hola@yayika.com.", ok="Pronto. Recebemos sua desistência com o protocolo {ref}. Enviamos o comprovante para o seu e-mail.", okmail="Se não aparecer em alguns minutos, confira a pasta de spam.",
   err="Não conseguimos registrar seu pedido. Escreva para hola@yayika.com com estes dados e atendemos do mesmo jeito.", req="Preencha nome, e-mail e produto.", sending="Enviando…"),
 "fr": dict(locale="fr_FR", title="Se rétracter d'un achat | Yayika", h1="Se rétracter d'un achat", tag="Bouton de rétractation",
   desc="Rétracte-toi de ton achat ou abonnement Yayika en ligne, sans donner de motif. Tu reçois un accusé par e-mail avec la date et l'heure.",
   intro="Si tu as acheté au cours des 14 derniers jours, tu peux te rétracter sans donner de motif et nous te remboursons ce que tu as payé. Au-delà, consulte la garantie dans la <a href=\"/politica-pagos.html\">Politique de paiement et de remboursement</a>. Pas besoin de te connecter.",
   name="Nom complet", email="E-mail utilisé pour l'achat", product="Produit ou abonnement", order="Numéro de commande ou de reçu (facultatif)", date="Date d'achat (facultatif)",
   products=["Abonnement Semilla","Abonnement Guerrera","Abonnement Diamante","Ciclo Productiva","Dinero Sin Pena","La Mujer Que Negocia","Autre produit"],
   step1="Se rétracter du contrat", review="Vérifie tes informations. En confirmant, tu déclares te rétracter du contrat d'achat de :", confirm="Confirmer la rétractation", back="Corriger",
   nomail="C'est fait. Nous avons enregistré ta rétractation sous la référence {ref}, mais nous n'avons pas pu t'envoyer l'accusé par e-mail. Garde cette référence comme preuve ; tu peux aussi écrire à hola@yayika.com.", ok="C'est fait. Nous avons reçu ta rétractation sous la référence {ref}. Nous t'avons envoyé l'accusé par e-mail.", okmail="Si tu ne le vois pas dans quelques minutes, regarde tes spams.",
   err="Nous n'avons pas pu enregistrer ta demande. Écris à hola@yayika.com avec ces informations et nous la traiterons de la même façon.", req="Remplis le nom, l'e-mail et le produit.", sending="Envoi…"),
 "de": dict(locale="de_DE", title="Von einem Kauf zurücktreten | Yayika", h1="Vertrag widerrufen", tag="Widerrufsbutton",
   desc="Widerrufe deinen Yayika-Kauf oder deine Mitgliedschaft online, ohne Angabe von Gründen. Du bekommst eine Eingangsbestätigung mit Datum und Uhrzeit per E-Mail.",
   intro="Wenn du in den letzten 14 Tagen gekauft hast, kannst du ohne Angabe von Gründen widerrufen und wir erstatten dir den Betrag. Danach gilt die Garantie aus der <a href=\"/politica-pagos.html\">Zahlungs- und Erstattungsrichtlinie</a>. Du musst dich nicht anmelden.",
   name="Vollständiger Name", email="E-Mail, mit der du gekauft hast", product="Produkt oder Tarif", order="Bestell- oder Belegnummer (optional)", date="Kaufdatum (optional)",
   products=["Mitgliedschaft Semilla","Mitgliedschaft Guerrera","Mitgliedschaft Diamante","Ciclo Productiva","Dinero Sin Pena","La Mujer Que Negocia","Anderes Produkt"],
   step1="Vertrag hier widerrufen", review="Prüfe deine Angaben. Mit der Bestätigung erklärst du den Widerruf des Kaufvertrags über:", confirm="Widerruf bestätigen", back="Korrigieren",
   nomail="Erledigt. Wir haben deinen Widerruf mit der Vorgangsnummer {ref} gespeichert, konnten dir die Bestätigung aber nicht per E-Mail schicken. Bewahre diese Nummer als Nachweis auf; du kannst auch an hola@yayika.com schreiben.", ok="Erledigt. Wir haben deinen Widerruf mit der Vorgangsnummer {ref} erhalten. Die Bestätigung ist per E-Mail unterwegs.", okmail="Falls du sie in ein paar Minuten nicht siehst, schau im Spam-Ordner nach.",
   err="Wir konnten deine Anfrage nicht speichern. Schreib an hola@yayika.com mit diesen Angaben, dann bearbeiten wir sie genauso.", req="Bitte Name, E-Mail und Produkt ausfüllen.", sending="Wird gesendet…"),
}
CSP = ("default-src 'self' 'unsafe-inline' https://*.supabase.co https://fonts.googleapis.com https://fonts.gstatic.com; "
       "connect-src 'self' https://*.supabase.co https://plausible.io; img-src 'self' data:; font-src 'self' https://fonts.gstatic.com; "
       "script-src 'self' 'unsafe-inline' https://plausible.io;")
ANON = None
for line in open(os.path.join(ROOT, "js/app.js"), encoding="utf8"):
    if line.startswith("const SUPABASE_ANON_KEY"):
        ANON = line.split("'")[1]; break

def page(lang, t):
    e = lambda s: html.escape(s, quote=True)
    stem = "desistir" + ("" if lang == "es" else "-" + lang)
    opts = "".join(f'<option value="{e(p)}">{e(p)}</option>' for p in t["products"])
    js = json.dumps({k: t[k] for k in ("ok", "okmail", "nomail", "err", "req", "sending", "review")}, ensure_ascii=False)
    return f'''<!DOCTYPE html>
<html lang="{"pt-BR" if lang == "pt" else lang}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{e(t["title"])}</title>
<meta http-equiv="Content-Security-Policy" content="{CSP}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta name="description" content="{e(t["desc"])}">
<meta name="robots" content="index, follow">
<link rel="canonical" href="https://yayika.com/{stem}.html">
<meta property="og:title" content="{e(t["title"])}">
<meta property="og:description" content="{e(t["desc"])}">
<meta property="og:url" content="https://yayika.com/{stem}.html">
<meta property="og:locale" content="{t["locale"]}">
<meta property="og:type" content="website">
<meta name="theme-color" content="#4E3470">
<link rel="icon" href="/favicon.ico" type="image/x-icon">
<style>
*{{box-sizing:border-box}}body{{margin:0;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;background:#FAF7F2;color:#1E1528;line-height:1.6}}
nav{{padding:14px 5vw;background:#fff;border-bottom:1px solid rgba(123,94,167,.12)}}nav a{{color:#4E3470;font-weight:700;font-size:22px;text-decoration:none}}
main{{max-width:640px;margin:0 auto;padding:28px 20px 60px}}.tag{{display:inline-block;background:#F0EBF8;color:#4E3470;font-size:12px;padding:4px 12px;border-radius:99px}}
h1{{font-size:30px;margin:10px 0 8px}}label{{display:block;font-size:14px;font-weight:600;margin:14px 0 4px}}
input,select{{width:100%;padding:11px 12px;border:1px solid rgba(123,94,167,.35);border-radius:10px;font-size:15px;background:#fff;color:inherit}}
button{{padding:12px 24px;border-radius:99px;border:none;font-size:15px;cursor:pointer;margin-top:18px}}
.primary{{background:#4E3470;color:#fff}}.ghost{{background:transparent;border:1.5px solid #4E3470;color:#4E3470;margin-left:8px}}
.box{{background:#fff;border:1px solid rgba(123,94,167,.15);border-radius:14px;padding:18px;margin-top:18px}}.msg{{margin-top:16px;font-size:15px}}
a{{color:#4E3470}}
</style>
</head>
<body>
<nav><a href="/">Yayika</a></nav>
<main>
<span class="tag">{e(t["tag"])}</span>
<h1>{e(t["h1"])}</h1>
<p>{t["intro"]}</p>
<form id="wdForm" class="box" novalidate>
<label for="wdName">{e(t["name"])}</label><input id="wdName" autocomplete="name" maxlength="120" required>
<label for="wdEmail">{e(t["email"])}</label><input id="wdEmail" type="email" autocomplete="email" maxlength="200" required>
<label for="wdProduct">{e(t["product"])}</label><select id="wdProduct" required><option value=""></option>{opts}</select>
<label for="wdOrder">{e(t["order"])}</label><input id="wdOrder" maxlength="120">
<label for="wdDate">{e(t["date"])}</label><input id="wdDate" type="date">
<button type="submit" class="primary" id="wdStep1">{e(t["step1"])}</button>
</form>
<div id="wdReview" class="box" hidden>
<p id="wdReviewText"></p>
<button type="button" class="primary" id="wdConfirm">{e(t["confirm"])}</button><button type="button" class="ghost" id="wdBack">{e(t["back"])}</button>
</div>
<p id="wdMsg" class="msg" role="status" aria-live="polite"></p>
</main>
<script>
(function(){{
  var T = {js};
  var FN = "{FN}", ANON = "{ANON}", LANG = "{lang}";
  var f = document.getElementById('wdForm'), rv = document.getElementById('wdReview'), msg = document.getElementById('wdMsg');
  function val(id){{ return document.getElementById(id).value.trim(); }}
  function country(){{ try {{ var l = (navigator.languages && navigator.languages[0]) || navigator.language || ''; var m = /-([A-Za-z]{{2}})$/.exec(l); return m ? m[1].toUpperCase() : ''; }} catch(e) {{ return ''; }} }}
  f.addEventListener('submit', function(ev){{
    ev.preventDefault(); msg.textContent = '';
    if (!val('wdName') || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(val('wdEmail')) || !val('wdProduct')) {{ msg.textContent = T.req; return; }}
    document.getElementById('wdReviewText').textContent = T.review + ' ' + val('wdProduct') + ' — ' + val('wdName') + ' <' + val('wdEmail') + '>';
    f.hidden = true; rv.hidden = false; document.getElementById('wdConfirm').focus();
  }});
  document.getElementById('wdBack').addEventListener('click', function(){{ rv.hidden = true; f.hidden = false; }});
  document.getElementById('wdConfirm').addEventListener('click', function(){{
    var b = this; b.disabled = true; msg.textContent = T.sending;
    fetch(FN, {{ method: 'POST', headers: {{ 'Content-Type': 'application/json', 'apikey': ANON }},
      body: JSON.stringify({{ name: val('wdName'), email: val('wdEmail'), product: val('wdProduct'), order: val('wdOrder'), purchase_date: val('wdDate'), lang: LANG, country: country(), confirmed: true }}) }})
    .then(function(r){{ return r.json().then(function(j){{ return {{ ok: r.ok, j: j }}; }}); }})
    .then(function(x){{ if (!x.ok || !x.j.ref) throw new Error('fail'); rv.hidden = true; msg.textContent = x.j.receipt_sent === false ? T.nomail.replace('{{ref}}', x.j.ref) : T.ok.replace('{{ref}}', x.j.ref) + ' ' + T.okmail; }})
    .catch(function(){{ b.disabled = false; msg.textContent = T.err; }});
  }});
}})();
</script>
</body>
</html>
'''

for lang, t in L.items():
    name = "desistir.html" if lang == "es" else f"desistir-{lang}.html"
    open(os.path.join(ROOT, name), "w", encoding="utf8").write(page(lang, t))
    print("escrito", name)
