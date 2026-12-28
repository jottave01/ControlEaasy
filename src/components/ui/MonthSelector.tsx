import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useAppStore } from '@/stores/useAppStore';
import { palette, radii, typography } from '@/theme/tokens';
import { formatMonthYearTitlePTBR } from '@/utils/format';

export function MonthSelector() {
  const selectedYear = useAppStore((s) => s.selectedYear);
  const selectedMonth = useAppStore((s) => s.selectedMonth);
  const prevMonth = useAppStore((s) => s.prevMonth);
  const nextMonth = useAppStore((s) => s.nextMonth);

  return (
    <View style={styles.container}>
      <Pressable
        onPress={prevMonth}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="Mês anterior"
        style={({ pressed }) => [styles.arrowBtn, pressed && styles.pressed]}>
        <ChevronLeft size={18} color={palette.emeraldLight} />
      </Pressable>

      <Text style={styles.monthLabel}>
        {formatMonthYearTitlePTBR(selectedYear, selectedMonth)}
      </Text>

      <Pressable
        onPress={nextMonth}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="Próximo mês"
        style={({ pressed }) => [styles.arrowBtn, pressed && styles.pressed]}>
        <ChevronRight size={18} color={palette.emeraldLight} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: palette.surface,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    paddingVertical: 6,
    paddingHorizontal: 8,
    minWidth: 196,
  },
  arrowBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: palette.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  monthLabel: {
    color: palette.textPrimary,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.semiBold,
    paddingHorizontal: 10,
  },
});
