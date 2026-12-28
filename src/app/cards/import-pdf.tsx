import * as DocumentPicker from 'expo-document-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  FileText,
  FileUp,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { MonthSelector } from '@/components/ui/MonthSelector';
import { PremiumFeatureGate } from '@/components/ui/PremiumFeatureGate';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { EXPENSE_CATEGORIES } from '@/constants/categories';
import { useCardMutations, useCreditCardsOverview } from '@/hooks/useCards';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import { useAppStore } from '@/stores/useAppStore';
import { palette, radii, spacing, typography } from '@/theme/tokens';
import {
  formatCurrencyBRL,
  formatMonthYearTitlePTBR,
  parseCurrencyInput,
  toISODateString,
} from '@/utils/format';
import {
  buildPurchaseDedupFingerprint,
  extractInvoiceFromPdfOrText,
  type ExtractedInvoiceItem,
} from '@/utils/invoicePdfExtractor';

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chars =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let result = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b1 = bytes[i];
    const b2 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b3 = i + 2 < bytes.length ? bytes[i + 2] : 0;

    const triplet = (b1 << 16) | (b2 << 8) | b3;
    result += chars[(triplet >> 18) & 0x3f];
    result += chars[(triplet >> 12) & 0x3f];
    result += i + 1 < bytes.length ? chars[(triplet >> 6) & 0x3f] : '=';
    result += i + 2 < bytes.length ? chars[triplet & 0x3f] : '=';
  }
  return result;
}

