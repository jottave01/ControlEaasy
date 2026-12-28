// Supabase Edge Function: mercadopago-webhook
// Recebe notificações de pagamento Pix e Assinatura Recorrente (preapproval) do Mercado Pago
// e ativa automaticamente o Plano Premium na tabela public.subscriptions.

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

Deno.serve(async (req: Request) => {
  try {
    const mpAccessToken = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!mpAccessToken || !supabaseUrl || !serviceRoleKey) {
      return new Response("Configuração pendente", { status: 500 });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const payload = await req.json();
    const eventType = payload?.type || payload?.topic || "unknown";
    const resourceId = payload?.data?.id || payload?.id;

    if (!resourceId) {
      return new Response(JSON.stringify({ received: true }), { status: 200 });
    }

    if (eventType === "payment") {
      const payRes = await fetch(
        `https://api.mercadopago.com/v1/payments/${resourceId}`,
        { headers: { Authorization: `Bearer ${mpAccessToken}` } },
      );
      const payData = await payRes.json();
      const householdId = payData?.external_reference;

      if (householdId) {
        await adminClient.from("payment_events").insert({
          household_id: householdId,
          mp_payment_id: String(resourceId),
          event_type: "payment",
          amount: Number(payData.transaction_amount) || null,
          status: String(payData.status || "unknown"),
          raw_payload: payData,
        });

        if (payData.status === "approved") {
          const periodEnd = new Date(
            Date.now() + 30 * 24 * 60 * 60 * 1000,
          ).toISOString();
          await adminClient
            .from("subscriptions")
            .update({
              plan_code: "premium",
              status: "active",
              payment_method: "pix",
              mp_last_payment_id: String(resourceId),
              current_period_end: periodEnd,
            })
            .eq("household_id", householdId);
        }
      }
    } else if (
      eventType === "subscription_preapproval" ||
      eventType === "preapproval"
    ) {
      const subRes = await fetch(
        `https://api.mercadopago.com/preapproval/${resourceId}`,
        { headers: { Authorization: `Bearer ${mpAccessToken}` } },
      );
      const subData = await subRes.json();
      const householdId = subData?.external_reference;

      if (householdId) {
        await adminClient.from("payment_events").insert({
          household_id: householdId,
          mp_payment_id: String(resourceId),
          event_type: "subscription_preapproval",
          amount: Number(subData?.auto_recurring?.transaction_amount) || null,
          status: String(subData.status || "unknown"),
          raw_payload: subData,
        });

        if (subData.status === "authorized") {
          const periodEnd = new Date(
            Date.now() + 31 * 24 * 60 * 60 * 1000,
          ).toISOString();
          await adminClient
            .from("subscriptions")
            .update({
              plan_code: "premium",
              status: "active",
              payment_method: "credit_card",
              mp_preapproval_id: String(resourceId),
              current_period_end: periodEnd,
            })
            .eq("household_id", householdId);
        }
      }
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : "Erro webhook",
      }),
      { status: 500 },
    );
  }
});
