import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Lightbulb,
  RefreshCw,
  Sparkles,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';

import { MonthSelector } from '@/components/ui/MonthSelector';
import { PremiumFeatureGate } from '@/components/ui/PremiumFeatureGate';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { useMonthlyBudgets } from '@/hooks/useBudgets';
import { useCreditCardsOverview } from '@/hooks/useCards';
import { useDebts } from '@/hooks/useDebts';
import { useMonthCommitmentsAndForecast } from '@/hooks/useMonthCommitmentsAndForecast';
import { useMonthlyTransactions } from '@/hooks/useTransactions';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import { useAppStore } from '@/stores/useAppStore';
import { palette, radii, spacing, typography } from '@/theme/tokens';
import { formatCurrencyBRL } from '@/utils/format';
import {
  buildLocalFinancialAnalysis,
  type AIFinancialAnalysis,
} from '@/utils/smartAiEngine';

const RING_SIZE = 148;
const RING_STROKE = 14;
const RING_CENTER = RING_SIZE / 2;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRC = 2 * Math.PI * RING_RADIUS;

export default function AIScreen() {
  const { isConfigured } = useAuth();
  const selectedYear = useAppStore((s) => s.selectedYear);
  const selectedMonth = useAppStore((s) => s.selectedMonth);
  const hideValues = useAppStore((s) => s.hideValues);

  const { totalIncome, totalExpense, balance, expenseByCategory } =
    useMonthlyTransactions(selectedYear, selectedMonth);
  const { items: budgetItems } = useMonthlyBudgets(selectedYear, selectedMonth);
  const { cards } = useCreditCardsOverview();
  const { monthlyCommitment: monthlyDebtCommitment } = useDebts();
  const forecast = useMonthCommitmentsAndForecast(selectedYear, selectedMonth);

  const [cloudOverride, setCloudOverride] = useState<AIFinancialAnalysis | null>(
    null,
  );
  const [refreshingAI, setRefreshingAI] = useState(false);

  const localAnalysis = useMemo(
    () =>
      buildLocalFinancialAnalysis({
        totalIncome,
        totalExpense,
        balance,
        projectedEndBalance: forecast.projectedEndBalance,
        pendingCommitmentsTotal: forecast.pendingCommitmentsTotal,
        deficitAlert: forecast.deficitAlert,
        expenseByCategory,
        budgetItems,
        cards,
        monthlyDebtCommitment,
      }),
    [
      balance,
      budgetItems,
      cards,
      expenseByCategory,
      forecast.deficitAlert,
      forecast.pendingCommitmentsTotal,
      forecast.projectedEndBalance,
      monthlyDebtCommitment,
      totalExpense,
      totalIncome,
    ],
  );

  const analysis = cloudOverride ?? localAnalysis;

  const handleDeepCloudAnalysis = async () => {
    if (!isConfigured) return;
    setRefreshingAI(true);
    try {
      const { data, error } = await supabase.functions.invoke('ai-assistant', {
        body: {
          action: 'analyze_month_finances',
          snapshot: {
            totalIncome,
            totalExpense,
            balance,
            projectedEndBalance: forecast.projectedEndBalance,
            pendingCommitmentsTotal: forecast.pendingCommitmentsTotal,
            expenseByCategory: expenseByCategory.slice(0, 8),
            budgets: budgetItems,
            cards: cards.map((c) => ({
              name: c.name,
              totalLimit: c.total_limit,
              usedLimit: c.usedLimit,
              freeLimit: c.freeLimit,
              usagePercentage: c.usagePercentage,
            })),
            monthlyDebtCommitment,
          },
        },
      });
      if (!error && data && typeof data.score === 'number') {
        setCloudOverride(data as AIFinancialAnalysis);
      }
    } finally {
      setRefreshingAI(false);
    }
  };

  const scoreColor =
    analysis.score >= 75
      ? palette.emeraldLight
      : analysis.score >= 50
        ? palette.warning
        : palette.danger;

  const strokeDash = `${(analysis.score / 100) * RING_CIRC} ${RING_CIRC}`;

  return (
    <ScreenContainer>
      <ScreenHeader
        title="Análise de IA"
        subtitle="Saúde financeira, diagnóstico de riscos e economia em R$"
        rightElement={
          isConfigured ? (
            <Pressable
              onPress={handleDeepCloudAnalysis}
              disabled={refreshingAI}
              style={styles.refreshBtn}>
              <RefreshCw size={16} color={palette.emeraldLight} />
              <Text style={styles.refreshText}>
                {refreshingAI ? 'Analisando...' : 'Atualizar IA'}
              </Text>
            </Pressable>
          ) : undefined
        }
      />

      <View style={styles.monthWrap}>
        <MonthSelector />
      </View>

      <PremiumFeatureGate feature="full_ai_analysis">
        {/* Card Nota de Saúde Financeira + Resumo */}
        <SurfaceCard style={styles.heroCard}>
          <View style={styles.heroRow}>
            <View style={styles.ringWrap}>
              <Svg
                width={RING_SIZE}
                height={RING_SIZE}
                viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}>
                <Circle
                  cx={RING_CENTER}
                  cy={RING_CENTER}
                  r={RING_RADIUS}
                  stroke={palette.surfaceElevated}
                  strokeWidth={RING_STROKE}
                  fill="transparent"
                />
                <G rotation="-90" origin={`${RING_CENTER}, ${RING_CENTER}`}>
                  <Circle
                    cx={RING_CENTER}
                    cy={RING_CENTER}
                    r={RING_RADIUS}
                    stroke={scoreColor}
                    strokeWidth={RING_STROKE}
                    strokeDasharray={strokeDash}
                    strokeLinecap="round"
                    fill="transparent"
                  />
                </G>
              </Svg>
              <View style={styles.ringCenter}>
                <Text style={[styles.scoreNumber, { color: scoreColor }]}>
                  {analysis.score}
                </Text>
                <Text style={styles.scoreOf}>/ 100</Text>
              </View>
            </View>

            <View style={styles.heroTexts}>
              <View style={styles.aiTag}>
                <Sparkles size={13} color={palette.emeraldLight} />
                <Text style={styles.aiTagText}>NOTA DE SAÚDE</Text>
              </View>
              <Text style={[styles.gradeTitle, { color: scoreColor }]}>
                {analysis.gradeLabel}
              </Text>
              <Text style={styles.summaryText}>{analysis.summary}</Text>
            </View>
          </View>
        </SurfaceCard>

        {/* Alertas do Mês */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Alertas inteligentes</Text>
        </View>

        {analysis.alerts.length === 0 ? (
          <SurfaceCard style={styles.healthyCard}>
            <CheckCircle2 size={20} color={palette.emeraldLight} />
            <Text style={styles.healthyText}>
              Nenhum alerta crítico detectado! Seus orçamentos, limites de cartão e parcelas estão
              equilibrados neste mês.
            </Text>
          </SurfaceCard>
        ) : (
          <View style={styles.stackList}>
            {analysis.alerts.map((alert) => (
              <SurfaceCard
                key={alert.id}
                style={[
                  styles.alertCard,
                  alert.severity === 'danger' && styles.alertCardDanger,
                  alert.severity === 'warning' && styles.alertCardWarning,
                ]}>
                <View style={styles.alertHeader}>
                  {alert.severity === 'danger' ? (
                    <AlertOctagon size={18} color="#FCA5A5" />
                  ) : (
                    <AlertTriangle size={18} color="#FDE68A" />
                  )}
                  <Text style={styles.alertTitle}>{alert.title}</Text>
                </View>
                <Text style={styles.alertDetail}>{alert.detail}</Text>
              </SurfaceCard>
            ))}
          </View>
        )}

        {/* Dicas Práticas de Economia com Estimativa de Valor em R$ */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            Dicas práticas de economia
          </Text>
        </View>

        <View style={styles.stackList}>
          {analysis.tips.map((tip) => (
            <SurfaceCard key={tip.id} style={styles.tipCard}>
              <View style={styles.tipTop}>
                <View style={styles.tipIconBadge}>
                  <Lightbulb size={18} color={palette.emeraldLight} />
                </View>
                <View style={styles.tipHeadTexts}>
                  <Text style={styles.tipTitle}>{tip.title}</Text>
                  <View style={styles.savingsPill}>
                    <Text style={styles.savingsPillText}>
                      Economia estimada:{' '}
                      {formatCurrencyBRL(tip.estimatedMonthlySavings, hideValues)}/mês
                    </Text>
                  </View>
                </View>
              </View>
              <Text style={styles.tipAction}>{tip.action}</Text>
            </SurfaceCard>
          ))}
        </View>
      </PremiumFeatureGate>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: palette.surface,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: palette.surfaceBorderStrong,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  refreshText: {
    color: palette.emeraldLight,
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
  },
  monthWrap: {
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  heroCard: {
    padding: spacing.lg,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    flexWrap: 'wrap',
  },
  ringWrap: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  ringCenter: {
    position: 'absolute',
    alignItems: 'center',
  },
  scoreNumber: {
    fontSize: 34,
    fontFamily: typography.fontFamily.extraBold,
    fontVariant: ['tabular-nums'],
  },
  scoreOf: {
    color: palette.textMuted,
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
  },
  heroTexts: {
    flex: 1,
    minWidth: 180,
    gap: 6,
  },
  aiTag: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    backgroundColor: palette.incomeBg,
    borderRadius: radii.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  aiTagText: {
    color: palette.emeraldLight,
    fontSize: 10,
    fontFamily: typography.fontFamily.extraBold,
    letterSpacing: 0.7,
  },
  gradeTitle: {
    fontSize: typography.sizes.xl,
    fontFamily: typography.fontFamily.extraBold,
  },
  summaryText: {
    color: palette.textSecondary,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.regular,
    lineHeight: 19,
  },
  sectionHeader: {
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    color: palette.textPrimary,
    fontSize: typography.sizes.md,
    fontFamily: typography.fontFamily.bold,
  },
  healthyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  healthyText: {
    flex: 1,
    color: palette.textSecondary,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.regular,
    lineHeight: 18,
  },
  stackList: {
    gap: 12,
  },
  alertCard: {
    gap: 6,
  },
  alertCardDanger: {
    borderColor: 'rgba(239, 68, 68, 0.5)',
    backgroundColor: 'rgba(127, 29, 29, 0.16)',
  },
  alertCardWarning: {
    borderColor: 'rgba(251, 191, 36, 0.45)',
  },
  alertHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  alertTitle: {
    flex: 1,
    color: palette.textPrimary,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.bold,
  },
  alertDetail: {
    color: palette.textMuted,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.regular,
    lineHeight: 18,
  },
  tipCard: {
    gap: 10,
  },
  tipTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  tipIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: palette.incomeBg,
    borderWidth: 1,
    borderColor: palette.surfaceBorderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipHeadTexts: {
    flex: 1,
    gap: 5,
  },
  tipTitle: {
    color: palette.textPrimary,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.bold,
  },
  savingsPill: {
    alignSelf: 'flex-start',
    backgroundColor: palette.incomeBg,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: palette.surfaceBorderStrong,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  savingsPillText: {
    color: palette.emeraldLight,
    fontSize: 11,
    fontFamily: typography.fontFamily.extraBold,
    fontVariant: ['tabular-nums'],
  },
  tipAction: {
    color: palette.textSecondary,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.regular,
    lineHeight: 18,
  },
});
