import { supabase } from '@/lib/supabase';
import { toISODateString } from '@/utils/format';

export interface ExtractedInvoiceItem {
  tempId: string;
  purchaseDate: string; // YYYY-MM-DD
  description: string;
  cleanDescription: string;
  category: string;
  installmentAmount: number;
  currentInstallment: number;
  totalInstallments: number;
  remainingAfterThis: number;
  remainingIncludingThis: number;
  dedupFingerprint: string;
  alreadyImported: boolean;
  selected: boolean;
}

export interface ExtractedInvoiceResult {
  detectedInvoiceTotal: number | null;
  items: ExtractedInvoiceItem[];
  usedCloudAI: boolean;
}

const MONTH_ABBR_MAP: Record<string, number> = {
  jan: 0,
  fev: 1,
  mar: 2,
  abr: 3,
  mai: 4,
  jun: 5,
  jul: 6,
  ago: 7,
  set: 8,
  out: 9,
  nov: 10,
  dez: 11,
};

const CATEGORY_KEYWORDS: { category: string; keywords: string[] }[] = [
  {
    category: 'Combustível',
    keywords: ['posto', 'shell', 'ipiranga', 'petrobras', 'combustivel', 'gasolina', 'etanol', 'auto posto'],
  },
  {
    category: 'Mercado',
    keywords: ['mercado', 'supermercado', 'atacadao', 'assai', 'carrefour', 'pao de acucar', 'extra', 'hortifruti', 'sacolao'],
  },
  {
    category: 'Alimentação',
    keywords: ['ifood', 'rappi', 'restaurante', 'lanchonete', 'padaria', 'burger', 'mcdonald', 'outback', 'pizza', 'cafe', 'sushi', 'acai'],
  },
  {
    category: 'Transporte',
    keywords: ['uber', '99app', '99 pop', '99*', 'pedagio', 'sem parar', 'veloe', 'estacionamento', 'azul', 'latam', 'gol'],
  },
  {
    category: 'Peças de Carro',
    keywords: ['autope', 'pneu', 'oficina', 'mecanica', 'bateria', 'auto center'],
  },
  {
    category: 'Saúde',
    keywords: ['droga', 'farmacia', 'drogasil', 'raia', 'pague menos', 'panvel', 'clinica', 'hospital', 'laboratorio', 'consulta'],
  },
  {
    category: 'Assinaturas',
    keywords: ['netflix', 'spotify', 'youtube', 'google one', 'icloud', 'apple.com/bill', 'disney', 'hbo', 'prime video', 'chatgpt', 'openai'],
  },
  {
    category: 'Compras Online',
    keywords: ['mercadolivre', 'mercado livre', 'meli', 'amazon', 'shopee', 'magalu', 'magazine', 'aliexpress', 'shein', 'kabum'],
  },
  {
    category: 'Vestuário',
    keywords: ['renner', 'riachuelo', 'cea', 'c&a', 'zara', 'centauro', 'netshoes', 'nike', 'adidas', 'roupa'],
  },
  {
    category: 'Internet',
    keywords: ['vivo fibra', 'claro nxt', 'oi fibra', 'brisanet', 'internet', 'banda larga'],
  },
  {
    category: 'Celular',
    keywords: ['tim', 'vivo', 'claro', 'recarga'],
  },
  {
    category: 'Pets',
    keywords: ['petz', 'cobasi', 'petlove', 'petshop', 'veterin'],
  },
  {
    category: 'Cursos',
    keywords: ['udemy', 'alura', 'rocketseat', 'hotmart', 'kiwify', 'eduzz', 'curso', 'faculdade', 'escola'],
  },
  {
    category: 'Beleza',
    keywords: ['boticario', 'natura', 'sephora', 'salao', 'barbearia', 'estetica'],
  },
  {
    category: 'Lazer',
    keywords: ['cinema', 'ingresso', 'sympla', 'steam', 'playstation', 'xbox', 'nintendo', 'bar '],
  },
  {
    category: 'Viagem',
    keywords: ['airbnb', 'booking', 'hotel', 'decolar', 'hoteis'],
  },
];

export function inferCategoryFromDescription(description: string): string {
  const normalized = description
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  for (const rule of CATEGORY_KEYWORDS) {
    if (rule.keywords.some((kw) => normalized.includes(kw))) {
      return rule.category;
    }
  }
  return 'Compras Online';
}

