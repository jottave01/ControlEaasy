import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';

import { CategoryIconBadge } from '@/components/ui/CategoryIcon';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import type { CategoryBreakdownItem } from '@/hooks/useTransactions';
import { palette, radii, spacing, typography } from '@/theme/tokens';
import { formatCurrencyBRL } from '@/utils/format';

interface CategoryDonutChartProps {
  items: CategoryBreakdownItem[];
  totalExpense: number;
  hideValues?: boolean;
  selectedCategory?: string | null;
  onSelectCategory?: (category: string | null) => void;
}

const SIZE = 176;
const STROKE_WIDTH = 22;
const CENTER = SIZE / 2;
const RADIUS = (SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function CategoryDonutChart({
  items,
  totalExpense,
  hideValues = false,
  selectedCategory: controlledSelected,
  onSelectCategory,
}: CategoryDonutChartProps) {
  const [internalSelected, setInternalSelected] = useState<string | null>(null);
  const activeCategory =
    controlledSelected !== undefined ? controlledSelected : internalSelected;

  const handleToggleCategory = (category: string) => {
    const next = activeCategory === category ? null : category;
    if (onSelectCategory) {
      onSelectCategory(next);
    } else {
      setInternalSelected(next);
    }
  };

  if (items.length === 0 || totalExpense <= 0) {
    return null;
  }

  const segments = items.reduce<
    (CategoryBreakdownItem & {
      dashArray: string;
      dashOffset: number;
      nextOffset: number;
    })[]
  >((acc, item) => {
    const prevFraction = acc.length > 0 ? acc[acc.length - 1].nextOffset : 0;
    const fraction = Math.max(item.amount / totalExpense, 0);
    const segmentLength = Math.max(
      fraction * CIRCUMFERENCE - (items.length > 1 ? 3 : 0),
      2,
    );
    acc.push({
      ...item,
      dashArray: `${segmentLength} ${CIRCUMFERENCE - segmentLength}`,
      dashOffset: -prevFraction * CIRCUMFERENCE,
      nextOffset: prevFraction + fraction,
    });
    return acc;
  }, []);

  const activeItem = activeCategory
    ? items.find((i) => i.category === activeCategory) ?? null
    : null;

  return (
    <SurfaceCard style={styles.card}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.title}>Gastos por categoria</Text>
          <Text style={styles.subtitle}>
            Toque em uma categoria para destacar e filtrar
          </Text>
        </View>
        {activeItem ? (
          <Pressable
            onPress={() => handleToggleCategory(activeItem.category)}
            style={styles.clearChip}>
            <Text style={styles.clearChipText}>Ver todas</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.chartWrap}>
        <View style={styles.svgContainer}>
          <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
            <Circle
              cx={CENTER}
              cy={CENTER}
              r={RADIUS}
              stroke={palette.surfaceElevated}
              strokeWidth={STROKE_WIDTH}
              fill="transparent"
            />
            <G rotation="-90" origin={`${CENTER}, ${CENTER}`}>
              {segments.map((seg) => {
                const dimmed = activeItem && activeItem.category !== seg.category;
                return (
                  <Circle
                    key={seg.category}
                    cx={CENTER}
                    cy={CENTER}
                    r={RADIUS}
                    stroke={seg.color}
                    strokeOpacity={dimmed ? 0.25 : 1}
                    strokeWidth={
                      activeItem?.category === seg.category
                        ? STROKE_WIDTH + 4
                        : STROKE_WIDTH
                    }
                    strokeDasharray={seg.dashArray}
                    strokeDashoffset={seg.dashOffset}
                    strokeLinecap="butt"
                    fill="transparent"
                  />
                );
              })}
            </G>
          </Svg>

          <View style={styles.centerOverlay} pointerEvents="none">
            <Text style={styles.centerLabel} numberOfLines={1}>
              {activeItem ? activeItem.category : 'Total de saídas'}
            </Text>
            <Text
              style={styles.centerValue}
              numberOfLines={1}
              adjustsFontSizeToFit>
              {formatCurrencyBRL(
                activeItem ? activeItem.amount : totalExpense,
                hideValues,
              )}
            </Text>
            {activeItem ? (
              <Text style={[styles.centerPct, { color: activeItem.color }]}>
                {activeItem.percentage.toFixed(1).replace('.', ',')}% do mês
              </Text>
            ) : null}
          </View>
        </View>
      </View>

      <View style={styles.legendList}>
        {items.slice(0, 6).map((item) => {
          const isSelected = activeCategory === item.category;
          return (
            <Pressable
              key={item.category}
              onPress={() => handleToggleCategory(item.category)}
              style={({ pressed }) => [
                styles.legendRow,
                isSelected && styles.legendRowSelected,
                pressed && styles.pressed,
              ]}>
              <CategoryIconBadge
                category={item.category}
                type="expense"
                size={34}
                iconSize={16}
              />

              <View style={styles.legendMid}>
                <View style={styles.legendTopLine}>
                  <Text style={styles.legendName} numberOfLines={1}>
                    {item.category}
                  </Text>
                  <Text style={styles.legendAmount}>
                    {formatCurrencyBRL(item.amount, hideValues)}
                  </Text>
                </View>

                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${Math.min(Math.max(item.percentage, 4), 100)}%`,
                        backgroundColor: item.color,
                      },
                    ]}
                  />
                </View>
              </View>

              <View style={styles.pctBadge}>
                <Text style={[styles.pctText, { color: item.color }]}>
                  {Math.round(item.percentage)}%
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </SurfaceCard>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: spacing.md,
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
  clearChip: {
    backgroundColor: palette.incomeBg,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: palette.surfaceBorderStrong,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  clearChipText: {
    color: palette.emeraldLight,
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
  },
  chartWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: spacing.sm,
  },
  svgContainer: {
    width: SIZE,
    height: SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerOverlay: {
    position: 'absolute',
    width: SIZE - STROKE_WIDTH * 2 - 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerLabel: {
    color: palette.textMuted,
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
    textAlign: 'center',
  },
  centerValue: {
    color: palette.textPrimary,
    fontSize: typography.sizes.md,
    fontFamily: typography.fontFamily.extraBold,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  centerPct: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    marginTop: 2,
  },
  legendList: {
    marginTop: spacing.md,
    gap: 8,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: radii.md,
    backgroundColor: palette.surfaceElevated,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  legendRowSelected: {
    borderColor: palette.emeraldBright,
    backgroundColor: palette.surfaceHighlight,
  },
  legendMid: {
    flex: 1,
    gap: 6,
  },
  legendTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  legendName: {
    flex: 1,
    color: palette.textPrimary,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.semiBold,
  },
  legendAmount: {
    color: palette.textSecondary,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.bold,
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  pctBadge: {
    minWidth: 40,
    alignItems: 'flex-end',
  },
  pctText: {
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.bold,
    fontVariant: ['tabular-nums'],
  },
  pressed: {
    opacity: 0.82,
  },
});
