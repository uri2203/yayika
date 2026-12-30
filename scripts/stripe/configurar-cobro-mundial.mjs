#!/usr/bin/env node
// ============================================================
// Yayika — configura Stripe para cobrar en todo el mundo.
//
// Revisa los 6 enlaces de pago de js/checkout.js y, con --aplicar, los deja así:
//   1. Precio con impuestos INCLUIDOS (tax_behavior=inclusive): lo que ve la
//      clienta en yayika.com es lo que paga; Stripe Tax saca de ahí el IVA de su
//      país. En la UE y el Reino Unido el precio al consumidor debe incluir el
//      impuesto, y así se evita que el total cambie en la caja.
//   2. El mismo precio en MXN, USD, BRL y EUR (currency_options), con las cifras
//      de js/i18n.js, para que Stripe cobre en la moneda que ve en la página.
//   3. Código fiscal del producto (curso en línea o suscripción a contenido) para
//      que Stripe Tax calcule bien.
//   4. En el enlace: impuesto automático y número fiscal opcional para empresas.
//
// Uso (desde la raíz del repo, con la llave secreta de Stripe):
//   STRIPE_SECRET_KEY=sk_live_... node scripts/stripe/configurar-cobro-mundial.mjs            # solo revisa
//   STRIPE_SECRET_KEY=sk_live_... node scripts/stripe/configurar-cobro-mundial.mjs --aplicar  # cambia
//
// Antes de --aplicar: activar Stripe Tax con tu domicilio fiscal como origen y
// dar de alta tus registros (ver el checklist). Sin registro en un país, Stripe
// cobra 0 de impuesto ahí. Si un precio ya tenía tax_behavior=exclusive, Stripe
// no deja cambiarlo: el script crea precio y enlace nuevos e imprime las URL
// nuevas para ponerlas en js/checkout.js e index.html.
// ============================================================
import fs from 'fs';

const KEY = process.env.STRIPE_SECRET_KEY || '';
const APPLY = process.argv.includes('--aplicar');
if (!/^(sk|rk)_(live|test)_/.test(KEY)) { console.error('Falta STRIPE_SECRET_KEY (sk_live_... o sk_test_...).'); process.exit(1); }

// --- precios por moneda: los de js/i18n.js (fuente única) ---
function loadI18n() {
  const src = fs.readFileSync('js/i18n.js', 'utf8');
  const el = { style: {}, setAttribute() {}, getAttribute() { return null; }, classList: { add() {}, remove() {} } };
  const doc = { documentElement: el, querySelector() { return null; }, querySelectorAll() { return []; }, addEventListener() {}, getElementById() { return null; }, readyState: 'loading', body: el, createElement() { return el; }, head: { appendChild() {} } };
  return new Function('window', 'localStorage', 'document', 'navigator', 'location', src.replace(/^let currentLang/m, 'var currentLang') + ';return I18N;')(
    { addEventListener() {} }, { getItem() { return null; }, setItem() {} }, doc, { language: 'es', languages: ['es'] }, { search: '' });
}
const I18N = loadI18n();
const CUR_LANG = { mxn: 'es', usd: 'en', brl: 'pt', eur: 'fr' };
const KEYS = {
  'ciclo-productiva': 'price_ciclo', 'dinero-sin-pena': 'price_dinero', 'mujer-que-negocia': 'price_mujer',
  semilla: 'price_semilla', guerrera: 'price_guerrera', diamante: 'price_diamante',
};
const TAX_CODE = {
  // Cursos en línea pregrabados (streaming) y membresía de contenido digital.
  'ciclo-productiva': 'txcd_20060158', 'dinero-sin-pena': 'txcd_20060158', 'mujer-que-negocia': 'txcd_20060158',
  semilla: 'txcd_10103000', guerrera: 'txcd_10103000', diamante: 'txcd_10103000',
};
function amounts(product) {
  const out = {};
  for (const [cur, lang] of Object.entries(CUR_LANG)) {
    const v = Number(String(I18N[lang][KEYS[product]]).replace(',', '.'));
    if (!Number.isFinite(v) || v <= 0) throw new Error(`Sin precio ${KEYS[product]} en ${lang}`);
    out[cur] = Math.round(v * 100);
  }
  return out;
}

// --- enlaces de js/checkout.js ---
const checkoutSrc = fs.readFileSync('js/checkout.js', 'utf8');
const LINKS = {};
for (const m of checkoutSrc.matchAll(/'([a-z-]+)':\s*'(https:\/\/buy\.stripe\.com\/[A-Za-z0-9]+)'/g)) LINKS[m[1]] = m[2];

async function stripe(path, { method = 'GET', form } = {}) {
  const body = form ? new URLSearchParams(form).toString() : undefined;
  const r = await fetch(`https://api.stripe.com/v1/${path}`, {
    method, body,
    headers: { Authorization: `Bearer ${KEY}`, ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}), 'Stripe-Version': '2025-03-31.basil' },
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`${method} ${path}: ${j.error?.message || r.status}`);
  return j;
}
async function allLinks() {
  const out = []; let after = null;
  for (;;) {
    const page = await stripe(`payment_links?limit=100${after ? `&starting_after=${after}` : ''}`);
    out.push(...page.data);
    if (!page.has_more) break;
    after = page.data[page.data.length - 1].id;
  }
  return out;
}
function fmt(c, cur) { return `${(c / 100).toFixed(2)} ${cur.toUpperCase()}`; }