export function normalizePurchaseMerchant(rawDescription: string): string {
  return rawDescription
    .replace(/\b(?:parc(?:ela)?\.?\s*)?\d{1,2}\s*(?:\/|de)\s*\d{1,2}\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildPurchaseDedupFingerprint(params: {
  cleanDescription: string;
  installmentAmount: number;
  totalInstallments: number;
  purchaseDate: string;
}): string {
  const slug = params.cleanDescription
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');

  const amt = params.installmentAmount.toFixed(2);
  if (params.totalInstallments > 1) {
    // Para compras parceladas, o fingerprint independe do número da parcela atual (ex.: 2/10 vs 3/10)
    // evitando duplicar uma compra já importada em faturas anteriores!
    return `inst|${slug}|${amt}|${params.totalInstallments}`;
  }
  return `single|${slug}|${params.purchaseDate}|${amt}`;
}

function parseBRLNumber(raw: string): number {
  const cleaned = raw.replace(/[^\d.,-]/g, '').trim();
  if (!cleaned) return 0;
  if (cleaned.includes(',')) {
    return Number(cleaned.replace(/\./g, '').replace(',', '.')) || 0;
  }
  return Number(cleaned) || 0;
}

/**
 * Decodifica texto legível de streams PDF básicos sem dependências pesadas de Node.
 */
export function extractRawTextFromPdfBase64(base64Content: string): string {
  try {
    const binary =
      typeof atob === 'function'
        ? atob(base64Content)
        : '';
    if (!binary) return '';

    const chunks: string[] = [];
    // Extrai strings literais entre parênteses nos blocos de texto PDF: (MERCADO LIVRE 03/10)
    const literalRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)/g;
    let match: RegExpExecArray | null;
    while ((match = literalRegex.exec(binary)) !== null) {
      const decoded = match[1]
        .replace(/\\n/g, '\n')
        .replace(/\\r/g, '\n')
        .replace(/\\\(/g, '(')
        .replace(/\\\)/g, ')')
        .replace(/\\\\/g, '\\');
      if (/[A-Za-z0-9]/.test(decoded)) {
        chunks.push(decoded);
      }
    }

    return chunks.join(' ').replace(/\s{2,}/g, '\n');
  } catch {
    return '';
  }
}

export function parseInvoiceTextLines(
  rawText: string,
  refYear: number,
  refMonthZeroBased: number,
  existingFingerprints: Set<string>,
): { detectedTotal: number | null; items: ExtractedInvoiceItem[] } {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 6);

  let detectedTotal: number | null = null;
  const items: ExtractedInvoiceItem[] = [];

  const totalRegex =
    /(?:total\s+da\s+fatura|valor\s+total|total\s+a\s+pagar)[^\d]*?(?:R\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2})/i;
  const fullTotalMatch = totalRegex.exec(rawText);
  if (fullTotalMatch) {
    detectedTotal = parseBRLNumber(fullTotalMatch[1]);
  }

  // Padrões comuns de faturas brasileiras:
  // "14/12 MERCADO LIVRE 3/10 R$ 150,00"
  // "14 DEZ POSTO SHELL 85,90"
  const lineRegex =
    /^(?:(\d{1,2})[\/.\s-](\d{1,2}|jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)(?:[\/.\s-](\d{2,4}))?\s+)?(.+?)\s+(?:R\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2})$/i;

  const installmentRegex = /\b(?:parc(?:ela)?\.?\s*)?(\d{1,2})\s*(?:\/|de)\s*(\d{1,2})\b/i;

  lines.forEach((line, idx) => {
    const lower = line.toLowerCase();
    if (
      lower.includes('total da fatura') ||
      lower.includes('pagamento recebido') ||
      lower.includes('saldo anterior') ||
      lower.includes('pagamento minimo') ||
      lower.includes('limite total')
    ) {
      if (!detectedTotal) {
        const m = totalRegex.exec(line);
        if (m) detectedTotal = parseBRLNumber(m[1]);
      }
      return;
    }

    const match = lineRegex.exec(line);
    if (!match) return;

    const [, dayStr, monthToken, yearToken, rawDesc, amountStr] = match;
    const amount = parseBRLNumber(amountStr);
    if (amount <= 0) return;

    let purchaseDate = toISODateString(new Date(refYear, refMonthZeroBased, 1));
    if (dayStr && monthToken) {
      const day = Math.min(Math.max(parseInt(dayStr, 10) || 1, 1), 31);
      const monthLower = monthToken.toLowerCase();
      const monthIdx =
        MONTH_ABBR_MAP[monthLower] !== undefined
          ? MONTH_ABBR_MAP[monthLower]
          : Math.max((parseInt(monthToken, 10) || refMonthZeroBased + 1) - 1, 0);
      const parsedYear = yearToken
        ? yearToken.length === 2
          ? 2000 + parseInt(yearToken, 10)
          : parseInt(yearToken, 10)
        : monthIdx > refMonthZeroBased
          ? refYear - 1
          : refYear;
      purchaseDate = toISODateString(new Date(parsedYear, monthIdx, day));
    }

    let currentInstallment = 1;
    let totalInstallments = 1;
    const instMatch = installmentRegex.exec(rawDesc);
    if (instMatch) {
      const cur = parseInt(instMatch[1], 10);
      const tot = parseInt(instMatch[2], 10);
      if (cur >= 1 && tot >= cur && tot <= 48) {
        currentInstallment = cur;
        totalInstallments = tot;
      }
    }

    const cleanDescription = normalizePurchaseMerchant(rawDesc) || rawDesc.trim();
    const dedupFingerprint = buildPurchaseDedupFingerprint({
      cleanDescription,
      installmentAmount: amount,
      totalInstallments,
      purchaseDate,
    });
    const alreadyImported = existingFingerprints.has(dedupFingerprint);
    const remainingAfterThis = Math.max(totalInstallments - currentInstallment, 0);
    const remainingIncludingThis = remainingAfterThis + 1;

    items.push({
      tempId: `pdf-item-${Date.now()}-${idx}`,
      purchaseDate,
      description: rawDesc.trim(),
      cleanDescription,
      category: inferCategoryFromDescription(cleanDescription),
      installmentAmount: amount,
      currentInstallment,
      totalInstallments,
      remainingAfterThis,
      remainingIncludingThis,
      dedupFingerprint,
      alreadyImported,
      selected: !alreadyImported,
    });
  });

  return { detectedTotal, items };
}

