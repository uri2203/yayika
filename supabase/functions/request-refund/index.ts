// Supabase Edge Function: request-refund
// Despliega en: supabase functions deploy request-refund

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });

  try {
    const { reason, comment } = await req.json();

    // Inicializar Supabase con service role
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SERVICE_ROLE_KEY")!
    );

    // La identidad sale SIEMPRE del token de quien llama; cualquier email o
    // userId que venga en el cuerpo se ignora.
    //
    // Antes se leian 'email' y 'userId' del cuerpo y se usaban tal cual contra
    // la clave de servicio, que se salta RLS. Como esta funcion CANCELA la
    // suscripcion de Stripe (DELETE /v1/subscriptions/...), cualquiera con una
    // sesion valida podia cancelar la membresia de otra persona mandando su
    // correo. Mismo patron que ya usa streak-insurance.
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearers+/i, "");
    const { data: authData, error: authErr } = await supabase.auth.getUser(token);
    if (authErr || !authData?.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...CORS, "Content-Type": "application/json" }
      });
    }
    const email = authData.user.email;

    if (!email) {
      return new Response(JSON.stringify({ error: "Email requerido" }), {
        status: 400, headers: { ...CORS, "Content-Type": "application/json" }
      });
    }

    // 1. Buscar membresía activa del usuario
    let membershipQuery = supabase
      .from("memberships")
      .select("id, user_id, stripe_subscription_id, stripe_customer_id, plan, status, created_at")
      .in("status", ["active", "trialing"]);

    // Solo por el correo del token. La rama que aceptaba un userId del cuerpo
    // se ha quitado: era justo por donde se podia suplantar a otra persona.
    const { data: userData } = await supabase
      .from("users").select("id").eq("email", email).maybeSingle();
    if (!userData) {
      return new Response(JSON.stringify({ error: "Usuario no encontrado" }), {
        status: 404, headers: { ...CORS, "Content-Type": "application/json" }
      });
    }
    membershipQuery = membershipQuery.eq("user_id", userData.id);

    const { data: memberships } = await membershipQuery.limit(1);
    const membership = memberships?.[0];

    if (!membership) {
      return new Response(JSON.stringify({ error: "No se encontró una membresía activa" }), {
        status: 404, headers: { ...CORS, "Content-Type": "application/json" }
      });
    }

    // 2. Verificar que está dentro de los 30 días
    const createdAt = new Date(membership.created_at);
    const now = new Date();
    const daysDiff = (now.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24);

    if (daysDiff > 30) {
      return new Response(JSON.stringify({ error: "El período de garantía de 30 días ha expirado" }), {
        status: 400, headers: { ...CORS, "Content-Type": "application/json" }
      });
    }

    // 3. Registrar solicitud en tabla refund_requests (o payments con tipo refund)
    // Se comprueba el error: antes se ignoraba y se seguia hasta cancelar en
    // Stripe aunque no quedara ni rastro de la solicitud.
    // payments en produccion solo tiene user_id, amount, currency, plan y
    // status (medido el 25-dic): con stripe_customer_id y metadata el insert
    // fallaba siempre y ninguna solicitud de reembolso llegaba a registrarse.
    // El motivo y el comentario van al registro de actividad.
    const { error: registroError } = await supabase.from("payments").insert({
      user_id: membership.user_id,
      amount: 0,
      currency: "usd",
      plan: membership.plan ?? null,
      status: "refund_requested",
    });
    if (!registroError) {
      const { error: detalleError } = await supabase.from("yayika_activity_log").insert({
        user_id: membership.user_id,
        action: "refund_requested",
        details: JSON.stringify({ reason, comment, requested_at: now.toISOString(), days_since_purchase: Math.round(daysDiff) }),
      });
      if (detalleError) console.warn("[yayika] motivo del reembolso no guardado:", detalleError.message);
    }
    if (registroError) {
      console.error("[yayika] no se pudo registrar la solicitud de reembolso:", registroError.message);
      return new Response(JSON.stringify({ error: "No se pudo registrar la solicitud. Intentalo de nuevo." }), {
        status: 500, headers: { ...CORS, "Content-Type": "application/json" }
      });
    }

    // 4. Procesar reembolso en Stripe
    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY")!;
    let stripeRefunded = false;
    let stripeError = null;

    if (membership.stripe_subscription_id) {
      try {
        // Cancelar suscripción
        const cancelRes = await fetch(
          `https://api.stripe.com/v1/subscriptions/${membership.stripe_subscription_id}`,
          {
            method: "DELETE",
            headers: {
              Authorization: `Bearer ${stripeKey}`,
              "Content-Type": "application/x-www-form-urlencoded"
            },
            body: "prorate=false"
          }
        );

        // Buscar el último invoice del cliente y reembolsarlo
        const invoicesRes = await fetch(
          `https://api.stripe.com/v1/invoices?customer=${membership.stripe_customer_id}&limit=1&status=paid`,
          { headers: { Authorization: `Bearer ${stripeKey}` } }
        );
        const invoicesData = await invoicesRes.json();
        const lastInvoice = invoicesData.data?.[0];

        if (lastInvoice?.charge) {
          const refundRes = await fetch("https://api.stripe.com/v1/refunds", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${stripeKey}`,
              "Content-Type": "application/x-www-form-urlencoded"
            },
            body: `charge=${lastInvoice.charge}&reason=requested_by_customer`
          });
          const refundData = await refundRes.json();
          stripeRefunded = refundData.status === "succeeded" || refundData.status === "pending";
        } else {
          // Trial sin cobro — solo cancelar
          stripeRefunded = true;
        }
      } catch(e) {
        stripeError = e.message;
      }
    }

    // 5. Actualizar membresía a cancelada
    await supabase
      .from("memberships")
      .update({ status: "canceled", canceled_at: now.toISOString() })
      .eq("id", membership.id);

    return new Response(JSON.stringify({
      success: true,
      refunded: stripeRefunded,
      message: stripeRefunded
        ? "Reembolso procesado. Recibirás el dinero en 3–5 días hábiles."
        : "Solicitud registrada. Te contactaremos en 24 horas.",
      stripe_error: stripeError
    }), {
      headers: { ...CORS, "Content-Type": "application/json" }
    });

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { ...CORS, "Content-Type": "application/json" }
    });
  }
});