const report = [];
const newUrls = {};
const links = await allLinks();
console.log(`${APPLY ? 'APLICANDO' : 'Solo revisión (agrega --aplicar para cambiar)'} — ${Object.keys(LINKS).length} enlaces en js/checkout.js, ${links.length} en Stripe\n`);

for (const [product, url] of Object.entries(LINKS)) {
  const link = links.find((l) => l.url === url);
  if (!link) { report.push(`✗ ${product}: el enlace ${url} no está en esta cuenta de Stripe`); continue; }
  const items = await stripe(`payment_links/${link.id}/line_items?expand[]=data.price.product&expand[]=data.price.currency_options`);
  const price = items.data[0]?.price;
  if (!price) { report.push(`✗ ${product}: el enlace no tiene precio`); continue; }
  const want = amounts(product);
  const base = price.currency;
  const lines = [`• ${product} (${link.id}, precio ${price.id})`];
  lines.push(`  cobra hoy ${fmt(price.unit_amount, base)}${price.recurring ? ' /' + price.recurring.interval : ''}; la página dice ${fmt(want[base] ?? NaN, base)}${want[base] === price.unit_amount ? ' ✓' : ' ✗ NO COINCIDE'}`);
  lines.push(`  impuesto: ${price.tax_behavior}; impuesto automático en el enlace: ${link.automatic_tax?.enabled ? 'sí' : 'no'}; código fiscal: ${price.product?.tax_code || 'ninguno'}`);
  const have = Object.keys(price.currency_options || {}).filter((c) => c !== base);
  lines.push(`  otras monedas: ${have.length ? have.join(', ') : 'ninguna'}`);
  report.push(lines.join('\n'));
  if (!APPLY) continue;

  // 1) producto: código fiscal y metadata para que el webhook sepa qué es
  const prod = price.product;
  const isPlan = ['semilla', 'guerrera', 'diamante'].includes(product);
  await stripe(`products/${prod.id}`, { method: 'POST', form: {
    tax_code: TAX_CODE[product],
    [isPlan ? 'metadata[plan]' : 'metadata[product_key]']: product,
  } });

  // 2) precio: incluido + monedas
  const opts = {};
  for (const [cur, cents] of Object.entries(want)) if (cur !== base) {
    opts[`currency_options[${cur}][unit_amount]`] = String(cents);
    opts[`currency_options[${cur}][tax_behavior]`] = 'inclusive';
  }
  let priceId = price.id;
  if (price.tax_behavior === 'unspecified' || price.tax_behavior === 'inclusive') {
    await stripe(`prices/${price.id}`, { method: 'POST', form: { tax_behavior: 'inclusive', ...opts } });
  } else {
    // exclusive: Stripe no deja cambiarlo; precio nuevo con el mismo monto base
    const form = { product: prod.id, currency: base, unit_amount: String(price.unit_amount), tax_behavior: 'inclusive', ...opts };
    if (price.recurring) { form['recurring[interval]'] = price.recurring.interval; form['recurring[interval_count]'] = String(price.recurring.interval_count || 1); }
    const np = await stripe('prices', { method: 'POST', form });
    priceId = np.id;
  }

  // 3) enlace: impuesto automático y número fiscal opcional
  const linkForm = { 'automatic_tax[enabled]': 'true', 'tax_id_collection[enabled]': 'true' };
  if (priceId === price.id) {
    await stripe(`payment_links/${link.id}`, { method: 'POST', form: linkForm });
  } else {
    const nl = await stripe('payment_links', { method: 'POST', form: {
      'line_items[0][price]': priceId, 'line_items[0][quantity]': '1', ...linkForm,
      'after_completion[type]': link.after_completion?.type || 'hosted_confirmation',
      ...(link.after_completion?.redirect?.url ? { 'after_completion[redirect][url]': link.after_completion.redirect.url } : {}),
      allow_promotion_codes: String(!!link.allow_promotion_codes),
    } });
    await stripe(`payment_links/${link.id}`, { method: 'POST', form: { active: 'false' } });
    newUrls[product] = nl.url;
  }
  report.push(`  → listo${newUrls[product] ? ` (enlace nuevo: ${newUrls[product]})` : ''}`);
}

console.log(report.join('\n'));
if (Object.keys(newUrls).length) {
  console.log('\nPon estas URL nuevas en js/checkout.js (STRIPE_LINKS) y en los enlaces del pie de index.html:');
  for (const [k, v] of Object.entries(newUrls)) console.log(`  '${k}': '${v}',`);
}
console.log(`
Ajustes de la cuenta que el script no toca (Dashboard de Stripe):
  • Tax > Settings: domicilio de origen (México) y comportamiento por defecto "incluido".
  • Tax > Registrations: agrega cada registro que ya tengas (UE OSS, Reino Unido, etc.).
  • Settings > Payments > Adaptive Pricing: actívalo para que las demás monedas vean su moneda local.
  • Billing > Subscriptions and emails: "Upcoming renewal events" a 7 días (dispara el aviso de renovación).
  • Webhooks: suscribe el endpoint de stripe-webhook también a invoice.upcoming.
  • Radar (opcional): bloquear tarjetas de países donde aún no estás dado de alta y la ley pide registro desde la primera venta.`);
