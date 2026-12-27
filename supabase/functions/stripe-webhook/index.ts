// ============================================================
// Yayika — Stripe Webhook Edge Function
// Deploy: Supabase Dashboard → Edge Functions → stripe-webhook
// NOTE: Yayika is a community, NOT a marketplace.
// Sellers handle their own payments. Marketplace code removed.
// ============================================================

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://yayika.com",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Returns a Stripe secret key, or "" when none of the configured secrets holds
// one. It must NEVER return a value that is not a Stripe key: this function
// used to fall back to SERVICE_ROLE_KEY unconditionally, so a Supabase
// service_role JWT would have been sent to api.stripe.com as a bearer token.
//
// Secrets are searched twice: first for an unrestricted sk_ key, then for a
// restricted rk_ one. That order is deliberate -- STRIPE_SECRET_KEY currently
// holds an EXPIRED rk_live_ key while a working sk_live_ one was parked in a
// secret misleadingly named SERVICE_ROLE_KEY. Preferring sk_ keeps payments
// working until that is cleaned up.
//
// TODO(ops): move the working sk_live_ key into STRIPE_SECRET_KEY, then delete
// the SERVICE_ROLE_KEY entry from the list below.
function isStripeSecretKey(value: string, prefix: "sk" | "rk"): boolean {
  return value.startsWith(`${prefix}_live_`) || value.startsWith(`${prefix}_test_`);
}

function stripeKeyFromEnv(): string {
  const candidates = [
    Deno.env.get("STRIPE_SECRET_KEY") ?? "",
    Deno.env.get("SERVICE_ROLE_KEY") ?? "",
  ];
  for (const prefix of ["sk", "rk"] as const) {
    for (const candidate of candidates) {
      if (isStripeSecretKey(candidate, prefix)) return candidate;
    }
  }
  console.error("No Stripe secret key configured; plan resolution will be skipped");
  return "";
}

async function resolvePlanFromPrice(priceId: string | null, stripeKey: string): Promise<string | null> {
  if (!priceId || !stripeKey) return null;
  try {
    const r = await fetch(`https://api.stripe.com/v1/prices/${priceId}?expand[]=product`, {
      headers: { Authorization: `Bearer ${stripeKey}` },
    });
    if (!r.ok) return null;
    const price = await r.json();
    const product = price.product;
    const plans = ["semilla", "guerrera", "diamante"];
    const metaPlan = product?.metadata?.plan;
    if (metaPlan && plans.includes(metaPlan)) return metaPlan;
    const name = String(product?.name ?? "").toLowerCase();
    for (const p of plans) {
      if (name.includes(p)) return p;
    }
    return null;
  } catch {
    return null;
  }
}


// ---------------------------------------------------------------------------
// Helpers added 2026-12-23 (launch review)
// ---------------------------------------------------------------------------

const PRODUCT_KEYS = ["ciclo-productiva", "dinero-sin-pena", "mujer-que-negocia"] as const;

// Name fragments used when a Stripe product carries no metadata.product_key.
const PRODUCT_NAME_HINTS: Record<string, string> = {
  "ciclo productiva": "ciclo-productiva",
  "dinero sin pena": "dinero-sin-pena",
  "mujer que negocia": "mujer-que-negocia",
};

