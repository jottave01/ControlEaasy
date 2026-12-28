import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  FileText,
  StickyNote,
  Trash2,
} from 'lucide-react-native';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { CategoryIconBadge, PaymentMethodIcon } from '@/components/ui/CategoryIcon';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  type PaymentMethodId,
  type TransactionType,
} from '@/constants/categories';
import {
  useTransactionById,
  useTransactionMutations,
  type TransactionWithAuthor,
} from '@/hooks/useTransactions';
import { useAppStore } from '@/stores/useAppStore';
import { palette, radii, spacing, typography } from '@/theme/tokens';
import {
  formatCurrencyBRL,
  formatDateShortPTBR,
  parseCurrencyInput,
  toISODateString,
} from '@/utils/format';

function maskBRDateInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

function brDateToISO(brDate: string): string | null {
  const parts = brDate.split('/');
  if (parts.length !== 3) return null;
  const [dd, mm, yyyy] = parts;
  if (dd.length !== 2 || mm.length !== 2 || yyyy.length !== 4) return null;
  const day = Number(dd);
  const month = Number(mm);
  const year = Number(yyyy);
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const candidate = new Date(year, month - 1, day);
  if (
    candidate.getFullYear() !== year ||
    candidate.getMonth() !== month - 1 ||
    candidate.getDate() !== day
  ) {
    return null;
  }
  return toISODateString(candidate);
}

function computeDefaultIsoDate(selectedYear: number, selectedMonth: number): string {
  const today = new Date();
  if (today.getFullYear() === selectedYear && today.getMonth() === selectedMonth) {
    return toISODateString(today);
  }
  return toISODateString(new Date(selectedYear, selectedMonth, 1));
}

interface TransactionFormBodyProps {
  existingTransaction: TransactionWithAuthor | null;
  isEditing: boolean;
  editingId?: string;
  initialType: TransactionType;
}

