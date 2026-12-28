import { LinearGradient } from 'expo-linear-gradient';
import { AlertOctagon, TrendingDown, TrendingUp } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { PremiumFeatureGate } from '@/components/ui/PremiumFeatureGate';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import type { ForecastDeficitAlert } from '@/hooks/useMonthCommitmentsAndForecast';
import { gradients, palette, radii, spacing, typography } from '@/theme/tokens';
import { formatCurrencyBRL, formatDateShortPTBR } from '@/utils/format';

interface MonthEndForecastCardProps {
  projectedEndBalance: number;
  dailyVariableRate: number;
  remainingDays: number;
  pendingCommitmentsTotal: number;
  deficitAlert: ForecastDeficitAlert | null;
  hideValues?: boolean;
}

export function MonthEndForecastCard({
  projectedEndBalance,
  dailyVariableRate,
  remainingDays,
  pendingCommitmentsTotal,
  deficitAlert,
  hideValues = false,
}: MonthEndForecastCardProps) {
  const isPositive = projectedEndBalance >= 0;

  return (
    <PremiumFeatureGate feature="month_end_forecast" compact>
      <SurfaceCard
        style={[
          styles.card,
          (!isPositive || deficitAlert) && styles.cardDangerBorder,
        ]}>
        <View style={styles.topRow}>
          <View style={styles.titleRow}>
            <View
              style={[
                styles.iconBadge,
                isPositive ? styles.iconPositive : styles.iconNegative,
              ]}>
              {isPositive ? (
                <TrendingUp size={18} color={palette.emeraldLight} />
              ) : (
                <TrendingDown size={18} color="#FCA5A5" />
              )}
            </View>
            <View>
              <Text style={styles.title}>Previsão de fim de mês</Text>
              <Text style={styles.subtitle}>
                Ritmo diário + faturas e parcelas a vencer
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.projectionBox}>
          <Text style={styles.projectionCaption}>TENDÊNCIA DE FECHAMENTO</Text>
          <Text
            style={[
              styles.projectionHero,
              isPositive ? styles.positiveVal : styles.negativeVal,
            ]}>
            {formatCurrencyBRL(projectedEndBalance, hideValues)}
          </Text>

          <View style={styles.statsSplit}>
            <Text style={styles.statText}>
              Ritmo: {formatCurrencyBRL(dailyVariableRate, hideValues)}/dia ({remainingDays}d rest.)
            </Text>
            <Text style={styles.statText}>
              A vencer: {formatCurrencyBRL(pendingCommitmentsTotal, hideValues)}
            </Text>
          </View>
        </View>

        {/* Alerta em vermelho quando uma fatura/parcela próxima não couber no saldo previsto */}
        {deficitAlert ? (
          <LinearGradient
            colors={gradients.dangerAlert}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.redAlertBox}>
            <View style={styles.redAlertHeader}>
              <AlertOctagon size={18} color="#FCA5A5" />
              <Text style={styles.redAlertTitle}>
                Alerta: saldo insuficiente para próximo vencimento
              </Text>
            </View>

            <Text style={styles.redAlertBody}>
              <Text style={styles.redStrong}>{deficitAlert.commitmentTitle}</Text> no
              valor de{' '}
              <Text style={styles.redStrong}>
                {formatCurrencyBRL(deficitAlert.commitmentAmount, hideValues)}
              </Text>{' '}
              vence em{' '}
              <Text style={styles.redStrong}>
                {formatDateShortPTBR(deficitAlert.dueDate)}
              </Text>{' '}
              e não cabe no saldo previsto. Faltariam{' '}
              <Text style={styles.redHighlight}>
                {formatCurrencyBRL(deficitAlert.shortfallAmount, hideValues)}
              </Text>
              .
            </Text>
          </LinearGradient>
        ) : null}
      </SurfaceCard>
    </PremiumFeatureGate>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 12,
  },
  cardDangerBorder: {
    borderColor: 'rgba(239, 68, 68, 0.48)',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPositive: {
    backgroundColor: palette.incomeBg,
  },
  iconNegative: {
    backgroundColor: palette.dangerBg,
  },
  title: {
    color: palette.textPrimary,
    fontSize: typography.sizes.md,
    fontFamily: typography.fontFamily.bold,
  },
  subtitle: {
    color: palette.textMuted,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.regular,
  },
  projectionBox: {
    backgroundColor: palette.surfaceElevated,
    borderRadius: radii.lg,
    padding: 14,
  },
  projectionCaption: {
    color: palette.textMuted,
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
    letterSpacing: 0.7,
  },
  projectionHero: {
    fontSize: typography.sizes.xxl,
    fontFamily: typography.fontFamily.extraBold,
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  positiveVal: {
    color: palette.emeraldLight,
  },
  negativeVal: {
    color: '#F87171',
  },
  statsSplit: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 6,
    marginTop: 8,
  },
  statText: {
    color: palette.textSecondary,
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
  },
  redAlertBox: {
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.55)',
    padding: spacing.md,
    gap: 6,
  },
  redAlertHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  redAlertTitle: {
    flex: 1,
    color: '#FECACA',
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.extraBold,
  },
  redAlertBody: {
    color: '#FEE2E2',
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.regular,
    lineHeight: 19,
  },
  redStrong: {
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
  },
  redHighlight: {
    fontFamily: typography.fontFamily.extraBold,
    color: '#FCA5A5',
  },
});
