import { useRouter } from 'expo-router';
import {
  ChevronRight,
  CreditCard,
  Crown,
  Landmark,
  PlusCircle,
  UserCircle2,
  Users,
} from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MonthCommitmentsCard } from '@/components/home/MonthCommitmentsCard';
import { MonthEndForecastCard } from '@/components/home/MonthEndForecastCard';
import { SmartTransactionInputCard } from '@/components/home/SmartTransactionInputCard';
import { TransactionRow } from '@/components/transactions/TransactionRow';
import { EmeraldBalanceCard } from '@/components/ui/EmeraldBalanceCard';
import { MonthSelector } from '@/components/ui/MonthSelector';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { EmptyStateCard, SurfaceCard } from '@/components/ui/SurfaceCard';
import { useCreditCardsOverview } from '@/hooks/useCards';
import { useDebts } from '@/hooks/useDebts';
import { useMonthCommitmentsAndForecast } from '@/hooks/useMonthCommitmentsAndForecast';
import { useMonthlyTransactions } from '@/hooks/useTransactions';
import { useAuth } from '@/providers/AuthProvider';
import { useAppStore } from '@/stores/useAppStore';
import { palette, radii, spacing, typography } from '@/theme/tokens';
import { formatCurrencyBRL } from '@/utils/format';

