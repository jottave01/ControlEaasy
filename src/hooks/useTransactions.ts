import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { create } from 'zustand';

import {
  getCategoryMeta,
  type PaymentMethodId,
  type TransactionType,
} from '@/constants/categories';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import type { Transaction } from '@/types/database';
import { getMonthDateRange } from '@/utils/format';

export interface TransactionWithAuthor extends Transaction {
  author_name: string;
}

export interface TransactionInput {
  type: TransactionType;
  amount: number;
  category: string;
  description: string;
  payment_method: PaymentMethodId;
  transaction_date: string; // YYYY-MM-DD
  notes?: string | null;
  source?: Transaction['source'];
}

export interface CategoryBreakdownItem {
  category: string;
  amount: number;
  percentage: number;
  color: string;
  icon: string;
  count: number;
}

// Store isolado apenas para Modo Prévia Local (enquanto o .env não possui a chave do Supabase)
interface PreviewTransactionsStore {
  items: TransactionWithAuthor[];
  add: (tx: TransactionWithAuthor) => void;
  update: (id: string, patch: Partial<TransactionWithAuthor>) => void;
  remove: (id: string) => void;
}

const usePreviewTransactionsStore = create<PreviewTransactionsStore>((set) => ({
  items: [],
  add: (tx) =>
    set((state) => ({
      items: [tx, ...state.items],
    })),
  update: (id, patch) =>
    set((state) => ({
      items: state.items.map((item) =>
        item.id === id ? { ...item, ...patch, updated_at: new Date().toISOString() } : item,
      ),
    })),
  remove: (id) =>
    set((state) => ({
      items: state.items.filter((item) => item.id !== id),
    })),
}));

interface RawSupabaseTransactionRow extends Omit<Transaction, 'amount'> {
  amount: number | string;
  profiles?: { id: string; full_name: string } | { id: string; full_name: string }[] | null;
}

function normalizeRow(row: RawSupabaseTransactionRow): TransactionWithAuthor {
  const profileObj = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
  return {
    id: row.id,
    household_id: row.household_id,
    created_by: row.created_by,
    type: row.type,
    amount: typeof row.amount === 'number' ? row.amount : Number(row.amount) || 0,
    category: row.category,
    description: row.description,
    payment_method: row.payment_method,
    transaction_date: row.transaction_date,
    source: row.source,
    notes: row.notes,
    created_at: row.created_at,
    updated_at: row.updated_at,
    author_name: profileObj?.full_name ?? 'Você',
  };
}

export function useMonthlyTransactions(year: number, month: number) {
  const { household, user, profile, isConfigured, isPreviewSession } = useAuth();
  const previewItems = usePreviewTransactionsStore((s) => s.items);
  const { startDate, endDate } = useMemo(() => getMonthDateRange(year, month), [year, month]);

  const householdId = household?.id ?? null;

  const query = useQuery({
    queryKey: ['transactions', householdId, year, month],
    enabled: Boolean(isConfigured && householdId && user?.id),
    queryFn: async (): Promise<TransactionWithAuthor[]> => {
      if (!householdId) return [];
      const { data, error } = await supabase
        .from('transactions')
        .select('*, profiles:created_by(id, full_name)')
        .eq('household_id', householdId)
        .gte('transaction_date', startDate)
        .lte('transaction_date', endDate)
        .order('transaction_date', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) {
        throw new Error(error.message);
      }

      return ((data ?? []) as RawSupabaseTransactionRow[]).map(normalizeRow);
    },
  });

  const transactions = useMemo<TransactionWithAuthor[]>(() => {
    if (!isConfigured && isPreviewSession) {
      return previewItems
        .filter((tx) => tx.transaction_date >= startDate && tx.transaction_date <= endDate)
        .sort((a, b) =>
          b.transaction_date === a.transaction_date
            ? b.created_at.localeCompare(a.created_at)
            : b.transaction_date.localeCompare(a.transaction_date),
        );
    }
    return query.data ?? [];
  }, [endDate, isConfigured, isPreviewSession, previewItems, query.data, startDate]);

  const profileId = profile?.id;
  const profileFullName = profile?.full_name;

  const summary = useMemo(() => {
    let totalIncome = 0;
    let totalExpense = 0;
    const categoryMap = new Map<string, { amount: number; count: number }>();
    const memberMap = new Map<string, string>();

    if (profileId && profileFullName) {
      memberMap.set(profileId, profileFullName);
    }

    for (const tx of transactions) {
      memberMap.set(tx.created_by, tx.author_name);
      if (tx.type === 'income') {
        totalIncome += tx.amount;
      } else {
        totalExpense += tx.amount;
        const current = categoryMap.get(tx.category) ?? { amount: 0, count: 0 };
        categoryMap.set(tx.category, {
          amount: current.amount + tx.amount,
          count: current.count + 1,
        });
      }
    }

    const expenseByCategory: CategoryBreakdownItem[] = Array.from(categoryMap.entries())
      .map(([category, stats]) => {
        const meta = getCategoryMeta(category, 'expense');
        return {
          category,
          amount: stats.amount,
          percentage: totalExpense > 0 ? (stats.amount / totalExpense) * 100 : 0,
          color: meta.color,
          icon: meta.icon,
          count: stats.count,
        };
      })
      .sort((a, b) => b.amount - a.amount);

    const members = Array.from(memberMap.entries()).map(([id, name]) => ({ id, name }));

    return {
      totalIncome,
      totalExpense,
      balance: totalIncome - totalExpense,
      expenseByCategory,
      members,
    };
  }, [profileFullName, profileId, transactions]);

  return {
    transactions,
    ...summary,
    isLoading: isConfigured ? query.isLoading : false,
    isRefetching: isConfigured ? query.isRefetching : false,
    error: query.error instanceof Error ? query.error.message : null,
    refetch: query.refetch,
  };
}

