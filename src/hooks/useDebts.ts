import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { create } from 'zustand';

import { useTransactionMutations } from '@/hooks/useTransactions';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import type { Debt } from '@/types/database';
import { toISODateString } from '@/utils/format';

export interface DebtInput {
  name: string;
  total_amount: number;
  installment_amount: number;
  total_installments: number;
  paid_installments: number;
  due_day: number;
}

export interface DebtWithMetrics extends Debt {
  remainingInstallments: number;
  remainingAmount: number;
  paidAmount: number;
  progressPercentage: number;
  computedNextDueDate: string; // YYYY-MM-DD no mês consultado ou próximo vencimento
}

interface PreviewDebtsStore {
  items: Debt[];
  add: (d: Debt) => void;
  update: (id: string, patch: Partial<Debt>) => void;
  remove: (id: string) => void;
}

export const usePreviewDebtsStore = create<PreviewDebtsStore>((set) => ({
  items: [],
  add: (d) => set((s) => ({ items: [d, ...s.items] })),
  update: (id, patch) =>
    set((s) => ({
      items: s.items.map((item) =>
        item.id === id ? { ...item, ...patch, updated_at: new Date().toISOString() } : item,
      ),
    })),
  remove: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
}));

interface RawDebtRow
  extends Omit<Debt, 'total_amount' | 'installment_amount'> {
  total_amount: number | string;
  installment_amount: number | string;
}

export function buildDueDateInMonth(year: number, monthZeroBased: number, dueDay: number): string {
  const daysInMonth = new Date(year, monthZeroBased + 1, 0).getDate();
  const clampedDay = Math.min(Math.max(dueDay, 1), daysInMonth);
  return toISODateString(new Date(year, monthZeroBased, clampedDay));
}

function computeNextUpcomingDueDate(dueDay: number): string {
  const today = new Date();
  const thisMonthIso = buildDueDateInMonth(today.getFullYear(), today.getMonth(), dueDay);
  const todayIso = toISODateString(today);
  if (thisMonthIso >= todayIso) {
    return thisMonthIso;
  }
  const nextMonth = today.getMonth() === 11 ? 0 : today.getMonth() + 1;
  const nextYear = today.getMonth() === 11 ? today.getFullYear() + 1 : today.getFullYear();
  return buildDueDateInMonth(nextYear, nextMonth, dueDay);
}

export function useDebts() {
  const { household, user, isConfigured, isPreviewSession } = useAuth();
  const previewItems = usePreviewDebtsStore((s) => s.items);

  const householdId = household?.id ?? null;
  const userId = user?.id ?? null;

  const query = useQuery({
    queryKey: ['debts', householdId],
    enabled: Boolean(isConfigured && householdId && userId),
    queryFn: async (): Promise<Debt[]> => {
      if (!householdId) return [];
      const { data, error } = await supabase
        .from('debts')
        .select('*')
        .eq('household_id', householdId)
        .order('status', { ascending: true })
        .order('due_day', { ascending: true });

      if (error) {
        throw new Error(error.message);
      }

      return ((data ?? []) as RawDebtRow[]).map((row) => ({
        ...row,
        total_amount:
          typeof row.total_amount === 'number'
            ? row.total_amount
            : Number(row.total_amount) || 0,
        installment_amount:
          typeof row.installment_amount === 'number'
            ? row.installment_amount
            : Number(row.installment_amount) || 0,
      }));
    },
  });

  const rawDebts = useMemo<Debt[]>(() => {
    if (!isConfigured && isPreviewSession) {
      return previewItems;
    }
    return query.data ?? [];
  }, [isConfigured, isPreviewSession, previewItems, query.data]);

  const debts = useMemo<DebtWithMetrics[]>(() => {
    return rawDebts.map((d) => {
      const remainingInstallments = Math.max(
        d.total_installments - d.paid_installments,
        0,
      );
      const remainingBySchedule = remainingInstallments * d.installment_amount;
      const paidAmount = d.paid_installments * d.installment_amount;
      const progressPercentage =
        d.total_installments > 0
          ? Math.min((d.paid_installments / d.total_installments) * 100, 100)
          : 100;

      return {
        ...d,
        remainingInstallments,
        remainingAmount: d.status === 'paid_off' ? 0 : remainingBySchedule,
        paidAmount,
        progressPercentage,
        computedNextDueDate: d.next_due_date ?? computeNextUpcomingDueDate(d.due_day),
      };
    });
  }, [rawDebts]);

  const summary = useMemo(() => {
    const activeDebts = debts.filter((d) => d.status === 'active' && d.remainingInstallments > 0);
    const totalRemaining = activeDebts.reduce((acc, d) => acc + d.remainingAmount, 0);
    const monthlyCommitment = activeDebts.reduce((acc, d) => acc + d.installment_amount, 0);
    return {
      activeCount: activeDebts.length,
      totalRemaining,
      monthlyCommitment,
    };
  }, [debts]);

  return {
    debts,
    ...summary,
    isLoading: isConfigured ? query.isLoading : false,
  };
}

