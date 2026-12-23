// ============================================================
// Yayika — Stripe Customer Portal session
// Lets a member update her card, see invoices and CANCEL her membership
// herself, as the Terms and the payment policy promise ("puedes cancelar en
// cualquier momento desde tu portal").
//
// Deploy: Supabase Dashboard -> Edge Functions -> billing-portal
// Requires: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY,
//           STRIPE_SECRET_KEY (sk_ or rk_ with billing_portal write).
// Stripe Dashboard: Settings -> Billing -> Customer portal must be activated
// with "Cancel subscriptions" enabled.
// ============================================================
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_ORIGINS = ["https://yayika.com", "https://www.yayika.com"];
const DEFAULT_RETURN = "https://yayika.com/Portales/";

function cors(origin: string | null): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

// Same rule as stripe-webhook: only ever return a Stripe key (see the TODO(ops)
// there about the working key parked in SERVICE_ROLE_KEY).
function stripeKeyFromEnv(): string {
  const candidates = [Deno.env.get("STRIPE_SECRET_KEY") ?? "", Deno.env.get("SERVICE_ROLE_KEY") ?? ""];
  for (const prefix of ["sk", "rk"]) {
    for (const c of candidates) {
      if (c.startsWith(`${prefix}_live_`) || c.startsWith(`${prefix}_test_`)) return c;
    }
  }
  return "";
}

// Only send the member back to our own site.
function safeReturnUrl(value: unknown): string {
  try {
    const u = new URL(String(value ?? ""));
    if (u.protocol === "https:" && ALLOWED_ORIGINS.includes(u.origin)) return u.href;
  } catch (_e) { /* fall through */ }
  return DEFAULT_RETURN;
}

serve(async (req: Request) => {
  const headers = { ...cors(req.headers.get("origin")), "Content-Type": "application/json" };
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });

  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) return reply({ error: "Authentication required", code: "auth" }, 401);

    const url = Deno.env.get("SUPABASE_URL") ?? "";
    const anon = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const userClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
    // getUser rejects the anon key (it has no user), so only a real session passes.
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) return reply({ error: "Authentication required", code: "auth" }, 401);

    let body: Record<string, unknown> = {};
    try { body = await req.json(); } catch (_e) { body = {}; }
    const returnUrl = safeReturnUrl(body.return_url);

    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
    const { data: sub } = await admin
      .from("yayika_subscriptions")
      .select("stripe_customer_id")
      .eq("user_id", user.id)
      .not("stripe_customer_id", "is", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const customerId = sub?.stripe_customer_id;
    if (!customerId) return reply({ error: "No Stripe customer for this account", code: "no_customer" }, 404);

    const stripeKey = stripeKeyFromEnv();
    if (!stripeKey) {
      console.error("billing-portal: no Stripe key configured");
      return reply({ error: "Billing temporarily unavailable", code: "config" }, 503);
    }

    const form = new URLSearchParams({ customer: customerId, return_url: returnUrl });
    const r = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
      method: "POST",
      headers: { Authorization: `Bearer ${stripeKey}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString(),
    });
    const session = await r.json().catch(() => null);
    if (!r.ok || typeof session?.url !== "string") {
      console.error("billing-portal: Stripe error", r.status, session?.error?.message ?? "");
      return reply({ error: "Could not open billing portal", code: "stripe" }, 502);
    }

    return reply({ url: session.url });
  } catch (e) {
    console.error("billing-portal error:", e);
    return reply({ error: "Unexpected error", code: "error" }, 500);
  }
});
