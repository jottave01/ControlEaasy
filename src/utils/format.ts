const brlFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const MONTH_NAMES_PT_BR = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
] as const;

export function formatCurrencyBRL(value: number | null | undefined, hidden = false): string {
  if (hidden) {
    return 'R$ ••••••';
  }
  const numeric = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  return brlFormatter.format(numeric);
}

/**
 * Converte digitação numérica livre ("125090") em valor decimal (1250.90) e texto formatado ("R$ 1.250,90").
 */
export function parseCurrencyInput(rawText: string): { numeric: number; formatted: string } {
  const digits = rawText.replace(/\D/g, '');
  if (!digits) {
    return { numeric: 0, formatted: '' };
  }
  const cents = parseInt(digits, 10);
  const numeric = cents / 100;
  return {
    numeric,
    formatted: brlFormatter.format(numeric),
  };
}

/**
 * Retorna "dezembro de 2026" para compor "Saldo de dezembro de 2026".
 */
export function formatMonthYearPTBR(year: number, monthIndexZeroBased: number): string {
  const monthName = MONTH_NAMES_PT_BR[monthIndexZeroBased] ?? MONTH_NAMES_PT_BR[0];
  return `${monthName} de ${year}`;
}

/**
 * Retorna "Dezembro 2026" com inicial maiúscula para cabeçalhos e seletores.
 */
export function formatMonthYearTitlePTBR(year: number, monthIndexZeroBased: number): string {
  const raw = formatMonthYearPTBR(year, monthIndexZeroBased);
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export function formatDateShortPTBR(isoDate: string): string {
  const [year, month, day] = isoDate.split('-');
  if (!year || !month || !day) return isoDate;
  return `${day}/${month}/${year}`;
}

export function toISODateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMonthDateRange(year: number, monthIndexZeroBased: number): {
  startDate: string;
  endDate: string;
} {
  const start = new Date(year, monthIndexZeroBased, 1);
  const end = new Date(year, monthIndexZeroBased + 1, 0);
  return {
    startDate: toISODateString(start),
    endDate: toISODateString(end),
  };
}

export function getTrialRemainingInfo(trialEndsAtISO: string | null | undefined): {
  isActive: boolean;
  daysLeft: number;
  hoursLeft: number;
  label: string;
} {
  if (!trialEndsAtISO) {
    return { isActive: false, daysLeft: 0, hoursLeft: 0, label: 'Período grátis encerrado' };
  }
  const diffMs = new Date(trialEndsAtISO).getTime() - Date.now();
  if (diffMs <= 0) {
    return { isActive: false, daysLeft: 0, hoursLeft: 0, label: 'Período grátis encerrado' };
  }
  const hoursLeft = Math.ceil(diffMs / (1000 * 60 * 60));
  const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  const label =
    daysLeft > 1
      ? `${daysLeft} dias grátis restantes`
      : hoursLeft > 1
        ? `${hoursLeft}h grátis restantes`
        : 'Última hora do teste grátis';
  return { isActive: true, daysLeft, hoursLeft, label };
}