export function useDebtMutations() {
  const queryClient = useQueryClient();
  const { household, user, profile, isConfigured, isPreviewSession } = useAuth();
  const { createTransaction } = useTransactionMutations();

  const addPreview = usePreviewDebtsStore((s) => s.add);
  const updatePreview = usePreviewDebtsStore((s) => s.update);
  const removePreview = usePreviewDebtsStore((s) => s.remove);

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['debts'] });
  };

  const createDebtMutation = useMutation({
    mutationFn: async (input: DebtInput) => {
      const isPaidOff = input.paid_installments >= input.total_installments;
      const nextDue = isPaidOff ? null : computeNextUpcomingDueDate(input.due_day);

      if (!isConfigured && isPreviewSession) {
        const nowIso = new Date().toISOString();
        addPreview({
          id: `preview-debt-${Date.now()}`,
          household_id: household?.id ?? 'preview-household',
          created_by: profile?.id ?? 'preview-user',
          name: input.name.trim(),
          total_amount: input.total_amount,
          installment_amount: input.installment_amount,
          total_installments: input.total_installments,
          paid_installments: input.paid_installments,
          due_day: input.due_day,
          next_due_date: nextDue,
          status: isPaidOff ? 'paid_off' : 'active',
          created_at: nowIso,
          updated_at: nowIso,
        });
        return;
      }

      if (!household?.id || !user?.id) {
        throw new Error('Sessão inválida para cadastrar contrato.');
      }

      const { error } = await supabase.from('debts').insert({
        household_id: household.id,
        created_by: user.id,
        name: input.name.trim(),
        total_amount: input.total_amount,
        installment_amount: input.installment_amount,
        total_installments: input.total_installments,
        paid_installments: input.paid_installments,
        due_day: input.due_day,
        next_due_date: nextDue,
        status: isPaidOff ? 'paid_off' : 'active',
      });

      if (error) {
        throw new Error(error.message);
      }
    },
    onSuccess: invalidate,
  });

  const payInstallmentMutation = useMutation({
    mutationFn: async ({
      debt,
      referenceYear,
      referenceMonth,
    }: {
      debt: DebtWithMetrics;
      referenceYear: number;
      referenceMonth: number;
    }) => {
      if (debt.paid_installments >= debt.total_installments) {
        return;
      }

      const nextPaidCount = debt.paid_installments + 1;
      const nowPaidOff = nextPaidCount >= debt.total_installments;

      // Calcula a próxima data de vencimento (mês seguinte)
      const currentDue = new Date(
        `${debt.computedNextDueDate}T12:00:00`,
      );
      const nextMonth = currentDue.getMonth() === 11 ? 0 : currentDue.getMonth() + 1;
      const nextYear =
        currentDue.getMonth() === 11
          ? currentDue.getFullYear() + 1
          : currentDue.getFullYear();
      const nextDueIso = nowPaidOff
        ? null
        : buildDueDateInMonth(nextYear, nextMonth, debt.due_day);

      if (!isConfigured && isPreviewSession) {
        updatePreview(debt.id, {
          paid_installments: nextPaidCount,
          status: nowPaidOff ? 'paid_off' : 'active',
          next_due_date: nextDueIso,
        });
      } else {
        if (!household?.id) throw new Error('Espaço financeiro não encontrado.');
        const { error } = await supabase
          .from('debts')
          .update({
            paid_installments: nextPaidCount,
            status: nowPaidOff ? 'paid_off' : 'active',
            next_due_date: nextDueIso,
          })
          .eq('id', debt.id)
          .eq('household_id', household.id);

        if (error) {
          throw new Error(error.message);
        }
      }

      // Registra automaticamente nas saídas do mês!
      const today = new Date();
      const txDate =
        today.getFullYear() === referenceYear && today.getMonth() === referenceMonth
          ? toISODateString(today)
          : buildDueDateInMonth(referenceYear, referenceMonth, debt.due_day);

      await createTransaction({
        type: 'expense',
        amount: debt.installment_amount,
        category: 'Outros',
        description: `Parcela ${nextPaidCount}/${debt.total_installments} — ${debt.name}`,
        payment_method: 'boleto',
        transaction_date: txDate,
        source: 'debt_payment',
      });
    },
    onSuccess: invalidate,
  });

  const deleteDebtMutation = useMutation({
    mutationFn: async (debtId: string) => {
      if (!isConfigured && isPreviewSession) {
        removePreview(debtId);
        return;
      }
      if (!household?.id) return;
      const { error } = await supabase
        .from('debts')
        .delete()
        .eq('id', debtId)
        .eq('household_id', household.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: invalidate,
  });

  return {
    createDebt: createDebtMutation.mutateAsync,
    payDebtInstallment: payInstallmentMutation.mutateAsync,
    deleteDebt: deleteDebtMutation.mutateAsync,
    isCreating: createDebtMutation.isPending,
    isPaying: payInstallmentMutation.isPending,
    isDeleting: deleteDebtMutation.isPending,
  };
}
