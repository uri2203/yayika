// Signed, entitlement-checked access to private course assets.
import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const BUCKET = "yayika-course-content";
// Sin Allow-Headers el navegador bloquea el preflight (la llamada lleva
// Authorization) y los videos y textos de los cursos nunca cargaban.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Authentication required" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const userClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Authentication required" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const { path } = await req.json();
    if (typeof path !== "string" || !/^(courses|videos)\/[A-Za-z0-9._/-]+$/.test(path) || path.includes("..")) {
      return new Response(JSON.stringify({ error: "Invalid path" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const supabase = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: sub } = await supabase
      .from("yayika_subscriptions")
      .select("status, current_period_end, grace_period_end")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const now = Date.now();
    const periodValid = sub?.current_period_end ? new Date(sub.current_period_end).getTime() > now : false;
    const graceValid = sub?.grace_period_end ? new Date(sub.grace_period_end).getTime() > now : false;
    const subscribed = !!sub && (
      ((sub.status === "active" || sub.status === "trialing") && periodValid) ||
      (sub.status === "past_due" && graceValid)
    );

    // Membership = access to every course ("Acceso ilimitado a todo").
    // A one-time purchase = access to the course it bought. Paths per product:
    //   ciclo-productiva  -> courses/module1*, videos/modulo1/*
    //   dinero-sin-pena   -> courses/module2*, videos/modulo2/*
    //   mujer-que-negocia -> courses/module3*, videos/modulo3/*
    // Modules 4 and 5 are only sold inside the membership.
    let purchased = false;
    if (!subscribed) {
      const moduleMatch = path.match(/^(?:courses\/module|videos\/modulo)(\d+)/);
      const moduleNumber = moduleMatch ? Number(moduleMatch[1]) : null;
      const PRODUCT_BY_MODULE: Record<number, string> = {
        1: "ciclo-productiva",
        2: "dinero-sin-pena",
        3: "mujer-que-negocia",
      };
      const wantedKey = moduleNumber !== null ? PRODUCT_BY_MODULE[moduleNumber] ?? null : null;

      // Purchases written by stripe-webhook carry the product key.
      const { data: rows } = await supabase
        .from("yayika_purchases")
        .select("product, status")
        .eq("user_id", user.id)
        .limit(50);
      const live = (rows ?? []).filter((r: { status?: string | null }) => !r.status || r.status === "completed" || r.status === "active");
      if (wantedKey && live.some((r: { product?: string | null }) => r.product === wantedKey)) purchased = true;

      // Purchases from before the product was recorded ("unknown"/legacy rows,
      // or the catalog access table) keep the access they had: any course.
      if (!purchased) {
        const knownKeys = new Set(Object.values(PRODUCT_BY_MODULE));
        const legacy = live.some((r: { product?: string | null }) => !r.product || !knownKeys.has(r.product));
        if (legacy) purchased = true;
      }
      if (!purchased) {
        const { data: catalogPurchase } = await supabase
          .from("yayika_user_purchases")
          .select("id")
          .eq("user_id", user.id)
          .in("status", ["active", "completed"])
          .limit(1)
          .maybeSingle();
        if (catalogPurchase && !(rows ?? []).length) purchased = true;
      }
    }

    if (!subscribed && !purchased) {
      return new Response(JSON.stringify({ error: "No access to this content" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 900);
    if (error) throw error;
    return new Response(JSON.stringify(data), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
