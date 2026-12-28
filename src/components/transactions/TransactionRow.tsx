import { ChevronRight } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CategoryIconBadge, PaymentMethodIcon } from '@/components/ui/CategoryIcon';
import { getPaymentMethodLabel } from '@/constants/categories';
import type { TransactionWithAuthor } from '@/hooks/useTransactions';
import { palette, radii, typography } from '@/theme/tokens';
import { formatCurrencyBRL } from '@/utils/format';

interface TransactionRowProps {
  item: TransactionWithAuthor;
  hideValues?: boolean;
  showAuthor?: boolean;
  onPress: () => void;
}

export function TransactionRow({
  item,
  hideValues = false,
  showAuthor = false,
  onPress,
}: TransactionRowProps) {
  const isIncome = item.type === 'income';
  const amountPrefix = isIncome ? '+ ' : '- ';

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Editar lançamento ${item.description}`}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <CategoryIconBadge
        category={item.category}
        type={item.type}
        size={44}
        iconSize={20}
      />

      <View style={styles.infoCol}>
        <Text style={styles.description} numberOfLines={1}>
          {item.description}
        </Text>

        <View style={styles.metaRow}>
          <Text style={styles.categoryText} numberOfLines={1}>
            {item.category}
          </Text>
          <View style={styles.dot} />
          <View style={styles.methodInline}>
            <PaymentMethodIcon
              method={item.payment_method}
              size={12}
              color={palette.textMuted}
            />
            <Text style={styles.methodText}>
              {getPaymentMethodLabel(item.payment_method)}
            </Text>
          </View>
          {showAuthor ? (
            <>
              <View style={styles.dot} />
              <Text style={styles.authorText} numberOfLines={1}>
                {item.author_name.split(' ')[0]}
              </Text>
            </>
          ) : null}
        </View>
      </View>

      <View style={styles.amountCol}>
        <Text
          style={[styles.amount, isIncome ? styles.incomeText : styles.expenseText]}
          numberOfLines={1}>
          {hideValues ? 'R$ ••••' : `${amountPrefix}${formatCurrencyBRL(item.amount)}`}
        </Text>
        <ChevronRight size={15} color={palette.textSubtle} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: palette.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  pressed: {
    opacity: 0.8,
    backgroundColor: palette.surfaceElevated,
  },
  infoCol: {
    flex: 1,
    gap: 4,
  },
  description: {
    color: palette.textPrimary,
    fontSize: typography.sizes.md,
    fontFamily: typography.fontFamily.semiBold,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  categoryText: {
    color: palette.textMuted,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.medium,
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: palette.textSubtle,
  },
  methodInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  methodText: {
    color: palette.textMuted,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.regular,
  },
  authorText: {
    color: palette.emeraldLight,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.semiBold,
  },
  amountCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  amount: {
    fontSize: typography.sizes.md,
    fontFamily: typography.fontFamily.bold,
    fontVariant: ['tabular-nums'],
  },
  incomeText: {
    color: palette.income,
  },
  expenseText: {
    color: palette.expense,
  },
});
