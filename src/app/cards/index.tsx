import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard as CreditCardIcon,
  FileUp,
  Plus,
  RefreshCw,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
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
import { CategoryIconBadge } from '@/components/ui/CategoryIcon';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyStateCard, SurfaceCard } from '@/components/ui/SurfaceCard';
import { EXPENSE_CATEGORIES } from '@/constants/categories';
import {
  useCardMutations,
  useCreditCardsOverview,
} from '@/hooks/useCards';
import { useAuth } from '@/providers/AuthProvider';
import { useAppStore } from '@/stores/useAppStore';
import { palette, radii, shadows, spacing, typography } from '@/theme/tokens';
import {
  formatCurrencyBRL,
  formatDateShortPTBR,
  formatMonthYearTitlePTBR,
  parseCurrencyInput,
  toISODateString,
} from '@/utils/format';

const CARD_COLORS = [
  { label: 'Esmeralda', hex: '#059669', gradient: ['#10B981', '#047857', '#064E3B'] as const },
  { label: 'Ultravioleta', hex: '#7C3AED', gradient: ['#8B5CF6', '#6D28D9', '#3B0764'] as const },
  { label: 'Ônix Black', hex: '#1E293B', gradient: ['#334155', '#1E293B', '#0F172A'] as const },
  { label: 'Laranja Banco', hex: '#EA580C', gradient: ['#F97316', '#C2410C', '#7C2D12'] as const },
  { label: 'Azul Royal', hex: '#2563EB', gradient: ['#3B82F6', '#1D4ED8', '#1E3A8A'] as const },
] as const;

function getCardGradient(colorHex: string): readonly [string, string, string] {
  return (
    CARD_COLORS.find((c) => c.hex === colorHex)?.gradient ??
    CARD_COLORS[0].gradient
  );
}

