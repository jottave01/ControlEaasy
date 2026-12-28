export type PlanCode = 'free' | 'premium';

export type PremiumFeatureKey =
  | 'smart_input'
  | 'pdf_invoice_import'
  | 'month_end_forecast'
  | 'family_mode'
  | 'full_ai_analysis'
  | 'android_widget';

export interface PlanDefinition {
  code: PlanCode;
  name: string;
  badge: string;
  /**
   * Valor será definido posteriormente pelo proprietário do produto.
   * Quando null, a UI exibe "Valor em breve" mantendo toda a jornada de assinatura pronta.
   */
  monthlyPriceBRL: number | null;
  priceLabel: string;
  description: string;
  highlights: string[];
}

export const FREE_TRIAL_DAYS = 3;

export const PLANS: Record<PlanCode, PlanDefinition> = {
  free: {
    code: 'free',
    name: 'Plano Grátis',
    badge: '3 dias com tudo liberado',
    monthlyPriceBRL: 0,
    priceLabel: 'R$ 0,00',
    description:
      'Experimente 100% dos recursos Premium gratuitamente por 3 dias. Após o período de teste, continue controlando lançamentos, orçamento, cartões e dívidas.',
    highlights: [
      'Tudo incluso nos primeiros 3 dias de teste grátis',
      'Lançamentos ilimitados de entradas e saídas',
      'Orçamento mensal por categoria com alertas de 80% e 100%',
      'Controle manual de cartões de crédito, faturas e dívidas',
    ],
  },
  premium: {
    code: 'premium',
    name: 'Plano Premium',
    badge: 'Mais escolhido',
    monthlyPriceBRL: null, // Defina aqui o valor em R$ (ex.: 19.90) quando desejar ativar cobrança real
    priceLabel: 'Valor a definir',
    description:
      'Automação total com Inteligência Artificial, importação automática de faturas em PDF, modo casal e widget na tela inicial.',
    highlights: [
      'Lançamento inteligente por texto e voz com IA',
      'Importação automática de fatura em PDF com revisão',
      'Previsão inteligente de fim de mês com alerta de saldo',
      'Modo Casal / Família em tempo real em outro celular',
      'Análise financeira completa por IA com dicas em R$',
      'Widget de saldo na tela inicial (Android)',
    ],
  },
};

export const PREMIUM_FEATURE_LABELS: Record<
  PremiumFeatureKey,
  { title: string; description: string }
> = {
  smart_input: {
    title: 'Lançamento Inteligente por Texto e Voz',
    description: 'Fale ou digite como conversa e deixe a IA categorizar e preencher tudo.',
  },
  pdf_invoice_import: {
    title: 'Importação Automática de Fatura em PDF',
    description: 'Envie o PDF do banco e importe compras à vista e parceladas sem digitar uma por uma.',
  },
  month_end_forecast: {
    title: 'Previsão de Fim de Mês',
    description: 'Saiba com quanto vai fechar o mês e receba alertas antes de faltar saldo.',
  },
  family_mode: {
    title: 'Modo Casal e Família',
    description: 'Compartilhe o mesmo orçamento com outra pessoa, vendo quem lançou cada gasto.',
  },
  full_ai_analysis: {
    title: 'Análise Completa de IA',
    description: 'Nota de saúde financeira, diagnóstico de faturas e dicas práticas de economia em R$.',
  },
  android_widget: {
    title: 'Widget de Saldo na Tela Inicial',
    description: 'Acompanhe saldo, entradas e saídas direto na tela inicial do Android.',
  },
};