export function useTransactionById(transactionId?: string) {
  const { household, isConfigured, isPreviewSession } = useAuth();
  const previewItems = usePreviewTransactionsStore((s) => s.items);
  const householdId = household?.id ?? null;

  const query = useQuery({
    queryKey: ['transaction-detail', householdId, transactionId],
    enabled: Boolean(isConfigured && householdId && transactionId),
    queryFn: async (): Promise<TransactionWithAuthor | null> => {
      if (!householdId || !transactionId) return null;
      const { data, error } = await supabase
        .from('transactions')
        .select('*, profiles:created_by(id, full_name)')
        .eq('household_id', householdId)
        .eq('id', transactionId)
        .maybeSingle();

      if (error) {
        throw new Error(error.message);
      }
      return data ? normalizeRow(data as RawSupabaseTransactionRow) : null;
    },
  });

  if (!isConfigured && isPreviewSession) {
    return {
      transaction: previewItems.find((i) => i.id === transactionId) ?? null,
      isLoading: false,
    };
  }

  return {
    transaction: query.data ?? null,
    isLoading: query.isLoading,
  };
}

export function useTransactionMutations() {
  const queryClient = useQueryClient();
  const { household, user, profile, isConfigured, isPreviewSession } = useAuth();
  const addPreview = usePreviewTransactionsStore((s) => s.add);
  const updatePreview = usePreviewTransactionsStore((s) => s.update);
  const removePreview = usePreviewTransactionsStore((s) => s.remove);

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['transactions'] });
    await queryClient.invalidateQueries({ queryKey: ['transaction-detail'] });
  };

  const createMutation = useMutation({
    mutationFn: async (input: TransactionInput) => {
      if (!isConfigured && isPreviewSession) {
        const nowIso = new Date().toISOString();
        const item: TransactionWithAuthor = {
          id: `preview-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          household_id: household?.id ?? 'preview-household',
          created_by: profile?.id ?? 'preview-user',
          type: input.type,
          amount: input.amount,
          category: input.category,
          description: input.description.trim(),
          payment_method: input.payment_method,
          transaction_date: input.transaction_date,
          source: input.source ?? 'manual',
          notes: input.notes?.trim() || null,
          created_at: nowIso,
          updated_at: nowIso,
          author_name: profile?.full_name ?? 'Visitante ControlEasy',
        };
        addPreview(item);
        return item;
      }

      if (!household?.id || !user?.id) {
        throw new Error('Sessão inválida. Faça login novamente para salvar lançamentos.');
      }

      const { data, error } = await supabase
        .from('transactions')
        .insert({
          household_id: household.id,
          created_by: user.id,
          type: input.type,
          amount: input.amount,
          category: input.category,
          description: input.description.trim(),
          payment_method: input.payment_method,
          transaction_date: input.transaction_date,
          source: input.source ?? 'manual',
          notes: input.notes?.trim() || null,
        })
        .select('*, profiles:created_by(id, full_name)')
        .single();

      if (error) {
        throw new Error(error.message);
      }
      return normalizeRow(data as RawSupabaseTransactionRow);
    },
    onSuccess: invalidate,
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, input }: { id: string; input: TransactionInput }) => {
      if (!isConfigured && isPreviewSession) {
        updatePreview(id, {
          type: input.type,
          amount: input.amount,
          category: input.category,
          description: input.description.trim(),
          payment_method: input.payment_method,
          transaction_date: input.transaction_date,
          notes: input.notes?.trim() || null,
        });
        return;
      }

      if (!household?.id) {
        throw new Error('Espaço financeiro não encontrado.');
      }

      const { error } = await supabase
        .from('transactions')
        .update({
          type: input.type,
          amount: input.amount,
          category: input.category,
          description: input.description.trim(),
          payment_method: input.payment_method,
          transaction_date: input.transaction_date,
          notes: input.notes?.trim() || null,
        })
        .eq('id', id)
        .eq('household_id', household.id);

      if (error) {
        throw new Error(error.message);
      }
    },
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!isConfigured && isPreviewSession) {
        removePreview(id);
        return;
      }

      if (!household?.id) {
        throw new Error('Espaço financeiro não encontrado.');
      }

      const { error } = await supabase
        .from('transactions')
        .delete()
        .eq('id', id)
        .eq('household_id', household.id);

      if (error) {
        throw new Error(error.message);
      }
    },
    onSuccess: invalidate,
  });

  return {
    createTransaction: createMutation.mutateAsync,
    updateTransaction: updateMutation.mutateAsync,
    deleteTransaction: deleteMutation.mutateAsync,
    isSaving: createMutation.isPending || updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
}
