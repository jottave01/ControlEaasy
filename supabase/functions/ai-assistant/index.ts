// Supabase Edge Function: ai-assistant
// Motor unificado Google Gemini 2.5 Flash para:
// 1) Lançamento inteligente por texto e voz (parse_smart_transaction)
// 2) Extração de fatura de cartão em PDF com detecção 3/10 (extract_invoice_pdf)
// 3) Análise financeira completa do mês com nota, alertas e economia em R$ (analyze_month_finances)

import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const EXPENSE_CATEGORIES = [
  "Mercado", "Combustível", "Peças de Carro", "Contas de Casa", "Celular",
  "Internet", "Cursos", "Lazer", "Compras Online", "Moradia", "Alimentação",
  "Saúde", "Transporte", "Vestuário", "Assinaturas", "Beleza", "Pets",
  "Viagem", "Presentes", "Impostos", "Outros",
];

const INCOME_CATEGORIES = [
  "Salário", "Freelance", "Vendas", "Investimentos", "Reembolso", "Outros",
];

async function callGeminiJSON(parts: Record<string, unknown>[]) {
  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY não configurada nas Secrets da Edge Function.");
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.1,
        },
      }),
    },
  );

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Erro Gemini API: ${errText}`);
  }

  const json = await response.json();
  const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
  return JSON.parse(rawText);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const action = body?.action;

    if (action === "parse_smart_transaction") {
      const prompt = `Você é o assistente financeiro do app brasileiro ControlEasy.
Interprete a frase ou áudio do usuário e retorne APENAS um JSON com:
{
  "transcript": "texto falado ou enviado",
  "type": "income" ou "expense",
  "amount": número decimal em reais (ex: 80.00),
  "category": uma das categorias válidas (Saída: ${EXPENSE_CATEGORIES.join(", ")} | Entrada: ${INCOME_CATEGORIES.join(", ")}),
  "description": "descrição curta em pt-BR",
  "payment_method": "pix" | "credit_card" | "cash" | "boleto" | "transfer"
}`;

      const parts: Record<string, unknown>[] = [{ text: prompt }];
      if (body.audioBase64) {
        parts.push({
          inlineData: {
            mimeType: body.audioMimeType || "audio/m4a",
            data: body.audioBase64,
          },
        });
      }
      if (body.text) {
        parts.push({ text: `Entrada do usuário: "${body.text}"` });
      }

      const result = await callGeminiJSON(parts);
      return new Response(JSON.stringify(result), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "extract_invoice_pdf") {
      const prompt = `Extraia todas as compras da fatura de cartão brasileira (${body.cardName ?? "Cartão"}, referência ${body.referenceMonth}/${body.referenceYear}).
Identifique compras parceladas no formato "3/10" ou "PARC 03/10". Ignore linhas de pagamento de fatura anterior ou saldo anterior.
Retorne APENAS JSON no formato:
{
  "invoiceTotal": número decimal do total da fatura ou null,
  "items": [
    {
      "purchaseDate": "YYYY-MM-DD",
      "description": "nome limpo do estabelecimento",
      "category": uma dentre [${EXPENSE_CATEGORIES.join(", ")}],
      "installmentAmount": valor da parcela nesta fatura (número decimal),
      "currentInstallment": número inteiro (1 se à vista),
      "totalInstallments": número inteiro (1 se à vista)
    }
  ]
}`;

      const parts: Record<string, unknown>[] = [{ text: prompt }];
      if (body.pdfBase64) {
        parts.push({
          inlineData: {
            mimeType: "application/pdf",
            data: body.pdfBase64,
          },
        });
      }
      if (body.rawText) {
        parts.push({ text: `Texto da fatura:\n${body.rawText}` });
      }

      const result = await callGeminiJSON(parts);
      return new Response(JSON.stringify(result), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "analyze_month_finances") {
      const prompt = `Analise os números financeiros mensais do usuário brasileiro no app ControlEasy e retorne APENAS JSON:
{
  "score": inteiro de 0 a 100,
  "gradeLabel": "Saúde Excelente" | "Saúde Equilibrada" | "Requer Atenção" | "Alerta Crítico",
  "summary": "resumo executivo claro em pt-BR",
  "alerts": [{ "id": "str", "severity": "danger" | "warning" | "info", "title": "str", "detail": "str" }],
  "tips": [{ "id": "str", "title": "str", "action": "str", "estimatedMonthlySavings": número em R$ }]
}
Dados do mês: ${JSON.stringify(body.snapshot)}`;

      const result = await callGeminiJSON([{ text: prompt }]);
      return new Response(JSON.stringify(result), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Ação desconhecida" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : "Erro interno na Edge Function",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
