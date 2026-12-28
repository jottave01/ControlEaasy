import { useRouter } from 'expo-router';
import {
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  Filter,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { CategoryDonutChart } from '@/components/transactions/CategoryDonutChart';
import { TransactionRow } from '@/components/transactions/TransactionRow';
import { MonthSelector } from '@/components/ui/MonthSelector';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyStateCard, SurfaceCard } from '@/components/ui/SurfaceCard';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  type PaymentMethodId,
  type TransactionType,
} from '@/constants/categories';
import {
  useMonthlyTransactions,
  type TransactionWithAuthor,
} from '@/hooks/useTransactions';
import { useAppStore } from '@/stores/useAppStore';
import { palette, radii, spacing, typography } from '@/theme/tokens';
import {
  formatCurrencyBRL,
  formatDateShortPTBR,
  toISODateString,
} from '@/utils/format';

const SHORT_MONTHS = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
] as const;

function formatGroupDayTitle(isoDate: string): string {
  const todayIso = toISODateString(new Date());
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayIso = toISODateString(yesterday);

  const [y, m, d] = isoDate.split('-').map(Number);
  const shortMonth = SHORT_MONTHS[(m || 1) - 1] ?? '';
  const readable = d && m ? `${String(d).padStart(2, '0')} de ${shortMonth}` : formatDateShortPTBR(isoDate);

  if (isoDate === todayIso) return `Hoje • ${readable}`;
  if (isoDate === yesterdayIso) return `Ontem • ${readable}`;
  return `${readable}${y !== new Date().getFullYear() ? ` de ${y}` : ''}`;
}

