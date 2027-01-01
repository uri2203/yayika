// ============================================================
// Yayika — withdrawal-request (botón de desistimiento / arrepentimiento)
//
// La página desistir.html manda aquí la declaración de desistimiento:
// - UE (Directiva 2023/2673, función de desistimiento en línea desde el
//   19-jun-2026): la consumidora declara que desiste y recibe sin demora un
//   acuse en soporte duradero con el contenido, la fecha y la hora.
// - Argentina (Res. 424/2020, "botón de arrepentimiento") y México (Profeco):
//   mismo flujo, sin pedir que inicie sesión.
// Guarda la solicitud en yayika_withdrawals (migración 024 de yayika-app),
// manda el acuse a la usuaria y un aviso a soporte. El reembolso lo procesa
// soporte (o request-refund si la usuaria tiene sesión) dentro de 14 días.
//
// Deploy: supabase functions deploy withdrawal-request --no-verify-jwt
// (es pública: una persona sin cuenta también puede desistir).
// ============================================================

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const SUPPORT_INBOX = Deno.env.get("SUPPORT_INBOX") || "hola@yayika.com";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type, authorization, apikey, x-client-info",
};

const LANGS = ["es", "en", "pt", "fr", "de"];
const hits = new Map<string, number[]>();
function allow(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
  if (arr.length >= max) { hits.set(key, arr); return false; }
  arr.push(now); hits.set(key, arr); return true;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

function clean(v: unknown, max: number): string {
  return String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
}

async function rest(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: SERVICE_ROLE_KEY, Authorization: `Bearer ${SERVICE_ROLE_KEY}`, "Content-Type": "application/json", ...(init.headers || {}) },
  });
}

async function sendEmail(payload: Record<string, unknown>): Promise<boolean> {
  try {
    const r = await fetch(`${SUPABASE_URL}/functions/v1/send-email`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${SERVICE_ROLE_KEY}` },
      body: JSON.stringify(payload),
    });
    if (!r.ok) console.error("send-email", payload.type, r.status, await r.text());
    return r.ok;
  } catch (e) {
    console.error("send-email error", e);
    return false;
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) return json({ error: "Server not configured" }, 500);

  const ip = (req.headers.get("x-forwarded-for") || req.headers.get("cf-connecting-ip") || "unknown").split(",")[0].trim();
  if (!allow(`wd:${ip}`, 5, 60 * 60 * 1000)) return json({ error: "Too many requests" }, 429);

  let body: any;
  try { body = await req.json(); } catch { return json({ error: "Invalid JSON" }, 400); }

  const name = clean(body.name, 120);
  const email = clean(body.email, 200).toLowerCase();
  const product = clean(body.product, 160);
  const order = clean(body.order, 120);
  const purchaseDate = clean(body.purchase_date, 10);
  const country = clean(body.country, 2).toUpperCase();
  const lang = LANGS.includes(String(body.lang)) ? String(body.lang) : "es";
  const confirmed = body.confirmed === true;

  if (!confirmed) return json({ error: "confirmation_required" }, 400);
  if (!name || !product) return json({ error: "missing_fields" }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "invalid_email" }, 400);
  if (purchaseDate && !/^\d{4}-\d{2}-\d{2}$/.test(purchaseDate)) return json({ error: "invalid_date" }, 400);
  if (!allow(`wd-email:${email}`, 3, 24 * 60 * 60 * 1000)) return json({ error: "Too many requests" }, 429);

  const now = new Date();
  const ref = `DES-${now.toISOString().slice(0, 10).replace(/-/g, "")}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;

  // Si el correo es de una cuenta, se liga la solicitud a ella.
  let userId: string | null = null;
  try {
    // Primero en las cuentas (función de la migración 024, solo para el servicio)...
    const r = await rest("rpc/yayika_user_id_by_email", { method: "POST", body: JSON.stringify({ p_email: email }) });
    if (r.ok) { const id = await r.json(); if (typeof id === "string" && id) userId = id; }
  } catch (_) { /* sigue con el perfil */ }
  if (!userId) {
    try {
      // ...y si no, en el perfil.
      const r = await rest(`yayika_profiles?select=id&email=eq.${encodeURIComponent(email)}&limit=1`);
      if (r.ok) { const rows = await r.json(); userId = rows?.[0]?.id ?? null; }
    } catch (_) { /* sin cuenta: se guarda igual */ }
  }

  let stored = false;
  try {
    const r = await rest("yayika_withdrawals", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        ref, user_id: userId, name, email, product, order_ref: order || null,
        purchase_date: purchaseDate || null, country: country || null, lang,
        status: "received", received_at: now.toISOString(),
      }),
    });
    stored = r.ok;
    if (!r.ok) console.error("yayika_withdrawals insert", r.status, await r.text());
  } catch (e) {
    console.error("yayika_withdrawals insert error", e);
  }

  // Acuse para la usuaria (obligatorio) y aviso a soporte para el reembolso.
  const receiptSent = await sendEmail({ type: "withdrawal_receipt", to: email, name, product, order, ref, received_at: now.toISOString(), lang });
  await sendEmail({
    type: "support", to: SUPPORT_INBOX, name, user_email: email,
    subject: `Desistimiento ${ref}`,
    message: `Folio: ${ref}\nProducto: ${product}\nPedido: ${order || "-"}\nFecha de compra: ${purchaseDate || "-"}\nPaís: ${country || "-"}\nIdioma: ${lang}\nCuenta: ${userId || "sin cuenta"}\nRecibido: ${now.toISOString()}\nGuardado en base: ${stored ? "sí" : "NO (revisar migración 024)"}\n\nReembolsar con el mismo medio de pago a más tardar 14 días después de la fecha de recepción.`,
  });

  if (!receiptSent && !stored) return json({ error: "Could not register the request. Please write to " + SUPPORT_INBOX }, 502);
  return json({ ok: true, ref, receipt_sent: receiptSent });
});
