import { useMemo } from 'react';

import { useCreditCardsOverview } from '@/hooks/useCards';
import { buildDueDateInMonth, useDebts } from '@/hooks/useDebts';
import { useMonthlyTransactions } from '@/hooks/useTransactions';
import { toISODateString } from '@/utils/format';

export interface MonthCommitmentItem {
  id: string;
  title: string;
  kind: 'invoice' | 'debt';
  amount: number;
  dueDate: string; // YYYY-MM-DD
  isPaid: boolean;
  routeHref: '/cards' | '/debts';
  subtitle: string;
}

export interface ForecastDeficitAlert {
  commitmentTitle: string;
  commitmentAmount: number;
  dueDate: string;
  shortfallAmount: number;
}

export function useMonthCommitmentsAndForecast(year: number, monthZeroBased: number) {
  const { transactions, totalIncome, totalExpense, balance } =
    useMonthlyTransactions(year, monthZeroBased);
  const { invoices } = useCreditCardsOverview();
  const { debts } = useDebts();

  return useMemo(() => {
    const refMonthIso = toISODateString(new Date(year, monthZeroBased, 1));
    const daysInMonth = new Date(year, monthZeroBased + 1, 0).getDate();
    const today = new Date();
    const todayIso = toISODateString(today);

    const isCurrentMonth =
      today.getFullYear() === year && today.getMonth() === monthZeroBased;
    const isPastMonth =
      year < today.getFullYear() ||
      (year === today.getFullYear() && monthZeroBased < today.getMonth());

    const commitments: MonthCommitmentItem[] = [];

    // 1. Faturas de Cartão do mês selecionado
    for (const inv of invoices) {
      if (inv.reference_month === refMonthIso && inv.totalAmount > 0) {
        commitments.push({
          id: `inv-${inv.id}`,
          title: `Fatura ${inv.cardName}`,
          kind: 'invoice',
          amount: inv.totalAmount,
          dueDate: inv.due_date,
          isPaid: inv.status === 'paid',
          routeHref: '/cards',
          subtitle: `${inv.installments.length} ${
            inv.installments.length === 1 ? 'lançamento' : 'lançamentos'
          } na fatura`,
        });
      }
    }

    // 2. Parcelas de Empréstimos / Financiamentos ativos
    for (const debt of debts) {
      if (debt.status === 'active' && debt.remainingInstallments > 0) {
        const dueInSelectedMonth = buildDueDateInMonth(
          year,
          monthZeroBased,
          debt.due_day,
        );

        // Verifica se já houve pagamento registrado desta dívida no mês selecionado
        const alreadyPaidInMonth = transactions.some(
          (tx) =>
            tx.source === 'debt_payment' &&
            tx.description.toLowerCase().includes(debt.name.toLowerCase()),
        );

        const nextParcelNum = Math.min(
          debt.paid_installments + (alreadyPaidInMonth ? 0 : 1),
          debt.total_installments,
        );

        commitments.push({
          id: `debt-${debt.id}`,
          title: debt.name,
          kind: 'debt',
          amount: debt.installment_amount,
          dueDate: dueInSelectedMonth,
          isPaid: alreadyPaidInMonth,
          routeHref: '/debts',
          subtitle: `Parcela ${nextParcelNum}/${debt.total_installments}`,
        });
      }
    }

    commitments.sort((a, b) => a.dueDate.localeCompare(b.dueDate));

    const pendingCommitments = commitments.filter((c) => !c.isPaid);
    const pendingCommitmentsTotal = pendingCommitments.reduce(
      (acc, c) => acc + c.amount,
      0,
    );
    const paidCommitmentsTotal = commitments
      .filter((c) => c.isPaid)
      .reduce((acc, c) => acc + c.amount, 0);

    const nextDueCommitment = pendingCommitments[0] ?? null;

    // 3. Cálculo do Ritmo Diário de Gastos Variáveis e Previsão de Fim de Mês
    const variableExpensesSoFar = transactions
      .filter(
        (tx) =>
          tx.type === 'expense' &&
          tx.source !== 'invoice_payment' &&
          tx.source !== 'debt_payment',
      )
      .reduce((acc, tx) => acc + tx.amount, 0);

    const elapsedDays = isPastMonth
      ? daysInMonth
      : isCurrentMonth
        ? Math.max(today.getDate(), 1)
        : 0;

    const remainingDays = isPastMonth
      ? 0
      : isCurrentMonth
        ? Math.max(daysInMonth - today.getDate(), 0)
        : daysInMonth;

    const dailyVariableRate =
      elapsedDays > 0 ? variableExpensesSoFar / elapsedDays : 0;

    const projectedRemainingVariableExpense = dailyVariableRate * remainingDays;

    const projectedEndBalance =
      balance - projectedRemainingVariableExpense - pendingCommitmentsTotal;

    // 4. Simulação cronológica para detectar se alguma fatura/parcela próxima não caberá no saldo previsto!
    let deficitAlert: ForecastDeficitAlert | null = null;
    let runningCommitmentsBefore = 0;

    for (const pending of pendingCommitments) {
      const dueDayNum = Number(pending.dueDate.split('-')[2]) || daysInMonth;
      const daysUntilDue = isCurrentMonth
        ? Math.max(dueDayNum - today.getDate(), 0)
        : isPastMonth
          ? 0
          : dueDayNum;

      const projectedAvailableAtDueDate =
        balance -
        dailyVariableRate * daysUntilDue -
        runningCommitmentsBefore;

      if (projectedAvailableAtDueDate < pending.amount) {
        deficitAlert = {
          commitmentTitle: pending.title,
          commitmentAmount: pending.amount,
          dueDate: pending.dueDate,
          shortfallAmount: pending.amount - projectedAvailableAtDueDate,
        };
        break;
      }
      runningCommitmentsBefore += pending.amount;
    }

    let daysUntilNextDue: number | null = null;
    if (nextDueCommitment) {
      const diffMs =
        new Date(`${nextDueCommitment.dueDate}T12:00:00`).getTime() -
        new Date(`${todayIso}T12:00:00`).getTime();
      daysUntilNextDue = Math.round(diffMs / (1000 * 60 * 60 * 24));
    }

    return {
      commitments,
      pendingCommitments,
      pendingCommitmentsTotal,
      paidCommitmentsTotal,
      nextDueCommitment,
      daysUntilNextDue,
      dailyVariableRate,
      remainingDays,
      projectedRemainingVariableExpense,
      projectedEndBalance,
      deficitAlert,
      totalIncome,
      totalExpense,
      balance,
    };
  }, [balance, debts, invoices, monthZeroBased, totalExpense, totalIncome, transactions, year]);
}
