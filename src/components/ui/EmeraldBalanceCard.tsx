import { LinearGradient } from 'expo-linear-gradient';
import { ArrowDownRight, ArrowUpRight, Eye, EyeOff } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { gradients, palette, radii, shadows, spacing, typography } from '@/theme/tokens';
import { formatCurrencyBRL, formatMonthYearPTBR } from '@/utils/format';

interface EmeraldBalanceCardProps {
  year: number;
  month: number;
  balance: number;
  income: number;
  expense: number;
  hideValues?: boolean;
  onToggleHide?: () => void;
}

export function EmeraldBalanceCard({
  year,
  month,
  balance,
  income,
  expense,
  hideValues = false,
  onToggleHide,
}: EmeraldBalanceCardProps) {
  const monthLabel = formatMonthYearPTBR(year, month);

  return (
    <LinearGradient
      colors={gradients.balanceCard}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.card}>
      {/* Círculos decorativos sutis para profundidade estilo banco digital */}
      <View style={styles.decorCircleLarge} pointerEvents="none" />
      <View style={styles.decorCircleSmall} pointerEvents="none" />

      <View style={styles.topRow}>
        <View style={styles.monthPill}>
          <View style={styles.liveDot} />
          <Text style={styles.subtitle}>Saldo de {monthLabel}</Text>
        </View>

        {onToggleHide ? (
          <Pressable
            onPress={onToggleHide}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={hideValues ? 'Mostrar valores' : 'Ocultar valores'}
            style={({ pressed }) => [styles.eyeButton, pressed && styles.eyeButtonPressed]}>
            {hideValues ? (
              <EyeOff size={18} color={palette.textPrimary} />
            ) : (
              <Eye size={18} color={palette.textPrimary} />
            )}
          </Pressable>
        ) : null}
      </View>

      <Text style={styles.balanceValue} numberOfLines={1} adjustsFontSizeToFit>
        {formatCurrencyBRL(balance, hideValues)}
      </Text>

      <View style={styles.boxesRow}>
        {/* Caixinha Translúcida: ENTRADAS */}
        <View style={styles.glassBox}>
          <View style={styles.boxHeader}>
            <View style={[styles.arrowCircle, styles.incomeArrowCircle]}>
              <ArrowUpRight size={15} color="#A7F3D0" strokeWidth={2.6} />
            </View>
            <Text style={styles.boxLabel}>ENTRADAS</Text>
          </View>
          <Text style={styles.boxAmount} numberOfLines={1} adjustsFontSizeToFit>
            {formatCurrencyBRL(income, hideValues)}
          </Text>
        </View>

        {/* Caixinha Translúcida: SAÍDAS */}
        <View style={styles.glassBox}>
          <View style={styles.boxHeader}>
            <View style={[styles.arrowCircle, styles.expenseArrowCircle]}>
              <ArrowDownRight size={15} color="#FECDD3" strokeWidth={2.6} />
            </View>
            <Text style={styles.boxLabel}>SAÍDAS</Text>
          </View>
          <Text style={styles.boxAmount} numberOfLines={1} adjustsFontSizeToFit>
            {formatCurrencyBRL(expense, hideValues)}
          </Text>
        </View>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.xxl,
    padding: spacing.xl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(167, 243, 208, 0.28)',
    ...shadows.emeraldGlow,
  },
  decorCircleLarge: {
    position: 'absolute',
    width: 210,
    height: 210,
    borderRadius: 105,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    top: -85,
    right: -55,
  },
  decorCircleSmall: {
    position: 'absolute',
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: 'rgba(6, 78, 59, 0.35)',
    bottom: -45,
    left: -30,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  monthPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(2, 44, 34, 0.28)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#6EE7B7',
  },
  subtitle: {
    color: '#ECFDF5',
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.medium,
  },
  eyeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  eyeButtonPressed: {
    opacity: 0.75,
  },
  balanceValue: {
    color: palette.textOnEmerald,
    fontSize: typography.sizes.hero,
    fontFamily: typography.fontFamily.extraBold,
    letterSpacing: -0.8,
    marginTop: 4,
    marginBottom: spacing.lg,
    fontVariant: ['tabular-nums'],
  },
  boxesRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  glassBox: {
    flex: 1,
    backgroundColor: palette.glassBg,
    borderRadius: radii.md,
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: palette.glassBorder,
  },
  boxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 6,
  },
  arrowCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  incomeArrowCircle: {
    backgroundColor: 'rgba(16, 185, 129, 0.38)',
  },
  expenseArrowCircle: {
    backgroundColor: 'rgba(244, 63, 94, 0.32)',
  },
  boxLabel: {
    color: '#D1FAE5',
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.bold,
    letterSpacing: 0.8,
  },
  boxAmount: {
    color: palette.textOnEmerald,
    fontSize: typography.sizes.lg,
    fontFamily: typography.fontFamily.bold,
    fontVariant: ['tabular-nums'],
  },
});
