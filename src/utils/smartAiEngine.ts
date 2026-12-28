import type { PaymentMethodId, TransactionType } from '@/constants/categories';
import type { BudgetCategoryProgress } from '@/hooks/useBudgets';
import type { CreditCardWithLimits } from '@/hooks/useCards';
import type { ForecastDeficitAlert } from '@/hooks/useMonthCommitmentsAndForecast';
import type { CategoryBreakdownItem } from '@/hooks/useTransactions';
import { supabase } from '@/lib/supabase';
import { formatCurrencyBRL } from '@/utils/format';
import { inferCategoryFromDescription } from '@/utils/invoicePdfExtractor';

export interface ParsedSmartTransaction {
  type: TransactionType;
  amount: number;
  category: string;
  description: string;
  payment_method: PaymentMethodId;
  confidenceNote: string;
}

export interface AIHealthAlert {
  id: string;
  severity: 'danger' | 'warning' | 'info';
  title: string;
  detail: string;
}

export interface AISavingsTip {
  id: string;
  title: string;
  action: string;
  estimatedMonthlySavings: number;
}

export interface AIFinancialAnalysis {
  score: number; // 0 .. 100
  gradeLabel: string;
  summary: string;
  alerts: AIHealthAlert[];
  tips: AISavingsTip[];
}

const INCOME_TRIGGERS = [
  'recebi',
  'ganhei',
  'entrou',
  'depositaram',
  'caiu',
  'salario',
  'freela',
  'freelance',
  'reembolso',
  'vendi',
  'dividendo',
  'rendimento',
];

function inferIncomeCategory(normalized: string): string {
  if (normalized.includes('salario') || normalized.includes('holerite') || normalized.includes('adiantamento')) {
    return 'Salário';
  }
  if (normalized.includes('freela') || normalized.includes('projeto') || normalized.includes('servico')) {
    return 'Freelance';
  }
  if (normalized.includes('vendi') || normalized.includes('venda') || normalized.includes('cliente')) {
    return 'Vendas';
  }
  if (
    normalized.includes('dividendo') ||
    normalized.includes('rendimento') ||
    normalized.includes('cdb') ||
    normalized.includes('invest')
  ) {
    return 'Investimentos';
  }
  if (normalized.includes('reembolso') || normalized.includes('estorno')) {
    return 'Reembolso';
  }
  return 'Outros';
}

function inferExpenseCategorySmart(normalized: string, rawText: string): string {
  if (normalized.includes('mercado') || normalized.includes('supermercado') || normalized.includes('feira')) {
    return 'Mercado';
  }
  if (normalized.includes('combustivel') || normalized.includes('gasolina') || normalized.includes('etanol') || normalized.includes('abasteci')) {
    return 'Combustível';
  }
  if (normalized.includes('peca') || normalized.includes('oficina') || normalized.includes('pneu') || normalized.includes('oleo')) {
    return 'Peças de Carro';
  }
  if (normalized.includes('luz') || normalized.includes('agua') || normalized.includes('energia') || normalized.includes('condominio') || normalized.includes('gas')) {
    return 'Contas de Casa';
  }
  if (normalized.includes('aluguel') || normalized.includes('iptu') || normalized.includes('moradia')) {
    return 'Moradia';
  }
  if (normalized.includes('celular') || normalized.includes('recarga')) {
    return 'Celular';
  }
  if (normalized.includes('internet') || normalized.includes('fibra') || normalized.includes('wifi')) {
    return 'Internet';
  }
  if (normalized.includes('curso') || normalized.includes('faculdade') || normalized.includes('livro')) {
    return 'Cursos';
  }
  if (normalized.includes('almoco') || normalized.includes('jantar') || normalized.includes('lanche') || normalized.includes('pizza') || normalized.includes('restaurante') || normalized.includes('ifood') || normalized.includes('cafe')) {
    return 'Alimentação';
  }
  if (normalized.includes('farmacia') || normalized.includes('remedio') || normalized.includes('medico') || normalized.includes('exame') || normalized.includes('dentista')) {
    return 'Saúde';
  }
  if (normalized.includes('uber') || normalized.includes('onibus') || normalized.includes('metro') || normalized.includes('estacionamento') || normalized.includes('pedagio')) {
    return 'Transporte';
  }
  if (normalized.includes('roupa') || normalized.includes('tenis') || normalized.includes('camisa') || normalized.includes('sapato')) {
    return 'Vestuário';
  }
  if (normalized.includes('assinatura') || normalized.includes('netflix') || normalized.includes('spotify')) {
    return 'Assinaturas';
  }
  if (normalized.includes('cabelo') || normalized.includes('barbearia') || normalized.includes('salao') || normalized.includes('perfume') || normalized.includes('maquiagem')) {
    return 'Beleza';
  }
  if (normalized.includes('racao') || normalized.includes('pet') || normalized.includes('veterinario')) {
    return 'Pets';
  }
  if (normalized.includes('viagem') || normalized.includes('hotel') || normalized.includes('passagem')) {
    return 'Viagem';
  }
  if (normalized.includes('presente') || normalized.includes('aniversario')) {
    return 'Presentes';
  }
  if (normalized.includes('imposto') || normalized.includes('ipva') || normalized.includes('darf') || normalized.includes('mei')) {
    return 'Impostos';
  }
  if (normalized.includes('cinema') || normalized.includes('bar') || normalized.includes('passeio') || normalized.includes('festa') || normalized.includes('lazer')) {
    return 'Lazer';
  }
  const byMerchant = inferCategoryFromDescription(rawText);
  if (byMerchant !== 'Compras Online' || normalized.includes('online') || normalized.includes('shopee') || normalized.includes('amazon') || normalized.includes('mercado livre')) {
    return byMerchant;
  }
  return 'Outros';
}