export default function TransactionsScreen() {
  const router = useRouter();

  const selectedYear = useAppStore((s) => s.selectedYear);
  const selectedMonth = useAppStore((s) => s.selectedMonth);
  const hideValues = useAppStore((s) => s.hideValues);
  const selectedMemberId = useAppStore((s) => s.selectedMemberId);
  const setSelectedMemberId = useAppStore((s) => s.setSelectedMemberId);

  const {
    transactions,
    totalIncome,
    totalExpense,
    balance,
    expenseByCategory,
    members,
    isLoading,
  } = useMonthlyTransactions(selectedYear, selectedMonth);

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | PaymentMethodId>('all');
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    typeFilter !== 'all' ||
    paymentFilter !== 'all' ||
    categoryFilter !== null ||
    selectedMemberId !== 'all';

  const clearFilters = () => {
    setSearchQuery('');
    setTypeFilter('all');
    setPaymentFilter('all');
    setCategoryFilter(null);
    setSelectedMemberId('all');
  };

  const availableCategoryOptions = useMemo(() => {
    if (typeFilter === 'income') return INCOME_CATEGORIES.map((c) => c.id);
    if (typeFilter === 'expense') return EXPENSE_CATEGORIES.map((c) => c.id);
    const set = new Set<string>();
    for (const tx of transactions) set.add(tx.category);
    return Array.from(set);
  }, [transactions, typeFilter]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (paymentFilter !== 'all' && tx.payment_method !== paymentFilter) return false;
      if (categoryFilter && tx.category !== categoryFilter) return false;
      if (selectedMemberId !== 'all' && tx.created_by !== selectedMemberId) return false;
      if (q) {
        const hay = `${tx.description} ${tx.category} ${tx.author_name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    categoryFilter,
    paymentFilter,
    searchQuery,
    selectedMemberId,
    transactions,
    typeFilter,
  ]);

  const groupedByDate = useMemo(() => {
    const groups: {
      date: string;
      label: string;
      dayNet: number;
      items: TransactionWithAuthor[];
    }[] = [];
    const map = new Map<string, (typeof groups)[number]>();

    for (const tx of filteredTransactions) {
      let group = map.get(tx.transaction_date);
      if (!group) {
        group = {
          date: tx.transaction_date,
          label: formatGroupDayTitle(tx.transaction_date),
          dayNet: 0,
          items: [],
        };
        map.set(tx.transaction_date, group);
        groups.push(group);
      }
      group.items.push(tx);
      group.dayNet += tx.type === 'income' ? tx.amount : -tx.amount;
    }

    return groups;
  }, [filteredTransactions]);

  const showAuthorTag = members.length > 1;

  return (
    <ScreenContainer>
      <ScreenHeader
        title="Lançamentos"
        subtitle="Extrato completo, filtros e gastos por categoria"
        rightElement={
          <Pressable
            onPress={() =>
              router.push({
                pathname: '/transaction-form',
                params: { initialType: 'expense' },
              })
            }
            accessibilityRole="button"
            accessibilityLabel="Novo lançamento"
            style={({ pressed }) => [styles.addTopBtn, pressed && styles.pressed]}>
            <Plus size={18} color="#03221A" strokeWidth={2.6} />
            <Text style={styles.addTopBtnText}>Novo</Text>
          </Pressable>
        }
      />

      {/* Navegação entre Meses */}
      <View style={styles.monthWrap}>
        <MonthSelector />
      </View>

      {/* Resumo Financeiro do Mês */}
      <SurfaceCard style={styles.summaryCard}>
        <View style={styles.summaryTopRow}>
          <Text style={styles.summaryCaption}>SALDO DO MÊS</Text>
          <Text
            style={[
              styles.summaryBalance,
              balance >= 0 ? styles.positiveBalance : styles.negativeBalance,
            ]}>
            {formatCurrencyBRL(balance, hideValues)}
          </Text>
        </View>

        <View style={styles.summarySplitRow}>
          <Pressable
            onPress={() =>
              setTypeFilter((prev) => (prev === 'income' ? 'all' : 'income'))
            }
            style={[
              styles.summaryMiniBox,
              typeFilter === 'income' && styles.summaryMiniBoxIncomeActive,
            ]}>
            <View style={styles.summaryMiniHeader}>
              <ArrowUpRight size={15} color={palette.income} />
              <Text style={styles.summaryMiniLabel}>Entradas</Text>
            </View>
            <Text style={styles.summaryIncomeVal} numberOfLines={1}>
              {formatCurrencyBRL(totalIncome, hideValues)}
            </Text>
          </Pressable>

          <Pressable
            onPress={() =>
              setTypeFilter((prev) => (prev === 'expense' ? 'all' : 'expense'))
            }
            style={[
              styles.summaryMiniBox,
              typeFilter === 'expense' && styles.summaryMiniBoxExpenseActive,
            ]}>
            <View style={styles.summaryMiniHeader}>
              <ArrowDownRight size={15} color={palette.expense} />
              <Text style={styles.summaryMiniLabel}>Saídas</Text>
            </View>
            <Text style={styles.summaryExpenseVal} numberOfLines={1}>
              {formatCurrencyBRL(totalExpense, hideValues)}
            </Text>
          </Pressable>
        </View>
      </SurfaceCard>

      {isLoading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={palette.emeraldLight} />
        </View>
      ) : transactions.length === 0 ? (
        <EmptyStateCard
          icon={<ArrowLeftRight size={28} color={palette.emeraldLight} />}
          title="Nenhum lançamento neste mês"
          description="Registre suas entradas e saídas por Pix, cartão, dinheiro, boleto ou transferência para visualizar o extrato e o gráfico por categoria."
          actionLabel="Adicionar lançamento"
          onAction={() =>
            router.push({
              pathname: '/transaction-form',
              params: { initialType: 'expense' },
            })
          }
        />
      ) : (
        <>
          {/* Gráfico Donut de Gastos por Categoria */}
          {typeFilter !== 'income' && expenseByCategory.length > 0 ? (
            <CategoryDonutChart
              items={expenseByCategory}
              totalExpense={totalExpense}
              hideValues={hideValues}
              selectedCategory={categoryFilter}
              onSelectCategory={(cat) => setCategoryFilter(cat)}
            />
          ) : null}

          {/* Barra de Busca e Filtros */}
          <View style={styles.searchBarRow}>
            <View style={styles.searchInputWrap}>
              <Search size={17} color={palette.textMuted} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Buscar descrição ou categoria..."
                placeholderTextColor={palette.textSubtle}
                selectionColor={palette.emeraldLight}
                style={styles.searchInput}
              />
              {searchQuery ? (
                <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
                  <X size={16} color={palette.textMuted} />
                </Pressable>
              ) : null}
            </View>

            <Pressable
              onPress={() => setShowAdvancedFilters((prev) => !prev)}
              accessibilityRole="button"
              accessibilityLabel="Filtros do extrato"
              style={[
                styles.filterToggleBtn,
                (showAdvancedFilters || hasActiveFilters) &&
                  styles.filterToggleBtnActive,
              ]}>
              <SlidersHorizontal
                size={18}
                color={
                  showAdvancedFilters || hasActiveFilters
                    ? palette.emeraldLight
                    : palette.textMuted
                }
              />
            </Pressable>
          </View>

          {/* Pílulas de Tipo */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.horizontalPills}>
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'expense', label: 'Saídas' },
                { id: 'income', label: 'Entradas' },
              ] as const
            ).map((opt) => {
              const active = typeFilter === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => setTypeFilter(opt.id)}
                  style={[styles.filterPill, active && styles.filterPillActive]}>
                  <Text
                    style={[
                      styles.filterPillText,
                      active && styles.filterPillTextActive,
                    ]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}

            {PAYMENT_METHODS.map((pm) => {
              const active = paymentFilter === pm.id;
              return (
                <Pressable
                  key={pm.id}
                  onPress={() =>
                    setPaymentFilter((prev) => (prev === pm.id ? 'all' : pm.id))
                  }
                  style={[styles.filterPill, active && styles.filterPillActive]}>
                  <Text
                    style={[
                      styles.filterPillText,
                      active && styles.filterPillTextActive,
                    ]}>
                    {pm.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Filtros Avançados: Categoria e Pessoa (Modo Casal) */}
          {showAdvancedFilters ? (
            <SurfaceCard style={styles.advancedFilterCard}>
              <Text style={styles.advFilterLabel}>Filtrar por categoria</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.horizontalPills}>
                <Pressable
                  onPress={() => setCategoryFilter(null)}
                  style={[
                    styles.filterPill,
                    categoryFilter === null && styles.filterPillActive,
                  ]}>
                  <Text
                    style={[
                      styles.filterPillText,
                      categoryFilter === null && styles.filterPillTextActive,
                    ]}>
                    Todas
                  </Text>
                </Pressable>
                {availableCategoryOptions.map((cat) => {
                  const active = categoryFilter === cat;
                  return (
                    <Pressable
                      key={cat}
                      onPress={() =>
                        setCategoryFilter((prev) => (prev === cat ? null : cat))
                      }
                      style={[
                        styles.filterPill,
                        active && styles.filterPillActive,
                      ]}>
                      <Text
                        style={[
                          styles.filterPillText,
                          active && styles.filterPillTextActive,
                        ]}>
                        {cat}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {members.length > 1 ? (
                <>
                  <Text style={[styles.advFilterLabel, { marginTop: spacing.sm }]}>
                    Filtrar por pessoa
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.horizontalPills}>
                    <Pressable
                      onPress={() => setSelectedMemberId('all')}
                      style={[
                        styles.filterPill,
                        selectedMemberId === 'all' && styles.filterPillActive,
                      ]}>
                      <Text
                        style={[
                          styles.filterPillText,
                          selectedMemberId === 'all' &&
                            styles.filterPillTextActive,
                        ]}>
                        Visão conjunta
                      </Text>
                    </Pressable>
                    {members.map((member) => {
                      const active = selectedMemberId === member.id;
                      return (
                        <Pressable
                          key={member.id}
                          onPress={() => setSelectedMemberId(member.id)}
                          style={[
                            styles.filterPill,
                            active && styles.filterPillActive,
                          ]}>
                          <Text
                            style={[
                              styles.filterPillText,
                              active && styles.filterPillTextActive,
                            ]}>
                            {member.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </>
              ) : null}
            </SurfaceCard>
          ) : null}

          {/* Cabeçalho do Extrato + Limpar Filtros */}
          <View style={styles.statementHeader}>
            <Text style={styles.statementCount}>
              Extrato ({filteredTransactions.length}{' '}
              {filteredTransactions.length === 1 ? 'lançamento' : 'lançamentos'})
            </Text>
            {hasActiveFilters ? (
              <Pressable onPress={clearFilters} hitSlop={8}>
                <Text style={styles.clearFiltersLink}>Limpar filtros</Text>
              </Pressable>
            ) : null}
          </View>

          {filteredTransactions.length === 0 ? (
            <EmptyStateCard
              icon={<Filter size={26} color={palette.emeraldLight} />}
              title="Nenhum lançamento encontrado"
              description="Não encontramos lançamentos com os filtros selecionados neste mês."
              actionLabel="Limpar filtros"
              onAction={clearFilters}
            />
          ) : (
            <View style={styles.groupsContainer}>
              {groupedByDate.map((group) => (
                <View key={group.date} style={styles.dayGroup}>
                  <View style={styles.dayHeader}>
                    <Text style={styles.dayTitle}>{group.label}</Text>
                    <Text
                      style={[
                        styles.daySubtotal,
                        group.dayNet >= 0
                          ? styles.positiveBalance
                          : styles.dayNegative,
                      ]}>
                      {hideValues
                        ? 'R$ ••••'
                        : `${group.dayNet >= 0 ? '+' : ''}${formatCurrencyBRL(
                            group.dayNet,
                          )}`}
                    </Text>
                  </View>

                  <View style={styles.dayItems}>
                    {group.items.map((item) => (
                      <TransactionRow
                        key={item.id}
                        item={item}
                        hideValues={hideValues}
                        showAuthor={showAuthorTag}
                        onPress={() =>
                          router.push({
                            pathname: '/transaction-form',
                            params: { id: item.id },
                          })
                        }
                      />
                    ))}
                  </View>
                </View>
              ))}
            </View>
          )}
        </>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  addTopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: palette.emeraldLight,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radii.pill,
  },
  addTopBtnText: {
    color: '#03221A',
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.bold,
  },
  monthWrap: {
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  summaryCard: {
    marginBottom: spacing.lg,
    padding: spacing.lg,
  },
  summaryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  summaryCaption: {
    color: palette.textMuted,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.bold,
    letterSpacing: 0.8,
  },
  summaryBalance: {
    fontSize: typography.sizes.xl,
    fontFamily: typography.fontFamily.extraBold,
    fontVariant: ['tabular-nums'],
  },
  positiveBalance: {
    color: palette.emeraldLight,
  },
  negativeBalance: {
    color: palette.expense,
  },
  summarySplitRow: {
    flexDirection: 'row',
    gap: 10,
  },
  summaryMiniBox: {
    flex: 1,
    backgroundColor: palette.surfaceElevated,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  summaryMiniBoxIncomeActive: {
    borderColor: palette.income,
    backgroundColor: palette.incomeBg,
  },
  summaryMiniBoxExpenseActive: {
    borderColor: palette.expense,
    backgroundColor: palette.expenseBg,
  },
  summaryMiniHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },
  summaryMiniLabel: {
    color: palette.textMuted,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.medium,
  },
  summaryIncomeVal: {
    color: palette.income,
    fontSize: typography.sizes.md,
    fontFamily: typography.fontFamily.bold,
    fontVariant: ['tabular-nums'],
  },
  summaryExpenseVal: {
    color: palette.expense,
    fontSize: typography.sizes.md,
    fontFamily: typography.fontFamily.bold,
    fontVariant: ['tabular-nums'],
  },
  loadingWrap: {
    paddingVertical: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: spacing.sm,
  },
  searchInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: palette.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    paddingHorizontal: 14,
    height: 46,
  },
  searchInput: {
    flex: 1,
    color: palette.textPrimary,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.regular,
  },
  filterToggleBtn: {
    width: 46,
    height: 46,
    borderRadius: radii.lg,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterToggleBtnActive: {
    borderColor: palette.emeraldBright,
    backgroundColor: palette.incomeBg,
  },
  horizontalPills: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 4,
  },
  filterPill: {
    backgroundColor: palette.surface,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  filterPillActive: {
    backgroundColor: palette.incomeBg,
    borderColor: palette.emeraldBright,
  },
  filterPillText: {
    color: palette.textMuted,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.medium,
  },
  filterPillTextActive: {
    color: palette.emeraldLight,
    fontFamily: typography.fontFamily.bold,
  },
  advancedFilterCard: {
    marginTop: spacing.sm,
    padding: spacing.md,
  },
  advFilterLabel: {
    color: palette.textSecondary,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.semiBold,
    marginBottom: 6,
  },
  statementHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  statementCount: {
    color: palette.textPrimary,
    fontSize: typography.sizes.md,
    fontFamily: typography.fontFamily.bold,
  },
  clearFiltersLink: {
    color: palette.emeraldLight,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.bold,
  },
  groupsContainer: {
    gap: spacing.lg,
  },
  dayGroup: {
    gap: 8,
  },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  dayTitle: {
    color: palette.textMuted,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.bold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  daySubtotal: {
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.bold,
    fontVariant: ['tabular-nums'],
  },
  dayNegative: {
    color: palette.textSecondary,
  },
  dayItems: {
    gap: 8,
  },
  pressed: {
    opacity: 0.82,
  },
});
