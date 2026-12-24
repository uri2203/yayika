import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const INSURANCE_PLANS = [
  { id: "freeze_1", days: 1, priceCents: 99, currency: "usd", payment_url: "https://buy.stripe.com/aFa14hg1fde23VE5tt1oI05", title: { es: "1 Día de Pausa", en: "1 Day Freeze", pt: "1 Dia de Pausa", fr: "1 Jour de Pause", de: "1 Tag Pause" } },
  { id: "freeze_3", days: 3, priceCents: 249, currency: "usd", payment_url: "https://buy.stripe.com/5kQ14h02hgqe0Js9JJ1oI06", title: { es: "3 Días de Pausa", en: "3 Day Freeze", pt: "3 Dias de Pausa", fr: "3 Jours de Pause", de: "3 Tage Pause" } },
  { id: "freeze_7", days: 7, priceCents: 499, currency: "usd", payment_url: "https://buy.stripe.com/4gMbIV4ix2zoak25tt1oI07", title: { es: "1 Semana de Pausa", en: "1 Week Freeze", pt: "1 Semana de Pausa", fr: "1 Semaine de Pause", de: "1 Woche Pause" } },
  { id: "shield", days: 1, priceCents: 199, currency: "usd", payment_url: "https://buy.stripe.com/7sY00dg1f3Ds2RA1dd1oI08", title: { es: "Escudo de Racha", en: "Streak Shield", pt: "Escudo de Sequência", fr: "Bouclier de Série", de: "Serien-Schild" }, isShield: true },
];

// Returns a Stripe secret key, or "" when none of the configured secrets holds
// one. It must NEVER return a value that is not a Stripe key: this function
// used to fall back to SERVICE_ROLE_KEY unconditionally, so a Supabase
// service_role JWT would have been sent to api.stripe.com as a bearer token --
// and because that JWT is truthy, the `if (!key)` guard below would not have
// caught it.
//
// Secrets are searched twice: first for an unrestricted sk_ key, then for a
// restricted rk_ one, because STRIPE_SECRET_KEY currently holds an EXPIRED
// rk_live_ key while a working sk_live_ one was parked in a secret
// misleadingly named SERVICE_ROLE_KEY.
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
  console.error("No Stripe secret key configured; payment verification unavailable");
  return "";
}

