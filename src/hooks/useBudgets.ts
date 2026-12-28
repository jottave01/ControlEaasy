import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { create } from 'zustand';

import { EXPENSE_CATEGORIES } from '@/constants/categories';
import { useMonthlyTransactions } from '@/hooks/useTransactions';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import type { CategoryBudget } from '@/types/database';

export type BudgetAlertLevel = 'ok' | 'warning' | 'exceeded';

export interface BudgetCategoryProgress {
  budgetId: string;
  category: string;
  monthlyLimit: number;
  spent: number;
  remaining: number;
  percentage: number;
  level: BudgetAlertLevel;
}

interface PreviewBudgetStore {
  items: CategoryBudget[];
  upsert: (item: CategoryBudget) => void;
  remove: (id: string) => void;
}

const usePreviewBudgetStore = create<PreviewBudgetStore>((set) => ({
  items: [],
  upsert: (item) =>
    set((state) => {
      const existingIdx = state.items.findIndex((b) => b.category === item.category);
      if (existingIdx >= 0) {
        const copy = [...state.items];
        copy[existingIdx] = {
          ...copy[existingIdx],
          monthly_limit: item.monthly_limit,
          updated_at: new Date().toISOString(),
        };
        return { items: copy };
      }
      return { items: [...state.items, item] };
    }),
  remove: (id) =>
    set((state) => ({
      items: state.items.filter((b) => b.id !== id),
    })),
}));

interface RawBudgetRow extends Omit<CategoryBudget, 'monthly_limit'> {
  monthly_limit: number | string;
}

export function useMonthlyBudgets(year: number, month: number) {
  const { household, user, isConfigured, isPreviewSession } = useAuth();
  const previewItems = usePreviewBudgetStore((s) => s.items);
  const { expenseByCategory, isLoading: txLoading } = useMonthlyTransactions(year, month);

  const householdId = household?.id ?? null;
  const userId = user?.id ?? null;

  const query = useQuery({
    queryKey: ['category-budgets', householdId],
    enabled: Boolean(isConfigured && householdId && userId),
    queryFn: async (): Promise<CategoryBudget[]> => {
      if (!householdId) return [];
      const { data, error } = await supabase
        .from('category_budgets')
        .select('*')
        .eq('household_id', householdId)
        .order('category', { ascending: true });

      if (error) {
        throw new Error(error.message);
      }

      return ((data ?? []) as RawBudgetRow[]).map((row) => ({
        ...row,
        monthly_limit:
          typeof row.monthly_limit === 'number'
            ? row.monthly_limit
            : Number(row.monthly_limit) || 0,
      }));
    },
  });

  const budgets = useMemo<CategoryBudget[]>(() => {
    if (!isConfigured && isPreviewSession) {
      return previewItems;
    }
    return query.data ?? [];
  }, [isConfigured, isPreviewSession, previewItems, query.data]);

  const progressData = useMemo(() => {
    const spentMap = new Map<string, number>();
    for (const item of expenseByCategory) {
      spentMap.set(item.category, item.amount);
    }

    const items: BudgetCategoryProgress[] = budgets
      .map((b) => {
        const spent = spentMap.get(b.category) ?? 0;
        const pct = b.monthly_limit > 0 ? (spent / b.monthly_limit) * 100 : 0;
        const level: BudgetAlertLevel =
          pct >= 100 ? 'exceeded' : pct >= 80 ? 'warning' : 'ok';

        return {
          budgetId: b.id,
          category: b.category,
          monthlyLimit: b.monthly_limit,
          spent,
          remaining: b.monthly_limit - spent,
          percentage: pct,
          level,
        };
      })
      .sort((a, b) => b.percentage - a.percentage);

    const totalBudgeted = items.reduce((acc, i) => acc + i.monthlyLimit, 0);
    const totalSpentInBudgets = items.reduce((acc, i) => acc + i.spent, 0);
    const warningCount = items.filter((i) => i.level === 'warning').length;
    const exceededCount = items.filter((i) => i.level === 'exceeded').length;

    const configuredSet = new Set(items.map((i) => i.category));
    const unconfiguredCategories = EXPENSE_CATEGORIES.filter(
      (c) => !configuredSet.has(c.id),
    );

    return {
      items,
      totalBudgeted,
      totalSpentInBudgets,
      overallPercentage:
        totalBudgeted > 0 ? (totalSpentInBudgets / totalBudgeted) * 100 : 0,
      warningCount,
      exceededCount,
      unconfiguredCategories,
    };
  }, [budgets, expenseByCategory]);

  return {
    ...progressData,
    isLoading: (isConfigured ? query.isLoading : false) || txLoading,
  };
}

export function useBudgetMutations() {
  const queryClient = useQueryClient();
  const { household, user, profile, isConfigured, isPreviewSession } = useAuth();
  const upsertPreview = usePreviewBudgetStore((s) => s.upsert);
  const removePreview = usePreviewBudgetStore((s) => s.remove);

  const upsertMutation = useMutation({
    mutationFn: async ({
      category,
      monthlyLimit,
    }: {
      category: string;
      monthlyLimit: number;
    }) => {
      if (!isConfigured && isPreviewSession) {
        const nowIso = new Date().toISOString();
        upsertPreview({
          id: `preview-budget-${category}`,
          household_id: household?.id ?? 'preview-household',
          created_by: profile?.id ?? 'preview-user',
          category,
          monthly_limit: monthlyLimit,
          created_at: nowIso,
          updated_at: nowIso,
        });
        return;
      }

      if (!household?.id || !user?.id) {
        throw new Error('Sessão inválida para salvar o orçamento.');
      }

      const { error } = await supabase.from('category_budgets').upsert(
        {
          household_id: household.id,
          created_by: user.id,
          category,
          monthly_limit: monthlyLimit,
        },
        { onConflict: 'household_id,category' },
      );

      if (error) {
        throw new Error(error.message);
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['category-budgets'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (budgetId: string) => {
      if (!isConfigured && isPreviewSession) {
        removePreview(budgetId);
        return;
      }
      if (!household?.id) return;

      const { error } = await supabase
        .from('category_budgets')
        .delete()
        .eq('id', budgetId)
        .eq('household_id', household.id);

      if (error) {
        throw new Error(error.message);
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['category-budgets'] });
    },
  });

  return {
    upsertBudget: upsertMutation.mutateAsync,
    deleteBudget: deleteMutation.mutateAsync,
    isSaving: upsertMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
}
