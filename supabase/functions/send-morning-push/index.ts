// Morning check-in push, invoked by pg_cron at 08:00 America/Mexico_City.
import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = { "Access-Control-Allow-Origin": "*" };

const MESSAGES: Record<string, { title: string; body: string }> = {
  es: { title: "☀️ Buenos días", body: "Haz tu check-in de hoy y empieza con +10 XP" },
  en: { title: "☀️ Good morning", body: "Do today's check-in and start with +10 XP" },
  pt: { title: "☀️ Bom dia", body: "Faça o check-in de hoje e comece com +10 XP" },
  fr: { title: "☀️ Bonjour", body: "Faites votre check-in du jour et commencez avec +10 XP" },
  de: { title: "☀️ Guten Morgen", body: "Mach dein heutiges Check-in und starte mit +10 XP" },
};

serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const auth = req.headers.get("Authorization") || "";
  const expected = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!expected || auth !== `Bearer ${expected}`) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );
  const today = new Date().toISOString().split("T")[0];
  const { data: tokens } = await supabase
    .from("yayika_push_tokens")
    .select("user_id, expo_push_token, platform");

  let sent = 0;
  for (const token of tokens || []) {
    if (!token.expo_push_token) continue;
    const { data: log } = await supabase
      .from("yayika_cycle_log")
      .select("id")
      .eq("user_id", token.user_id)
      .gte("logged_at", `${today}T00:00:00`)
      .lte("logged_at", `${today}T23:59:59`)
      .limit(1)
      .maybeSingle();
    if (log) continue;

    const { data: profile } = await supabase
      .from("yayika_profiles")
      .select("lang, notifications_enabled")
      .eq("id", token.user_id)
      .maybeSingle();
    if (profile?.notifications_enabled === false) continue;

    const lang = ["es", "en", "pt", "fr", "de"].includes(profile?.lang) ? profile.lang : "es";
    const msg = MESSAGES[lang] || MESSAGES.es;
    try {
      const res = await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: token.expo_push_token,
          title: msg.title,
          body: msg.body,
          sound: "default",
          data: { type: "morning_checkin" },
        }),
      });
      if (res.ok) sent++;
    } catch (e) {
      console.warn("Morning push failed:", e);
    }
  }

  await supabase.from("yayika_cron_heartbeat").upsert({
    job: "send-morning-push",
    ran_at: new Date().toISOString(),
    ok: true,
    detail: `processed=${tokens?.length || 0}, sent=${sent}`,
  }, { onConflict: "job" });

  return new Response(JSON.stringify({ success: true, sent }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