function inferPaymentMethod(normalized: string): PaymentMethodId {
  if (normalized.includes('cartao') || normalized.includes('credito')) return 'credit_card';
  if (normalized.includes('dinheiro') || normalized.includes('especie')) return 'cash';
  if (normalized.includes('boleto')) return 'boleto';
  if (normalized.includes('transferencia') || normalized.includes('ted') || normalized.includes('doc')) {
    return 'transfer';
  }
  return 'pix';
}

export function parseSmartPhraseLocally(phrase: string): ParsedSmartTransaction | null {
  const clean = phrase.trim();
  if (!clean) return null;

  const normalized = clean
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  // Suporta "80", "80,50", "1.250,90", "2 mil"
  let amount = 0;
  const milMatch = /(\d+(?:[.,]\d+)?)\s*mil\b/i.exec(normalized);
  if (milMatch) {
    amount = (Number(milMatch[1].replace(',', '.')) || 0) * 1000;
  } else {
    const numMatch = /(?:r\$\s*)?(\d{1,3}(?:\.\d{3})*(?:,\d{1,2})|\d+(?:[.,]\d{1,2})?)/.exec(
      normalized,
    );
    if (numMatch) {
      const token = numMatch[1];
      if (token.includes(',')) {
        amount = Number(token.replace(/\./g, '').replace(',', '.')) || 0;
      } else {
        amount = Number(token) || 0;
      }
    }
  }

  if (amount <= 0) {
    return null;
  }

  const isIncome = INCOME_TRIGGERS.some((kw) => normalized.includes(kw));
  const type: TransactionType = isIncome ? 'income' : 'expense';
  const payment_method = inferPaymentMethod(normalized);
  const category = isIncome
    ? inferIncomeCategory(normalized)
    : inferExpenseCategorySmart(normalized, clean);

  // Limpa verbos e valores para gerar uma descrição elegante
  let desc = clean
    .replace(/^(?:gastei|paguei|comprei|abasteci|recebi|ganhei|entrou)\s+/i, '')
    .replace(/(?:r\$\s*)?\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?(?:\s*reais|\s*mil)?/gi, '')
    .replace(/\b(?:no\s+pix|via\s+pix|no\s+cart[aã]o|em\s+dinheiro|no\s+boleto|por\s+transfer[eê]ncia)\b/gi, '')
    .replace(/^\s*(?:de|do|da|em|no|na|com|pelo|pela)\s+/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!desc || desc.length < 2) {
    desc = category;
  } else {
    desc = desc.charAt(0).toUpperCase() + desc.slice(1);
  }

  return {
    type,
    amount,
    category,
    description: desc,
    payment_method,
    confidenceNote: 'Interpretado instantaneamente em português',
  };
}

