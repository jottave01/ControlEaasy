import {
  CalendarClock,
  CheckCircle2,
  Landmark,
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
  View,
} from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyStateCard, SurfaceCard } from '@/components/ui/SurfaceCard';
import {
  useDebtMutations,
  useDebts,
  type DebtWithMetrics,
} from '@/hooks/useDebts';
import { useAppStore } from '@/stores/useAppStore';
import { palette, radii, spacing, typography } from '@/theme/tokens';
import {
  formatCurrencyBRL,
  formatDateShortPTBR,
  parseCurrencyInput,
} from '@/utils/format';

export default function DebtsScreen() {
  const selectedYear = useAppStore((s) => s.selectedYear);
  const selectedMonth = useAppStore((s) => s.selectedMonth);
  const hideValues = useAppStore((s) => s.hideValues);

  const { debts, totalRemaining, monthlyCommitment, activeCount, isLoading } =
    useDebts();
  const {
    createDebt,
    payDebtInstallment,
    deleteDebt,
    isCreating,
    isPaying,
  } = useDebtMutations();

  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [totalAmountText, setTotalAmountText] = useState('');
  const [totalAmountNum, setTotalAmountNum] = useState(0);
  const [installmentText, setInstallmentText] = useState('');
  const [installmentNum, setInstallmentNum] = useState(0);
  const [totalInstallments, setTotalInstallments] = useState('12');
  const [paidInstallments, setPaidInstallments] = useState('0');
  const [dueDay, setDueDay] = useState('10');
  const [formError, setFormError] = useState<string | null>(null);
  const [payingId, setPayingId] = useState<string | null>(null);

  const resetAndOpen = () => {
    setName('');
    setTotalAmountText('');
    setTotalAmountNum(0);
    setInstallmentText('');
    setInstallmentNum(0);
    setTotalInstallments('12');
    setPaidInstallments('0');
    setDueDay('10');
    setFormError(null);
    setModalOpen(true);
  };

  const handleCreate = async () => {
    setFormError(null);
    if (!name.trim()) {
      setFormError('Informe o nome do empréstimo ou financiamento.');
      return;
    }
    const nTotal = parseInt(totalInstallments.replace(/\D/g, ''), 10) || 0;
    const nPaid = parseInt(paidInstallments.replace(/\D/g, ''), 10) || 0;
    const nDue = parseInt(dueDay.replace(/\D/g, ''), 10) || 0;

    if (installmentNum <= 0) {
      setFormError('Informe o valor da parcela mensal em R$.');
      return;
    }
    if (nTotal < 1 || nTotal > 600) {
      setFormError('Informe um número total de parcelas válido (1 a 600).');
      return;
    }
    if (nPaid < 0 || nPaid > nTotal) {
      setFormError('As parcelas já pagas não podem superar o total de parcelas.');
      return;
    }
    if (nDue < 1 || nDue > 31) {
      setFormError('Informe um dia de vencimento entre 1 e 31.');
      return;
    }

    const effectiveTotal =
      totalAmountNum > 0 ? totalAmountNum : installmentNum * nTotal;

    try {
      await createDebt({
        name: name.trim(),
        total_amount: effectiveTotal,
        installment_amount: installmentNum,
        total_installments: nTotal,
        paid_installments: nPaid,
        due_day: nDue,
      });
      setModalOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Erro ao salvar contrato.',
      );
    }
  };

  const handlePayInstallment = async (debt: DebtWithMetrics) => {
    setPayingId(debt.id);
    try {
      await payDebtInstallment({
        debt,
        referenceYear: selectedYear,
        referenceMonth: selectedMonth,
      });
    } finally {
      setPayingId(null);
    }
  };

  return (
    <ScreenContainer bottomTabInset={false}>
      <ScreenHeader
        title="Dívidas e Financiamentos"
        subtitle="Contratos, progresso de quitação e baixa automática no mês"
        showBack
        rightElement={
          <Pressable
            onPress={resetAndOpen}
            style={({ pressed }) => [styles.newBtn, pressed && styles.pressed]}>
            <Plus size={18} color="#03221A" strokeWidth={2.6} />
            <Text style={styles.newBtnText}>Novo</Text>
          </Pressable>
        }
      />

      {isLoading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={palette.emeraldLight} />
        </View>
      ) : debts.length === 0 ? (
        <EmptyStateCard
          icon={<Landmark size={28} color={palette.emeraldLight} />}
          title="Nenhum contrato registrado"
          description="Cadastre empréstimos ou financiamentos para acompanhar quanto falta pagar, a barra de progresso e marcar parcelas como pagas."
          actionLabel="Cadastrar contrato"
          onAction={resetAndOpen}
        />
      ) : (
        <>
          {/* Resumo Consolidado das Dívidas */}
          <SurfaceCard style={styles.summaryCard}>
            <View style={styles.summaryGrid}>
              <View style={styles.summaryCol}>
                <Text style={styles.summaryLabel}>SALDO A QUITAR</Text>
                <Text style={styles.summaryHero}>
                  {formatCurrencyBRL(totalRemaining, hideValues)}
                </Text>
                <Text style={styles.summarySub}>
                  {activeCount}{' '}
                  {activeCount === 1 ? 'contrato ativo' : 'contratos ativos'}
                </Text>
              </View>

              <View style={styles.summaryDivider} />

              <View style={styles.summaryCol}>
                <Text style={styles.summaryLabel}>PARCELAS / MÊS</Text>
                <Text style={styles.summaryMonthly}>
                  {formatCurrencyBRL(monthlyCommitment, hideValues)}
                </Text>
                <Text style={styles.summarySub}>Comprometimento mensal</Text>
              </View>
            </View>
          </SurfaceCard>

          {/* Lista de Contratos */}
          <View style={styles.list}>
            {debts.map((debt) => {
              const isPaidOff =
                debt.status === 'paid_off' || debt.remainingInstallments === 0;
              const nextParcelNumber = Math.min(
                debt.paid_installments + 1,
                debt.total_installments,
              );

              return (
                <SurfaceCard
                  key={debt.id}
                  style={[
                    styles.debtCard,
                    isPaidOff && styles.debtCardPaidOff,
                  ]}>
                  <View style={styles.debtTop}>
                    <View style={styles.debtTitleWrap}>
                      <Text style={styles.debtName}>{debt.name}</Text>
                      <Text style={styles.debtContractMeta}>
                        Contrato total: {formatCurrencyBRL(debt.total_amount, hideValues)} •
                        Vencimento todo dia {debt.due_day}
                      </Text>
                    </View>

                    <Pressable
                      onPress={() => deleteDebt(debt.id)}
                      hitSlop={10}
                      accessibilityLabel={`Excluir contrato ${debt.name}`}
                      style={styles.trashBtn}>
                      <Trash2 size={16} color={palette.textSubtle} />
                    </Pressable>
                  </View>

                  {/* Valores Principais: Quanto Falta Pagar e Próxima Parcela */}
                  <View style={styles.metricsRow}>
                    <View style={styles.metricBox}>
                      <Text style={styles.metricLabel}>FALTA PAGAR</Text>
                      <Text style={styles.metricValue}>
                        {formatCurrencyBRL(debt.remainingAmount, hideValues)}
                      </Text>
                      <Text style={styles.metricHint}>
                        {debt.remainingInstallments}{' '}
                        {debt.remainingInstallments === 1
                          ? 'parcela restante'
                          : 'parcelas restantes'}
                      </Text>
                    </View>

                    <View style={styles.metricBox}>
                      <Text style={styles.metricLabel}>
                        {isPaidOff ? 'STATUS' : `PRÓXIMA (${nextParcelNumber}/${debt.total_installments})`}
                      </Text>
                      <Text
                        style={[
                          styles.metricValue,
                          isPaidOff && { color: palette.emeraldLight },
                        ]}>
                        {isPaidOff
                          ? 'Quitado!'
                          : formatCurrencyBRL(debt.installment_amount, hideValues)}
                      </Text>
                      <View style={styles.dueInline}>
                        <CalendarClock size={12} color={palette.emeraldLight} />
                        <Text style={styles.metricHint}>
                          {isPaidOff
                            ? '100% finalizado'
                            : formatDateShortPTBR(debt.computedNextDueDate)}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* Barra de Progresso de Quitação */}
                  <View style={styles.progressSection}>
                    <View style={styles.progressLabels}>
                      <Text style={styles.progressText}>
                        {debt.paid_installments} de {debt.total_installments} parcelas pagas
                      </Text>
                      <Text style={styles.progressPct}>
                        {Math.round(debt.progressPercentage)}%
                      </Text>
                    </View>

                    <View style={styles.progressTrack}>
                      <View
                        style={[
                          styles.progressFill,
                          { width: `${debt.progressPercentage}%` },
                        ]}
                      />
                    </View>
                  </View>

                  {!isPaidOff ? (
                    <AppButton
                      label={`Marcar parcela ${nextParcelNumber}/${debt.total_installments} como paga`}
                      onPress={() => handlePayInstallment(debt)}
                      loading={isPaying && payingId === debt.id}
                      leftIcon={<CheckCircle2 size={17} color="#03221A" />}
                      style={styles.payBtn}
                    />
                  ) : null}
                </SurfaceCard>
              );
            })}
          </View>
        </>
      )}

      {/* Modal de Cadastro de Contrato */}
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
              <Text style={styles.modalTitle}>Novo contrato ou dívida</Text>
              <Pressable
                onPress={() => setModalOpen(false)}
                style={styles.closeBtn}>
                <X size={19} color={palette.textMuted} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <AppInput
                label="Nome do contrato"
                placeholder="Ex.: Financiamento Veículo, Empréstimo Banco"
                value={name}
                onChangeText={setName}
              />

              <View style={styles.twoCols}>
                <View style={styles.col}>
                  <AppInput
                    label="Valor da parcela (R$)"
                    placeholder="R$ 0,00"
                    keyboardType="numeric"
                    value={installmentText}
                    onChangeText={(raw) => {
                      const p = parseCurrencyInput(raw);
                      setInstallmentNum(p.numeric);
                      setInstallmentText(p.formatted);
                    }}
                  />
                </View>

                <View style={styles.col}>
                  <AppInput
                    label="Valor total (opcional)"
                    placeholder="Calculado auto"
                    keyboardType="numeric"
                    value={totalAmountText}
                    onChangeText={(raw) => {
                      const p = parseCurrencyInput(raw);
                      setTotalAmountNum(p.numeric);
                      setTotalAmountText(p.formatted);
                    }}
                  />
                </View>
              </View>

              <View style={styles.threeCols}>
                <View style={styles.col}>
                  <AppInput
                    label="Nº parcelas"
                    placeholder="48"
                    keyboardType="numeric"
                    value={totalInstallments}
                    onChangeText={setTotalInstallments}
                  />
                </View>

                <View style={styles.col}>
                  <AppInput
                    label="Já pagas"
                    placeholder="0"
                    keyboardType="numeric"
                    value={paidInstallments}
                    onChangeText={setPaidInstallments}
                  />
                </View>

                <View style={styles.col}>
                  <AppInput
                    label="Dia venc."
                    placeholder="10"
                    keyboardType="numeric"
                    value={dueDay}
                    onChangeText={setDueDay}
                  />
                </View>
              </View>

              {formError ? <Text style={styles.errorText}>{formError}</Text> : null}

              <AppButton
                label="Salvar contrato"
                onPress={handleCreate}
                loading={isCreating}
              />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: palette.emeraldLight,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: radii.pill,
  },
  newBtnText: {
    color: '#03221A',
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.bold,
  },
  loadingWrap: {
    paddingVertical: 60,
    alignItems: 'center',
  },
  summaryCard: {
    marginBottom: spacing.lg,
  },
  summaryGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  summaryCol: {
    flex: 1,
  },
  summaryDivider: {
    width: 1,
    alignSelf: 'stretch',
    backgroundColor: palette.surfaceBorder,
  },
  summaryLabel: {
    color: palette.textMuted,
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    letterSpacing: 0.7,
  },
  summaryHero: {
    color: palette.textPrimary,
    fontSize: typography.sizes.xl,
    fontFamily: typography.fontFamily.extraBold,
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  summaryMonthly: {
    color: palette.warning,
    fontSize: typography.sizes.xl,
    fontFamily: typography.fontFamily.extraBold,
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  summarySub: {
    color: palette.textSubtle,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.regular,
    marginTop: 2,
  },
  list: {
    gap: 14,
  },
  debtCard: {
    gap: 14,
  },
  debtCardPaidOff: {
    borderColor: 'rgba(52, 211, 153, 0.42)',
    opacity: 0.9,
  },
  debtTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  debtTitleWrap: {
    flex: 1,
  },
  debtName: {
    color: palette.textPrimary,
    fontSize: typography.sizes.lg,
    fontFamily: typography.fontFamily.bold,
  },
  debtContractMeta: {
    color: palette.textMuted,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.regular,
    marginTop: 3,
  },
  trashBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: palette.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  metricBox: {
    flex: 1,
    backgroundColor: palette.surfaceElevated,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    padding: 12,
  },
  metricLabel: {
    color: palette.textMuted,
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
    letterSpacing: 0.6,
  },
  metricValue: {
    color: palette.textPrimary,
    fontSize: typography.sizes.lg,
    fontFamily: typography.fontFamily.extraBold,
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  dueInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
  },
  metricHint: {
    color: palette.textSecondary,
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
    marginTop: 3,
  },
  progressSection: {
    gap: 6,
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressText: {
    color: palette.textMuted,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.medium,
  },
  progressPct: {
    color: palette.emeraldLight,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.bold,
    fontVariant: ['tabular-nums'],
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
    backgroundColor: palette.emeraldBright,
  },
  payBtn: {
    marginTop: 2,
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
    maxHeight: '88%',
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
  twoCols: {
    flexDirection: 'row',
    gap: 10,
  },
  threeCols: {
    flexDirection: 'row',
    gap: 10,
  },
  col: {
    flex: 1,
  },
  errorText: {
    color: '#FCA5A5',
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.medium,
    marginBottom: spacing.md,
  },
  pressed: {
    opacity: 0.82,
  },
});