function normalize(text: unknown): string {
  return String(text ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function productKeyFrom(meta: Record<string, unknown> | null | undefined, name: unknown): string | null {
  const metaKey = typeof meta?.product_key === "string" ? meta.product_key : (typeof meta?.product === "string" ? meta.product : null);
  if (metaKey && (PRODUCT_KEYS as readonly string[]).includes(metaKey)) return metaKey;
  const n = normalize(name);
  for (const [hint, key] of Object.entries(PRODUCT_NAME_HINTS)) {
    if (n.includes(hint)) return key;
  }
  return null;
}

// Last-resort plan inference by amount, per currency. Prices published on
// yayika.com today: MXN 99 / 199 / 349 (home page). Other price lists exist in
// the repo (see launch checklist); set metadata.plan on every Stripe product so
// this table is never needed. Bands are midpoints between published prices.
const PLAN_BANDS: Record<string, Array<[number, string]>> = {
  mxn: [[149, "semilla"], [274, "guerrera"]],
  usd: [[7.5, "semilla"], [14, "guerrera"]],
  // Precios por moneda de js/i18n.js (pt BRL 49/99/149, fr/de EUR 9/18/27).
  brl: [[74, "semilla"], [124, "guerrera"]],
  eur: [[13.5, "semilla"], [22.5, "guerrera"]],
};

function planFromAmount(amount: number, currency: string | null | undefined): string {
  const bands = PLAN_BANDS[String(currency || "mxn").toLowerCase()] ?? PLAN_BANDS.mxn;
  for (const [max, plan] of bands) {
    if (amount <= max) return plan;
  }
  return "diamante";
}

// Stripe moved current_period_* from the Subscription to its items in API
// version 2025-03-31. Read both shapes; never build a Date from undefined.
function periodEndIso(sub: any): string | null {
  const raw = sub?.current_period_end ?? sub?.items?.data?.[0]?.current_period_end ?? null;
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  return new Date(raw * 1000).toISOString();
}

function periodStartIso(sub: any): string | null {
  const raw = sub?.current_period_start ?? sub?.items?.data?.[0]?.current_period_start ?? null;
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  return new Date(raw * 1000).toISOString();
}

// Map every Stripe subscription status explicitly instead of collapsing all
// unknown states into "cancelled" (which used to cut off trialing members).
function mapStatus(stripeStatus: string): string {
  switch (stripeStatus) {
    case "active": return "active";
    case "trialing": return "trialing";
    case "past_due": return "past_due";
    case "unpaid": return "past_due";
    case "incomplete": return "incomplete";
    case "paused": return "paused";
    case "incomplete_expired":
    case "canceled":
    default:
      return "cancelled";
  }
}

// Invoice -> subscription id across API versions.
function invoiceSubscriptionId(invoice: any): string | null {
  const direct = typeof invoice?.subscription === "string" ? invoice.subscription : null;
  const parent = invoice?.parent?.subscription_details?.subscription;
  const line = invoice?.lines?.data?.find((l: any) => l?.subscription || l?.parent?.subscription_item_details?.subscription);
  const fromLine = line?.subscription ?? line?.parent?.subscription_item_details?.subscription ?? null;
  return direct || (typeof parent === "string" ? parent : null) || (typeof fromLine === "string" ? fromLine : null);
}

function invoicePeriodEndIso(invoice: any): string | null {
  const ends = (invoice?.lines?.data ?? [])
    .map((l: any) => l?.period?.end)
    .filter((v: unknown) => typeof v === "number" && Number.isFinite(v)) as number[];
  if (!ends.length) return null;
  return new Date(Math.max(...ends) * 1000).toISOString();
}

async function stripeGet(path: string, stripeKey: string): Promise<any | null> {
  if (!stripeKey) return null;
  try {
    const r = await fetch(`https://api.stripe.com/v1/${path}`, {
      headers: { Authorization: `Bearer ${stripeKey}` },
    });
    if (!r.ok) {
      console.error(`Stripe GET ${path.split("?")[0]} -> ${r.status}`);
      return null;
    }
    return await r.json();
  } catch (e) {
    console.error(`Stripe GET ${path.split("?")[0]} failed:`, e);
    return null;
  }
}

// Constant-time comparison of two hex strings.
function safeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function sendEmail(supabaseUrl: string, serviceKey: string, payload: Record<string, unknown>): Promise<void> {
  try {
    const r = await fetch(`${supabaseUrl}/functions/v1/send-email`, {
      method: "POST",
      headers: { Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!r.ok) console.error(`Email ${payload.type} failed:`, await r.text());
  } catch (e) {
    console.error(`Email ${payload.type} error (non-blocking):`, e);
  }
}

const isUuid = (value: unknown): value is string =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

// Grants what a paid Checkout Session bought. Called for
// checkout.session.completed (when already paid) and for
// checkout.session.async_payment_succeeded (OXXO and other delayed methods).
async function grantCheckoutSession(
  supabase: any,
  session: any,
  supabaseUrl: string,
  supabaseServiceKey: string,
): Promise<Response | null> {
  const metadata = session.metadata || {};
  const customerEmail = session.customer_details?.email || session.customer_email || null;
  const customerId = typeof session.customer === "string" ? session.customer : null;
  const subscriptionId = typeof session.subscription === "string" ? session.subscription : null;
  const amountPaid = (session.amount_total || 0) / 100;
  const stripeKey = stripeKeyFromEnv();

  // Resolve user: metadata.user_id first, then a verified client_reference_id
  // from the Payment Link, then lookup by email (case-insensitive).
  let userId: string | null = isUuid(metadata.user_id) ? metadata.user_id : null;

  if (!userId && isUuid(session.client_reference_id)) {
    const { data: profile } = await supabase
      .from("yayika_profiles")
      .select("id")
      .eq("id", session.client_reference_id)
      .maybeSingle();
    userId = profile?.id ?? null;
  }

  if (!userId && customerEmail) {
    const { data: profile } = await supabase
      .from("yayika_profiles")
      .select("id")
      .ilike("email", customerEmail)
      .limit(1)
      .maybeSingle();
    userId = profile?.id ?? null;
  }

  if (session.mode === "subscription" || subscriptionId) {
    // ---------------- MEMBERSHIP ----------------
    // Live subscription object: plan, real status and real period end.
    const subObj = subscriptionId ? await stripeGet(`subscriptions/${subscriptionId}`, stripeKey) : null;

    let plan: string = metadata.plan || "";
    if (!plan && subObj) {
      const priceId = subObj.items?.data?.[0]?.price?.id ?? null;
      const mapped = await resolvePlanFromPrice(priceId, stripeKey);
      if (mapped) plan = mapped;
    }
    let planInferred = false;
    if (!plan) {
      plan = planFromAmount(amountPaid, session.currency);
      planInferred = true;
      console.warn(`Plan inferred from amount ${amountPaid} ${session.currency}: ${plan}. Set metadata.plan on the Stripe product.`);
    }

    const status = subObj?.status ? mapStatus(subObj.status) : "active";
    const periodEnd = periodEndIso(subObj) ?? new Date(Date.now() + 31 * 24 * 60 * 60 * 1000).toISOString();
    const periodStart = periodStartIso(subObj) ?? new Date().toISOString();

    const subRow: Record<string, unknown> = {
      plan,
      status,
      email: customerEmail,
      stripe_customer_id: customerId,
      stripe_subscription_id: subscriptionId || "",
      stripe_session_id: session.id,
      amount_paid: amountPaid,
      current_period_start: periodStart,
      current_period_end: periodEnd,
      grace_period_end: null,
      updated_at: new Date().toISOString(),
    };

    if (!userId) {
      // Paid without an account we can match (bought logged out with another
      // email). Keep the payment instead of failing forever: store it without
      // user so it can be claimed, and alert. Stripe already has the money.
      const { error: orphanErr } = await supabase
        .from("yayika_subscriptions")
        .insert({ ...subRow, user_id: null, created_at: new Date().toISOString() });
      if (orphanErr) {
        console.error("Unmatched subscription could not be stored:", orphanErr);
        return json({ error: "Could not store unmatched subscription" }, 500);
      }
      console.error(`UNMATCHED subscription ${subscriptionId} for ${customerEmail}: stored with user_id null, needs manual link`);
      if (customerEmail) {
        await sendEmail(supabaseUrl, supabaseServiceKey, {
          type: "subscription",
          to: customerEmail,
          name: customerEmail.split("@")[0],
          product: `Membresía ${plan.charAt(0).toUpperCase() + plan.slice(1)}`,
          amount: `$${amountPaid.toFixed(2)}`,
          plan,
        });
      }
      return null;
    }

    // Prefer the row of this exact Stripe subscription, else the latest row.
    let existingId: string | null = null;
    if (subscriptionId) {
      const { data: bySub } = await supabase
        .from("yayika_subscriptions")
        .select("id")
        .eq("stripe_subscription_id", subscriptionId)
        .limit(1)
        .maybeSingle();
      existingId = bySub?.id ?? null;
    }
    if (!existingId) {
      const { data: latest } = await supabase
        .from("yayika_subscriptions")
        .select("id")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      existingId = latest?.id ?? null;
    }

    const { error: subError } = existingId
      ? await supabase.from("yayika_subscriptions").update({ ...subRow, user_id: userId }).eq("id", existingId)
      : await supabase.from("yayika_subscriptions").insert({ ...subRow, user_id: userId, created_at: new Date().toISOString() });

    if (subError) {
      // Fail so Stripe retries; the idempotency claim is released by the caller.
      console.error("Subscription save error:", subError);
      return json({ error: "Could not save subscription" }, 500);
    }

    await supabase.from("yayika_activity_log").insert({
      user_id: userId,
      action: "purchase",
      details: JSON.stringify({ plan, plan_inferred: planInferred, amount: amountPaid, stripe_session_id: session.id }),
    });

    const referralCode = metadata.ref || metadata.referral_code;
    if (referralCode) {
      const { error: refErr } = await supabase.rpc("yayika_process_referral", {
        p_ref_code: referralCode,
        p_referred_user_id: userId,
      });
      if (refErr) console.error("Referral processing error (non-blocking):", refErr.message);
    }

    console.log(`Subscription saved: ${plan} (${status}) for user ${userId}`);

    if (customerEmail) {
      await sendEmail(supabaseUrl, supabaseServiceKey, {
        type: "subscription",
        to: customerEmail,
        name: customerEmail.split("@")[0],
        product: `Membresía ${plan.charAt(0).toUpperCase() + plan.slice(1)}`,
        amount: `$${amountPaid.toFixed(2)}`,
        plan,
      });
    }
    return null;
  }

  // ---------------- ONE-TIME PURCHASE ----------------
  // Checkout events do not include line_items: fetch them to know the product.
  const lineItems = await stripeGet(
    `checkout/sessions/${session.id}/line_items?limit=10&expand[]=data.price.product`,
    stripeKey,
  );
  const firstItem = lineItems?.data?.[0] ?? null;
  const stripeProduct = firstItem?.price?.product && typeof firstItem.price.product === "object" ? firstItem.price.product : null;
  const productKey =
    productKeyFrom(metadata, metadata.product) ??
    productKeyFrom(stripeProduct?.metadata, stripeProduct?.name ?? firstItem?.description);

  const productRef: string =
    productKey ?? metadata.product ?? stripeProduct?.name ?? firstItem?.description ?? "unknown";
  const candidateRef =
    (typeof metadata.product_id === "string" && metadata.product_id) ||
    (typeof stripeProduct?.metadata?.product_id === "string" && stripeProduct.metadata.product_id) ||
    stripeProduct?.name ||
    productRef;

  // Catalog id when possible, so the purchase-access mirror (migration 011)
  // can grant lesson access. Unknown products stay null.
  let productId: string | null = isUuid(candidateRef) ? candidateRef : null;
  if (!productId && candidateRef && candidateRef !== "unknown") {
    const { data: matched } = await supabase
      .from("yayika_products")
      .select("id")
      .ilike("name", candidateRef)
      .limit(1)
      .maybeSingle();
    productId = matched?.id ?? null;
  }
  if (productRef === "unknown") {
    console.warn(`One-time purchase ${session.id} with unknown product. Add metadata.product_key to the Stripe product.`);
  }

  const baseRow = {
    user_id: userId,
    user_email: customerEmail,
    product: productRef,
    amount_total: session.amount_total ?? 0,
    currency: session.currency ?? "mxn",
    stripe_session_id: session.id,
    stripe_customer_id: customerId,
    payment_intent_id: typeof session.payment_intent === "string" ? session.payment_intent : null,
    insurance_plan_id: metadata.insurance_plan_id ?? null,
  };

  const { error: purErr } = await supabase
    .from("yayika_purchases")
    .insert({ ...baseRow, product_id: productId, status: "completed" });
  if (purErr) {
    // The access migration (011) has not been applied yet: fall back to the
    // legacy columns so purchases are never lost.
    console.error("Error logging purchase with access columns:", purErr);
    const { error: legacyErr } = await supabase.from("yayika_purchases").insert(baseRow);
    if (legacyErr) {
      console.error("Error logging legacy purchase:", legacyErr);
      return json({ error: "Could not log purchase" }, 500);
    }
  }

  if (userId) {
    await supabase.from("yayika_activity_log").insert({
      user_id: userId,
      action: "purchase",
      details: JSON.stringify({ product: productRef, amount: amountPaid, stripe_session_id: session.id }),
    });
  }

  // gracias.html promises a confirmation email: send it for one-time purchases too.
  if (customerEmail) {
    await sendEmail(supabaseUrl, supabaseServiceKey, {
      type: "purchase",
      to: customerEmail,
      name: customerEmail.split("@")[0],
      product: stripeProduct?.name ?? firstItem?.description ?? productRef,
      amount: `$${amountPaid.toFixed(2)}`,
    });
  }

  console.log(`One-time purchase logged: ${productRef} -> $${amountPaid}`);
  return null;
}

// Returns a Response only on failure (caller releases the idempotency claim).
async function handleEvent(
  supabase: any,
  event: any,
  supabaseUrl: string,
  supabaseServiceKey: string,
): Promise<Response | null> {
  const eventType = event.type;
  const data = event.data?.object;

  // ============================================================
  // CHECKOUT — subscription or one-time purchase
  // NOTE: Yayika is a community, NOT a marketplace. Sellers are paid
  // directly with their own links; no commission branch exists here.
  // ============================================================
  if (eventType === "checkout.session.completed") {
    // Delayed methods (OXXO, bank transfer) complete the session while still
    // unpaid. Grant only once the money is in (async_payment_succeeded).
    const paid = data.payment_status === "paid" || data.payment_status === "no_payment_required";
    if (!paid) {
      console.log(`Checkout ${data.id} completed but unpaid (${data.payment_status}); waiting for async payment`);
      return null;
    }
    return await grantCheckoutSession(supabase, data, supabaseUrl, supabaseServiceKey);
  }

  if (eventType === "checkout.session.async_payment_succeeded") {
    return await grantCheckoutSession(supabase, data, supabaseUrl, supabaseServiceKey);
  }

  if (eventType === "checkout.session.async_payment_failed") {
    console.log(`Async payment failed for checkout ${data.id}; nothing granted`);
    return null;
  }

  // ============================================================
  // CUSTOMER.SUBSCRIPTION.CREATED / UPDATED
  // ============================================================
  if (eventType === "customer.subscription.updated" || eventType === "customer.subscription.created") {
    const subscriptionId = data.id;
    const status = mapStatus(data.status);
    const updateData: Record<string, unknown> = {
      status,
      updated_at: new Date().toISOString(),
    };
    const periodEnd = periodEndIso(data);
    const periodStart = periodStartIso(data);
    if (periodEnd) updateData.current_period_end = periodEnd;
    if (periodStart) updateData.current_period_start = periodStart;
    if (typeof data.cancel_at_period_end === "boolean") updateData.cancel_at_period_end = data.cancel_at_period_end;

    if (status === "past_due") {
      const { data: existingSub } = await supabase
        .from("yayika_subscriptions")
        .select("grace_period_end")
        .eq("stripe_subscription_id", subscriptionId)
        .limit(1)
        .maybeSingle();
      if (!existingSub?.grace_period_end) {
        updateData.grace_period_end = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      }
    }

    if (status === "active" || status === "trialing") {
      updateData.grace_period_end = null;
      updateData.payment_fail_count = 0;
    }

    let { error } = await supabase
      .from("yayika_subscriptions")
      .update(updateData)
      .eq("stripe_subscription_id", subscriptionId);
    if (error && "cancel_at_period_end" in updateData) {
      // Column may not exist yet in production: retry without it.
      delete updateData.cancel_at_period_end;
      ({ error } = await supabase.from("yayika_subscriptions").update(updateData).eq("stripe_subscription_id", subscriptionId));
    }
    if (error) {
      console.error("Subscription update error:", error);
      return json({ error: "Could not update subscription" }, 500);
    }
    console.log(`Subscription updated: ${subscriptionId} -> ${status}`);
    return null;
  }

  // ============================================================
  // CUSTOMER.SUBSCRIPTION.DELETED
  // ============================================================
  if (eventType === "customer.subscription.deleted") {
    const { error } = await supabase
      .from("yayika_subscriptions")
      .update({ status: "cancelled", updated_at: new Date().toISOString() })
      .eq("stripe_subscription_id", data.id);
    if (error) {
      console.error("Subscription cancel error:", error);
      return json({ error: "Could not cancel subscription" }, 500);
    }
    console.log(`Subscription cancelled: ${data.id}`);
    return null;
  }

  // ============================================================
  // INVOICE.PAYMENT_FAILED — dunning / grace period
  // ============================================================
  if (eventType === "invoice.payment_failed") {
    const customerId = data.customer;
    const subscriptionId = invoiceSubscriptionId(data);
    const attemptCount = data.attempt_count || 1;
    const nextRetryAt = data.next_payment_attempt ? new Date(data.next_payment_attempt * 1000).toISOString() : null;
    const gracePeriodEnd = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const query = supabase.from("yayika_subscriptions").select("id, user_id, email, plan");
    const { data: sub } = await (subscriptionId
      ? query.eq("stripe_subscription_id", subscriptionId)
      : query.eq("stripe_customer_id", customerId)
    ).order("created_at", { ascending: false }).limit(1).maybeSingle();

    if (sub) {
      const { error } = await supabase
        .from("yayika_subscriptions")
        .update({
          status: "past_due",
          grace_period_end: gracePeriodEnd,
          payment_fail_count: attemptCount,
          last_payment_failure: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", sub.id);
      if (error) {
        console.error("Dunning update error:", error);
        return json({ error: "Could not record payment failure" }, 500);
      }

      await supabase.from("yayika_activity_log").insert({
        user_id: sub.user_id,
        action: "payment_failed",
        details: JSON.stringify({ attempt: attemptCount, next_retry: nextRetryAt, grace_period_end: gracePeriodEnd }),
      });

      if (sub.email) {
        await sendEmail(supabaseUrl, supabaseServiceKey, {
          type: "payment_failed",
          to: sub.email,
          name: sub.email.split("@")[0],
          plan: sub.plan || "unknown",
          grace_period_days: "7",
          // La fecha se formatea en el idioma de la usuaria dentro de send-email.
          next_retry_at: nextRetryAt ? new Date(nextRetryAt).toISOString() : undefined,
        });
      }
      console.log(`Payment failed for ${customerId}: attempt ${attemptCount}`);
    }
    return null;
  }

  // ============================================================
  // INVOICE.UPCOMING — aviso de renovacion antes del cobro (Terminos de pagos
  // v3.0; UE, Reino Unido, California y otros piden avisar antes de renovar).
  // Stripe manda este evento los dias antes que se fijen en Billing >
  // Subscriptions > "Upcoming renewal events" (se recomiendan 7).
  // ============================================================
  if (eventType === "invoice.upcoming") {
    const customerId = data.customer;
    const subscriptionId = invoiceSubscriptionId(data);
    if (!subscriptionId) return null; // solo renovaciones de membresia
    const query = supabase.from("yayika_subscriptions").select("id, user_id, email, plan, status");
    const { data: sub } = await (query.eq("stripe_subscription_id", subscriptionId))
      .order("created_at", { ascending: false }).limit(1).maybeSingle();
    const email = sub?.email || data.customer_email || null;
    if (!email || (sub?.status && ["canceled", "cancelled", "expired"].includes(String(sub.status)))) return null;
    const whenUnix = data.next_payment_attempt || data.period_end || null;
    const renewalDate = whenUnix ? new Date(whenUnix * 1000).toISOString() : undefined;
    const cents = typeof data.amount_due === "number" ? data.amount_due : (typeof data.total === "number" ? data.total : null);
    const currency = String(data.currency || "mxn").toUpperCase();
    let amountText = "";
    if (cents !== null) {
      try {
        amountText = new Intl.NumberFormat("es-MX", { style: "currency", currency }).format(cents / 100) + " " + currency;
      } catch (_) {
        amountText = `${(cents / 100).toFixed(2)} ${currency}`;
      }
    }
    await sendEmail(supabaseUrl, supabaseServiceKey, {
      type: "renewal_reminder",
      to: email,
      user_id: sub?.user_id ?? undefined,
      name: email.split("@")[0],
      plan: sub?.plan || "unknown",
      renewal_date: renewalDate,
      amount: amountText,
    });
    if (sub?.user_id) {
      await supabase.from("yayika_activity_log").insert({
        user_id: sub.user_id,
        action: "renewal_reminder_sent",
        details: JSON.stringify({ subscription: subscriptionId, renewal_date: renewalDate, customer: customerId }),
      });
    }
    return null;
  }

  // ============================================================
  // INVOICE.PAID — every renewal, including recovery from past_due.
  // Extends the paid period so renewing members never lose access.
  // ============================================================
  if (eventType === "invoice.paid") {
    const customerId = data.customer;
    const subscriptionId = invoiceSubscriptionId(data);
    const amountPaid = (data.amount_paid || 0) / 100;

    const query = supabase.from("yayika_subscriptions").select("id, user_id, status");
    const { data: sub } = await (subscriptionId
      ? query.eq("stripe_subscription_id", subscriptionId)
      : query.eq("stripe_customer_id", customerId)
    ).order("created_at", { ascending: false }).limit(1).maybeSingle();

    if (sub) {
      const update: Record<string, unknown> = {
        status: "active",
        grace_period_end: null,
        payment_fail_count: 0,
        last_payment_failure: null,
        updated_at: new Date().toISOString(),
      };
      const periodEnd = invoicePeriodEndIso(data);
      if (periodEnd) update.current_period_end = periodEnd;

      const { error } = await supabase.from("yayika_subscriptions").update(update).eq("id", sub.id);
      if (error) {
        console.error("Renewal update error:", error);
        return json({ error: "Could not record renewal" }, 500);
      }

      if (sub.status === "past_due" && sub.user_id) {
        const { data: userProfile } = await supabase
          .from("yayika_profiles")
          .select("email")
          .eq("id", sub.user_id)
          .maybeSingle();
        if (userProfile?.email) {
          await sendEmail(supabaseUrl, supabaseServiceKey, {
            type: "payment_recovered",
            to: userProfile.email,
            name: userProfile.email.split("@")[0],
          });
        }
      }

      await supabase.from("yayika_activity_log").insert({
        user_id: sub.user_id,
        action: "recurring_payment",
        details: JSON.stringify({ amount: amountPaid, invoice_id: data.id, period_end: periodEnd }),
      });
    }
    console.log(`Invoice paid: ${customerId} -> $${amountPaid}`);
    return null;
  }

  // ============================================================
  // CHARGE.REFUNDED — a refunded one-time purchase stops granting access.
  // (Membership refunds: cancel the subscription in Stripe; the
  // customer.subscription.deleted event then ends access.)
  // ============================================================
  if (eventType === "charge.refunded") {
    const paymentIntent = typeof data.payment_intent === "string" ? data.payment_intent : null;
    const fullyRefunded = data.refunded === true || (data.amount_refunded ?? 0) >= (data.amount ?? Infinity);
    if (paymentIntent && fullyRefunded) {
      const { data: rows, error } = await supabase
        .from("yayika_purchases")
        .update({ status: "refunded" })
        .eq("payment_intent_id", paymentIntent)
        .select("user_id, product_id");
      if (error) {
        // status column comes with migration 011; log and keep going.
        console.error("Refund status update error:", error.message);
      }
      for (const row of rows ?? []) {
        if (row.user_id && row.product_id) {
          await supabase
            .from("yayika_user_purchases")
            .update({ status: "refunded" })
            .eq("user_id", row.user_id)
            .eq("product_id", row.product_id);
        }
        if (row.user_id) {
          await supabase.from("yayika_activity_log").insert({
            user_id: row.user_id,
            action: "refund",
            details: JSON.stringify({ payment_intent: paymentIntent, amount_refunded: (data.amount_refunded ?? 0) / 100 }),
          });
        }
      }
      console.log(`Refund processed for ${paymentIntent}: ${rows?.length ?? 0} purchase row(s)`);
    }
    return null;
  }

  return null;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const stripeWebhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET") ?? "";

    if (!stripeWebhookSecret) {
      console.error("Missing STRIPE_WEBHOOK_SECRET");
      return json({ error: "Server configuration error" }, 500);
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const body = await req.text();
    const sig = req.headers.get("stripe-signature");
    if (!sig) return json({ error: "No stripe-signature header" }, 400);

    // Verify the signature (HMAC-SHA256). Stripe may send several v1
    // signatures while a webhook secret is being rolled: accept any match.
    let event;
    try {
      let timestamp = "";
      const signatures: string[] = [];
      for (const part of sig.split(",")) {
        const idx = part.indexOf("=");
        if (idx < 0) continue;
        const k = part.slice(0, idx).trim();
        const v = part.slice(idx + 1).trim();
        if (k === "t") timestamp = v;
        if (k === "v1") signatures.push(v);
      }
      if (!timestamp || signatures.length === 0) return json({ error: "Invalid signature format" }, 400);

      const eventAge = Math.abs(Date.now() / 1000 - parseInt(timestamp, 10));
      if (!Number.isFinite(eventAge) || eventAge > 300) return json({ error: "Event too old" }, 400);

      const encoder = new TextEncoder();
      const key = await crypto.subtle.importKey(
        "raw",
        encoder.encode(stripeWebhookSecret),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"],
      );
      const signatureBuffer = await crypto.subtle.sign("HMAC", key, encoder.encode(`${timestamp}.${body}`));
      const expected = Array.from(new Uint8Array(signatureBuffer)).map((b) => b.toString(16).padStart(2, "0")).join("");

      if (!signatures.some((s) => safeEqualHex(s, expected))) {
        console.error("Signature mismatch: webhook rejected");
        return json({ error: "Invalid signature" }, 400);
      }
      event = JSON.parse(body);
    } catch (_e) {
      return json({ error: "Invalid JSON or signature verification failed" }, 400);
    }

    // Idempotency: claim the event before any writes (migration 014). If the
    // handler fails, the claim is released so Stripe's retry is processed
    // instead of being swallowed as a duplicate (which used to lose purchases).
    let claimed = false;
    if (event.id) {
      const { error: claimError } = await supabase
        .from("yayika_processed_events")
        .insert({ event_id: event.id, event_type: event.type });
      if (claimError?.code === "23505") {
        console.log(`Duplicate Stripe event ignored: ${event.id}`);
        return json({ received: true, duplicate: true });
      }
      if (claimError) console.warn("Processed-events claim unavailable:", claimError.message);
      else claimed = true;
    }

    console.log(`Stripe webhook: ${event.type}`);

    let failure: Response | null = null;
    try {
      failure = await handleEvent(supabase, event, supabaseUrl, supabaseServiceKey);
    } catch (e) {
      console.error("Webhook handler error:", e);
      failure = json({ error: "Webhook handler error" }, 500);
    }

    if (failure) {
      if (claimed) {
        await supabase.from("yayika_processed_events").delete().eq("event_id", event.id);
      }
      return failure;
    }
    return json({ received: true });
  } catch (error) {
    console.error("Webhook error:", error);
    return json({ error: "Webhook error" }, 500);
  }
});