async function verifyInsurancePayment(
  paymentIntentId: string,
  plan: { priceCents: number; currency: string }
): Promise<string | null> {
  const key = stripeKeyFromEnv();
  if (!key) return "Payment verification unavailable";
  const r = await fetch(`https://api.stripe.com/v1/payment_intents/${paymentIntentId}`, {
    headers: { Authorization: `Bearer ${key}` },
  });
  if (!r.ok) return "Payment not found";
  const pi = await r.json();
  if (pi.status !== "succeeded") return "Payment not completed";
  if (pi.amount !== plan.priceCents || pi.currency !== plan.currency) {
    return "Payment amount mismatch";
  }
  if (pi.metadata?.insurance_claimed === "1") return "Payment already used";
  await fetch(`https://api.stripe.com/v1/payment_intents/${paymentIntentId}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ "metadata[insurance_claimed]": "1" }),
  });
  return null;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { action, plan_id, payment_intent_id } = await req.json();

    if (action === "get_plans") {
      return new Response(
        JSON.stringify({ plans: INSURANCE_PLANS }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Every remaining action acts only on behalf of the caller's own JWT
    // identity; any user_id in the body is ignored (prevents spoofing
    // other users' items/XP).
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: authData, error: authErr } = await supabase.auth.getUser(token);
    if (authErr || !authData?.user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    const user_id = authData.user.id;

    if (action === "purchase") {
      const plan = INSURANCE_PLANS.find((p) => p.id === plan_id);
      if (!plan) throw new Error("Invalid plan");

      if (payment_intent_id) {
        // Direct PaymentIntent verification (future native SDK builds)
        const payErr = await verifyInsurancePayment(payment_intent_id, plan);
        if (payErr) {
          return new Response(
            JSON.stringify({ error: payErr }),
            { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      } else {
        // Payment Link flow: claim an unclaimed purchase recorded by stripe-webhook
        const { data: purchase } = await supabase
          .from("yayika_purchases")
          .select("id")
          .eq("insurance_plan_id", plan.id)
          .is("claimed_at", null)
          .or(`user_id.eq.${user_id},user_email.eq.${authData.user.email ?? "none"}`)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (!purchase) {
          return new Response(
            JSON.stringify({ error: "payment_not_found" }),
            { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        // Atomic claim: only one request can flip claimed_at
        const { data: claimed } = await supabase
          .from("yayika_purchases")
          .update({ claimed_at: new Date().toISOString() })
          .eq("id", purchase.id)
          .is("claimed_at", null)
          .select("id")
          .maybeSingle();

        if (!claimed) {
          return new Response(
            JSON.stringify({ error: "payment_already_used" }),
            { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      }

      // Check if user already has active insurance
      const { data: existing } = await supabase
        .from("yayika_user_items")
        .select("id, quantity")
        .eq("user_id", user_id)
        .eq("item_type", plan.isShield ? "streak_shield" : "streak_freeze")
        .gt("quantity", 0)
        .maybeSingle();

      if (existing) {
        // Increment quantity
        await supabase
          .from("yayika_user_items")
          .update({ quantity: existing.quantity + plan.days })
          .eq("id", existing.id);
      } else {
        // Insert new
        await supabase.from("yayika_user_items").insert({
          user_id,
          item_type: plan.isShield ? "streak_shield" : "streak_freeze",
          quantity: plan.days,
        });
      }

      // Log XP event for purchase
      await supabase.from("yayika_xp_events").insert({
        user_id,
        event_type: "insurance_purchase",
        xp_amount: 0,
        metadata: { plan_id: plan.id, days: plan.days },
      });

      // Localized response using the caller's profile language
      const { data: prof } = await supabase
        .from("yayika_profiles")
        .select("lang")
        .eq("id", user_id)
        .maybeSingle();
      const lang =
        typeof prof?.lang === "string" && ["es", "en", "pt", "fr", "de"].includes(prof.lang)
          ? prof.lang
          : "es";

      return new Response(
        JSON.stringify({
          success: true,
          plan: {
            id: plan.id,
            title: plan.title[lang as keyof typeof plan.title] || plan.title.es,
            days: plan.days,
          },
          message: {
            es: `Compraste ${plan.days} día(s) de pausa para tu racha`,
            en: `You purchased ${plan.days} freeze day(s) for your streak`,
            pt: `Você comprou ${plan.days} dia(s) de pausa para sua sequência`,
            fr: `Vous avez acheté ${plan.days} jour(s) de pause pour votre série`,
            de: `Du hast ${plan.days} Pausentag(e) für deine Serie gekauft`,
          }[lang as keyof typeof plan.title] || "",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === "use_freeze") {
      // Use a freeze day to save streak
      const { data: freeze } = await supabase
        .from("yayika_user_items")
        .select("id, quantity")
        .eq("user_id", user_id)
        .eq("item_type", "streak_freeze")
        .gt("quantity", 0)
        .maybeSingle();

      if (!freeze) {
        return new Response(
          JSON.stringify({ error: "No freeze available" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Decrement freeze quantity
      await supabase
        .from("yayika_user_items")
        .update({ quantity: freeze.quantity - 1 })
        .eq("id", freeze.id);

      // Log freeze usage
      await supabase.from("yayika_xp_events").insert({
        user_id,
        event_type: "freeze_used",
        xp_amount: 0,
      });

      return new Response(
        JSON.stringify({ success: true, remaining: freeze.quantity - 1 }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === "get_inventory") {
      const { data: items } = await supabase
        .from("yayika_user_items")
        .select("item_type, quantity")
        .eq("user_id", user_id)
        .in("item_type", ["streak_freeze", "streak_shield"]);

      const inventory = {
        freeze_days: items?.find((i) => i.item_type === "streak_freeze")?.quantity || 0,
        shields: items?.find((i) => i.item_type === "streak_shield")?.quantity || 0,
      };

      return new Response(
        JSON.stringify({ inventory }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ error: "Invalid action" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