export async function extractInvoiceFromPdfOrText(params: {
  pdfBase64?: string;
  pastedText?: string;
  cardName: string;
  refYear: number;
  refMonthZeroBased: number;
  existingFingerprints: Set<string>;
  isSupabaseConfigured: boolean;
}): Promise<ExtractedInvoiceResult> {
  // 1. Tenta extração multimodal via IA na Edge Function do Supabase (quando configurada)
  if (params.isSupabaseConfigured && (params.pdfBase64 || params.pastedText)) {
    try {
      const { data, error } = await supabase.functions.invoke('ai-assistant', {
        body: {
          action: 'extract_invoice_pdf',
          pdfBase64: params.pdfBase64,
          rawText: params.pastedText,
          cardName: params.cardName,
          referenceYear: params.refYear,
          referenceMonth: params.refMonthZeroBased + 1,
        },
      });

      if (!error && data && Array.isArray(data.items) && data.items.length > 0) {
        const aiItems: ExtractedInvoiceItem[] = data.items.map(
          (
            raw: {
              purchaseDate?: string;
              description?: string;
              category?: string;
              installmentAmount?: number;
              currentInstallment?: number;
              totalInstallments?: number;
            },
            idx: number,
          ) => {
            const currentInstallment = Math.max(Number(raw.currentInstallment) || 1, 1);
            const totalInstallments = Math.max(
              Number(raw.totalInstallments) || currentInstallment,
              currentInstallment,
            );
            const installmentAmount = Math.max(Number(raw.installmentAmount) || 0, 0.01);
            const description = (raw.description ?? 'Compra no cartão').trim();
            const cleanDescription =
              normalizePurchaseMerchant(description) || description;
            const purchaseDate =
              raw.purchaseDate && /^\d{4}-\d{2}-\d{2}$/.test(raw.purchaseDate)
                ? raw.purchaseDate
                : toISODateString(new Date(params.refYear, params.refMonthZeroBased, 1));

            const dedupFingerprint = buildPurchaseDedupFingerprint({
              cleanDescription,
              installmentAmount,
              totalInstallments,
              purchaseDate,
            });
            const alreadyImported = params.existingFingerprints.has(dedupFingerprint);
            const remainingAfterThis = Math.max(totalInstallments - currentInstallment, 0);

            return {
              tempId: `ai-pdf-${Date.now()}-${idx}`,
              purchaseDate,
              description,
              cleanDescription,
              category: raw.category || inferCategoryFromDescription(cleanDescription),
              installmentAmount,
              currentInstallment,
              totalInstallments,
              remainingAfterThis,
              remainingIncludingThis: remainingAfterThis + 1,
              dedupFingerprint,
              alreadyImported,
              selected: !alreadyImported,
            };
          },
        );

        return {
          detectedInvoiceTotal:
            typeof data.invoiceTotal === 'number' ? data.invoiceTotal : null,
          items: aiItems,
          usedCloudAI: true,
        };
      }
    } catch {
      // Continua para o extrator local resiliente abaixo
    }
  }

  // 2. Extração local de texto do PDF + parser inteligente de faturas brasileiras
  const combinedText = [
    params.pastedText ?? '',
    params.pdfBase64 ? extractRawTextFromPdfBase64(params.pdfBase64) : '',
  ]
    .filter(Boolean)
    .join('\n');

  const parsed = parseInvoiceTextLines(
    combinedText,
    params.refYear,
    params.refMonthZeroBased,
    params.existingFingerprints,
  );

  return {
    detectedInvoiceTotal: parsed.detectedTotal,
    items: parsed.items,
    usedCloudAI: false,
  };
}