export default function HomeScreen() {
  const router = useRouter();
  const { profile, trialLabel, hasPremiumAccess } = useAuth();

  const selectedYear = useAppStore((s) => s.selectedYear);
  const selectedMonth = useAppStore((s) => s.selectedMonth);
  const hideValues = useAppStore((s) => s.hideValues);
  const toggleHideValues = useAppStore((s) => s.toggleHideValues);

  const {
    transactions,
    totalIncome,
    totalExpense,
    balance,
    members,
  } = useMonthlyTransactions(selectedYear, selectedMonth);

  const { cards } = useCreditCardsOverview();
  const { activeCount: activeDebtsCount, totalRemaining: totalDebtRemaining } =
    useDebts();

  const forecast = useMonthCommitmentsAndForecast(selectedYear, selectedMonth);

  const firstName = profile?.full_name?.split(' ')[0] ?? 'Bem-vindo';
  const recentTransactions = transactions.slice(0, 4);
  const totalFreeCardLimit = cards.reduce((acc, c) => acc + c.freeLimit, 0);

  return (
    <ScreenContainer>
      {/* Topo estilo Banco Digital Premium */}
      <View style={styles.headerRow}>
        <Pressable
          onPress={() => router.push('/profile')}
          style={({ pressed }) => [styles.userGreetRow, pressed && styles.pressed]}>
          <View style={styles.avatarBadge}>
            <UserCircle2 size={24} color={palette.emeraldLight} />
          </View>
          <View>
            <Text style={styles.greetSmall}>Olá, {firstName}</Text>
            <Text style={styles.greetSubtitle}>ControlEasy • Conta segura</Text>
          </View>
        </Pressable>

        <View style={styles.headerActions}>
          <Pressable
            onPress={() => router.push('/family')}
            accessibilityLabel="Modo Casal e Família"
            style={({ pressed }) => [styles.iconActionBtn, pressed && styles.pressed]}>
            <Users size={18} color={palette.emeraldLight} />
          </Pressable>

          <Pressable
            onPress={() => router.push('/plans')}
            style={({ pressed }) => [
              styles.planPill,
              !hasPremiumAccess && styles.planPillExpired,
              pressed && styles.pressed,
            ]}>
            <Crown size={14} color={palette.emeraldLight} />
            <Text style={styles.planPillText} numberOfLines={1}>
              {trialLabel}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Seletor de Mês Sincronizado */}
      <View style={styles.monthRow}>
        <MonthSelector />
      </View>

      {/* Peça Principal: Cartão de Saldo em Degradê Verde-Esmeralda */}
      <EmeraldBalanceCard
        year={selectedYear}
        month={selectedMonth}
        balance={balance}
        income={totalIncome}
        expense={totalExpense}
        hideValues={hideValues}
        onToggleHide={toggleHideValues}
      />

      {/* Funcionalidade 7: Lançamento Inteligente por Texto e Voz */}
      <View style={styles.blockGap}>
        <SmartTransactionInputCard />
      </View>

      {/* Abas Adicionais Acessíveis pela Tela Inicial: Cartões e Dívidas */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Cartões e contratos</Text>
      </View>

      <View style={styles.quickTabsRow}>
        <Pressable
          onPress={() => router.push('/cards')}
          style={({ pressed }) => [styles.quickTabCard, pressed && styles.pressed]}>
          <SurfaceCard style={styles.quickTabInner}>
            <View style={styles.quickIconCircle}>
              <CreditCard size={21} color={palette.emeraldLight} />
            </View>
            <Text style={styles.quickTabTitle}>Cartões</Text>
            <Text style={styles.quickTabSub} numberOfLines={1}>
              {cards.length > 0
                ? `Livre: ${formatCurrencyBRL(totalFreeCardLimit, hideValues)}`
                : 'Faturas, limites e PDF'}
            </Text>
          </SurfaceCard>
        </Pressable>

        <Pressable
          onPress={() => router.push('/debts')}
          style={({ pressed }) => [styles.quickTabCard, pressed && styles.pressed]}>
          <SurfaceCard style={styles.quickTabInner}>
            <View style={styles.quickIconCircle}>
              <Landmark size={21} color={palette.emeraldLight} />
            </View>
            <Text style={styles.quickTabTitle}>Dívidas</Text>
            <Text style={styles.quickTabSub} numberOfLines={1}>
              {activeDebtsCount > 0
                ? `Restam: ${formatCurrencyBRL(totalDebtRemaining, hideValues)}`
                : 'Empréstimos e parcelas'}
            </Text>
          </SurfaceCard>
        </Pressable>
      </View>

      {/* Funcionalidade 8: Previsão de Fim de Mês com Alerta Vermelho */}
      <View style={styles.blockGap}>
        <MonthEndForecastCard
          projectedEndBalance={forecast.projectedEndBalance}
          dailyVariableRate={forecast.dailyVariableRate}
          remainingDays={forecast.remainingDays}
          pendingCommitmentsTotal={forecast.pendingCommitmentsTotal}
          deficitAlert={forecast.deficitAlert}
          hideValues={hideValues}
        />
      </View>

      {/* Funcionalidade 6: Compromissos do Mês (Faturas + Parcelas + Próximo Vencimento) */}
      <View style={styles.blockGap}>
        <MonthCommitmentsCard
          commitments={forecast.commitments}
          nextDueCommitment={forecast.nextDueCommitment}
          daysUntilNextDue={forecast.daysUntilNextDue}
          pendingTotal={forecast.pendingCommitmentsTotal}
          hideValues={hideValues}
        />
      </View>

      {/* Últimos lançamentos do mês */}
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionTitle}>
          {recentTransactions.length > 0 ? 'Últimos lançamentos' : 'Primeiros passos'}
        </Text>
        {recentTransactions.length > 0 ? (
          <Pressable
            onPress={() => router.push('/transactions')}
            style={styles.seeAllRow}
            hitSlop={8}>
            <Text style={styles.seeAllText}>Ver extrato</Text>
            <ChevronRight size={15} color={palette.emeraldLight} />
          </Pressable>
        ) : null}
      </View>

      {recentTransactions.length === 0 ? (
        <EmptyStateCard
          icon={<PlusCircle size={30} color={palette.emeraldLight} />}
          title="Comece seu controle financeiro"
          description="Use o campo inteligente acima ou toque no botão + abaixo para registrar sua primeira entrada ou saída."
          actionLabel="Fazer primeiro lançamento"
          onAction={() =>
            router.push({
              pathname: '/transaction-form',
              params: { initialType: 'expense' },
            })
          }
        />
      ) : (
        <View style={styles.recentList}>
          {recentTransactions.map((tx) => (
            <TransactionRow
              key={tx.id}
              item={tx}
              hideValues={hideValues}
              showAuthor={members.length > 1}
              onPress={() =>
                router.push({
                  pathname: '/transaction-form',
                  params: { id: tx.id },
                })
              }
            />
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
    gap: 8,
  },
  userGreetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 1,
  },
  avatarBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.surfaceBorderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  greetSmall: {
    color: palette.textPrimary,
    fontSize: typography.sizes.md,
    fontFamily: typography.fontFamily.bold,
  },
  greetSubtitle: {
    color: palette.textMuted,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.regular,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconActionBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  planPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: palette.incomeBg,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: palette.surfaceBorderStrong,
    maxWidth: 165,
  },
  planPillExpired: {
    backgroundColor: palette.warningBg,
    borderColor: 'rgba(251, 191, 36, 0.35)',
  },
  planPillText: {
    color: palette.emeraldLight,
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
  },
  monthRow: {
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  blockGap: {
    marginTop: spacing.lg,
  },
  sectionHeader: {
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    color: palette.textPrimary,
    fontSize: typography.sizes.md,
    fontFamily: typography.fontFamily.bold,
  },
  seeAllRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  seeAllText: {
    color: palette.emeraldLight,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.bold,
  },
  quickTabsRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  quickTabCard: {
    flex: 1,
  },
  quickTabInner: {
    padding: spacing.md,
  },
  quickIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: palette.incomeBg,
    borderWidth: 1,
    borderColor: palette.surfaceBorderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  quickTabTitle: {
    color: palette.textPrimary,
    fontSize: typography.sizes.md,
    fontFamily: typography.fontFamily.bold,
  },
  quickTabSub: {
    color: palette.textMuted,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.regular,
    marginTop: 3,
  },
  recentList: {
    gap: 8,
  },
  pressed: {
    opacity: 0.82,
  },
});