export async function interpretSmartInputWithAI(params: {
  text?: string;
  audioBase64?: string;
  audioMimeType?: string;
  isSupabaseConfigured: boolean;
}): Promise<ParsedSmartTransaction | null> {
  if (params.isSupabaseConfigured && (params.audioBase64 || params.text)) {
    try {
      const { data, error } = await supabase.functions.invoke('ai-assistant', {
        body: {
          action: 'parse_smart_transaction',
          text: params.text,
          audioBase64: params.audioBase64,
          audioMimeType: params.audioMimeType ?? 'audio/m4a',
        },
      });

      if (!error && data && Number(data.amount) > 0) {
        return {
          type: data.type === 'income' ? 'income' : 'expense',
          amount: Number(data.amount),
          category: data.category || 'Outros',
          description: data.description || data.category || 'Lançamento inteligente',
          payment_method: data.payment_method || 'pix',
          confidenceNote: data.transcript
            ? `Voz reconhecida: “${data.transcript}”`
            : 'Interpretado pela IA do ControlEasy',
        };
      }
    } catch {
      // Fallback para o interpretador local abaixo
    }
  }

  if (params.text) {
    return parseSmartPhraseLocally(params.text);
  }
  return null;
}

export function buildLocalFinancialAnalysis(params: {
  totalIncome: number;
  totalExpense: number;
  balance: number;
  projectedEndBalance: number;
  pendingCommitmentsTotal: number;
  deficitAlert: ForecastDeficitAlert | null;
  expenseByCategory: CategoryBreakdownItem[];
  budgetItems: BudgetCategoryProgress[];
  cards: CreditCardWithLimits[];
  monthlyDebtCommitment: number;
}): AIFinancialAnalysis {
  let score = 78;
  const alerts: AIHealthAlert[] = [];
  const tips: AISavingsTip[] = [];

  const totalOutflow = params.totalExpense + params.pendingCommitmentsTotal;

  // 1. Relação Entradas vs Saídas + Compromissos
  if (params.totalIncome > 0) {
    const commitmentRatio = totalOutflow / params.totalIncome;
    if (commitmentRatio <= 0.7) {
      score += 14;
    } else if (commitmentRatio <= 0.9) {
      score += 4;
    } else if (commitmentRatio > 1) {
      score -= 22;
      alerts.push({
        id: 'cashflow-negative',
        severity: 'danger',
        title: 'Saídas e compromissos superam as entradas do mês',
        detail: `Seus gastos realizados mais compromissos a vencer somam ${formatCurrencyBRL(
          totalOutflow,
        )}, acima das entradas de ${formatCurrencyBRL(params.totalIncome)}.`,
      });
    }
  } else if (params.totalExpense > 0) {
    score -= 12;
    alerts.push({
      id: 'no-income-logged',
      severity: 'info',
      title: 'Registre suas entradas do mês',
      detail:
        'Você já lançou saídas, mas nenhuma entrada foi registrada ainda neste mês para equilibrar o cálculo da taxa de poupança.',
    });
  }

  // 2. Orçamentos estourando ou > 80%
  for (const b of params.budgetItems) {
    if (b.level === 'exceeded') {
      score -= 9;
      alerts.push({
        id: `budget-exc-${b.category}`,
        severity: 'danger',
        title: `Orçamento de ${b.category} estourou (${Math.round(b.percentage)}%)`,
        detail: `Você gastou ${formatCurrencyBRL(b.spent)} contra o teto definido de ${formatCurrencyBRL(
          b.monthlyLimit,
        )}.`,
      });
      tips.push({
        id: `tip-budget-${b.category}`,
        title: `Retomar o teto de ${b.category} no próximo ciclo`,
        action: `Voltar ${b.category} para dentro do limite planejado evita o excesso atual.`,
        estimatedMonthlySavings: Math.max(b.spent - b.monthlyLimit, 25),
      });
    } else if (b.level === 'warning') {
      score -= 4;
      alerts.push({
        id: `budget-warn-${b.category}`,
        severity: 'warning',
        title: `${b.category} atingiu ${Math.round(b.percentage)}% do orçamento`,
        detail: `Restam apenas ${formatCurrencyBRL(b.remaining)} disponíveis até o fim do mês.`,
      });
    }
  }

  // 3. Cartões perto do limite
  for (const card of params.cards) {
    if (card.usagePercentage >= 80) {
      score -= 8;
      alerts.push({
        id: `card-high-${card.id}`,
        severity: card.usagePercentage >= 92 ? 'danger' : 'warning',
        title: `Cartão ${card.name} com ${Math.round(card.usagePercentage)}% do limite comprometido`,
        detail: `Limite livre atual de ${formatCurrencyBRL(
          card.freeLimit,
        )} sobre ${formatCurrencyBRL(card.total_limit)}. Evite novos parcelamentos até pagar a próxima fatura.`,
      });
    }
  }

  // 4. Peso das parcelas e faturas
  if (
    params.totalIncome > 0 &&
    (params.pendingCommitmentsTotal + params.monthlyDebtCommitment) / params.totalIncome > 0.35
  ) {
    score -= 7;
    alerts.push({
      id: 'installments-heavy',
      severity: 'warning',
      title: 'Parcelas e faturas estão pesando na renda mensal',
      detail: `Mais de 35% da sua renda do mês está comprometida com faturas e contratos parcelados (${formatCurrencyBRL(
        params.pendingCommitmentsTotal,
      )} ainda a vencer).`,
    });
  }

  if (params.deficitAlert) {
    score -= 10;
    alerts.push({
      id: 'deficit-next-due',
      severity: 'danger',
      title: `Risco no vencimento: ${params.deficitAlert.commitmentTitle}`,
      detail: `Pelo ritmo atual, faltariam ${formatCurrencyBRL(
        params.deficitAlert.shortfallAmount,
      )} para cobrir ${formatCurrencyBRL(params.deficitAlert.commitmentAmount)}.`,
    });
  }

  // 5. Dicas práticas de economia com estimativa em R$ baseadas nas maiores categorias
  for (const topCat of params.expenseByCategory.slice(0, 3)) {
    const alreadyHasTip = tips.some((t) => t.title.includes(topCat.category));
    if (alreadyHasTip || topCat.amount < 40) continue;

    const cutRate =
      topCat.category === 'Lazer' ||
      topCat.category === 'Compras Online' ||
      topCat.category === 'Alimentação' ||
      topCat.category === 'Assinaturas'
        ? 0.2
        : 0.12;

    const savings = Math.round(topCat.amount * cutRate);
    if (savings >= 15) {
      tips.push({
        id: `tip-cat-${topCat.category}`,
        title: `Otimizar gastos em ${topCat.category} (${Math.round(topCat.percentage)}% das saídas)`,
        action: `Reduzir cerca de ${Math.round(
          cutRate * 100,
        )}% nessa categoria revisando compras por impulso ou recorrências.`,
        estimatedMonthlySavings: savings,
      });
    }
  }

  if (tips.length === 0) {
    tips.push({
      id: 'tip-reserve',
      title: 'Automatizar reserva logo na entrada da renda',
      action:
        'Separe ao menos 10% de cada entrada em Investimentos assim que cair na conta para blindar seu saldo.',
      estimatedMonthlySavings:
        params.totalIncome > 0 ? Math.round(params.totalIncome * 0.1) : 150,
    });
  }

  const clampedScore = Math.max(Math.min(Math.round(score), 100), 12);
  const gradeLabel =
    clampedScore >= 85
      ? 'Saúde Excelente'
      : clampedScore >= 70
        ? 'Saúde Equilibrada'
        : clampedScore >= 50
          ? 'Requer Atenção'
          : 'Alerta Crítico';

  const totalPotentialSavings = tips.reduce(
    (acc, t) => acc + t.estimatedMonthlySavings,
    0,
  );

  const summary =
    params.totalIncome === 0 && params.totalExpense === 0
      ? 'Registre suas primeiras entradas, gastos e cartões neste mês para receber uma leitura personalizada completa do seu fluxo financeiro.'
      : `Neste mês você soma ${formatCurrencyBRL(params.totalIncome)} em entradas e ${formatCurrencyBRL(
          params.totalExpense,
        )} em saídas realizadas, com tendência de fechar o mês em ${formatCurrencyBRL(
          params.projectedEndBalance,
        )}. Aplicando as recomendações abaixo, você pode economizar cerca de ${formatCurrencyBRL(
          totalPotentialSavings,
        )} por mês.`;

  return {
    score: clampedScore,
    gradeLabel,
    summary,
    alerts,
    tips,
  };
}
