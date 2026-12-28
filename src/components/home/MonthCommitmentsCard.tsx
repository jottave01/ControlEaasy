import { useRouter } from 'expo-router';
import {
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  Landmark,
} from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SurfaceCard } from '@/components/ui/SurfaceCard';
import type { MonthCommitmentItem } from '@/hooks/useMonthCommitmentsAndForecast';
import { palette, radii, typography } from '@/theme/tokens';
import { formatCurrencyBRL, formatDateShortPTBR } from '@/utils/format';

interface MonthCommitmentsCardProps {
  commitments: MonthCommitmentItem[];
  nextDueCommitment: MonthCommitmentItem | null;
  daysUntilNextDue: number | null;
  pendingTotal: number;
  hideValues?: boolean;
}

export function MonthCommitmentsCard({
  commitments,
  nextDueCommitment,
  daysUntilNextDue,
  pendingTotal,
  hideValues = false,
}: MonthCommitmentsCardProps) {
  const router = useRouter();

  const dueBadgeLabel =
    daysUntilNextDue === null
      ? ''
      : daysUntilNextDue < 0
        ? `Vencido há ${Math.abs(daysUntilNextDue)}d`
        : daysUntilNextDue === 0
          ? 'Vence hoje!'
          : daysUntilNextDue === 1
            ? 'Vence amanhã'
            : `Em ${daysUntilNextDue} dias`;

  return (
    <SurfaceCard style={styles.card}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.title}>Compromissos do mês</Text>
          <Text style={styles.subtitle}>
            Faturas de cartão e parcelas de contratos
          </Text>
        </View>
        <View style={styles.totalBadge}>
          <Text style={styles.totalBadgeLabel}>A VENCER</Text>
          <Text style={styles.totalBadgeVal}>
            {formatCurrencyBRL(pendingTotal, hideValues)}
          </Text>
        </View>
      </View>

      {nextDueCommitment ? (
        <Pressable
          onPress={() => router.push(nextDueCommitment.routeHref)}
          style={({ pressed }) => [
            styles.nextDueBanner,
            (daysUntilNextDue ?? 99) <= 2 && styles.nextDueUrgent,
            pressed && styles.pressed,
          ]}>
          <View style={styles.nextDueLeft}>
            <CalendarClock
              size={20}
              color={
                (daysUntilNextDue ?? 99) <= 2
                  ? palette.warning
                  : palette.emeraldLight
              }
            />
            <View style={styles.nextDueTexts}>
              <Text style={styles.nextDueCaption}>
                PRÓXIMO VENCIMENTO • {dueBadgeLabel}
              </Text>
              <Text style={styles.nextDueTitle} numberOfLines={1}>
                {nextDueCommitment.title} ({formatDateShortPTBR(nextDueCommitment.dueDate)})
              </Text>
            </View>
          </View>
          <Text style={styles.nextDueAmount}>
            {formatCurrencyBRL(nextDueCommitment.amount, hideValues)}
          </Text>
        </Pressable>
      ) : null}

      {commitments.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>
            Nenhuma fatura ou parcela agendada neste mês. Cadastre seus cartões ou contratos para
            acompanhar vencimentos aqui.
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {commitments.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => router.push(item.routeHref)}
              style={({ pressed }) => [styles.itemRow, pressed && styles.pressed]}>
              <View style={styles.itemIcon}>
                {item.kind === 'invoice' ? (
                  <CreditCard size={17} color={palette.emeraldLight} />
                ) : (
                  <Landmark size={17} color={palette.info} />
                )}
              </View>

              <View style={styles.itemMid}>
                <Text style={styles.itemTitle} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={styles.itemSub}>
                  {item.subtitle} • Vence {formatDateShortPTBR(item.dueDate)}
                </Text>
              </View>

              <View style={styles.itemRight}>
                <Text
                  style={[
                    styles.itemAmount,
                    item.isPaid && styles.itemAmountPaid,
                  ]}>
                  {formatCurrencyBRL(item.amount, hideValues)}
                </Text>
                {item.isPaid ? (
                  <View style={styles.paidTag}>
                    <CheckCircle2 size={11} color={palette.emeraldLight} />
                    <Text style={styles.paidTagText}>Pago</Text>
                  </View>
                ) : (
                  <ChevronRight size={14} color={palette.textSubtle} />
                )}
              </View>
            </Pressable>
          ))}
        </View>
      )}
    </SurfaceCard>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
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
    marginTop: 2,
  },
  totalBadge: {
    alignItems: 'flex-end',
  },
  totalBadgeLabel: {
    color: palette.textMuted,
    fontSize: 9,
    fontFamily: typography.fontFamily.bold,
    letterSpacing: 0.6,
  },
  totalBadgeVal: {
    color: palette.warning,
    fontSize: typography.sizes.md,
    fontFamily: typography.fontFamily.extraBold,
    fontVariant: ['tabular-nums'],
  },
  nextDueBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: palette.incomeBg,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: palette.surfaceBorderStrong,
    padding: 12,
  },
  nextDueUrgent: {
    backgroundColor: palette.warningBg,
    borderColor: 'rgba(251, 191, 36, 0.42)',
  },
  nextDueLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  nextDueTexts: {
    flex: 1,
  },
  nextDueCaption: {
    color: palette.emeraldLight,
    fontSize: 10,
    fontFamily: typography.fontFamily.extraBold,
    letterSpacing: 0.5,
  },
  nextDueTitle: {
    color: palette.textPrimary,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.bold,
    marginTop: 2,
  },
  nextDueAmount: {
    color: palette.textPrimary,
    fontSize: typography.sizes.md,
    fontFamily: typography.fontFamily.extraBold,
    fontVariant: ['tabular-nums'],
  },
  emptyBox: {
    backgroundColor: palette.surfaceElevated,
    borderRadius: radii.md,
    padding: 12,
  },
  emptyText: {
    color: palette.textMuted,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.regular,
    lineHeight: 18,
  },
  list: {
    gap: 8,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: palette.surfaceElevated,
    borderRadius: radii.md,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  itemIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: palette.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemMid: {
    flex: 1,
  },
  itemTitle: {
    color: palette.textPrimary,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.semiBold,
  },
  itemSub: {
    color: palette.textMuted,
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
    marginTop: 2,
  },
  itemRight: {
    alignItems: 'flex-end',
    gap: 2,
  },
  itemAmount: {
    color: palette.textPrimary,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.bold,
    fontVariant: ['tabular-nums'],
  },
  itemAmountPaid: {
    color: palette.emeraldLight,
  },
  paidTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  paidTagText: {
    color: palette.emeraldLight,
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
  },
  pressed: {
    opacity: 0.82,
  },
});
