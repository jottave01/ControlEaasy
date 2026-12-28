import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { create } from 'zustand';

import { buildDueDateInMonth } from '@/hooks/useDebts';
import { useTransactionMutations } from '@/hooks/useTransactions';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import type {
  CardInstallment,
  CardInvoice,
  CardPurchase,
  CreditCard,
} from '@/types/database';
import { formatMonthYearTitlePTBR, toISODateString } from '@/utils/format';
import {
  buildPurchaseDedupFingerprint,
  type ExtractedInvoiceItem,
} from '@/utils/invoicePdfExtractor';

export interface CreditCardWithLimits extends CreditCard {
  usedLimit: number;
  freeLimit: number;
  effectiveRecoveredLimit: number;
  usagePercentage: number;
}

export interface InstallmentWithPurchase extends CardInstallment {
  description: string;
  category: string;
  purchaseStatus: 'active' | 'completed';
  remainingInstallmentsForPurchase: number;
}

export interface InvoiceWithDetails extends CardInvoice {
  cardName: string;
  cardColor: string;
  totalAmount: number;
  installments: InstallmentWithPurchase[];
}

interface PreviewCardsStore {
  cards: CreditCard[];
  invoices: CardInvoice[];
  purchases: CardPurchase[];
  installments: CardInstallment[];
  addCard: (card: CreditCard) => void;
  deleteCard: (cardId: string) => void;
  ensureInvoice: (inv: Omit<CardInvoice, 'id' | 'created_at' | 'updated_at'>) => CardInvoice;
  addPurchaseBundle: (purchase: CardPurchase, installments: CardInstallment[]) => void;
  markInvoicePaid: (invoiceId: string, paidAmount: number) => void;
}

export const usePreviewCardsStore = create<PreviewCardsStore>((set, get) => ({
  cards: [],
  invoices: [],
  purchases: [],
  installments: [],

  addCard: (card) => set((s) => ({ cards: [...s.cards, card] })),

  deleteCard: (cardId) =>
    set((s) => ({
      cards: s.cards.filter((c) => c.id !== cardId),
      invoices: s.invoices.filter((i) => i.card_id !== cardId),
      purchases: s.purchases.filter((p) => p.card_id !== cardId),
      installments: s.installments.filter((inst) => inst.card_id !== cardId),
    })),

  ensureInvoice: (invInput) => {
    const existing = get().invoices.find(
      (i) =>
        i.card_id === invInput.card_id &&
        i.reference_month === invInput.reference_month,
    );
    if (existing) return existing;

    const nowIso = new Date().toISOString();
    const created: CardInvoice = {
      ...invInput,
      id: `preview-inv-${invInput.card_id}-${invInput.reference_month}`,
      created_at: nowIso,
      updated_at: nowIso,
    };
    set((s) => ({ invoices: [...s.invoices, created] }));
    return created;
  },

  addPurchaseBundle: (purchase, newInstallments) =>
    set((s) => ({
      purchases: [purchase, ...s.purchases],
      installments: [...s.installments, ...newInstallments],
    })),

  markInvoicePaid: (invoiceId, paidAmount) =>
    set((s) => {
      const nowIso = new Date().toISOString();
      const targetInvoice = s.invoices.find((i) => i.id === invoiceId);
      if (!targetInvoice) return s;

      const updatedInstallments = s.installments.map((inst) =>
        inst.invoice_id === invoiceId
          ? { ...inst, is_paid: true, paid_at: nowIso }
          : inst,
      );

      // Quita automaticamente compras cuja última parcela foi paga!
      const updatedPurchases = s.purchases.map((p) => {
        if (p.card_id !== targetInvoice.card_id) return p;
        const hasUnpaid = updatedInstallments.some(
          (inst) => inst.purchase_id === p.id && !inst.is_paid,
        );
        return hasUnpaid
          ? p
          : { ...p, status: 'completed' as const, updated_at: nowIso };
      });

      const updatedCards = s.cards.map((c) =>
        c.id === targetInvoice.card_id
          ? {
              ...c,
              recovered_limit: c.recovered_limit + paidAmount,
              updated_at: nowIso,
            }
          : c,
      );

      const updatedInvoices = s.invoices.map((inv) =>
        inv.id === invoiceId
          ? {
              ...inv,
              status: 'paid' as const,
              paid_amount: paidAmount,
              paid_at: nowIso,
              updated_at: nowIso,
            }
          : inv,
      );

      return {
        cards: updatedCards,
        invoices: updatedInvoices,
        purchases: updatedPurchases,
        installments: updatedInstallments,
      };
    }),
}));