export default function ImportPdfInvoiceScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ cardId?: string }>();
  const { household, user, isConfigured } = useAuth();

  const refYear = useAppStore((s) => s.selectedYear);
  const refMonth = useAppStore((s) => s.selectedMonth);

  const { cards, purchases } = useCreditCardsOverview();
  const { confirmPdfImport, isImportingPdf } = useCardMutations();

  const [chosenCardId, setChosenCardId] = useState<string | null>(
    params.cardId ?? null,
  );
  const [fileName, setFileName] = useState<string | null>(null);
  const [pastedText, setPastedText] = useState<string>('');
  const [showTextFallback, setShowTextFallback] = useState<boolean>(false);
  const [extracting, setExtracting] = useState<boolean>(false);
  const [items, setItems] = useState<ExtractedInvoiceItem[]>([]);
  const [invoiceTotalNum, setInvoiceTotalNum] = useState<number>(0);
  const [invoiceTotalText, setInvoiceTotalText] = useState<string>('');
  const [usedAI, setUsedAI] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const activeCard = useMemo(() => {
    if (cards.length === 0) return null;
    return cards.find((c) => c.id === chosenCardId) ?? cards[0];
  }, [cards, chosenCardId]);

  const activeCardId = activeCard?.id ?? null;

  const existingFingerprints = useMemo(() => {
    const set = new Set<string>();
    for (const p of purchases) {
      if (p.card_id === activeCardId && p.dedup_fingerprint) {
        set.add(p.dedup_fingerprint);
      }
    }
    return set;
  }, [activeCardId, purchases]);

  const handlePickPdf = async () => {
    if (!activeCard) return;
    setStatusMsg(null);

    const picked = await DocumentPicker.getDocumentAsync({
      type: 'application/pdf',
      copyToCacheDirectory: true,
    });

    if (picked.canceled || !picked.assets?.[0]) {
      return;
    }

    const asset = picked.assets[0];
    setFileName(asset.name);
    setExtracting(true);

    try {
      const res = await fetch(asset.uri);
      const arrayBuffer = await res.arrayBuffer();
      const base64 = arrayBufferToBase64(arrayBuffer);

      // Envia para o bucket privado "invoices" do Supabase Storage quando configurado
      if (isConfigured && household?.id && user?.id) {
        const safeName = asset.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const storagePath = `${household.id}/${activeCard.id}/${Date.now()}_${safeName}`;
        await supabase.storage.from('invoices').upload(storagePath, arrayBuffer, {
          contentType: 'application/pdf',
          upsert: false,
        });
      }

      const extraction = await extractInvoiceFromPdfOrText({
        pdfBase64: base64,
        pastedText: pastedText.trim() || undefined,
        cardName: activeCard.name,
        refYear,
        refMonthZeroBased: refMonth,
        existingFingerprints,
        isSupabaseConfigured: isConfigured,
      });

      setItems(extraction.items);
      setUsedAI(extraction.usedCloudAI);

      if (extraction.detectedInvoiceTotal !== null) {
        setInvoiceTotalNum(extraction.detectedInvoiceTotal);
        setInvoiceTotalText(formatCurrencyBRL(extraction.detectedInvoiceTotal));
      } else {
        const sumExtracted = extraction.items.reduce(
          (acc, i) => acc + i.installmentAmount,
          0,
        );
        if (sumExtracted > 0) {
          setInvoiceTotalNum(sumExtracted);
          setInvoiceTotalText(formatCurrencyBRL(sumExtracted));
        }
      }

      if (extraction.items.length === 0) {
        setShowTextFallback(true);
        setStatusMsg(
          'Este PDF está protegido ou escaneado como imagem. Cole as linhas da fatura abaixo ou adicione os itens para revisar.',
        );
      }
    } catch (err) {
      setStatusMsg(
        err instanceof Error
          ? err.message
          : 'Não foi possível processar o arquivo PDF.',
      );
    } finally {
      setExtracting(false);
    }
  };

  const handleExtractFromPastedText = async () => {
    if (!activeCard || !pastedText.trim()) return;
    setExtracting(true);
    setStatusMsg(null);
    try {
      const extraction = await extractInvoiceFromPdfOrText({
        pastedText,
        cardName: activeCard.name,
        refYear,
        refMonthZeroBased: refMonth,
        existingFingerprints,
        isSupabaseConfigured: isConfigured,
      });
      setItems(extraction.items);
      setUsedAI(extraction.usedCloudAI);
      if (extraction.detectedInvoiceTotal !== null) {
        setInvoiceTotalNum(extraction.detectedInvoiceTotal);
        setInvoiceTotalText(formatCurrencyBRL(extraction.detectedInvoiceTotal));
      }
    } finally {
      setExtracting(false);
    }
  };

  const updateItemField = (
    tempId: string,
    updater: (prev: ExtractedInvoiceItem) => ExtractedInvoiceItem,
  ) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.tempId !== tempId) return item;
        const next = updater(item);
        const remainingAfterThis = Math.max(
          next.totalInstallments - next.currentInstallment,
          0,
        );
        const fp = buildPurchaseDedupFingerprint({
          cleanDescription: next.cleanDescription,
          installmentAmount: next.installmentAmount,
          totalInstallments: next.totalInstallments,
          purchaseDate: next.purchaseDate,
        });
        const dup = existingFingerprints.has(fp);
        return {
          ...next,
          remainingAfterThis,
          remainingIncludingThis: remainingAfterThis + 1,
          dedupFingerprint: fp,
          alreadyImported: dup,
        };
      }),
    );
  };

  const removeItem = (tempId: string) => {
    setItems((prev) => prev.filter((i) => i.tempId !== tempId));
  };

  const addBlankReviewItem = () => {
    const purchaseDate = toISODateString(new Date(refYear, refMonth, 1));
    const cleanDescription = 'Nova compra da fatura';
    const fp = buildPurchaseDedupFingerprint({
      cleanDescription,
      installmentAmount: 50,
      totalInstallments: 1,
      purchaseDate,
    });
    setItems((prev) => [
      ...prev,
      {
        tempId: `manual-rev-${Date.now()}`,
        purchaseDate,
        description: cleanDescription,
        cleanDescription,
        category: EXPENSE_CATEGORIES[0].id,
        installmentAmount: 50,
        currentInstallment: 1,
        totalInstallments: 1,
        remainingAfterThis: 0,
        remainingIncludingThis: 1,
        dedupFingerprint: fp,
        alreadyImported: false,
        selected: true,
      },
    ]);
  };

  const sumAllExtracted = useMemo(
    () => items.reduce((acc, i) => acc + i.installmentAmount, 0),
    [items],
  );

  const selectedToImport = useMemo(
    () => items.filter((i) => i.selected && !i.alreadyImported),
    [items],
  );

  const totalDifference = Math.abs(sumAllExtracted - invoiceTotalNum);
  const totalsMatch = invoiceTotalNum > 0 && totalDifference < 0.05;

  const handleConfirmImport = async () => {
    if (!activeCard || selectedToImport.length === 0) return;
    await confirmPdfImport({
      card: activeCard,
      refYear,
      refMonthZeroBased: refMonth,
      items,
      existingFingerprints,
    });
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/cards');
    }
  };

  return (
    <ScreenContainer bottomTabInset={false}>
      <ScreenHeader
        title="Importar Fatura em PDF"
        subtitle="Extração automática com detecção de parcelas 3/10 e revisão"
        showBack
      />

      <PremiumFeatureGate feature="pdf_invoice_import">
        {!activeCard ? (
          <SurfaceCard>
            <Text style={styles.emptyNotice}>
              Cadastre um cartão de crédito primeiro para importar o PDF da fatura.
            </Text>
          </SurfaceCard>
        ) : (
          <>
            {/* Seleção do Cartão e Mês da Fatura */}
            <SurfaceCard style={styles.setupCard}>
              <Text style={styles.fieldLabel}>Cartão de destino</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.cardsRow}>
                {cards.map((c) => {
                  const active = c.id === activeCard.id;
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => setChosenCardId(c.id)}
                      style={[
                        styles.cardPill,
                        active && styles.cardPillActive,
                      ]}>
                      <Text
                        style={[
                          styles.cardPillText,
                          active && styles.cardPillTextActive,
                        ]}>
                        {c.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <Text style={[styles.fieldLabel, { marginTop: spacing.md }]}>
                Mês de referência da fatura ({formatMonthYearTitlePTBR(refYear, refMonth)})
              </Text>
              <View style={styles.monthRow}>
                <MonthSelector />
              </View>

              <AppButton
                label={
                  fileName ? `Trocar PDF (${fileName})` : 'Selecionar PDF da fatura'
                }
                onPress={handlePickPdf}
                loading={extracting}
                leftIcon={<FileUp size={18} color="#03221A" />}
                style={styles.uploadBtn}
              />

              <Pressable
                onPress={() => setShowTextFallback((prev) => !prev)}
                style={styles.pasteToggle}>
                <FileText size={14} color={palette.emeraldLight} />
                <Text style={styles.pasteToggleText}>
                  {showTextFallback
                    ? 'Ocultar colagem de texto'
                    : 'Ou colar texto copiado da fatura'}
                </Text>
              </Pressable>

              {showTextFallback ? (
                <View style={styles.pasteBox}>
                  <TextInput
                    value={pastedText}
                    onChangeText={setPastedText}
                    multiline
                    placeholder={
                      'Exemplo:\n14/12 MERCADO LIVRE 3/10 R$ 150,00\n18/12 POSTO IPIRANGA R$ 120,00\nTOTAL DA FATURA R$ 270,00'
                    }
                    placeholderTextColor={palette.textSubtle}
                    style={styles.pasteInput}
                  />
                  <AppButton
                    label="Extrair compras do texto"
                    variant="secondary"
                    onPress={handleExtractFromPastedText}
                    loading={extracting}
                  />
                </View>
              ) : null}

              {statusMsg ? (
                <Text style={styles.statusInfo}>{statusMsg}</Text>
              ) : null}
            </SurfaceCard>

            {/* Tela de Revisão Antes de Confirmar */}
            {items.length > 0 ? (
              <>
                <SurfaceCard style={styles.reconcileCard}>
                  <View style={styles.reconcileHeader}>
                    <Text style={styles.reconcileTitle}>
                      Conferência do total da fatura
                    </Text>
                    {usedAI ? (
                      <View style={styles.aiPill}>
                        <Sparkles size={12} color={palette.emeraldLight} />
                        <Text style={styles.aiPillText}>Extraído com IA</Text>
                      </View>
                    ) : null}
                  </View>

                  <View style={styles.reconcileCols}>
                    <View style={styles.reconcileCol}>
                      <Text style={styles.reconcileCaption}>
                        SOMA DOS ITENS EXTRAÍDOS
                      </Text>
                      <Text style={styles.reconcileVal}>
                        {formatCurrencyBRL(sumAllExtracted)}
                      </Text>
                    </View>

                    <View style={styles.reconcileCol}>
                      <Text style={styles.reconcileCaption}>
                        TOTAL DA FATURA (PDF)
                      </Text>
                      <TextInput
                        value={invoiceTotalText}
                        onChangeText={(raw) => {
                          const p = parseCurrencyInput(raw);
                          setInvoiceTotalNum(p.numeric);
                          setInvoiceTotalText(p.formatted);
                        }}
                        placeholder="R$ 0,00"
                        placeholderTextColor={palette.textSubtle}
                        keyboardType="numeric"
                        style={styles.invoiceTotalInput}
                      />
                    </View>
                  </View>

                  {totalsMatch ? (
                    <View style={styles.matchOkBanner}>
                      <CheckCircle2 size={16} color={palette.emeraldLight} />
                      <Text style={styles.matchOkText}>
                        O total extraído confere exatamente com o total da fatura!
                      </Text>
                    </View>
                  ) : invoiceTotalNum > 0 ? (
                    <View style={styles.matchDiffBanner}>
                      <AlertTriangle size={16} color={palette.warning} />
                      <Text style={styles.matchDiffText}>
                        Diferença de {formatCurrencyBRL(totalDifference)} para o
                        total informado. Revise ou ajuste os itens abaixo.
                      </Text>
                    </View>
                  ) : null}
                </SurfaceCard>

                <View style={styles.reviewHeaderRow}>
                  <Text style={styles.reviewTitle}>
                    Itens para revisão ({items.length})
                  </Text>
                  <Pressable
                    onPress={addBlankReviewItem}
                    style={styles.addManualChip}>
                    <Plus size={14} color={palette.emeraldLight} />
                    <Text style={styles.addManualChipText}>Adicionar item</Text>
                  </Pressable>
                </View>

                <View style={styles.reviewList}>
                  {items.map((item) => (
                    <SurfaceCard
                      key={item.tempId}
                      style={[
                        styles.reviewItemCard,
                        item.alreadyImported && styles.reviewItemDuplicate,
                      ]}>
                      <View style={styles.reviewTopLine}>
                        <Pressable
                          disabled={item.alreadyImported}
                          onPress={() =>
                            updateItemField(item.tempId, (prev) => ({
                              ...prev,
                              selected: !prev.selected,
                            }))
                          }
                          style={[
                            styles.checkbox,
                            item.selected &&
                              !item.alreadyImported &&
                              styles.checkboxChecked,
                          ]}>
                          {item.selected && !item.alreadyImported ? (
                            <Check size={14} color="#03221A" strokeWidth={3} />
                          ) : null}
                        </Pressable>

                        <TextInput
                          value={item.cleanDescription}
                          onChangeText={(txt) =>
                            updateItemField(item.tempId, (prev) => ({
                              ...prev,
                              cleanDescription: txt,
                              description: txt,
                            }))
                          }
                          style={styles.descEditInput}
                        />

                        <Pressable
                          onPress={() => removeItem(item.tempId)}
                          hitSlop={8}>
                          <Trash2 size={16} color={palette.expense} />
                        </Pressable>
                      </View>

                      {item.alreadyImported ? (
                        <Text style={styles.dupNotice}>
                          Já importada anteriormente — ignorada automaticamente para não duplicar.
                        </Text>
                      ) : null}

                      <View style={styles.editControlsRow}>
                        <View style={styles.editBox}>
                          <Text style={styles.miniLabel}>Parcela R$</Text>
                          <TextInput
                            value={formatCurrencyBRL(item.installmentAmount)}
                            keyboardType="numeric"
                            onChangeText={(raw) => {
                              const p = parseCurrencyInput(raw);
                              updateItemField(item.tempId, (prev) => ({
                                ...prev,
                                installmentAmount: Math.max(p.numeric, 0.01),
                              }));
                            }}
                            style={styles.miniInput}
                          />
                        </View>

                        <View style={styles.editBoxSmall}>
                          <Text style={styles.miniLabel}>Atual</Text>
                          <TextInput
                            value={String(item.currentInstallment)}
                            keyboardType="numeric"
                            onChangeText={(raw) => {
                              const n = Math.max(
                                parseInt(raw.replace(/\D/g, ''), 10) || 1,
                                1,
                              );
                              updateItemField(item.tempId, (prev) => ({
                                ...prev,
                                currentInstallment: n,
                                totalInstallments: Math.max(
                                  prev.totalInstallments,
                                  n,
                                ),
                              }));
                            }}
                            style={styles.miniInput}
                          />
                        </View>

                        <View style={styles.editBoxSmall}>
                          <Text style={styles.miniLabel}>Total</Text>
                          <TextInput
                            value={String(item.totalInstallments)}
                            keyboardType="numeric"
                            onChangeText={(raw) => {
                              const n = Math.max(
                                parseInt(raw.replace(/\D/g, ''), 10) || 1,
                                item.currentInstallment,
                              );
                              updateItemField(item.tempId, (prev) => ({
                                ...prev,
                                totalInstallments: Math.min(n, 48),
                              }));
                            }}
                            style={styles.miniInput}
                          />
                        </View>
                      </View>

                      <View style={styles.itemFooterRow}>
                        <Text style={styles.futureInfo}>
                          {item.totalInstallments > 1
                            ? `Parcela ${item.currentInstallment}/${item.totalInstallments} • Faltam ${item.remainingAfterThis} próximas faturas`
                            : 'Compra à vista (1/1)'}
                        </Text>

                        <ScrollView
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          contentContainerStyle={styles.inlineCats}>
                          {EXPENSE_CATEGORIES.slice(0, 8).map((c) => {
                            const active = item.category === c.id;
                            return (
                              <Pressable
                                key={c.id}
                                onPress={() =>
                                  updateItemField(item.tempId, (prev) => ({
                                    ...prev,
                                    category: c.id,
                                  }))
                                }
                                style={[
                                  styles.catMiniChip,
                                  active && styles.catMiniChipActive,
                                ]}>
                                <Text
                                  style={[
                                    styles.catMiniText,
                                    active && styles.catMiniTextActive,
                                  ]}>
                                  {c.label}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </ScrollView>
                      </View>
                    </SurfaceCard>
                  ))}
                </View>

                <AppButton
                  label={`Confirmar e importar (${selectedToImport.length} ${
                    selectedToImport.length === 1 ? 'compra' : 'compras'
                  })`}
                  onPress={handleConfirmImport}
                  loading={isImportingPdf}
                  disabled={selectedToImport.length === 0}
                  style={styles.confirmBtn}
                />
              </>
            ) : null}
          </>
        )}
      </PremiumFeatureGate>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  emptyNotice: {
    color: palette.textSecondary,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.regular,
    textAlign: 'center',
  },
  setupCard: {
    marginBottom: spacing.lg,
  },
  fieldLabel: {
    color: palette.textSecondary,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.semiBold,
    marginBottom: 8,
  },
  cardsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  cardPill: {
    backgroundColor: palette.surfaceElevated,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  cardPillActive: {
    backgroundColor: palette.incomeBg,
    borderColor: palette.emeraldBright,
  },
  cardPillText: {
    color: palette.textMuted,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.medium,
  },
  cardPillTextActive: {
    color: palette.emeraldLight,
    fontFamily: typography.fontFamily.bold,
  },
  monthRow: {
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  uploadBtn: {
    marginTop: 4,
  },
  pasteToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: spacing.md,
  },
  pasteToggleText: {
    color: palette.emeraldLight,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.semiBold,
  },
  pasteBox: {
    marginTop: spacing.md,
    gap: 10,
  },
  pasteInput: {
    minHeight: 110,
    backgroundColor: palette.surfaceElevated,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    color: palette.textPrimary,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.regular,
    padding: 12,
    textAlignVertical: 'top',
  },
  statusInfo: {
    color: '#FDE68A',
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.regular,
    marginTop: spacing.sm,
    lineHeight: 18,
  },
  reconcileCard: {
    marginBottom: spacing.lg,
  },
  reconcileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  reconcileTitle: {
    color: palette.textPrimary,
    fontSize: typography.sizes.md,
    fontFamily: typography.fontFamily.bold,
  },
  aiPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: palette.incomeBg,
    borderRadius: radii.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  aiPillText: {
    color: palette.emeraldLight,
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
  },
  reconcileCols: {
    flexDirection: 'row',
    gap: 10,
  },
  reconcileCol: {
    flex: 1,
    backgroundColor: palette.surfaceElevated,
    borderRadius: radii.md,
    padding: 12,
  },
  reconcileCaption: {
    color: palette.textMuted,
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
  },
  reconcileVal: {
    color: palette.textPrimary,
    fontSize: typography.sizes.lg,
    fontFamily: typography.fontFamily.extraBold,
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  invoiceTotalInput: {
    color: palette.emeraldLight,
    fontSize: typography.sizes.lg,
    fontFamily: typography.fontFamily.extraBold,
    marginTop: 4,
    padding: 0,
    fontVariant: ['tabular-nums'],
  },
  matchOkBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: palette.incomeBg,
    borderRadius: radii.md,
    padding: 10,
    marginTop: spacing.md,
  },
  matchOkText: {
    flex: 1,
    color: palette.emeraldLight,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.semiBold,
  },
  matchDiffBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: palette.warningBg,
    borderRadius: radii.md,
    padding: 10,
    marginTop: spacing.md,
  },
  matchDiffText: {
    flex: 1,
    color: '#FDE68A',
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.medium,
  },
  reviewHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  reviewTitle: {
    color: palette.textPrimary,
    fontSize: typography.sizes.md,
    fontFamily: typography.fontFamily.bold,
  },
  addManualChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: palette.surface,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: palette.surfaceBorderStrong,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  addManualChipText: {
    color: palette.emeraldLight,
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
  },
  reviewList: {
    gap: 12,
  },
  reviewItemCard: {
    padding: spacing.md,
    gap: 10,
  },
  reviewItemDuplicate: {
    opacity: 0.65,
    borderColor: 'rgba(251, 191, 36, 0.35)',
  },
  reviewTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: palette.surfaceBorderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: palette.emeraldLight,
    borderColor: palette.emeraldLight,
  },
  descEditInput: {
    flex: 1,
    color: palette.textPrimary,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.bold,
    paddingVertical: 4,
  },
  dupNotice: {
    color: '#FDE68A',
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
  },
  editControlsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  editBox: {
    flex: 2,
    backgroundColor: palette.surfaceElevated,
    borderRadius: radii.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  editBoxSmall: {
    flex: 1,
    backgroundColor: palette.surfaceElevated,
    borderRadius: radii.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  miniLabel: {
    color: palette.textMuted,
    fontSize: 10,
    fontFamily: typography.fontFamily.medium,
  },
  miniInput: {
    color: palette.textPrimary,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.bold,
    paddingVertical: 2,
  },
  itemFooterRow: {
    gap: 6,
  },
  futureInfo: {
    color: palette.emeraldLight,
    fontSize: 11,
    fontFamily: typography.fontFamily.semiBold,
  },
  inlineCats: {
    flexDirection: 'row',
    gap: 6,
  },
  catMiniChip: {
    backgroundColor: palette.surfaceElevated,
    borderRadius: radii.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  catMiniChipActive: {
    backgroundColor: palette.incomeBg,
    borderWidth: 1,
    borderColor: palette.emeraldBright,
  },
  catMiniText: {
    color: palette.textMuted,
    fontSize: 10,
    fontFamily: typography.fontFamily.medium,
  },
  catMiniTextActive: {
    color: palette.emeraldLight,
    fontFamily: typography.fontFamily.bold,
  },
  confirmBtn: {
    marginTop: spacing.xl,
  },
});
