// Supabase Edge Function: mercadopago-checkout
// Cria pagamento Pix instantâneo ou assinatura em Cartão Recorrente (Preapproval) no Mercado Pago
// para o Plano Premium do ControlEasy.

import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const mpAccessToken = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN");
    if (!mpAccessToken) {
      return new Response(
        JSON.stringify({
          error:
            "MERCADOPAGO_ACCESS_TOKEN ainda não configurada nas Secrets do Supabase.",
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const body = await req.json();
    const {
      householdId,
      payerEmail,
      paymentMethod, // 'pix' | 'credit_card'
      amountBRL,
    } = body;

    if (!householdId || !payerEmail || !amountBRL || Number(amountBRL) <= 0) {
      return new Response(
        JSON.stringify({
          error:
            "Defina o valor mensal do Plano Premium em src/constants/plans.ts antes de gerar cobrança.",
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const webhookUrl = Deno.env.get("MERCADOPAGO_WEBHOOK_URL") || undefined;

    if (paymentMethod === "pix") {
      const mpRes = await fetch("https://api.mercadopago.com/v1/payments", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${mpAccessToken}`,
          "Content-Type": "application/json",
          "X-Idempotency-Key": `pix-${householdId}-${Date.now()}`,
        },
        body: JSON.stringify({
          transaction_amount: Number(amountBRL),
          description: "ControlEasy — Plano Premium (30 dias)",
          payment_method_id: "pix",
          external_reference: householdId,
          notification_url: webhookUrl,
          payer: {
            email: payerEmail,
          },
        }),
      });

      const mpData = await mpRes.json();
      if (!mpRes.ok) {
        throw new Error(mpData?.message || "Falha ao gerar Pix no Mercado Pago.");
      }

      const txData = mpData?.point_of_interaction?.transaction_data ?? {};
      return new Response(
        JSON.stringify({
          method: "pix",
          paymentId: String(mpData.id),
          pixCopyPaste: txData.qr_code ?? null,
          pixQrBase64: txData.qr_code_base64 ?? null,
          ticketUrl: txData.ticket_url ?? null,
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // Assinatura em Cartão de Crédito Recorrente (/preapproval)
    const preRes = await fetch("https://api.mercadopago.com/preapproval", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${mpAccessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        reason: "ControlEasy — Assinatura Mensal Plano Premium",
        external_reference: householdId,
        payer_email: payerEmail,
        auto_recurring: {
          frequency: 1,
          frequency_type: "months",
          transaction_amount: Number(amountBRL),
          currency_id: "BRL",
        },
        back_url: "controleasy://plans",
        status: "pending",
      }),
    });

    const preData = await preRes.json();
    if (!preRes.ok) {
      throw new Error(
        preData?.message || "Falha ao iniciar assinatura recorrente no Mercado Pago.",
      );
    }

    return new Response(
      JSON.stringify({
        method: "credit_card",
        preapprovalId: String(preData.id),
        checkoutUrl: preData.init_point ?? null,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : "Erro ao processar pagamento",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