function addMonths(year: number, monthZeroBased: number, offset: number): {
  year: number;
  month: number;
  referenceMonthIso: string;
} {
  const d = new Date(year, monthZeroBased + offset, 1);
  return {
    year: d.getFullYear(),
    month: d.getMonth(),
    referenceMonthIso: toISODateString(d),
  };
}

function splitInstallmentsExact(total: number, count: number): number[] {
  const totalCents = Math.round(total * 100);
  const baseCents = Math.floor(totalCents / count);
  const remainder = totalCents - baseCents * count;
  return Array.from({ length: count }, (_, idx) =>
    (baseCents + (idx === 0 ? remainder : 0)) / 100,
  );
}

export function useCreditCardsOverview() {
  const { household, user, isConfigured, isPreviewSession } = useAuth();
  const previewCards = usePreviewCardsStore((s) => s.cards);
  const previewInvoices = usePreviewCardsStore((s) => s.invoices);
  const previewPurchases = usePreviewCardsStore((s) => s.purchases);
  const previewInstallments = usePreviewCardsStore((s) => s.installments);

  const householdId = household?.id ?? null;
  const userId = user?.id ?? null;

  const query = useQuery({
    queryKey: ['cards-bundle', householdId],
    enabled: Boolean(isConfigured && householdId && userId),
    queryFn: async () => {
      if (!householdId) {
        return {
          cards: [] as CreditCard[],
          invoices: [] as CardInvoice[],
          purchases: [] as CardPurchase[],
          installments: [] as CardInstallment[],
        };
      }

      const [cardsRes, invRes, purRes, instRes] = await Promise.all([
        supabase
          .from('credit_cards')
          .select('*')
          .eq('household_id', householdId)
          .eq('is_archived', false)
          .order('created_at', { ascending: true }),
        supabase
          .from('card_invoices')
          .select('*')
          .eq('household_id', householdId)
          .order('reference_month', { ascending: true }),
        supabase
          .from('card_purchases')
          .select('*')
          .eq('household_id', householdId)
          .order('purchase_date', { ascending: false }),
        supabase
          .from('card_installments')
          .select('*')
          .eq('household_id', householdId)
          .order('installment_number', { ascending: true }),
      ]);

      if (cardsRes.error) throw new Error(cardsRes.error.message);
      if (invRes.error) throw new Error(invRes.error.message);
      if (purRes.error) throw new Error(purRes.error.message);
      if (instRes.error) throw new Error(instRes.error.message);

      const cards = (cardsRes.data ?? []).map((c) => ({
        ...(c as CreditCard),
        total_limit: Number(c.total_limit) || 0,
        recovered_limit: Number(c.recovered_limit) || 0,
      }));

      const invoices = (invRes.data ?? []).map((i) => ({
        ...(i as CardInvoice),
        paid_amount: i.paid_amount !== null ? Number(i.paid_amount) : null,
      }));

      const purchases = (purRes.data ?? []).map((p) => ({
        ...(p as CardPurchase),
        total_amount: Number(p.total_amount) || 0,
      }));

      const installments = (instRes.data ?? []).map((inst) => ({
        ...(inst as CardInstallment),
        amount: Number(inst.amount) || 0,
      }));

      return { cards, invoices, purchases, installments };
    },
  });

  const bundle = useMemo(() => {
    if (!isConfigured && isPreviewSession) {
      return {
        cards: previewCards,
        invoices: previewInvoices,
        purchases: previewPurchases,
        installments: previewInstallments,
      };
    }
    return (
      query.data ?? {
        cards: [] as CreditCard[],
        invoices: [] as CardInvoice[],
        purchases: [] as CardPurchase[],
        installments: [] as CardInstallment[],
      }
    );
  }, [
    isConfigured,
    isPreviewSession,
    previewCards,
    previewInstallments,
    previewInvoices,
    previewPurchases,
    query.data,
  ]);

  const computed = useMemo(() => {
    const purchaseMap = new Map<string, CardPurchase>();
    for (const p of bundle.purchases) {
      purchaseMap.set(p.id, p);
    }

    const unpaidCountByPurchase = new Map<string, number>();
    const unpaidSumByCard = new Map<string, number>();
    const paidSumByCard = new Map<string, number>();

    for (const inst of bundle.installments) {
      if (inst.is_paid) {
        paidSumByCard.set(
          inst.card_id,
          (paidSumByCard.get(inst.card_id) ?? 0) + inst.amount,
        );
      } else {
        unpaidSumByCard.set(
          inst.card_id,
          (unpaidSumByCard.get(inst.card_id) ?? 0) + inst.amount,
        );
        unpaidCountByPurchase.set(
          inst.purchase_id,
          (unpaidCountByPurchase.get(inst.purchase_id) ?? 0) + 1,
        );
      }
    }

    const cardsWithLimits: CreditCardWithLimits[] = bundle.cards.map((card) => {
      const usedLimit = unpaidSumByCard.get(card.id) ?? 0;
      const freeLimit = Math.max(card.total_limit - usedLimit, 0);
      const paidInstallmentsTotal = paidSumByCard.get(card.id) ?? 0;
      const effectiveRecoveredLimit = Math.max(
        card.recovered_limit,
        paidInstallmentsTotal,
      );
      const usagePercentage =
        card.total_limit > 0
          ? Math.min((usedLimit / card.total_limit) * 100, 100)
          : 0;

      return {
        ...card,
        usedLimit,
        freeLimit,
        effectiveRecoveredLimit,
        usagePercentage,
      };
    });

    const cardMap = new Map<string, CreditCardWithLimits>();
    for (const c of cardsWithLimits) {
      cardMap.set(c.id, c);
    }

    const installmentsByInvoice = new Map<string, InstallmentWithPurchase[]>();
    for (const inst of bundle.installments) {
      const purchase = purchaseMap.get(inst.purchase_id);
      const remaining = unpaidCountByPurchase.get(inst.purchase_id) ?? 0;
      const enriched: InstallmentWithPurchase = {
        ...inst,
        description: purchase?.description ?? 'Compra no cartão',
        category: purchase?.category ?? 'Compras Online',
        purchaseStatus: remaining === 0 ? 'completed' : 'active',
        remainingInstallmentsForPurchase: remaining,
      };
      const arr = installmentsByInvoice.get(inst.invoice_id) ?? [];
      arr.push(enriched);
      installmentsByInvoice.set(inst.invoice_id, arr);
    }

    const invoicesWithDetails: InvoiceWithDetails[] = bundle.invoices.map((inv) => {
      const card = cardMap.get(inv.card_id);
      const items = installmentsByInvoice.get(inv.id) ?? [];
      const totalAmount = items.reduce((acc, i) => acc + i.amount, 0);
      return {
        ...inv,
        cardName: card?.name ?? 'Cartão',
        cardColor: card?.color ?? '#059669',
        totalAmount,
        installments: items,
      };
    });

    return {
      cards: cardsWithLimits,
      invoices: invoicesWithDetails,
      purchases: bundle.purchases,
    };
  }, [bundle]);

  return {
    ...computed,
    isLoading: isConfigured ? query.isLoading : false,
  };
}

