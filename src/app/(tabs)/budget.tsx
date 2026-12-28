import {
  AlertTriangle,
  CheckCircle2,
  Flame,
  PieChart,
  Plus,
  Trash2,
  X,
} from 'lucide-react-native';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { CategoryIconBadge } from '@/components/ui/CategoryIcon';
import { MonthSelector } from '@/components/ui/MonthSelector';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyStateCard, SurfaceCard } from '@/components/ui/SurfaceCard';
import { EXPENSE_CATEGORIES } from '@/constants/categories';
import {
  useBudgetMutations,
  useMonthlyBudgets,
  type BudgetCategoryProgress,
} from '@/hooks/useBudgets';
import { useAppStore } from '@/stores/useAppStore';
import { palette, radii, spacing, typography } from '@/theme/tokens';
import { formatCurrencyBRL, parseCurrencyInput } from '@/utils/format';

export default function BudgetScreen() {
  const selectedYear = useAppStore((s) => s.selectedYear);
  const selectedMonth = useAppStore((s) => s.selectedMonth);
  const hideValues = useAppStore((s) => s.hideValues);

  const {
    items,
    totalBudgeted,
    totalSpentInBudgets,
    overallPercentage,
    warningCount,
    exceededCount,
    isLoading,
  } = useMonthlyBudgets(selectedYear, selectedMonth);

  const { upsertBudget, deleteBudget, isSaving, isDeleting } = useBudgetMutations();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBudgetId, setEditingBudgetId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>(EXPENSE_CATEGORIES[0].id);
  const [limitNumeric, setLimitNumeric] = useState<number>(0);
  const [limitText, setLimitText] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);

  const openCreateModal = (presetCategory?: string) => {
    setEditingBudgetId(null);
    setSelectedCategory(presetCategory ?? EXPENSE_CATEGORIES[0].id);
    setLimitNumeric(0);
    setLimitText('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (item: BudgetCategoryProgress) => {
    setEditingBudgetId(item.budgetId);
    setSelectedCategory(item.category);
    setLimitNumeric(item.monthlyLimit);
    setLimitText(formatCurrencyBRL(item.monthlyLimit));
    setFormError(null);
    setModalOpen(true);
  };

  const handleLimitChange = (raw: string) => {
    const parsed = parseCurrencyInput(raw);
    setLimitNumeric(parsed.numeric);
    setLimitText(parsed.formatted);
  };

  const handleSaveBudget = async () => {
    setFormError(null);
    if (limitNumeric <= 0) {
      setFormError('Defina um teto mensal maior que R$ 0,00.');
      return;
    }
    try {
      await upsertBudget({
        category: selectedCategory,
        monthlyLimit: limitNumeric,
      });
      setModalOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Não foi possível salvar o teto da categoria.',
      );
    }
  };

  const handleDeleteBudget = async () => {
    if (!editingBudgetId) return;
    try {
      await deleteBudget(editingBudgetId);
      setModalOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Não foi possível remover o orçamento.',
      );
    }
  };

  const overallBarColor =
    overallPercentage >= 100
      ? palette.danger
      : overallPercentage >= 80
        ? palette.warning
        : palette.emeraldBright;

  return (
    <ScreenContainer>
      <ScreenHeader
        title="Orçamento Mensal"
        subtitle="Tetos por categoria com alerta em 80% e ao estourar"
        rightElement={
          <Pressable
            onPress={() => openCreateModal()}
            style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}>
            <Plus size={18} color="#03221A" strokeWidth={2.6} />
            <Text style={styles.addBtnText}>Definir teto</Text>
          </Pressable>
        }
      />

      <View style={styles.monthWrap}>
        <MonthSelector />
      </View>

      {isLoading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={palette.emeraldLight} />
        </View>
      ) : items.length === 0 ? (
        <EmptyStateCard
          icon={<PieChart size={28} color={palette.emeraldLight} />}
          title="Defina seus limites por categoria"
          description="Configure quanto planeja gastar por mês em Mercado, Combustível, Lazer e demais categorias. Avisaremos ao passar de 80% e caso estoure."
          actionLabel="Criar primeiro teto mensal"
          onAction={() => openCreateModal()}
        />
      ) : (
        <>
          {/* Card Resumo Geral do Orçamento */}
          <SurfaceCard style={styles.overviewCard}>
            <View style={styles.overviewTop}>
              <View>
                <Text style={styles.overviewLabel}>USO GERAL DO ORÇAMENTO</Text>
                <Text style={styles.overviewSpent}>
                  {formatCurrencyBRL(totalSpentInBudgets, hideValues)}{' '}
                  <Text style={styles.overviewLimitMuted}>
                    de {formatCurrencyBRL(totalBudgeted, hideValues)}
                  </Text>
                </Text>
              </View>
              <View
                style={[
                  styles.overallPctPill,
                  { backgroundColor: `${overallBarColor}24` },
                ]}>
                <Text style={[styles.overallPctText, { color: overallBarColor }]}>
                  {Math.round(overallPercentage)}%
                </Text>
              </View>
            </View>

            <View style={styles.progressTrackLarge}>
              <View
                style={[
                  styles.progressFillLarge,
                  {
                    width: `${Math.min(overallPercentage, 100)}%`,
                    backgroundColor: overallBarColor,
                  },
                ]}
              />
            </View>

            {(exceededCount > 0 || warningCount > 0) ? (
              <View style={styles.alertsRow}>
                {exceededCount > 0 ? (
                  <View style={styles.dangerTag}>
                    <Flame size={14} color="#FCA5A5" />
                    <Text style={styles.dangerTagText}>
                      {exceededCount}{' '}
                      {exceededCount === 1
                        ? 'categoria estourada'
                        : 'categorias estouradas'}
                    </Text>
                  </View>
                ) : null}

                {warningCount > 0 ? (
                  <View style={styles.warningTag}>
                    <AlertTriangle size={14} color="#FDE68A" />
                    <Text style={styles.warningTagText}>
                      {warningCount} acima de 80%
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : (
              <View style={styles.okRow}>
                <CheckCircle2 size={15} color={palette.emeraldLight} />
                <Text style={styles.okText}>
                  Todas as categorias estão dentro da faixa saudável (&lt; 80%).
                </Text>
              </View>
            )}
          </SurfaceCard>

          {/* Lista de Categorias com Barra de Uso e Alerta Visual */}
          <View style={styles.listWrap}>
            {items.map((item) => {
              const barColor =
                item.level === 'exceeded'
                  ? palette.danger
                  : item.level === 'warning'
                    ? palette.warning
                    : palette.emeraldBright;

              return (
                <Pressable
                  key={item.budgetId}
                  onPress={() => openEditModal(item)}
                  style={({ pressed }) => [pressed && styles.pressed]}>
                  <SurfaceCard
                    style={[
                      styles.budgetCard,
                      item.level === 'exceeded' && styles.budgetCardExceeded,
                      item.level === 'warning' && styles.budgetCardWarning,
                    ]}>
                    <View style={styles.budgetCardTop}>
                      <View style={styles.budgetTitleRow}>
                        <CategoryIconBadge
                          category={item.category}
                          type="expense"
                          size={40}
                          iconSize={19}
                        />
                        <View>
                          <Text style={styles.budgetCategoryName}>
                            {item.category}
                          </Text>
                          <Text style={styles.budgetAmountsLine}>
                            {formatCurrencyBRL(item.spent, hideValues)} de{' '}
                            {formatCurrencyBRL(item.monthlyLimit, hideValues)}
                          </Text>
                        </View>
                      </View>

                      {item.level === 'exceeded' ? (
                        <View style={styles.badgeExceeded}>
                          <Flame size={13} color="#FECACA" />
                          <Text style={styles.badgeExceededText}>
                            ESTOUROU ({Math.round(item.percentage)}%)
                          </Text>
                        </View>
                      ) : item.level === 'warning' ? (
                        <View style={styles.badgeWarning}>
                          <AlertTriangle size={13} color="#FDE68A" />
                          <Text style={styles.badgeWarningText}>
                            ALERTA {Math.round(item.percentage)}%
                          </Text>
                        </View>
                      ) : (
                        <Text style={styles.pctHealthy}>
                          {Math.round(item.percentage)}%
                        </Text>
                      )}
                    </View>

                    {/* Barra de progresso com marcador de 80% */}
                    <View style={styles.barContainer}>
                      <View style={styles.progressTrack}>
                        <View
                          style={[
                            styles.progressFill,
                            {
                              width: `${Math.min(item.percentage, 100)}%`,
                              backgroundColor: barColor,
                            },
                          ]}
                        />
                      </View>
                      <View style={styles.marker80} />
                    </View>

                    <View style={styles.budgetFooter}>
                      <Text
                        style={[
                          styles.remainingText,
                          item.remaining < 0 && styles.overSpentText,
                        ]}>
                        {item.remaining >= 0
                          ? `Disponível: ${formatCurrencyBRL(item.remaining, hideValues)}`
                          : `Excedido em ${formatCurrencyBRL(Math.abs(item.remaining), hideValues)}`}
                      </Text>
                      <Text style={styles.tapEditHint}>Toque para ajustar</Text>
                    </View>
                  </SurfaceCard>
                </Pressable>
              );
            })}
          </View>
        </>
      )}

      {/* Modal de Definir / Editar Teto Mensal */}
      <Modal
        visible={modalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setModalOpen(false)}>
        <View style={styles.modalBackdrop}>
          <Pressable
            style={styles.modalDismiss}
            onPress={() => setModalOpen(false)}
          />
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingBudgetId ? 'Editar teto mensal' : 'Novo teto por categoria'}
              </Text>
              <Pressable
                onPress={() => setModalOpen(false)}
                style={styles.closeBtn}>
                <X size={19} color={palette.textMuted} />
              </Pressable>
            </View>

            <Text style={styles.inputLabel}>Teto mensal em R$</Text>
            <TextInput
              value={limitText}
              onChangeText={handleLimitChange}
              placeholder="R$ 0,00"
              placeholderTextColor={palette.textSubtle}
              keyboardType="numeric"
              selectionColor={palette.emeraldLight}
              style={styles.currencyInput}
            />

            {!editingBudgetId ? (
              <>
                <Text style={styles.inputLabel}>Escolha a categoria</Text>
                <ScrollView
                  style={styles.categoryScroll}
                  contentContainerStyle={styles.categoryGrid}>
                  {EXPENSE_CATEGORIES.map((cat) => {
                    const active = selectedCategory === cat.id;
                    return (
                      <Pressable
                        key={cat.id}
                        onPress={() => setSelectedCategory(cat.id)}
                        style={[
                          styles.catOption,
                          active && styles.catOptionActive,
                        ]}>
                        <CategoryIconBadge
                          category={cat.id}
                          type="expense"
                          size={28}
                          iconSize={14}
                        />
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.catOptionText,
                            active && styles.catOptionTextActive,
                          ]}>
                          {cat.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </>
            ) : (
              <View style={styles.editingCatBanner}>
                <CategoryIconBadge
                  category={selectedCategory}
                  type="expense"
                  size={34}
                  iconSize={16}
                />
                <Text style={styles.editingCatText}>{selectedCategory}</Text>
              </View>
            )}

            {formError ? <Text style={styles.errorText}>{formError}</Text> : null}

            <AppButton
              label="Salvar teto mensal"
              onPress={handleSaveBudget}
              loading={isSaving}
              style={styles.saveBtn}
            />

            {editingBudgetId ? (
              <AppButton
                label="Remover teto desta categoria"
                variant="danger"
                onPress={handleDeleteBudget}
                loading={isDeleting}
                leftIcon={<Trash2 size={16} color="#FCA5A5" />}
                style={styles.removeBtn}
              />
            ) : null}
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: palette.emeraldLight,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: radii.pill,
  },
  addBtnText: {
    color: '#03221A',
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.bold,
  },
  monthWrap: {
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  loadingWrap: {
    paddingVertical: 60,
    alignItems: 'center',
  },
  overviewCard: {
    marginBottom: spacing.lg,
  },
  overviewTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 12,
  },
  overviewLabel: {
    color: palette.textMuted,
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    letterSpacing: 0.8,
  },
  overviewSpent: {
    color: palette.textPrimary,
    fontSize: typography.sizes.lg,
    fontFamily: typography.fontFamily.extraBold,
    marginTop: 3,
    fontVariant: ['tabular-nums'],
  },
  overviewLimitMuted: {
    color: palette.textMuted,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.medium,
  },
  overallPctPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.pill,
  },
  overallPctText: {
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.extraBold,
    fontVariant: ['tabular-nums'],
  },
  progressTrackLarge: {
    height: 10,
    borderRadius: 5,
    backgroundColor: palette.surfaceElevated,
    overflow: 'hidden',
  },
  progressFillLarge: {
    height: '100%',
    borderRadius: 5,
  },
  alertsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  dangerTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: palette.dangerBg,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  dangerTagText: {
    color: '#FECACA',
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
  },
  warningTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: palette.warningBg,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.35)',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  warningTagText: {
    color: '#FDE68A',
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
  },
  okRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
  },
  okText: {
    color: palette.textSecondary,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.regular,
  },
  listWrap: {
    gap: 12,
  },
  budgetCard: {
    padding: spacing.md,
  },
  budgetCardWarning: {
    borderColor: 'rgba(251, 191, 36, 0.42)',
  },
  budgetCardExceeded: {
    borderColor: 'rgba(239, 68, 68, 0.50)',
  },
  budgetCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 12,
  },
  budgetTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  budgetCategoryName: {
    color: palette.textPrimary,
    fontSize: typography.sizes.md,
    fontFamily: typography.fontFamily.bold,
  },
  budgetAmountsLine: {
    color: palette.textMuted,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.regular,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  badgeExceeded: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: palette.dangerBg,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.45)',
    borderRadius: radii.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  badgeExceededText: {
    color: '#FECACA',
    fontSize: 10,
    fontFamily: typography.fontFamily.extraBold,
  },
  badgeWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: palette.warningBg,
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.45)',
    borderRadius: radii.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  badgeWarningText: {
    color: '#FDE68A',
    fontSize: 10,
    fontFamily: typography.fontFamily.extraBold,
  },
  pctHealthy: {
    color: palette.emeraldLight,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.bold,
    fontVariant: ['tabular-nums'],
  },
  barContainer: {
    position: 'relative',
    justifyContent: 'center',
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: palette.surfaceElevated,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  marker80: {
    position: 'absolute',
    left: '80%',
    top: -2,
    bottom: -2,
    width: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  budgetFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  remainingText: {
    color: palette.textSecondary,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.semiBold,
    fontVariant: ['tabular-nums'],
  },
  overSpentText: {
    color: '#FCA5A5',
    fontFamily: typography.fontFamily.bold,
  },
  tapEditHint: {
    color: palette.textSubtle,
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 10, 8, 0.78)',
    justifyContent: 'flex-end',
  },
  modalDismiss: {
    flex: 1,
  },
  modalSheet: {
    width: '100%',
    maxWidth: 540,
    alignSelf: 'center',
    backgroundColor: palette.surface,
    borderTopLeftRadius: radii.xxl,
    borderTopRightRadius: radii.xxl,
    borderWidth: 1,
    borderColor: palette.surfaceBorderStrong,
    padding: spacing.xl,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  modalTitle: {
    color: palette.textPrimary,
    fontSize: typography.sizes.xl,
    fontFamily: typography.fontFamily.bold,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: palette.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputLabel: {
    color: palette.textSecondary,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.medium,
    marginBottom: 8,
  },
  currencyInput: {
    backgroundColor: palette.surfaceElevated,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: palette.surfaceBorderStrong,
    color: palette.emeraldLight,
    fontSize: 28,
    fontFamily: typography.fontFamily.extraBold,
    textAlign: 'center',
    paddingVertical: 14,
    marginBottom: spacing.md,
    fontVariant: ['tabular-nums'],
  },
  categoryScroll: {
    maxHeight: 220,
    marginBottom: spacing.md,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  catOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: palette.surfaceElevated,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    paddingVertical: 7,
    paddingHorizontal: 10,
    minWidth: '47%',
    flexGrow: 1,
  },
  catOptionActive: {
    borderColor: palette.emeraldBright,
    backgroundColor: palette.surfaceHighlight,
  },
  catOptionText: {
    flex: 1,
    color: palette.textMuted,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.medium,
  },
  catOptionTextActive: {
    color: palette.textPrimary,
    fontFamily: typography.fontFamily.bold,
  },
  editingCatBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: palette.surfaceElevated,
    borderRadius: radii.md,
    padding: 12,
    marginBottom: spacing.md,
  },
  editingCatText: {
    color: palette.textPrimary,
    fontSize: typography.sizes.md,
    fontFamily: typography.fontFamily.bold,
  },
  errorText: {
    color: '#FCA5A5',
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.medium,
    marginBottom: spacing.sm,
  },
  saveBtn: {
    marginTop: 4,
  },
  removeBtn: {
    marginTop: 10,
  },
  pressed: {
    opacity: 0.82,
  },
});
