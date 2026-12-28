import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { create } from 'zustand';

import { useMonthlyTransactions } from '@/hooks/useTransactions';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import type { HouseholdInvite, HouseholdMember } from '@/types/database';

export interface MemberFinancialSummary {
  userId: string;
  fullName: string;
  email: string | null;
  role: 'owner' | 'partner';
  incomeTotal: number;
  expenseTotal: number;
  expenseSharePercentage: number;
  transactionsCount: number;
}

interface PreviewFamilyStore {
  inviteCode: string | null;
  partnerJoined: boolean;
  partnerName: string;
  setInviteCode: (code: string) => void;
  simulateAcceptCode: (code: string) => void;
}

const usePreviewFamilyStore = create<PreviewFamilyStore>((set) => ({
  inviteCode: null,
  partnerJoined: false,
  partnerName: 'Parceiro(a) Família',
  setInviteCode: (code) => set({ inviteCode: code }),
  simulateAcceptCode: (code) =>
    set({
      inviteCode: code.toUpperCase(),
      partnerJoined: true,
    }),
}));

function generateReadableInviteCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `CE-${suffix}`;
}

export function useFamilyBudget(year: number, monthZeroBased: number) {
  const {
    household,
    user,
    profile,
    isConfigured,
    isPreviewSession,
    refreshAccountContext,
  } = useAuth();
  const queryClient = useQueryClient();
  const { transactions, totalExpense } = useMonthlyTransactions(
    year,
    monthZeroBased,
  );

  const previewInviteCode = usePreviewFamilyStore((s) => s.inviteCode);
  const previewPartnerJoined = usePreviewFamilyStore((s) => s.partnerJoined);
  const previewPartnerName = usePreviewFamilyStore((s) => s.partnerName);
  const setPreviewCode = usePreviewFamilyStore((s) => s.setInviteCode);
  const simulatePreviewAccept = usePreviewFamilyStore(
    (s) => s.simulateAcceptCode,
  );

  const householdId = household?.id ?? null;
  const userId = user?.id ?? null;
  const profileId = profile?.id ?? 'preview-user';
  const profileName = profile?.full_name ?? 'Você';
  const profileEmail = profile?.email ?? null;

  const membersQuery = useQuery({
    queryKey: ['household-members', householdId],
    enabled: Boolean(isConfigured && householdId && userId),
    queryFn: async () => {
      if (!householdId) {
        return {
          members: [] as HouseholdMember[],
          activeInvite: null as HouseholdInvite | null,
        };
      }

      const [memRes, invRes] = await Promise.all([
        supabase
          .from('household_members')
          .select('*, profiles:user_id(id, full_name, email, avatar_url)')
          .eq('household_id', householdId)
          .order('joined_at', { ascending: true }),
        supabase
          .from('household_invites')
          .select('*')
          .eq('household_id', householdId)
          .eq('status', 'pending')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);

      if (memRes.error) throw new Error(memRes.error.message);

      return {
        members: (memRes.data ?? []) as HouseholdMember[],
        activeInvite: (invRes.data as HouseholdInvite | null) ?? null,
      };
    },
  });

  const memberSummaries = useMemo<MemberFinancialSummary[]>(() => {
    const baseMembers: {
      userId: string;
      fullName: string;
      email: string | null;
      role: 'owner' | 'partner';
    }[] = [];

    if (!isConfigured && isPreviewSession) {
      baseMembers.push({
        userId: profileId,
        fullName: profileName,
        email: profileEmail,
        role: 'owner',
      });
      if (previewPartnerJoined) {
        baseMembers.push({
          userId: 'preview-partner',
          fullName: previewPartnerName,
          email: 'parceiro@controleasy.app',
          role: 'partner',
        });
      }
    } else {
      for (const m of membersQuery.data?.members ?? []) {
        const p = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
        baseMembers.push({
          userId: m.user_id,
          fullName: p?.full_name ?? 'Membro',
          email: p?.email ?? null,
          role: m.role,
        });
      }
      if (baseMembers.length === 0) {
        baseMembers.push({
          userId: profileId,
          fullName: profileName,
          email: profileEmail,
          role: 'owner',
        });
      }
    }

    return baseMembers.map((m) => {
      let inc = 0;
      let exp = 0;
      let count = 0;
      for (const tx of transactions) {
        if (tx.created_by === m.userId) {
          count += 1;
          if (tx.type === 'income') inc += tx.amount;
          else exp += tx.amount;
        }
      }
      return {
        ...m,
        incomeTotal: inc,
        expenseTotal: exp,
        expenseSharePercentage: totalExpense > 0 ? (exp / totalExpense) * 100 : 0,
        transactionsCount: count,
      };
    });
  }, [
    isConfigured,
    isPreviewSession,
    membersQuery.data?.members,
    previewPartnerJoined,
    previewPartnerName,
    profileEmail,
    profileId,
    profileName,
    totalExpense,
    transactions,
  ]);

  const createInviteMutation = useMutation({
    mutationFn: async (): Promise<string> => {
      const code = generateReadableInviteCode();

      if (!isConfigured && isPreviewSession) {
        setPreviewCode(code);
        return code;
      }

      if (!householdId || !userId) {
        throw new Error('Sessão inválida para gerar convite.');
      }

      const { error } = await supabase.from('household_invites').insert({
        household_id: householdId,
        invited_by: userId,
        invite_code: code,
        status: 'pending',
      });

      if (error) throw new Error(error.message);
      return code;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['household-members'] });
    },
  });

  const acceptInviteMutation = useMutation({
    mutationFn: async (code: string) => {
      const cleaned = code.trim().toUpperCase();
      if (!cleaned) {
        throw new Error('Digite o código de convite recebido.');
      }

      if (!isConfigured && isPreviewSession) {
        simulatePreviewAccept(cleaned);
        return;
      }

      const { error } = await supabase.rpc('accept_household_invite', {
        p_invite_code: cleaned,
      });

      if (error) {
        throw new Error(error.message);
      }

      await refreshAccountContext();
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries();
    },
  });

  const activeInviteCode = !isConfigured && isPreviewSession
    ? previewInviteCode
    : (membersQuery.data?.activeInvite?.invite_code ?? null);

  const inviteDeepLink = activeInviteCode
    ? `controleasy://family?code=${activeInviteCode}`
    : null;

  return {
    memberSummaries,
    activeInviteCode,
    inviteDeepLink,
    generateInviteCode: createInviteMutation.mutateAsync,
    acceptInviteCode: acceptInviteMutation.mutateAsync,
    isGeneratingInvite: createInviteMutation.isPending,
    isAcceptingInvite: acceptInviteMutation.isPending,
    isLoading: isConfigured ? membersQuery.isLoading : false,
  };
}