export function useCardMutations() {
  const queryClient = useQueryClient();
  const { household, user, profile, isConfigured, isPreviewSession } = useAuth();
  const { createTransaction } = useTransactionMutations();

  const addCardPreview = usePreviewCardsStore((s) => s.addCard);
  const deleteCardPreview = usePreviewCardsStore((s) => s.deleteCard);
  const ensureInvoicePreview = usePreviewCardsStore((s) => s.ensureInvoice);
  const addPurchasePreview = usePreviewCardsStore((s) => s.addPurchaseBundle);
  const markInvoicePaidPreview = usePreviewCardsStore((s) => s.markInvoicePaid);

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['cards-bundle'] });
  };

  const ensureSupabaseInvoice = async (params: {
    householdId: string;
    card: CreditCard;
    year: number;
    monthZeroBased: number;
  }): Promise<CardInvoice> => {
    const refMonthIso = toISODateString(
      new Date(params.year, params.monthZeroBased, 1),
    );
    const closingDate = buildDueDateInMonth(
      params.year,
      params.monthZeroBased,
      params.card.closing_day,
    );
    const dueDate = buildDueDateInMonth(
      params.year,
      params.monthZeroBased,
      params.card.due_day,
    );

    const { data, error } = await supabase
      .from('card_invoices')
      .upsert(
        {
          household_id: params.householdId,
          card_id: params.card.id,
          reference_month: refMonthIso,
          closing_date: closingDate,
          due_date: dueDate,
        },
        { onConflict: 'card_id,reference_month' },
      )
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? 'Erro ao preparar fatura do cartão.');
    }
    return data as CardInvoice;
  };

  const createCardMutation = useMutation({
    mutationFn: async (input: {
      name: string;
      color: string;
      total_limit: number;
      closing_day: number;
      due_day: number;
    }) => {
      if (!isConfigured && isPreviewSession) {
        const nowIso = new Date().toISOString();
        addCardPreview({
          id: `preview-card-${Date.now()}`,
          household_id: household?.id ?? 'preview-household',
          created_by: profile?.id ?? 'preview-user',
          name: input.name.trim(),
          color: input.color,
          total_limit: input.total_limit,
          closing_day: input.closing_day,
          due_day: input.due_day,
          recovered_limit: 0,
          is_archived: false,
          created_at: nowIso,
          updated_at: nowIso,
        });
        return;
      }

      if (!household?.id || !user?.id) {
        throw new Error('Sessão inválida para cadastrar cartão.');
      }

      const { error } = await supabase.from('credit_cards').insert({
        household_id: household.id,
        created_by: user.id,
        name: input.name.trim(),
        color: input.color,
        total_limit: input.total_limit,
        closing_day: input.closing_day,
        due_day: input.due_day,
      });

      if (error) throw new Error(error.message);
    },
    onSuccess: invalidate,
  });

  const createPurchaseMutation = useMutation({
    mutationFn: async (input: {
      card: CreditCard;
      description: string;
      category: string;
      purchaseDate: string; // YYYY-MM-DD
      totalAmount: number;
      installmentsCount: number;
    }) => {
      const [pYear, pMonth, pDay] = input.purchaseDate.split('-').map(Number);
      const firstMonthOffset = pDay >= input.card.closing_day ? 1 : 0;
      const amounts = splitInstallmentsExact(
        input.totalAmount,
        input.installmentsCount,
      );
      const dedupFingerprint = buildPurchaseDedupFingerprint({
        cleanDescription: input.description,
        installmentAmount: amounts[0],
        totalInstallments: input.installmentsCount,
        purchaseDate: input.purchaseDate,
      });

      if (!isConfigured && isPreviewSession) {
        const nowIso = new Date().toISOString();
        const purchaseId = `preview-pur-${Date.now()}`;
        const hhId = household?.id ?? 'preview-household';
        const purchase: CardPurchase = {
          id: purchaseId,
          household_id: hhId,
          card_id: input.card.id,
          created_by: profile?.id ?? 'preview-user',
          import_id: null,
          description: input.description.trim(),
          category: input.category,
          purchase_date: input.purchaseDate,
          total_amount: input.totalAmount,
          installments_count: input.installmentsCount,
          status: 'active',
          dedup_fingerprint: null,
          created_at: nowIso,
          updated_at: nowIso,
        };

        const installments: CardInstallment[] = amounts.map((amt, idx) => {
          const target = addMonths(pYear, pMonth - 1, firstMonthOffset + idx);
          const inv = ensureInvoicePreview({
            household_id: hhId,
            card_id: input.card.id,
            reference_month: target.referenceMonthIso,
            closing_date: buildDueDateInMonth(
              target.year,
              target.month,
              input.card.closing_day,
            ),
            due_date: buildDueDateInMonth(
              target.year,
              target.month,
              input.card.due_day,
            ),
            status: 'open',
            paid_amount: null,
            paid_at: null,
            payment_transaction_id: null,
          });

          return {
            id: `preview-inst-${purchaseId}-${idx + 1}`,
            household_id: hhId,
            card_id: input.card.id,
            purchase_id: purchaseId,
            invoice_id: inv.id,
            installment_number: idx + 1,
            installments_count: input.installmentsCount,
            amount: amt,
            due_date: inv.due_date,
            is_paid: inv.status === 'paid',
            paid_at: inv.paid_at,
            created_at: nowIso,
          };
        });

        addPurchasePreview(purchase, installments);
        return;
      }

      if (!household?.id || !user?.id) {
        throw new Error('Sessão inválida para lançar compra no cartão.');
      }

      const { data: createdPurchase, error: purErr } = await supabase
        .from('card_purchases')
        .insert({
          household_id: household.id,
          card_id: input.card.id,
          created_by: user.id,
          description: input.description.trim(),
          category: input.category,
          purchase_date: input.purchaseDate,
          total_amount: input.totalAmount,
          installments_count: input.installmentsCount,
          status: 'active',
          dedup_fingerprint:
            input.installmentsCount > 1 ? dedupFingerprint : null,
        })
        .select('*')
        .single();

      if (purErr || !createdPurchase) {
        throw new Error(purErr?.message ?? 'Erro ao salvar compra no cartão.');
      }

      const installmentRows = [];
      for (let idx = 0; idx < amounts.length; idx++) {
        const target = addMonths(pYear, pMonth - 1, firstMonthOffset + idx);
        const invoice = await ensureSupabaseInvoice({
          householdId: household.id,
          card: input.card,
          year: target.year,
          monthZeroBased: target.month,
        });

        installmentRows.push({
          household_id: household.id,
          card_id: input.card.id,
          purchase_id: createdPurchase.id,
          invoice_id: invoice.id,
          installment_number: idx + 1,
          installments_count: input.installmentsCount,
          amount: amounts[idx],
          due_date: invoice.due_date,
          is_paid: invoice.status === 'paid',
          paid_at: invoice.paid_at,
        });
      }

      const { error: instErr } = await supabase
        .from('card_installments')
        .insert(installmentRows);
      if (instErr) throw new Error(instErr.message);
    },
    onSuccess: invalidate,
  });

  const confirmPdfImportMutation = useMutation({
    mutationFn: async (params: {
      card: CreditCard;
      refYear: number;
      refMonthZeroBased: number;
      items: ExtractedInvoiceItem[];
      existingFingerprints: Set<string>;
    }) => {
      const selectedItems = params.items.filter(
        (i) =>
          i.selected &&
          !i.alreadyImported &&
          !params.existingFingerprints.has(i.dedupFingerprint),
      );
      if (selectedItems.length === 0) return { importedCount: 0 };

      for (const item of selectedItems) {
        const totalPurchaseAmount = Number(
          (item.installmentAmount * item.totalInstallments).toFixed(2),
        );

        if (!isConfigured && isPreviewSession) {
          const nowIso = new Date().toISOString();
          const hhId = household?.id ?? 'preview-household';
          const purchaseId = `preview-pdf-pur-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          const purchase: CardPurchase = {
            id: purchaseId,
            household_id: hhId,
            card_id: params.card.id,
            created_by: profile?.id ?? 'preview-user',
            import_id: null,
            description: item.cleanDescription,
            category: item.category,
            purchase_date: item.purchaseDate,
            total_amount: totalPurchaseAmount,
            installments_count: item.totalInstallments,
            status: 'active',
            dedup_fingerprint: item.dedupFingerprint,
            created_at: nowIso,
            updated_at: nowIso,
          };

          const installments: CardInstallment[] = [];
          for (
            let instNum = item.currentInstallment;
            instNum <= item.totalInstallments;
            instNum++
          ) {
            const monthOffset = instNum - item.currentInstallment;
            const target = addMonths(
              params.refYear,
              params.refMonthZeroBased,
              monthOffset,
            );
            const inv = ensureInvoicePreview({
              household_id: hhId,
              card_id: params.card.id,
              reference_month: target.referenceMonthIso,
              closing_date: buildDueDateInMonth(
                target.year,
                target.month,
                params.card.closing_day,
              ),
              due_date: buildDueDateInMonth(
                target.year,
                target.month,
                params.card.due_day,
              ),
              status: 'open',
              paid_amount: null,
              paid_at: null,
              payment_transaction_id: null,
            });

            installments.push({
              id: `preview-pdf-inst-${purchaseId}-${instNum}`,
              household_id: hhId,
              card_id: params.card.id,
              purchase_id: purchaseId,
              invoice_id: inv.id,
              installment_number: instNum,
              installments_count: item.totalInstallments,
              amount: item.installmentAmount,
              due_date: inv.due_date,
              is_paid: inv.status === 'paid',
              paid_at: inv.paid_at,
              created_at: nowIso,
            });
          }

          addPurchasePreview(purchase, installments);
        } else if (household?.id && user?.id) {
          const { data: createdPurchase, error: purErr } = await supabase
            .from('card_purchases')
            .insert({
              household_id: household.id,
              card_id: params.card.id,
              created_by: user.id,
              description: item.cleanDescription,
              category: item.category,
              purchase_date: item.purchaseDate,
              total_amount: totalPurchaseAmount,
              installments_count: item.totalInstallments,
              status: 'active',
              dedup_fingerprint: item.dedupFingerprint,
            })
            .select('*')
            .maybeSingle();

          if (purErr || !createdPurchase) {
            // Se bater no índice único anti-duplicidade, ignora com segurança
            continue;
          }

          const installmentRows = [];
          for (
            let instNum = item.currentInstallment;
            instNum <= item.totalInstallments;
            instNum++
          ) {
            const monthOffset = instNum - item.currentInstallment;
            const target = addMonths(
              params.refYear,
              params.refMonthZeroBased,
              monthOffset,
            );
            const invoice = await ensureSupabaseInvoice({
              householdId: household.id,
              card: params.card,
              year: target.year,
              monthZeroBased: target.month,
            });

            installmentRows.push({
              household_id: household.id,
              card_id: params.card.id,
              purchase_id: createdPurchase.id,
              invoice_id: invoice.id,
              installment_number: instNum,
              installments_count: item.totalInstallments,
              amount: item.installmentAmount,
              due_date: invoice.due_date,
              is_paid: invoice.status === 'paid',
              paid_at: invoice.paid_at,
            });
          }

          if (installmentRows.length > 0) {
            await supabase.from('card_installments').insert(installmentRows);
          }
        }
      }

      return { importedCount: selectedItems.length };
    },
    onSuccess: invalidate,
  });

  const payInvoiceMutation = useMutation({
    mutationFn: async (params: {
      invoice: InvoiceWithDetails;
      card: CreditCardWithLimits;
    }) => {
      if (params.invoice.status === 'paid' || params.invoice.totalAmount <= 0) {
        return;
      }

      const [invYear, invMonth] = params.invoice.reference_month
        .split('-')
        .map(Number);
      const monthTitle = formatMonthYearTitlePTBR(invYear, (invMonth || 1) - 1);

      // 1. Cria a saída correspondente no extrato do mês!
      const today = new Date();
      const txDate =
        today.getFullYear() === invYear && today.getMonth() === invMonth - 1
          ? toISODateString(today)
          : params.invoice.due_date;

      const createdTx = await createTransaction({
        type: 'expense',
        amount: params.invoice.totalAmount,
        category: 'Outros',
        description: `Fatura ${params.card.name} (${monthTitle})`,
        payment_method: 'transfer',
        transaction_date: txDate,
        source: 'invoice_payment',
      });

      if (!isConfigured && isPreviewSession) {
        markInvoicePaidPreview(params.invoice.id, params.invoice.totalAmount);
        return;
      }

      if (!household?.id) return;
      const nowIso = new Date().toISOString();

      await supabase
        .from('card_installments')
        .update({ is_paid: true, paid_at: nowIso })
        .eq('invoice_id', params.invoice.id)
        .eq('household_id', household.id);

      await supabase
        .from('card_invoices')
        .update({
          status: 'paid',
          paid_amount: params.invoice.totalAmount,
          paid_at: nowIso,
          payment_transaction_id: createdTx.id,
        })
        .eq('id', params.invoice.id)
        .eq('household_id', household.id);

      // Incrementa LIMITE RECUPERADO acumulado no cartão
      await supabase
        .from('credit_cards')
        .update({
          recovered_limit:
            params.card.recovered_limit + params.invoice.totalAmount,
        })
        .eq('id', params.card.id)
        .eq('household_id', household.id);

      // Quita e finaliza automaticamente compras cuja última parcela foi paga
      const affectedPurchaseIds = Array.from(
        new Set(params.invoice.installments.map((i) => i.purchase_id)),
      );
      for (const pid of affectedPurchaseIds) {
        const { count } = await supabase
          .from('card_installments')
          .select('id', { count: 'exact', head: true })
          .eq('purchase_id', pid)
          .eq('is_paid', false);

        if ((count ?? 0) === 0) {
          await supabase
            .from('card_purchases')
            .update({ status: 'completed' })
            .eq('id', pid)
            .eq('household_id', household.id);
        }
      }
    },
    onSuccess: invalidate,
  });

  const deleteCardMutation = useMutation({
    mutationFn: async (cardId: string) => {
      if (!isConfigured && isPreviewSession) {
        deleteCardPreview(cardId);
        return;
      }
      if (!household?.id) return;
      const { error } = await supabase
        .from('credit_cards')
        .delete()
        .eq('id', cardId)
        .eq('household_id', household.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: invalidate,
  });

  return {
    createCard: createCardMutation.mutateAsync,
    createPurchase: createPurchaseMutation.mutateAsync,
    confirmPdfImport: confirmPdfImportMutation.mutateAsync,
    payInvoice: payInvoiceMutation.mutateAsync,
    deleteCard: deleteCardMutation.mutateAsync,
    isCreatingCard: createCardMutation.isPending,
    isCreatingPurchase: createPurchaseMutation.isPending,
    isImportingPdf: confirmPdfImportMutation.isPending,
    isPayingInvoice: payInvoiceMutation.isPending,
  };
}
