import { useRouter } from 'expo-router';
import {
  ArrowDownRight,
  ArrowUpRight,
  CreditCard,
  Mic,
  X,
} from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { palette, radii, shadows, spacing, typography } from '@/theme/tokens';

export default function QuickAddModal() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const close = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  return (
    <View style={styles.backdrop}>
      <Pressable style={styles.dismissArea} onPress={close} />

      <View
        style={[
          styles.sheet,
          { paddingBottom: Math.max(insets.bottom, 20) + 12 },
        ]}>
        <View style={styles.handle} />

        <View style={styles.headerRow}>
          <View>
            <Text style={styles.title}>Novo registro</Text>
            <Text style={styles.subtitle}>Escolha o que deseja lançar agora</Text>
          </View>
          <Pressable onPress={close} hitSlop={10} style={styles.closeBtn}>
            <X size={20} color={palette.textMuted} />
          </Pressable>
        </View>

        <View style={styles.optionsList}>
          <Pressable
            onPress={() => {
              close();
              router.push({
                pathname: '/transaction-form',
                params: { initialType: 'expense' },
              });
            }}
            style={({ pressed }) => [styles.optionCard, pressed && styles.pressed]}>
            <View style={[styles.optionIcon, { backgroundColor: palette.expenseBg }]}>
              <ArrowDownRight size={22} color={palette.expense} />
            </View>
            <View style={styles.optionTexts}>
              <Text style={styles.optionTitle}>Nova Saída</Text>
              <Text style={styles.optionDesc}>
                Gasto via Pix, dinheiro, boleto, transferência ou cartão
              </Text>
            </View>
          </Pressable>

          <Pressable
            onPress={() => {
              close();
              router.push({
                pathname: '/transaction-form',
                params: { initialType: 'income' },
              });
            }}
            style={({ pressed }) => [styles.optionCard, pressed && styles.pressed]}>
            <View style={[styles.optionIcon, { backgroundColor: palette.incomeBg }]}>
              <ArrowUpRight size={22} color={palette.income} />
            </View>
            <View style={styles.optionTexts}>
              <Text style={styles.optionTitle}>Nova Entrada</Text>
              <Text style={styles.optionDesc}>
                Salário, freelance, vendas, investimentos ou reembolso
              </Text>
            </View>
          </Pressable>

          <Pressable
            onPress={() => {
              close();
              router.push('/cards');
            }}
            style={({ pressed }) => [styles.optionCard, pressed && styles.pressed]}>
            <View style={[styles.optionIcon, { backgroundColor: palette.infoBg }]}>
              <CreditCard size={22} color={palette.info} />
            </View>
            <View style={styles.optionTexts}>
              <Text style={styles.optionTitle}>Compra no Cartão de Crédito</Text>
              <Text style={styles.optionDesc}>
                À vista ou parcelada, caindo automaticamente nas próximas faturas
              </Text>
            </View>
          </Pressable>

          <Pressable
            onPress={() => {
              close();
              router.replace('/');
            }}
            style={({ pressed }) => [styles.optionCard, pressed && styles.pressed]}>
            <View style={[styles.optionIcon, { backgroundColor: palette.incomeBg }]}>
              <Mic size={22} color={palette.emeraldLight} />
            </View>
            <View style={styles.optionTexts}>
              <Text style={styles.optionTitle}>Lançamento Inteligente (Texto ou Voz)</Text>
              <Text style={styles.optionDesc}>
                Ex.: “gastei 80 de combustível” — a IA interpreta e confirma
              </Text>
            </View>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 10, 8, 0.75)',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    width: '100%',
    maxWidth: 540,
    alignSelf: 'center',
    backgroundColor: palette.surface,
    borderTopLeftRadius: radii.xxl,
    borderTopRightRadius: radii.xxl,
    borderWidth: 1,
    borderColor: palette.surfaceBorderStrong,
    paddingHorizontal: spacing.xl,
    paddingTop: 12,
    ...shadows.softCard,
  },
  handle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: palette.surfaceHighlight,
    alignSelf: 'center',
    marginBottom: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  title: {
    color: palette.textPrimary,
    fontSize: typography.sizes.xl,
    fontFamily: typography.fontFamily.bold,
  },
  subtitle: {
    color: palette.textMuted,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.regular,
    marginTop: 2,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: palette.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionsList: {
    gap: 12,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: palette.surfaceElevated,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    padding: 14,
  },
  optionIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionTexts: {
    flex: 1,
  },
  optionTitle: {
    color: palette.textPrimary,
    fontSize: typography.sizes.md,
    fontFamily: typography.fontFamily.bold,
  },
  optionDesc: {
    color: palette.textMuted,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.regular,
    marginTop: 2,
    lineHeight: 17,
  },
  pressed: {
    opacity: 0.82,
  },
});
