import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  Check,
  Copy,
  Filter,
  Share2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { MonthSelector } from '@/components/ui/MonthSelector';
import { PremiumFeatureGate } from '@/components/ui/PremiumFeatureGate';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { useFamilyBudget } from '@/hooks/useFamily';
import { useAppStore } from '@/stores/useAppStore';
import { palette, radii, spacing, typography } from '@/theme/tokens';
import { formatCurrencyBRL } from '@/utils/format';

export default function FamilyScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ code?: string }>();

  const selectedYear = useAppStore((s) => s.selectedYear);
  const selectedMonth = useAppStore((s) => s.selectedMonth);
  const hideValues = useAppStore((s) => s.hideValues);
  const setSelectedMemberId = useAppStore((s) => s.setSelectedMemberId);

  const {
    memberSummaries,
    activeInviteCode,
    inviteDeepLink,
    generateInviteCode,
    acceptInviteCode,
    isGeneratingInvite,
    isAcceptingInvite,
  } = useFamilyBudget(selectedYear, selectedMonth);

  const [joinCodeInput, setJoinCodeInput] = useState(params.code ?? '');
  const [copiedFeedback, setCopiedFeedback] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleCopyCode = async () => {
    if (!activeInviteCode) return;
    await Clipboard.setStringAsync(activeInviteCode);
    setCopiedFeedback(true);
    setTimeout(() => setCopiedFeedback(false), 2200);
  };

  const handleShareLink = async () => {
    if (!activeInviteCode) return;
    await Share.share({
      message: `Vamos compartilhar nosso controle financeiro no ControlEasy! Abra o app em Modo Casal e digite o código ${activeInviteCode} ou acesse: ${inviteDeepLink}`,
    });
  };

  const handleJoinHousehold = async () => {
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      await acceptInviteCode(joinCodeInput);
      setJoinCodeInput('');
      setFeedbackMsg(
        'Orçamento compartilhado conectado com sucesso! Agora vocês acompanham os mesmos lançamentos em tempo real.',
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Código de convite inválido.',
      );
    }
  };

  return (
    <ScreenContainer bottomTabInset={false}>
      <ScreenHeader
        title="Modo Casal e Família"
        subtitle="Compartilhe o orçamento em outro celular com totais por pessoa"
        showBack
      />

      <PremiumFeatureGate feature="family_mode">
        <View style={styles.monthWrap}>
          <MonthSelector />
        </View>

        {/* Visão Conjunta & Totais por Pessoa */}
        <SurfaceCard style={styles.sectionCard}>
          <View style={styles.sectionTitleRow}>
            <Users size={18} color={palette.emeraldLight} />
            <Text style={styles.sectionTitle}>
              Participação por pessoa ({memberSummaries.length}{' '}
              {memberSummaries.length === 1 ? 'membro' : 'membros'})
            </Text>
          </View>

          <View style={styles.membersList}>
            {memberSummaries.map((member) => (
              <View key={member.userId} style={styles.memberBox}>
                <View style={styles.memberTop}>
                  <View style={styles.memberIdentity}>
                    <View style={styles.memberAvatar}>
                      <UserCheck size={17} color={palette.emeraldLight} />
                    </View>
                    <View>
                      <Text style={styles.memberName}>{member.fullName}</Text>
                      <Text style={styles.memberRole}>
                        {member.role === 'owner'
                          ? 'Titular do espaço'
                          : 'Parceiro(a) convidado(a)'}{' '}
                        • {member.transactionsCount} lanç.
                      </Text>
                    </View>
                  </View>

                  <Pressable
                    onPress={() => {
                      setSelectedMemberId(member.userId);
                      router.push('/transactions');
                    }}
                    style={styles.filterBtn}>
                    <Filter size={12} color={palette.emeraldLight} />
                    <Text style={styles.filterBtnText}>Extrato</Text>
                  </Pressable>
                </View>

                <View style={styles.memberStatsRow}>
                  <View style={styles.statCell}>
                    <Text style={styles.statLabel}>ENTRADAS</Text>
                    <Text style={styles.statIncome}>
                      {formatCurrencyBRL(member.incomeTotal, hideValues)}
                    </Text>
                  </View>

                  <View style={styles.statCell}>
                    <Text style={styles.statLabel}>SAÍDAS</Text>
                    <Text style={styles.statExpense}>
                      {formatCurrencyBRL(member.expenseTotal, hideValues)}
                    </Text>
                  </View>

                  <View style={styles.statCell}>
                    <Text style={styles.statLabel}>NOS GASTOS</Text>
                    <Text style={styles.statShare}>
                      {Math.round(member.expenseSharePercentage)}%
                    </Text>
                  </View>
                </View>
              </View>
            ))}
          </View>

          {memberSummaries.length > 1 ? (
            <Pressable
              onPress={() => {
                setSelectedMemberId('all');
                router.push('/transactions');
              }}
              style={styles.jointViewBtn}>
              <Text style={styles.jointViewText}>
                Abrir visão conjunta completa no extrato →
              </Text>
            </Pressable>
          ) : null}
        </SurfaceCard>

        {/* Gerar Código e Link de Convite */}
        <SurfaceCard style={styles.sectionCard}>
          <View style={styles.sectionTitleRow}>
            <UserPlus size={18} color={palette.emeraldLight} />
            <Text style={styles.sectionTitle}>Convidar segunda pessoa</Text>
          </View>
          <Text style={styles.helperText}>
            Gere um código ou link para a outra pessoa entrar no mesmo orçamento a partir do
            celular dela. Cada lançamento mostrará quem registrou.
          </Text>

          {activeInviteCode ? (
            <View style={styles.inviteBox}>
              <Text style={styles.inviteCodeLabel}>CÓDIGO DE CONVITE ATIVO</Text>
              <Text style={styles.inviteCodeHero}>{activeInviteCode}</Text>
              <Text style={styles.inviteLinkSub} numberOfLines={1}>
                Link: {inviteDeepLink}
              </Text>

              <View style={styles.inviteActions}>
                <AppButton
                  label={copiedFeedback ? 'Copiado!' : 'Copiar código'}
                  variant="secondary"
                  onPress={handleCopyCode}
                  leftIcon={
                    copiedFeedback ? (
                      <Check size={16} color={palette.emeraldLight} />
                    ) : (
                      <Copy size={16} color={palette.emeraldLight} />
                    )
                  }
                  style={styles.halfBtn}
                />
                <AppButton
                  label="Compartilhar"
                  onPress={handleShareLink}
                  leftIcon={<Share2 size={16} color="#03221A" />}
                  style={styles.halfBtn}
                />
              </View>
            </View>
          ) : (
            <AppButton
              label="Gerar código e link de convite"
              onPress={() => generateInviteCode()}
              loading={isGeneratingInvite}
              style={styles.generateBtn}
            />
          )}
        </SurfaceCard>

        {/* Aceitar Código de Convite Recebido */}
        <SurfaceCard style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Recebeu um código de convite?</Text>
          <Text style={styles.helperText}>
            Digite abaixo o código enviado pelo seu parceiro(a) para sincronizar o orçamento nos
            dois celulares.
          </Text>

          <AppInput
            label="Código do convite"
            placeholder="Ex.: CE-8K4P9M"
            autoCapitalize="characters"
            value={joinCodeInput}
            onChangeText={setJoinCodeInput}
          />

          {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}
          {feedbackMsg ? (
            <Text style={styles.successText}>{feedbackMsg}</Text>
          ) : null}

          <AppButton
            label="Entrar no orçamento compartilhado"
            variant="secondary"
            onPress={handleJoinHousehold}
            loading={isAcceptingInvite}
          />
        </SurfaceCard>
      </PremiumFeatureGate>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  monthWrap: {
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  sectionCard: {
    marginBottom: spacing.lg,
    gap: 12,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    color: palette.textPrimary,
    fontSize: typography.sizes.md,
    fontFamily: typography.fontFamily.bold,
  },
  helperText: {
    color: palette.textMuted,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.regular,
    lineHeight: 18,
  },
  membersList: {
    gap: 10,
  },
  memberBox: {
    backgroundColor: palette.surfaceElevated,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    padding: 12,
    gap: 12,
  },
  memberTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  memberIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  memberAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: palette.incomeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberName: {
    color: palette.textPrimary,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.bold,
  },
  memberRole: {
    color: palette.textMuted,
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
  },
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: palette.incomeBg,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: palette.surfaceBorderStrong,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  filterBtnText: {
    color: palette.emeraldLight,
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
  },
  memberStatsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  statCell: {
    flex: 1,
    backgroundColor: palette.surface,
    borderRadius: radii.sm,
    padding: 9,
  },
  statLabel: {
    color: palette.textMuted,
    fontSize: 9,
    fontFamily: typography.fontFamily.bold,
    letterSpacing: 0.5,
  },
  statIncome: {
    color: palette.income,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.bold,
    marginTop: 3,
    fontVariant: ['tabular-nums'],
  },
  statExpense: {
    color: palette.expense,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.bold,
    marginTop: 3,
    fontVariant: ['tabular-nums'],
  },
  statShare: {
    color: palette.textPrimary,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.extraBold,
    marginTop: 3,
    fontVariant: ['tabular-nums'],
  },
  jointViewBtn: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  jointViewText: {
    color: palette.emeraldLight,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.bold,
  },
  inviteBox: {
    backgroundColor: palette.surfaceElevated,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: palette.surfaceBorderStrong,
    padding: spacing.md,
    alignItems: 'center',
    gap: 6,
  },
  inviteCodeLabel: {
    color: palette.textMuted,
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
    letterSpacing: 0.8,
  },
  inviteCodeHero: {
    color: palette.emeraldLight,
    fontSize: 28,
    fontFamily: typography.fontFamily.extraBold,
    letterSpacing: 2,
  },
  inviteLinkSub: {
    color: palette.textSubtle,
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
    marginBottom: 8,
  },
  inviteActions: {
    flexDirection: 'row',
    gap: 10,
    alignSelf: 'stretch',
  },
  halfBtn: {
    flex: 1,
  },
  generateBtn: {
    marginTop: 4,
  },
  errorText: {
    color: '#FCA5A5',
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.medium,
  },
  successText: {
    color: palette.emeraldLight,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.semiBold,
    lineHeight: 18,
  },
});