export default function CardsScreen() {
  const router = useRouter();
  const { hasPremiumAccess } = useAuth();
  const hideValues = useAppStore((s) => s.hideValues);
  const globalYear = useAppStore((s) => s.selectedYear);
  const globalMonth = useAppStore((s) => s.selectedMonth);

  const { cards, invoices, isLoading } = useCreditCardsOverview();
  const {
    createCard,
    createPurchase,
    payInvoice,
    deleteCard,
    isCreatingCard,
    isCreatingPurchase,
    isPayingInvoice,
  } = useCardMutations();

  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [invYear, setInvYear] = useState<number>(globalYear);
  const [invMonth, setInvMonth] = useState<number>(globalMonth);

  // Modal Novo Cartão
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [cardName, setCardName] = useState('');
  const [cardColor, setCardColor] = useState<string>(CARD_COLORS[0].hex);
  const [limitText, setLimitText] = useState('');
  const [limitNum, setLimitNum] = useState(0);
  const [closingDay, setClosingDay] = useState('3');
  const [dueDay, setDueDay] = useState('10');
  const [cardError, setCardError] = useState<string | null>(null);

  // Modal Nova Compra no Cartão
  const [purchaseModalOpen, setPurchaseModalOpen] = useState(false);
  const [purDesc, setPurDesc] = useState('');
  const [purAmountText, setPurAmountText] = useState('');
  const [purAmountNum, setPurAmountNum] = useState(0);
  const [purInstallments, setPurInstallments] = useState('1');
  const [purCategory, setPurCategory] = useState<string>(EXPENSE_CATEGORIES[0].id);
  const [purError, setPurError] = useState<string | null>(null);

  const activeCard = useMemo(() => {
    if (cards.length === 0) return null;
    return cards.find((c) => c.id === selectedCardId) ?? cards[0];
  }, [cards, selectedCardId]);

  const refMonthIso = useMemo(
    () => toISODateString(new Date(invYear, invMonth, 1)),
    [invMonth, invYear],
  );

  const activeCardId = activeCard?.id ?? null;

  const currentInvoice = useMemo(() => {
    if (!activeCardId) return null;
    return (
      invoices.find(
        (inv) =>
          inv.card_id === activeCardId && inv.reference_month === refMonthIso,
      ) ?? null
    );
  }, [activeCardId, invoices, refMonthIso]);

  const upcomingInvoices = useMemo(() => {
    if (!activeCardId) return [];
    return invoices
      .filter(
        (inv) =>
          inv.card_id === activeCardId &&
          inv.reference_month > refMonthIso &&
          inv.totalAmount > 0,
      )
      .sort((a, b) => a.reference_month.localeCompare(b.reference_month))
      .slice(0, 4);
  }, [activeCardId, invoices, refMonthIso]);

  const stepInvoiceMonth = (delta: number) => {
    const next = new Date(invYear, invMonth + delta, 1);
    setInvYear(next.getFullYear());
    setInvMonth(next.getMonth());
  };

  const handleCreateCard = async () => {
    setCardError(null);
    if (!cardName.trim()) {
      setCardError('Informe o nome ou banco do cartão (ex.: Nubank, Itaú).');
      return;
    }
    if (limitNum <= 0) {
      setCardError('Informe o limite total do cartão em R$.');
      return;
    }
    const cDay = parseInt(closingDay.replace(/\D/g, ''), 10) || 0;
    const dDay = parseInt(dueDay.replace(/\D/g, ''), 10) || 0;
    if (cDay < 1 || cDay > 31 || dDay < 1 || dDay > 31) {
      setCardError('Os dias de fechamento e vencimento devem estar entre 1 e 31.');
      return;
    }

    try {
      await createCard({
        name: cardName.trim(),
        color: cardColor,
        total_limit: limitNum,
        closing_day: cDay,
        due_day: dDay,
      });
      setCardModalOpen(false);
      setCardName('');
      setLimitText('');
      setLimitNum(0);
    } catch (err) {
      setCardError(
        err instanceof Error ? err.message : 'Erro ao cadastrar cartão.',
      );
    }
  };

  const handleCreatePurchase = async () => {
    if (!activeCard) return;
    setPurError(null);
    if (!purDesc.trim()) {
      setPurError('Informe a descrição da compra.');
      return;
    }
    if (purAmountNum <= 0) {
      setPurError('Informe o valor total da compra em R$.');
      return;
    }
    const instCount = Math.min(
      Math.max(parseInt(purInstallments.replace(/\D/g, ''), 10) || 1, 1),
      48,
    );

    try {
      await createPurchase({
        card: activeCard,
        description: purDesc.trim(),
        category: purCategory,
        purchaseDate: toISODateString(new Date()),
        totalAmount: purAmountNum,
        installmentsCount: instCount,
      });
      setPurchaseModalOpen(false);
      setPurDesc('');
      setPurAmountText('');
      setPurAmountNum(0);
      setPurInstallments('1');
    } catch (err) {
      setPurError(
        err instanceof Error ? err.message : 'Erro ao lançar compra no cartão.',
      );
    }
  };

  const handleOpenImportPdf = () => {
    if (!activeCard) return;
    if (!hasPremiumAccess) {
      router.push('/plans');
      return;
    }
    router.push({
      pathname: '/cards/import-pdf',
      params: { cardId: activeCard.id },
    });
  };

  return (
    <ScreenContainer bottomTabInset={false}>
      <ScreenHeader
        title="Cartões de Crédito"
        subtitle="Limites em tempo real, faturas, parcelas e PDF"
        showBack
        rightElement={
          <Pressable
            onPress={() => {
              setCardError(null);
              setCardModalOpen(true);
            }}
            style={({ pressed }) => [styles.newBtn, pressed && styles.pressed]}>
            <Plus size={18} color="#03221A" strokeWidth={2.6} />
            <Text style={styles.newBtnText}>Cartão</Text>
          </Pressable>
        }
      />

      {isLoading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={palette.emeraldLight} />
        </View>
      ) : cards.length === 0 || !activeCard ? (
        <EmptyStateCard
          icon={<CreditCardIcon size={28} color={palette.emeraldLight} />}
          title="Nenhum cartão cadastrado"
          description="Cadastre seus cartões para acompanhar limite total, usado, LIMITE LIVRE e LIMITE RECUPERADO em tempo real, além de importar faturas em PDF."
          actionLabel="Cadastrar primeiro cartão"
          onAction={() => setCardModalOpen(true)}
        />
      ) : (
        <>
          {/* Seletor Horizontal de Cartões */}
          {cards.length > 1 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.cardTabsRow}>
              {cards.map((c) => {
                const isSelected = c.id === activeCard.id;
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => setSelectedCardId(c.id)}
                    style={[
                      styles.cardTabPill,
                      isSelected && styles.cardTabPillActive,
                    ]}>
                    <View
                      style={[styles.cardColorDot, { backgroundColor: c.color }]}
                    />
                    <Text
                      style={[
                        styles.cardTabText,
                        isSelected && styles.cardTabTextActive,
                      ]}>
                      {c.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          {/* Cartão Visual em Degradê + 4 Indicadores de Limite em Tempo Real */}
          <LinearGradient
            colors={getCardGradient(activeCard.color)}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.visualCard}>
            <View style={styles.visualCardTop}>
              <View>
                <Text style={styles.visualCardBank}>{activeCard.name}</Text>
                <Text style={styles.visualCardDates}>
                  Fecha dia {activeCard.closing_day} • Vence dia {activeCard.due_day}
                </Text>
              </View>
              <Pressable
                onPress={() => deleteCard(activeCard.id)}
                hitSlop={10}
                style={styles.cardTrashBtn}>
                <Trash2 size={16} color="rgba(255,255,255,0.75)" />
              </Pressable>
            </View>

            {/* Destaque Principal: LIMITE LIVRE */}
            <View style={styles.freeLimitBlock}>
              <Text style={styles.freeLimitLabel}>LIMITE LIVRE DISPONÍVEL</Text>
              <Text style={styles.freeLimitHero}>
                {formatCurrencyBRL(activeCard.freeLimit, hideValues)}
              </Text>
            </View>

            {/* Barra de Uso do Limite */}
            <View style={styles.cardUsageTrack}>
              <View
                style={[
                  styles.cardUsageFill,
                  {
                    width: `${activeCard.usagePercentage}%`,
                    backgroundColor:
                      activeCard.usagePercentage >= 85 ? '#FCA5A5' : '#A7F3D0',
                  },
                ]}
              />
            </View>

            {/* Grade com os 4 Limites Exigidos */}
            <View style={styles.fourLimitsGrid}>
              <View style={styles.limitGlassCell}>
                <Text style={styles.limitCellLabel}>LIMITE TOTAL</Text>
                <Text style={styles.limitCellVal}>
                  {formatCurrencyBRL(activeCard.total_limit, hideValues)}
                </Text>
              </View>

              <View style={styles.limitGlassCell}>
                <Text style={styles.limitCellLabel}>LIMITE USADO</Text>
                <Text style={styles.limitCellVal}>
                  {formatCurrencyBRL(activeCard.usedLimit, hideValues)}
                </Text>
              </View>

              <View style={styles.limitGlassCell}>
                <View style={styles.recoveredHeader}>
                  <RefreshCw size={11} color="#A7F3D0" />
                  <Text style={styles.limitCellLabel}>LIMITE RECUPERADO</Text>
                </View>
                <Text style={styles.recoveredVal}>
                  {formatCurrencyBRL(
                    activeCard.effectiveRecoveredLimit,
                    hideValues,
                  )}
                </Text>
              </View>
            </View>
          </LinearGradient>

          {/* Ações Rápidas do Cartão: Lançar Compra & Importar Fatura em PDF */}
          <View style={styles.actionsRow}>
            <Pressable
              onPress={() => {
                setPurError(null);
                setPurchaseModalOpen(true);
              }}
              style={({ pressed }) => [styles.actionBox, pressed && styles.pressed]}>
              <ShoppingBag size={19} color={palette.emeraldLight} />
              <Text style={styles.actionBoxTitle}>Lançar compra</Text>
              <Text style={styles.actionBoxSub}>À vista ou parcelada</Text>
            </Pressable>

            <Pressable
              onPress={handleOpenImportPdf}
              style={({ pressed }) => [
                styles.actionBox,
                styles.actionBoxPdf,
                pressed && styles.pressed,
              ]}>
              <FileUp size={19} color={palette.emeraldLight} />
              <Text style={styles.actionBoxTitle}>Importar PDF</Text>
              <Text style={styles.actionBoxSub}>
                {hasPremiumAccess ? 'Extração automática IA' : 'Recurso Premium'}
              </Text>
            </Pressable>
          </View>

          {/* Navegador de Faturas (Atual e Próximas) */}
          <SurfaceCard style={styles.invoiceSectionCard}>
            <View style={styles.invoiceNavRow}>
              <Pressable
                onPress={() => stepInvoiceMonth(-1)}
                style={styles.invArrow}>
                <ChevronLeft size={18} color={palette.emeraldLight} />
              </Pressable>

              <View style={styles.invMonthCenter}>
                <Text style={styles.invMonthTitle}>
                  Fatura de {formatMonthYearTitlePTBR(invYear, invMonth)}
                </Text>
                <Text style={styles.invDueSubtitle}>
                  Vencimento dia {String(activeCard.due_day).padStart(2, '0')}/
                  {String(invMonth + 1).padStart(2, '0')}/{invYear}
                </Text>
              </View>

              <Pressable
                onPress={() => stepInvoiceMonth(1)}
                style={styles.invArrow}>
                <ChevronRight size={18} color={palette.emeraldLight} />
              </Pressable>
            </View>

            <View style={styles.invoiceTotalRow}>
              <View>
                <Text style={styles.invTotalCaption}>TOTAL DESTA FATURA</Text>
                <Text style={styles.invTotalValue}>
                  {formatCurrencyBRL(
                    currentInvoice?.totalAmount ?? 0,
                    hideValues,
                  )}
                </Text>
              </View>

              <View
                style={[
                  styles.statusBadge,
                  currentInvoice?.status === 'paid'
                    ? styles.statusPaid
                    : styles.statusOpen,
                ]}>
                <Text
                  style={[
                    styles.statusBadgeText,
                    currentInvoice?.status === 'paid'
                      ? styles.statusPaidText
                      : styles.statusOpenText,
                  ]}>
                  {currentInvoice?.status === 'paid'
                    ? 'FATURA PAGA'
                    : (currentInvoice?.totalAmount ?? 0) > 0
                      ? 'EM ABERTO'
                      : 'SEM LANÇAMENTOS'}
                </Text>
              </View>
            </View>

            {currentInvoice &&
            currentInvoice.status !== 'paid' &&
            currentInvoice.totalAmount > 0 ? (
              <AppButton
                label="Marcar fatura como paga"
                onPress={() =>
                  payInvoice({ invoice: currentInvoice, card: activeCard })
                }
                loading={isPayingInvoice}
                leftIcon={<CheckCircle2 size={17} color="#03221A" />}
                style={styles.payInvBtn}
              />
            ) : null}

            {/* Itens / Parcelas da Fatura */}
            {currentInvoice && currentInvoice.installments.length > 0 ? (
              <View style={styles.installmentsList}>
                {currentInvoice.installments.map((inst) => {
                  const isCompleted = inst.remainingInstallmentsForPurchase === 0;
                  const remainingAfterThis = Math.max(
                    inst.installments_count - inst.installment_number,
                    0,
                  );

                  return (
                    <View key={inst.id} style={styles.installmentRow}>
                      <CategoryIconBadge
                        category={inst.category}
                        type="expense"
                        size={38}
                        iconSize={18}
                      />

                      <View style={styles.instMid}>
                        <Text style={styles.instDesc} numberOfLines={1}>
                          {inst.description}
                        </Text>
                        <View style={styles.instBadgesRow}>
                          <Text style={styles.instParcelTag}>
                            {inst.installments_count > 1
                              ? `Parcela ${inst.installment_number}/${inst.installments_count}`
                              : 'À vista'}
                          </Text>
                          <Text style={styles.instRemainingTag}>
                            {isCompleted
                              ? '• Quitada e finalizada'
                              : remainingAfterThis === 0
                                ? '• Última parcela'
                                : `• Faltam ${inst.remainingInstallmentsForPurchase} parc.`}
                          </Text>
                        </View>
                      </View>

                      <Text style={styles.instAmount}>
                        {formatCurrencyBRL(inst.amount, hideValues)}
                      </Text>
                    </View>
                  );
                })}
              </View>
            ) : (
              <Text style={styles.emptyInvoiceHint}>
                Nenhuma compra ou parcela lançada para esta fatura.
              </Text>
            )}
          </SurfaceCard>

          {/* Resumo das Próximas Faturas */}
          {upcomingInvoices.length > 0 ? (
            <SurfaceCard style={styles.upcomingCard}>
              <Text style={styles.upcomingTitle}>Próximas faturas agendadas</Text>
              <View style={styles.upcomingList}>
                {upcomingInvoices.map((inv) => {
                  const [y, m] = inv.reference_month.split('-').map(Number);
                  return (
                    <Pressable
                      key={inv.id}
                      onPress={() => {
                        setInvYear(y);
                        setInvMonth(m - 1);
                      }}
                      style={styles.upcomingRow}>
                      <View>
                        <Text style={styles.upcomingMonth}>
                          {formatMonthYearTitlePTBR(y, m - 1)}
                        </Text>
                        <Text style={styles.upcomingSub}>
                          Vence em {formatDateShortPTBR(inv.due_date)} •{' '}
                          {inv.installments.length}{' '}
                          {inv.installments.length === 1 ? 'item' : 'itens'}
                        </Text>
                      </View>
                      <Text style={styles.upcomingAmount}>
                        {formatCurrencyBRL(inv.totalAmount, hideValues)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </SurfaceCard>
          ) : null}
        </>
      )}

      {/* Modal: Cadastrar Cartão */}
      <Modal
        visible={cardModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCardModalOpen(false)}>
        <View style={styles.modalBackdrop}>
          <Pressable
            style={styles.modalDismiss}
            onPress={() => setCardModalOpen(false)}
          />
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Cadastrar cartão</Text>
              <Pressable
                onPress={() => setCardModalOpen(false)}
                style={styles.closeBtn}>
                <X size={19} color={palette.textMuted} />
              </Pressable>
            </View>

            <AppInput
              label="Nome ou banco do cartão"
              placeholder="Ex.: Nubank, Itaú, Inter"
              value={cardName}
              onChangeText={setCardName}
            />

            <AppInput
              label="Limite total (R$)"
              placeholder="R$ 5.000,00"
              keyboardType="numeric"
              value={limitText}
              onChangeText={(raw) => {
                const p = parseCurrencyInput(raw);
                setLimitNum(p.numeric);
                setLimitText(p.formatted);
              }}
            />

            <View style={styles.twoCols}>
              <View style={styles.col}>
                <AppInput
                  label="Dia fechamento"
                  placeholder="3"
                  keyboardType="numeric"
                  value={closingDay}
                  onChangeText={setClosingDay}
                />
              </View>
              <View style={styles.col}>
                <AppInput
                  label="Dia vencimento"
                  placeholder="10"
                  keyboardType="numeric"
                  value={dueDay}
                  onChangeText={setDueDay}
                />
              </View>
            </View>

            <Text style={styles.colorPickLabel}>Cor do cartão</Text>
            <View style={styles.colorsRow}>
              {CARD_COLORS.map((c) => {
                const active = cardColor === c.hex;
                return (
                  <Pressable
                    key={c.hex}
                    onPress={() => setCardColor(c.hex)}
                    style={[
                      styles.colorSwatch,
                      { backgroundColor: c.hex },
                      active && styles.colorSwatchActive,
                    ]}
                  />
                );
              })}
            </View>

            {cardError ? <Text style={styles.errorText}>{cardError}</Text> : null}

            <AppButton
              label="Salvar cartão"
              onPress={handleCreateCard}
              loading={isCreatingCard}
            />
          </View>
        </View>
      </Modal>

      {/* Modal: Lançar Compra no Cartão (À Vista ou Parcelada) */}
      <Modal
        visible={purchaseModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPurchaseModalOpen(false)}>
        <View style={styles.modalBackdrop}>
          <Pressable
            style={styles.modalDismiss}
            onPress={() => setPurchaseModalOpen(false)}
          />
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Nova compra — {activeCard?.name}
              </Text>
              <Pressable
                onPress={() => setPurchaseModalOpen(false)}
                style={styles.closeBtn}>
                <X size={19} color={palette.textMuted} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <AppInput
                label="Estabelecimento / Descrição"
                placeholder="Ex.: Geladeira Magazine, Supermercado"
                value={purDesc}
                onChangeText={setPurDesc}
              />

              <View style={styles.twoCols}>
                <View style={styles.col}>
                  <AppInput
                    label="Valor total (R$)"
                    placeholder="R$ 0,00"
                    keyboardType="numeric"
                    value={purAmountText}
                    onChangeText={(raw) => {
                      const p = parseCurrencyInput(raw);
                      setPurAmountNum(p.numeric);
                      setPurAmountText(p.formatted);
                    }}
                  />
                </View>

                <View style={styles.col}>
                  <AppInput
                    label="Parcelas (1x a 48x)"
                    placeholder="1"
                    keyboardType="numeric"
                    value={purInstallments}
                    onChangeText={setPurInstallments}
                  />
                </View>
              </View>

              {purAmountNum > 0 &&
              (parseInt(purInstallments, 10) || 1) > 1 ? (
                <Text style={styles.installmentPreview}>
                  Serão geradas {parseInt(purInstallments, 10)} parcelas automáticas
                  de{' '}
                  {formatCurrencyBRL(
                    purAmountNum / (parseInt(purInstallments, 10) || 1),
                  )}{' '}
                  nas próximas faturas.
                </Text>
              ) : null}

              <Text style={styles.colorPickLabel}>Categoria</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.purCatRow}>
                {EXPENSE_CATEGORIES.map((cat) => {
                  const active = purCategory === cat.id;
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => setPurCategory(cat.id)}
                      style={[
                        styles.purCatPill,
                        active && styles.purCatPillActive,
                      ]}>
                      <Text
                        style={[
                          styles.purCatText,
                          active && styles.purCatTextActive,
                        ]}>
                        {cat.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {purError ? <Text style={styles.errorText}>{purError}</Text> : null}

              <AppButton
                label="Confirmar compra no cartão"
                onPress={handleCreatePurchase}
                loading={isCreatingPurchase}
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
  cardTabsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: spacing.md,
  },
  cardTabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: palette.surface,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  cardTabPillActive: {
    borderColor: palette.emeraldBright,
    backgroundColor: palette.surfaceElevated,
  },
  cardColorDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  cardTabText: {
    color: palette.textMuted,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.medium,
  },
  cardTabTextActive: {
    color: palette.textPrimary,
    fontFamily: typography.fontFamily.bold,
  },
  visualCard: {
    borderRadius: radii.xxl,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    marginBottom: spacing.md,
    ...shadows.emeraldGlow,
  },
  visualCardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  visualCardBank: {
    color: '#FFFFFF',
    fontSize: typography.sizes.xl,
    fontFamily: typography.fontFamily.extraBold,
  },
  visualCardDates: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.regular,
    marginTop: 2,
  },
  cardTrashBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(0,0,0,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  freeLimitBlock: {
    marginBottom: 12,
  },
  freeLimitLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    letterSpacing: 0.9,
  },
  freeLimitHero: {
    color: '#FFFFFF',
    fontSize: 32,
    fontFamily: typography.fontFamily.extraBold,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  cardUsageTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(0,0,0,0.28)',
    overflow: 'hidden',
    marginBottom: spacing.md,
  },
  cardUsageFill: {
    height: '100%',
    borderRadius: 4,
  },
  fourLimitsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  limitGlassCell: {
    flex: 1,
    minWidth: '30%',
    backgroundColor: 'rgba(0, 0, 0, 0.22)',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    paddingVertical: 9,
    paddingHorizontal: 10,
  },
  recoveredHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  limitCellLabel: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 9,
    fontFamily: typography.fontFamily.bold,
    letterSpacing: 0.5,
  },
  limitCellVal: {
    color: '#FFFFFF',
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.bold,
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  recoveredVal: {
    color: '#A7F3D0',
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.extraBold,
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: spacing.lg,
  },
  actionBox: {
    flex: 1,
    backgroundColor: palette.surface,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    padding: spacing.md,
    gap: 4,
  },
  actionBoxPdf: {
    borderColor: palette.surfaceBorderStrong,
    backgroundColor: palette.surfaceElevated,
  },
  actionBoxTitle: {
    color: palette.textPrimary,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.bold,
    marginTop: 4,
  },
  actionBoxSub: {
    color: palette.textMuted,
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
  },
  invoiceSectionCard: {
    marginBottom: spacing.lg,
  },
  invoiceNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  invArrow: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: palette.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  invMonthCenter: {
    alignItems: 'center',
  },
  invMonthTitle: {
    color: palette.textPrimary,
    fontSize: typography.sizes.md,
    fontFamily: typography.fontFamily.bold,
  },
  invDueSubtitle: {
    color: palette.textMuted,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.regular,
    marginTop: 2,
  },
  invoiceTotalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: palette.surfaceElevated,
    borderRadius: radii.lg,
    padding: 14,
    marginBottom: spacing.md,
  },
  invTotalCaption: {
    color: palette.textMuted,
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
    letterSpacing: 0.7,
  },
  invTotalValue: {
    color: palette.textPrimary,
    fontSize: typography.sizes.xxl,
    fontFamily: typography.fontFamily.extraBold,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  statusPaid: {
    backgroundColor: palette.incomeBg,
  },
  statusOpen: {
    backgroundColor: palette.warningBg,
  },
  statusBadgeText: {
    fontSize: 10,
    fontFamily: typography.fontFamily.extraBold,
    letterSpacing: 0.5,
  },
  statusPaidText: {
    color: palette.emeraldLight,
  },
  statusOpenText: {
    color: palette.warning,
  },
  payInvBtn: {
    marginBottom: spacing.md,
  },
  installmentsList: {
    gap: 10,
  },
  installmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: palette.surfaceBorder,
  },
  instMid: {
    flex: 1,
  },
  instDesc: {
    color: palette.textPrimary,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.semiBold,
  },
  instBadgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 3,
  },
  instParcelTag: {
    color: palette.emeraldLight,
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
  },
  instRemainingTag: {
    color: palette.textMuted,
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
  },
  instAmount: {
    color: palette.textPrimary,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.bold,
    fontVariant: ['tabular-nums'],
  },
  emptyInvoiceHint: {
    color: palette.textMuted,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.regular,
    textAlign: 'center',
    paddingVertical: spacing.md,
  },
  upcomingCard: {
    marginBottom: spacing.lg,
  },
  upcomingTitle: {
    color: palette.textPrimary,
    fontSize: typography.sizes.md,
    fontFamily: typography.fontFamily.bold,
    marginBottom: spacing.sm,
  },
  upcomingList: {
    gap: 10,
  },
  upcomingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: palette.surfaceElevated,
    borderRadius: radii.md,
    padding: 12,
  },
  upcomingMonth: {
    color: palette.textPrimary,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.bold,
  },
  upcomingSub: {
    color: palette.textMuted,
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
    marginTop: 2,
  },
  upcomingAmount: {
    color: palette.warning,
    fontSize: typography.sizes.md,
    fontFamily: typography.fontFamily.extraBold,
    fontVariant: ['tabular-nums'],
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
  col: {
    flex: 1,
  },
  colorPickLabel: {
    color: palette.textSecondary,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.medium,
    marginBottom: 10,
  },
  colorsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: spacing.lg,
  },
  colorSwatch: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  colorSwatchActive: {
    borderColor: '#FFFFFF',
    transform: [{ scale: 1.08 }],
  },
  installmentPreview: {
    color: palette.emeraldLight,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.medium,
    marginBottom: spacing.md,
    lineHeight: 18,
  },
  purCatRow: {
    flexDirection: 'row',
    gap: 8,
    paddingBottom: spacing.lg,
  },
  purCatPill: {
    backgroundColor: palette.surfaceElevated,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  purCatPillActive: {
    backgroundColor: palette.incomeBg,
    borderColor: palette.emeraldBright,
  },
  purCatText: {
    color: palette.textMuted,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.medium,
  },
  purCatTextActive: {
    color: palette.emeraldLight,
    fontFamily: typography.fontFamily.bold,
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
