// Pruebas del webhook de Stripe con Stripe y Supabase simulados en memoria.
// Uso: node qa/stripe-webhook/run.mjs   (necesita typescript: global o TYPESCRIPT_PATH)
import fs from 'fs';
import crypto from 'crypto';
import { createRequire } from 'module';
import { makeDb } from './fake-supabase.mjs';
const require = createRequire(import.meta.url);
let ts; try { ts = require('typescript'); } catch { ts = require(process.env.TYPESCRIPT_PATH || '/opt/node-tools/node_modules/typescript/lib/typescript.js'); }
const SRC = process.argv[2] || new URL('../../supabase/functions/stripe-webhook/index.ts', import.meta.url);
const src = fs.readFileSync(SRC, 'utf8')
  .replace(/^import \{ serve \}.*$/m, 'const serve = globalThis.__serve;')
  .replace(/^import \{ createClient \}.*$/m, 'const createClient = globalThis.__createClient;');
const js = ts.transpileModule(src, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
const GEN = new URL('./webhook.gen.mjs', import.meta.url);
fs.writeFileSync(GEN, js);

const SECRET = 'whsec_test';
let handler;
globalThis.__serve = h => { handler = h; };
let db;
globalThis.__createClient = () => db();
globalThis.Deno = { env: { get: k => ({ SUPABASE_URL: 'https://sb.test', SUPABASE_SERVICE_ROLE_KEY: 'svc', STRIPE_WEBHOOK_SECRET: SECRET, STRIPE_SECRET_KEY: 'rk_live_expired', SERVICE_ROLE_KEY: 'sk_test_good' })[k] } };
const stripe = {}; const emails = []; const stripeCalls = [];
globalThis.fetch = async (url, opts = {}) => {
  url = String(url);
  if (url.startsWith('https://api.stripe.com/v1/')) {
    stripeCalls.push({ url, auth: opts.headers?.Authorization });
    const path = url.slice('https://api.stripe.com/v1/'.length).split('?')[0];
    const body = stripe[path];
    return { ok: !!body, status: body ? 200 : 404, json: async () => body, text: async () => '' };
  }
  if (url.includes('/functions/v1/send-email')) { emails.push(JSON.parse(opts.body)); return { ok: true, text: async () => '' }; }
  throw new Error('unexpected fetch ' + url);
};
await import(GEN.href);

function signed(evt, { extraBadSig = false, secret = SECRET } = {}) {
  const body = JSON.stringify(evt); const t = Math.floor(Date.now() / 1000);
  const sig = crypto.createHmac('sha256', secret).update(`${t}.${body}`).digest('hex');
  const header = `t=${t},${extraBadSig ? 'v1=' + 'a'.repeat(64) + ',' : ''}v1=${sig}`;
  return new Request('https://x/stripe-webhook', { method: 'POST', body, headers: { 'stripe-signature': header } });
}
let pass = 0, failc = 0;
function ok(cond, msg) { if (cond) { pass++; console.log('  ok  ', msg); } else { failc++; console.log('  FAIL', msg); } }
const UID = '11111111-1111-4111-8111-111111111111';
const now = Math.floor(Date.now() / 1000);

// ---- 1. subscription checkout, new API shape (period on items), plan from price
db = makeDb({ yayika_profiles: [{ id: UID, email: 'Ana@Mail.com' }] });
stripe['subscriptions/sub_1'] = { id: 'sub_1', status: 'active', items: { data: [{ current_period_start: now, current_period_end: now + 30 * 86400, price: { id: 'price_g' } }] } };
stripe['prices/price_g'] = { product: { name: 'Membresía Guerrera', metadata: {} } };
let r = await handler(signed({ id: 'evt_1', type: 'checkout.session.completed', data: { object: { id: 'cs_1', mode: 'subscription', payment_status: 'paid', subscription: 'sub_1', customer: 'cus_1', client_reference_id: UID, amount_total: 19900, currency: 'mxn', customer_details: { email: 'ana@mail.com' }, metadata: {} } } }));
let sb = db()._tables;
ok(r.status === 200, '1 checkout suscripción responde 200');
ok(sb.yayika_subscriptions.length === 1 && sb.yayika_subscriptions[0].plan === 'guerrera', '1 plan guerrera por precio de Stripe');
ok(sb.yayika_subscriptions[0].current_period_end === new Date((now + 30 * 86400) * 1000).toISOString(), '1 fin de periodo real tomado de items');
ok(stripeCalls.every(c => c.auth === 'Bearer sk_test_good'), '1 usa la llave sk_ válida, nunca la rk vencida');
ok(emails.some(e => e.type === 'subscription'), '1 manda correo de suscripción');

// ---- 2. plan fallback by amount in MXN (no price info)
db = makeDb({ yayika_profiles: [{ id: UID, email: 'ana@mail.com' }] });
r = await handler(signed({ id: 'evt_2', type: 'checkout.session.completed', data: { object: { id: 'cs_2', mode: 'subscription', payment_status: 'paid', subscription: 'sub_x', customer: 'cus_2', amount_total: 9900, currency: 'mxn', customer_details: { email: 'ANA@mail.com' }, metadata: {} } } }));
sb = db()._tables;
ok(sb.yayika_subscriptions[0]?.plan === 'semilla', '2 $99 MXN cae en Semilla (antes caía en Diamante)');
ok(sb.yayika_subscriptions[0]?.user_id === UID, '2 encuentra usuaria por correo sin importar mayúsculas');

// ---- 3. OXXO: unpaid completed grants nothing; async succeeded grants + product key from line items
db = makeDb({ yayika_profiles: [{ id: UID, email: 'ana@mail.com' }], yayika_products: [] });
stripe['checkout/sessions/cs_3/line_items'] = { data: [{ description: 'Dinero Sin Pena', price: { product: { name: 'Dinero Sin Pena — Guía', metadata: {} } } }] };
const oxxo = { id: 'cs_3', mode: 'payment', payment_status: 'unpaid', client_reference_id: UID, amount_total: 29900, currency: 'mxn', payment_intent: 'pi_3', customer_details: { email: 'ana@mail.com' }, metadata: {} };
r = await handler(signed({ id: 'evt_3a', type: 'checkout.session.completed', data: { object: oxxo } }));
sb = db()._tables;
ok(r.status === 200 && (sb.yayika_purchases ?? []).length === 0, '3 OXXO sin pagar no da acceso');
emails.length = 0;
r = await handler(signed({ id: 'evt_3b', type: 'checkout.session.async_payment_succeeded', data: { object: { ...oxxo, payment_status: 'paid' } } }));
sb = db()._tables;
ok(sb.yayika_purchases.length === 1 && sb.yayika_purchases[0].product === 'dinero-sin-pena', '3 al pagar en OXXO se registra la compra con su producto');
ok(emails.some(e => e.type === 'purchase'), '3 manda correo de compra suelta');

// ---- 4. failure releases the idempotency claim so Stripe's retry works
db = makeDb({ yayika_profiles: [{ id: UID, email: 'ana@mail.com' }] });
db()._fail.yayika_subscriptions = { insert: { n: 1 } };
const evt4 = { id: 'evt_4', type: 'checkout.session.completed', data: { object: { id: 'cs_4', mode: 'subscription', payment_status: 'paid', subscription: 'sub_1', customer: 'cus_1', client_reference_id: UID, amount_total: 19900, currency: 'mxn', customer_details: { email: 'ana@mail.com' }, metadata: { plan: 'guerrera' } } } };
r = await handler(signed(evt4));
ok(r.status === 500, '4 si falla guardar, responde 500 para que Stripe reintente');
ok((db()._tables.yayika_processed_events ?? []).length === 0, '4 libera el registro del evento');
r = await handler(signed(evt4));
ok(r.status === 200 && db()._tables.yayika_subscriptions.length === 1, '4 el reintento sí se procesa');
r = await handler(signed(evt4));
const dupBody = await r.json();
ok(dupBody.duplicate === true, '4 un tercer envío ya es duplicado');

// ---- 5. subscription.updated without top-level period (new API) doesn't crash; trialing kept
db = makeDb({ yayika_subscriptions: [{ id: 's1', user_id: UID, stripe_subscription_id: 'sub_5', status: 'active' }] });
r = await handler(signed({ id: 'evt_5', type: 'customer.subscription.updated', data: { object: { id: 'sub_5', status: 'trialing', items: { data: [{ current_period_end: now + 7 * 86400 }] } } } }));
sb = db()._tables;
ok(r.status === 200, '5 no truena sin current_period_end arriba');
ok(sb.yayika_subscriptions[0].status === 'trialing', '5 en prueba ya no se marca como cancelada');

// ---- 6. invoice.paid extends the period (renewal)
db = makeDb({ yayika_subscriptions: [{ id: 's6', user_id: UID, stripe_subscription_id: 'sub_6', stripe_customer_id: 'cus_6', status: 'active', current_period_end: '2026-01-01T00:00:00.000Z' }] });
const newEnd = now + 60 * 86400;
r = await handler(signed({ id: 'evt_6', type: 'invoice.paid', data: { object: { id: 'in_6', customer: 'cus_6', amount_paid: 9900, parent: { subscription_details: { subscription: 'sub_6' } }, lines: { data: [{ period: { end: newEnd } }] } } } }));
ok(db()._tables.yayika_subscriptions[0].current_period_end === new Date(newEnd * 1000).toISOString(), '6 la renovación extiende el periodo pagado');

// ---- 7. refund marks purchase refunded
db = makeDb({ yayika_purchases: [{ id: 'p7', user_id: UID, payment_intent_id: 'pi_7', status: 'completed', product_id: 'prod7' }], yayika_user_purchases: [{ id: 'up7', user_id: UID, product_id: 'prod7', status: 'completed' }] });
r = await handler(signed({ id: 'evt_7', type: 'charge.refunded', data: { object: { payment_intent: 'pi_7', refunded: true, amount: 29900, amount_refunded: 29900 } } }));
sb = db()._tables;
ok(sb.yayika_purchases[0].status === 'refunded' && sb.yayika_user_purchases[0].status === 'refunded', '7 el reembolso quita el acceso a la compra');

// ---- 8. signatures
db = makeDb({});
r = await handler(signed({ id: 'evt_8', type: 'ping', data: { object: {} } }, { extraBadSig: true }));
ok(r.status === 200, '8 acepta cuando una de varias firmas v1 coincide');
r = await handler(signed({ id: 'evt_9', type: 'ping', data: { object: {} } }, { secret: 'otro' }));
ok(r.status === 400, '8 rechaza firma inválida');

// ---- 9. unmatched buyer is kept, not lost
db = makeDb({ yayika_profiles: [] });
r = await handler(signed({ id: 'evt_10', type: 'checkout.session.completed', data: { object: { id: 'cs_10', mode: 'subscription', payment_status: 'paid', subscription: 'sub_1', customer: 'cus_10', amount_total: 34900, currency: 'mxn', customer_details: { email: 'nueva@mail.com' }, metadata: {} } } }));
sb = db()._tables;
ok(r.status === 200 && sb.yayika_subscriptions.length === 1 && sb.yayika_subscriptions[0].user_id === null, '9 compra sin cuenta se guarda para ligarla, no se pierde');

// ---- 10. invoice.upcoming manda el aviso de renovación en la moneda de la factura
db = makeDb({ yayika_subscriptions: [{ id: 's10', user_id: UID, email: 'ana@mail.com', plan: 'guerrera', stripe_subscription_id: 'sub_10', stripe_customer_id: 'cus_10b', status: 'active' }] });
emails.length = 0;
r = await handler(signed({ id: 'evt_11', type: 'invoice.upcoming', data: { object: { customer: 'cus_10b', amount_due: 1800, currency: 'eur', next_payment_attempt: now + 7 * 86400, parent: { subscription_details: { subscription: 'sub_10' } } } } }));
const rr = emails.find(e => e.type === 'renewal_reminder');
ok(r.status === 200 && rr && rr.to === 'ana@mail.com' && rr.plan === 'guerrera' && /18/.test(rr.amount) && /EUR/.test(rr.amount) && rr.renewal_date, '10 aviso de renovación con fecha, monto y moneda');
db = makeDb({ yayika_subscriptions: [{ id: 's11', user_id: UID, email: 'ana@mail.com', plan: 'guerrera', stripe_subscription_id: 'sub_11', status: 'canceled' }] });
emails.length = 0;
r = await handler(signed({ id: 'evt_12', type: 'invoice.upcoming', data: { object: { customer: 'cus_11', amount_due: 1800, currency: 'eur', parent: { subscription_details: { subscription: 'sub_11' } } } } }));
ok(!emails.some(e => e.type === 'renewal_reminder'), '10 no avisa renovación de una membresía cancelada');


console.log(`\n${pass} ok, ${failc} fallan`);
process.exit(failc ? 1 : 0);
