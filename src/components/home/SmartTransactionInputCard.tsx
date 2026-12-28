import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  Mic,
  Send,
  Sparkles,
  Square,
  X,
} from 'lucide-react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { PremiumFeatureGate } from '@/components/ui/PremiumFeatureGate';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  type PaymentMethodId,
  type TransactionType,
} from '@/constants/categories';
import { useTransactionMutations } from '@/hooks/useTransactions';
import { useAuth } from '@/providers/AuthProvider';
import { palette, radii, spacing, typography } from '@/theme/tokens';
import {
  formatCurrencyBRL,
  parseCurrencyInput,
  toISODateString,
} from '@/utils/format';
import {
  interpretSmartInputWithAI,
  type ParsedSmartTransaction,
} from '@/utils/smartAiEngine';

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

export function SmartTransactionInputCard() {
  const { isConfigured } = useAuth();
  const { createTransaction, isSaving } = useTransactionMutations();

  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(audioRecorder);

  const [phrase, setPhrase] = useState('');
  const [interpreting, setInterpreting] = useState(false);
  const [webListening, setWebListening] = useState(false);
  const [hintError, setHintError] = useState<string | null>(null);

  // Estado editável da confirmação antes de lançar
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [draftType, setDraftType] = useState<TransactionType>('expense');
  const [draftAmountNum, setDraftAmountNum] = useState(0);
  const [draftAmountText, setDraftAmountText] = useState('');
  const [draftDesc, setDraftDesc] = useState('');
  const [draftCategory, setDraftCategory] = useState('Combustível');
  const [draftMethod, setDraftMethod] = useState<PaymentMethodId>('pix');
  const [draftNote, setDraftNote] = useState('');

  const openEditableConfirmation = (parsed: ParsedSmartTransaction) => {
    setDraftType(parsed.type);
    setDraftAmountNum(parsed.amount);
    setDraftAmountText(formatCurrencyBRL(parsed.amount));
    setDraftDesc(parsed.description);
    setDraftCategory(parsed.category);
    setDraftMethod(parsed.payment_method);
    setDraftNote(parsed.confidenceNote);
    setConfirmOpen(true);
  };

  const handleInterpretText = async (overrideText?: string) => {
    const targetText = (overrideText ?? phrase).trim();
    if (!targetText) return;
    setHintError(null);
    setInterpreting(true);

    try {
      const parsed = await interpretSmartInputWithAI({
        text: targetText,
        isSupabaseConfigured: isConfigured,
      });

      if (!parsed) {
        setHintError(
          'Inclua um valor na frase (ex.: “gastei 80 de combustível” ou “recebi 500 do freela”).',
        );
        return;
      }

      openEditableConfirmation(parsed);
    } finally {
      setInterpreting(false);
    }
  };

  const handleVoicePress = async () => {
    setHintError(null);

    // Web Speech API em português brasileiro (reconhecimento instantâneo em navegadores)
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const SpeechRec =
        (window as unknown as Record<string, unknown>).SpeechRecognition ??
        (window as unknown as Record<string, unknown>).webkitSpeechRecognition;

      if (typeof SpeechRec === 'function') {
        if (webListening) return;
        const recognition = new (SpeechRec as new () => {
          lang: string;
          interimResults: boolean;
          onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
          onerror: (() => void) | null;
          onend: (() => void) | null;
          start: () => void;
        })();
        recognition.lang = 'pt-BR';
        recognition.interimResults = false;
        setWebListening(true);
        recognition.onresult = (event) => {
          const transcript = event.results?.[0]?.[0]?.transcript ?? '';
          if (transcript) {
            setPhrase(transcript);
            handleInterpretText(transcript);
          }
        };
        recognition.onerror = () => {
          setWebListening(false);
          setHintError('Não foi possível capturar o microfone no navegador.');
        };
        recognition.onend = () => setWebListening(false);
        recognition.start();
        return;
      }
    }

    // Gravação nativa de áudio via expo-audio (Android / iOS)
    if (recorderState.isRecording) {
      setInterpreting(true);
      try {
        await audioRecorder.stop();
        const uri = audioRecorder.uri;
        if (uri && isConfigured) {
          const res = await fetch(uri);
          const buffer = await res.arrayBuffer();
          const base64 = arrayBufferToBase64(buffer);
          const parsed = await interpretSmartInputWithAI({
            audioBase64: base64,
            audioMimeType: 'audio/m4a',
            isSupabaseConfigured: isConfigured,
          });
          if (parsed) {
            openEditableConfirmation(parsed);
            return;
          }
        }
        setHintError(
          'Áudio gravado! Ative a Edge Function ai-assistant com sua GEMINI_API_KEY ou use o ditado do teclado para converter voz em texto.',
        );
      } finally {
        setInterpreting(false);
      }
      return;
    }

    const perm = await AudioModule.requestRecordingPermissionsAsync();
    if (!perm.granted) {
      setHintError('Permita o acesso ao microfone para lançar por voz.');
      return;
    }

    await setAudioModeAsync({
      playsInSilentMode: true,
      allowsRecording: true,
    });
    await audioRecorder.prepareToRecordAsync();
    audioRecorder.record();
  };

  const handleConfirmLaunch = async () => {
    if (draftAmountNum <= 0) return;
    await createTransaction({
      type: draftType,
      amount: draftAmountNum,
      category: draftCategory,
      description: draftDesc.trim() || draftCategory,
      payment_method: draftMethod,
      transaction_date: toISODateString(new Date()),
      source: 'smart_input',
    });
    setPhrase('');
    setConfirmOpen(false);
  };

  const activeCategories =
    draftType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const isRecordingNow = recorderState.isRecording || webListening;

  return (
    <PremiumFeatureGate feature="smart_input" compact>
      <SurfaceCard style={styles.card}>
        <View style={styles.labelRow}>
          <Sparkles size={15} color={palette.emeraldLight} />
          <Text style={styles.cardTitle}>Lançamento inteligente por texto ou voz</Text>
        </View>

        <View style={styles.inputRow}>
          <TextInput
            value={phrase}
            onChangeText={setPhrase}
            onSubmitEditing={() => handleInterpretText()}
            returnKeyType="send"
            placeholder="Ex.: gastei 80 de combustível no pix"
            placeholderTextColor={palette.textSubtle}
            selectionColor={palette.emeraldLight}
            style={styles.textInput}
          />

          <Pressable
            onPress={handleVoicePress}
            accessibilityRole="button"
            accessibilityLabel={
              isRecordingNow ? 'Parar gravação de voz' : 'Falar lançamento por voz'
            }
            style={[
              styles.voiceBtn,
              isRecordingNow && styles.voiceBtnRecording,
            ]}>
            {isRecordingNow ? (
              <Square size={16} color="#FECACA" fill="#FECACA" />
            ) : (
              <Mic size={18} color={palette.emeraldLight} />
            )}
          </Pressable>

          <Pressable
            onPress={() => handleInterpretText()}
            disabled={interpreting || !phrase.trim()}
            accessibilityRole="button"
            accessibilityLabel="Interpretar lançamento com IA"
            style={[
              styles.sendBtn,
              (!phrase.trim() || interpreting) && styles.sendBtnDisabled,
            ]}>
            {interpreting ? (
              <ActivityIndicator size="small" color="#03221A" />
            ) : (
              <Send size={17} color="#03221A" strokeWidth={2.5} />
            )}
          </Pressable>
        </View>

        {isRecordingNow ? (
          <Text style={styles.recordingPulse}>
            Ouvindo... Fale algo como “recebi 500 do freela” e toque em parar.
          </Text>
        ) : null}

        {hintError ? <Text style={styles.errorHint}>{hintError}</Text> : null}

        {/* Modal de Confirmação Editável da IA */}
        <Modal
          visible={confirmOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setConfirmOpen(false)}>
          <View style={styles.modalBackdrop}>
            <Pressable
              style={styles.modalDismiss}
              onPress={() => setConfirmOpen(false)}
            />
            <View style={styles.modalSheet}>
              <View style={styles.modalHeader}>
                <View>
                  <Text style={styles.modalTitle}>Confirmar lançamento IA</Text>
                  <Text style={styles.modalSubtitle}>{draftNote}</Text>
                </View>
                <Pressable
                  onPress={() => setConfirmOpen(false)}
                  style={styles.closeBtn}>
                  <X size={19} color={palette.textMuted} />
                </Pressable>
              </View>

              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={styles.typeRow}>
                  <Pressable
                    onPress={() => {
                      setDraftType('expense');
                      setDraftCategory(EXPENSE_CATEGORIES[0].id);
                    }}
                    style={[
                      styles.typeBtn,
                      draftType === 'expense' && styles.typeBtnExpense,
                    ]}>
                    <ArrowDownRight size={16} color="#FECDD3" />
                    <Text style={styles.typeBtnText}>Saída</Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      setDraftType('income');
                      setDraftCategory(INCOME_CATEGORIES[0].id);
                    }}
                    style={[
                      styles.typeBtn,
                      draftType === 'income' && styles.typeBtnIncome,
                    ]}>
                    <ArrowUpRight size={16} color="#A7F3D0" />
                    <Text style={styles.typeBtnText}>Entrada</Text>
                  </Pressable>
                </View>

                <AppInput
                  label="Valor interpretado (R$)"
                  keyboardType="numeric"
                  value={draftAmountText}
                  onChangeText={(raw) => {
                    const p = parseCurrencyInput(raw);
                    setDraftAmountNum(p.numeric);
                    setDraftAmountText(p.formatted);
                  }}
                />

                <AppInput
                  label="Descrição"
                  value={draftDesc}
                  onChangeText={setDraftDesc}
                />

                <Text style={styles.smallLabel}>Categoria</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.pillsRow}>
                  {activeCategories.map((c) => {
                    const active = draftCategory === c.id;
                    return (
                      <Pressable
                        key={c.id}
                        onPress={() => setDraftCategory(c.id)}
                        style={[styles.pill, active && styles.pillActive]}>
                        <Text
                          style={[
                            styles.pillText,
                            active && styles.pillTextActive,
                          ]}>
                          {c.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                <Text style={styles.smallLabel}>Forma de pagamento</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.pillsRow}>
                  {PAYMENT_METHODS.map((pm) => {
                    const active = draftMethod === pm.id;
                    return (
                      <Pressable
                        key={pm.id}
                        onPress={() => setDraftMethod(pm.id)}
                        style={[styles.pill, active && styles.pillActive]}>
                        <Text
                          style={[
                            styles.pillText,
                            active && styles.pillTextActive,
                          ]}>
                          {pm.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                <AppButton
                  label="Confirmar e lançar agora"
                  onPress={handleConfirmLaunch}
                  loading={isSaving}
                  leftIcon={<Check size={18} color="#03221A" strokeWidth={2.6} />}
                  style={styles.confirmBtn}
                />
              </ScrollView>
            </View>
          </View>
        </Modal>
      </SurfaceCard>
    </PremiumFeatureGate>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing.md,
    gap: 10,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  cardTitle: {
    color: palette.textSecondary,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.bold,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  textInput: {
    flex: 1,
    height: 46,
    backgroundColor: palette.surfaceElevated,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    paddingHorizontal: 14,
    color: palette.textPrimary,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.regular,
  },
  voiceBtn: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: palette.surfaceElevated,
    borderWidth: 1,
    borderColor: palette.surfaceBorderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceBtnRecording: {
    backgroundColor: palette.dangerBg,
    borderColor: palette.danger,
  },
  sendBtn: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: palette.emeraldLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.45,
  },
  recordingPulse: {
    color: '#FCA5A5',
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.semiBold,
  },
  errorHint: {
    color: '#FDE68A',
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
    lineHeight: 16,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 10, 8, 0.8)',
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
  modalSubtitle: {
    color: palette.emeraldLight,
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
    marginTop: 2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: palette.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: spacing.md,
  },
  typeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: radii.md,
    backgroundColor: palette.surfaceElevated,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
  },
  typeBtnExpense: {
    backgroundColor: palette.expenseBg,
    borderColor: palette.expense,
  },
  typeBtnIncome: {
    backgroundColor: palette.incomeBg,
    borderColor: palette.income,
  },
  typeBtnText: {
    color: palette.textPrimary,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.bold,
  },
  smallLabel: {
    color: palette.textSecondary,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.semiBold,
    marginBottom: 8,
  },
  pillsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: spacing.md,
  },
  pill: {
    backgroundColor: palette.surfaceElevated,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  pillActive: {
    backgroundColor: palette.incomeBg,
    borderColor: palette.emeraldBright,
  },
  pillText: {
    color: palette.textMuted,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.medium,
  },
  pillTextActive: {
    color: palette.emeraldLight,
    fontFamily: typography.fontFamily.bold,
  },
  confirmBtn: {
    marginTop: spacing.sm,
  },
});