function TransactionFormBody({
  existingTransaction,
  isEditing,
  editingId,
  initialType,
}: TransactionFormBodyProps) {
  const router = useRouter();
  const { createTransaction, updateTransaction, deleteTransaction, isSaving, isDeleting } =
    useTransactionMutations();

  const selectedYear = useAppStore((s) => s.selectedYear);
  const selectedMonth = useAppStore((s) => s.selectedMonth);
  const setMonthYear = useAppStore((s) => s.setMonthYear);

  const [type, setType] = useState<TransactionType>(
    existingTransaction?.type ?? initialType,
  );
  const [amountNumeric, setAmountNumeric] = useState<number>(
    existingTransaction?.amount ?? 0,
  );
  const [amountText, setAmountText] = useState<string>(
    existingTransaction ? formatCurrencyBRL(existingTransaction.amount) : '',
  );
  const [description, setDescription] = useState<string>(
    existingTransaction?.description ?? '',
  );
  const [category, setCategory] = useState<string>(
    existingTransaction?.category ??
      (initialType === 'income' ? INCOME_CATEGORIES[0].id : EXPENSE_CATEGORIES[0].id),
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>(
    existingTransaction?.payment_method ?? 'pix',
  );
  const [dateBR, setDateBR] = useState<string>(() =>
    formatDateShortPTBR(
      existingTransaction?.transaction_date ??
        computeDefaultIsoDate(selectedYear, selectedMonth),
    ),
  );
  const [notes, setNotes] = useState<string>(existingTransaction?.notes ?? '');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<boolean>(false);

  const categoriesList = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleSwitchType = (nextType: TransactionType) => {
    if (nextType === type) return;
    setType(nextType);
    const targetList = nextType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    const existsInTarget = targetList.some((c) => c.id === category);
    if (!existsInTarget) {
      setCategory(targetList[0].id);
    }
  };

  const handleAmountChange = (raw: string) => {
    const parsed = parseCurrencyInput(raw);
    setAmountNumeric(parsed.numeric);
    setAmountText(parsed.formatted);
  };

  const setQuickDate = (offsetDays: number) => {
    const target = new Date();
    target.setDate(target.getDate() + offsetDays);
    setDateBR(formatDateShortPTBR(toISODateString(target)));
  };

  const todayBR = formatDateShortPTBR(toISODateString(new Date()));
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterdayBR = formatDateShortPTBR(toISODateString(yesterdayDate));

  const handleSave = async () => {
    setErrorMessage(null);

    if (amountNumeric <= 0) {
      setErrorMessage('Informe um valor maior que R$ 0,00.');
      return;
    }

    const cleanDescription = description.trim() || category;

    const isoDate = brDateToISO(dateBR);
    if (!isoDate) {
      setErrorMessage('Informe uma data válida no formato DD/MM/AAAA.');
      return;
    }

    try {
      const payload = {
        type,
        amount: amountNumeric,
        category,
        description: cleanDescription,
        payment_method: paymentMethod,
        transaction_date: isoDate,
        notes: notes.trim() || null,
      };

      if (isEditing && editingId) {
        await updateTransaction({ id: editingId, input: payload });
      } else {
        await createTransaction(payload);
      }

      const [y, m] = isoDate.split('-').map(Number);
      if (y && m) {
        setMonthYear(y, m - 1);
      }

      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/transactions');
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Não foi possível salvar o lançamento.',
      );
    }
  };

  const handleDelete = async () => {
    if (!editingId) return;
    setErrorMessage(null);
    try {
      await deleteTransaction(editingId);
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/transactions');
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Não foi possível excluir o lançamento.',
      );
    }
  };

  return (
    <ScreenContainer bottomTabInset={false}>
      <ScreenHeader
        title={isEditing ? 'Editar lançamento' : 'Novo lançamento'}
        subtitle="Registre valores em R$ com categoria e forma de pagamento"
        showBack
      />

      {/* Seletor de Tipo: Saída vs Entrada */}
      <View style={styles.typeSwitcher}>
        <Pressable
          onPress={() => handleSwitchType('expense')}
          style={[
            styles.typeTab,
            type === 'expense' && styles.typeTabExpenseActive,
          ]}>
          <ArrowDownRight
            size={18}
            color={type === 'expense' ? '#FECDD3' : palette.textMuted}
          />
          <Text
            style={[
              styles.typeTabText,
              type === 'expense' && styles.typeTabTextActive,
            ]}>
            Saída
          </Text>
        </Pressable>

        <Pressable
          onPress={() => handleSwitchType('income')}
          style={[
            styles.typeTab,
            type === 'income' && styles.typeTabIncomeActive,
          ]}>
          <ArrowUpRight
            size={18}
            color={type === 'income' ? '#A7F3D0' : palette.textMuted}
          />
          <Text
            style={[
              styles.typeTabText,
              type === 'income' && styles.typeTabTextActive,
            ]}>
            Entrada
          </Text>
        </Pressable>
      </View>

      {/* Card Hero de Valor em R$ */}
      <SurfaceCard
        style={[
          styles.amountCard,
          type === 'income' ? styles.amountCardIncome : styles.amountCardExpense,
        ]}>
        <Text style={styles.amountCaption}>
          {type === 'income' ? 'VALOR DA ENTRADA' : 'VALOR DA SAÍDA'}
        </Text>
        <TextInput
          value={amountText}
          onChangeText={handleAmountChange}
          placeholder="R$ 0,00"
          placeholderTextColor={palette.textSubtle}
          keyboardType="numeric"
          autoFocus={!isEditing}
          selectionColor={palette.emeraldLight}
          style={[
            styles.amountInput,
            type === 'income' ? styles.amountIncomeColor : styles.amountExpenseColor,
          ]}
        />
      </SurfaceCard>

      {errorMessage ? (
        <View style={styles.errorBanner}>
          <AlertCircle size={16} color="#FCA5A5" />
          <Text style={styles.errorText}>{errorMessage}</Text>
        </View>
      ) : null}

      {/* Descrição e Data */}
      <SurfaceCard style={styles.sectionCard}>
        <AppInput
          label="Descrição"
          placeholder={
            type === 'income'
              ? `Ex.: ${category} do mês`
              : `Ex.: ${category} — supermercado / posto`
          }
          value={description}
          onChangeText={setDescription}
          leftIcon={<FileText size={18} color={palette.emeraldLight} />}
        />

        <View style={styles.quickDateHeader}>
          <Text style={styles.fieldLabel}>Data do lançamento</Text>
          <View style={styles.quickDateChips}>
            <Pressable
              onPress={() => setQuickDate(0)}
              style={[
                styles.dateChip,
                dateBR === todayBR && styles.dateChipActive,
              ]}>
              <Text
                style={[
                  styles.dateChipText,
                  dateBR === todayBR && styles.dateChipTextActive,
                ]}>
                Hoje
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setQuickDate(-1)}
              style={[
                styles.dateChip,
                dateBR === yesterdayBR && styles.dateChipActive,
              ]}>
              <Text
                style={[
                  styles.dateChipText,
                  dateBR === yesterdayBR && styles.dateChipTextActive,
                ]}>
                Ontem
              </Text>
            </Pressable>
          </View>
        </View>

        <AppInput
          label=""
          placeholder="DD/MM/AAAA"
          keyboardType="numeric"
          value={dateBR}
          onChangeText={(txt) => setDateBR(maskBRDateInput(txt))}
          leftIcon={<Calendar size={18} color={palette.emeraldLight} />}
        />

        {/* Forma de Pagamento */}
        <Text style={styles.fieldLabel}>Forma de pagamento</Text>
        <View style={styles.methodsGrid}>
          {PAYMENT_METHODS.map((m) => {
            const selected = paymentMethod === m.id;
            return (
              <Pressable
                key={m.id}
                onPress={() => setPaymentMethod(m.id)}
                style={[
                  styles.methodPill,
                  selected && styles.methodPillSelected,
                ]}>
                <PaymentMethodIcon
                  method={m.id}
                  size={15}
                  color={selected ? palette.emeraldLight : palette.textMuted}
                />
                <Text
                  style={[
                    styles.methodPillText,
                    selected && styles.methodPillTextSelected,
                  ]}>
                  {m.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </SurfaceCard>

      {/* Grade de Categorias */}
      <SurfaceCard style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>
          Categoria ({categoriesList.length} opções)
        </Text>
        <View style={styles.categoriesGrid}>
          {categoriesList.map((cat) => {
            const selected = category === cat.id;
            return (
              <Pressable
                key={cat.id}
                onPress={() => setCategory(cat.id)}
                style={[
                  styles.categoryChip,
                  selected && styles.categoryChipSelected,
                ]}>
                <CategoryIconBadge
                  category={cat.id}
                  type={type}
                  size={30}
                  iconSize={15}
                />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.categoryChipText,
                    selected && styles.categoryChipTextSelected,
                  ]}>
                  {cat.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </SurfaceCard>

      {/* Observação Opcional */}
      <SurfaceCard style={styles.sectionCard}>
        <AppInput
          label="Observação (opcional)"
          placeholder="Detalhes adicionais, comprovante ou nota"
          value={notes}
          onChangeText={setNotes}
          leftIcon={<StickyNote size={18} color={palette.emeraldLight} />}
        />
      </SurfaceCard>

      <AppButton
        label={isEditing ? 'Salvar alterações' : 'Confirmar lançamento'}
        onPress={handleSave}
        loading={isSaving}
        disabled={isDeleting}
      />

      {isEditing ? (
        <View style={styles.deleteZone}>
          {!confirmDelete ? (
            <AppButton
              label="Excluir lançamento"
              variant="danger"
              onPress={() => setConfirmDelete(true)}
              disabled={isSaving}
              leftIcon={<Trash2 size={17} color="#FCA5A5" />}
            />
          ) : (
            <SurfaceCard style={styles.confirmDeleteCard}>
              <Text style={styles.confirmDeleteTitle}>
                Tem certeza que deseja excluir este lançamento?
              </Text>
              <Text style={styles.confirmDeleteSub}>
                O saldo do mês e os gráficos serão recalculados imediatamente.
              </Text>
              <View style={styles.confirmDeleteActions}>
                <AppButton
                  label="Cancelar"
                  variant="secondary"
                  onPress={() => setConfirmDelete(false)}
                  style={styles.halfBtn}
                />
                <AppButton
                  label="Sim, excluir"
                  variant="danger"
                  onPress={handleDelete}
                  loading={isDeleting}
                  style={styles.halfBtn}
                />
              </View>
            </SurfaceCard>
          )}
        </View>
      ) : null}
    </ScreenContainer>
  );
}

export default function TransactionFormScreen() {
  const params = useLocalSearchParams<{
    id?: string;
    initialType?: TransactionType;
  }>();

  const isEditing = Boolean(params.id);
  const { transaction, isLoading } = useTransactionById(params.id);

  if (isEditing && isLoading) {
    return (
      <ScreenContainer bottomTabInset={false}>
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={palette.emeraldLight} />
        </View>
      </ScreenContainer>
    );
  }

  return (
    <TransactionFormBody
      key={transaction?.id ?? params.id ?? 'new'}
      existingTransaction={transaction}
      isEditing={isEditing}
      editingId={params.id}
      initialType={params.initialType === 'income' ? 'income' : 'expense'}
    />
  );
}

const styles = StyleSheet.create({
  loadingWrap: {
    paddingVertical: 80,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeSwitcher: {
    flexDirection: 'row',
    backgroundColor: palette.surface,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    padding: 5,
    gap: 6,
    marginBottom: spacing.md,
  },
  typeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: radii.lg,
  },
  typeTabExpenseActive: {
    backgroundColor: 'rgba(244, 63, 94, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(251, 113, 133, 0.45)',
  },
  typeTabIncomeActive: {
    backgroundColor: 'rgba(16, 185, 129, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.45)',
  },
  typeTabText: {
    color: palette.textMuted,
    fontSize: typography.sizes.md,
    fontFamily: typography.fontFamily.semiBold,
  },
  typeTabTextActive: {
    color: palette.textPrimary,
    fontFamily: typography.fontFamily.bold,
  },
  amountCard: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    marginBottom: spacing.md,
  },
  amountCardIncome: {
    borderColor: 'rgba(52, 211, 153, 0.35)',
  },
  amountCardExpense: {
    borderColor: 'rgba(251, 113, 133, 0.30)',
  },
  amountCaption: {
    color: palette.textMuted,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.bold,
    letterSpacing: 1,
    marginBottom: 6,
  },
  amountInput: {
    fontSize: 36,
    fontFamily: typography.fontFamily.extraBold,
    textAlign: 'center',
    width: '100%',
    paddingVertical: 4,
    fontVariant: ['tabular-nums'],
  },
  amountIncomeColor: {
    color: palette.income,
  },
  amountExpenseColor: {
    color: palette.textPrimary,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: palette.dangerBg,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.38)',
    padding: 12,
    marginBottom: spacing.md,
  },
  errorText: {
    flex: 1,
    color: '#FECACA',
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.medium,
  },
  sectionCard: {
    marginBottom: spacing.md,
  },
  sectionTitle: {
    color: palette.textSecondary,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.semiBold,
    marginBottom: spacing.sm,
  },
  fieldLabel: {
    color: palette.textSecondary,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.medium,
    marginBottom: 8,
  },
  quickDateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: -14,
    zIndex: 2,
  },
  quickDateChips: {
    flexDirection: 'row',
    gap: 6,
  },
  dateChip: {
    backgroundColor: palette.surfaceElevated,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    paddingHorizontal: 11,
    paddingVertical: 4,
  },
  dateChipActive: {
    backgroundColor: palette.incomeBg,
    borderColor: palette.emeraldBright,
  },
  dateChipText: {
    color: palette.textMuted,
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
  },
  dateChipTextActive: {
    color: palette.emeraldLight,
    fontFamily: typography.fontFamily.bold,
  },
  methodsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  methodPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: palette.surfaceElevated,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  methodPillSelected: {
    backgroundColor: palette.incomeBg,
    borderColor: palette.emeraldBright,
  },
  methodPillText: {
    color: palette.textMuted,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.medium,
  },
  methodPillTextSelected: {
    color: palette.textPrimary,
    fontFamily: typography.fontFamily.bold,
  },
  categoriesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: palette.surfaceElevated,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    paddingVertical: 7,
    paddingHorizontal: 10,
    minWidth: '47%',
    flexGrow: 1,
  },
  categoryChipSelected: {
    backgroundColor: palette.surfaceHighlight,
    borderColor: palette.emeraldBright,
  },
  categoryChipText: {
    flex: 1,
    color: palette.textMuted,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.medium,
  },
  categoryChipTextSelected: {
    color: palette.textPrimary,
    fontFamily: typography.fontFamily.bold,
  },
  deleteZone: {
    marginTop: spacing.md,
  },
  confirmDeleteCard: {
    borderColor: 'rgba(239, 68, 68, 0.4)',
  },
  confirmDeleteTitle: {
    color: palette.textPrimary,
    fontSize: typography.sizes.md,
    fontFamily: typography.fontFamily.bold,
    marginBottom: 4,
  },
  confirmDeleteSub: {
    color: palette.textMuted,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.regular,
    marginBottom: spacing.md,
  },
  confirmDeleteActions: {
    flexDirection: 'row',
    gap: 10,
  },
  halfBtn: {
    flex: 1,
  },
});
