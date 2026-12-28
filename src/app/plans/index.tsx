import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import * as WebBrowser from 'expo-web-browser';
import {
  Check,
  Copy,
  CreditCard,
  Crown,
  Smartphone,
  Sparkles,
  Zap,
} from 'lucide-react-native';
import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { PLANS } from '@/constants/plans';
import { useAuth } from '@/providers/AuthProvider';
import {
  startMercadoPagoSubscriptionCheckout,
  type MercadoPagoCheckoutMethod,
} from '@/services/mercadoPagoService';
import { gradients, palette, radii, spacing, typography } from '@/theme/tokens';
import { pinControlEasyAndroidWidget } from '@/widgets/widgetSync';

export default function PlansScreen() {
  const {
    trialLabel,
    hasPremiumAccess,
    household,
    profile,
    user,
    isConfigured,
  } = useAuth();

  const [paymentMethod, setPaymentMethod] =
    useState<MercadoPagoCheckoutMethod>('pix');
  const [loadingCheckout, setLoadingCheckout] = useState(false);
  const [pixCopyCode, setPixCopyCode] = useState<string | null>(null);
  const [copiedPix, setCopiedPix] = useState(false);
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);
  const [widgetNotice, setWidgetNotice] = useState<string | null>(null);

  const handleSubscribe = async () => {
    setCheckoutNotice(null);
    setPixCopyCode(null);
    setLoadingCheckout(true);

    try {
      const result = await startMercadoPagoSubscriptionCheckout({
        householdId: household?.id ?? 'preview-household',
        payerEmail: profile?.email ?? user?.email ?? 'cliente@controleasy.app',
        paymentMethod,
        isSupabaseConfigured: isConfigured,
      });

      if (result.method === 'pix' && result.pixCopyPaste) {
        setPixCopyCode(result.pixCopyPaste);
      } else if (result.checkoutUrl) {
        await WebBrowser.openBrowserAsync(result.checkoutUrl);
      }
    } catch (err) {
      setCheckoutNotice(
        err instanceof Error
          ? err.message
          : 'Não foi possível iniciar o checkout no momento.',
      );
    } finally {
      setLoadingCheckout(false);
    }
  };

  const handleCopyPix = async () => {
    if (!pixCopyCode) return;
    await Clipboard.setStringAsync(pixCopyCode);
    setCopiedPix(true);
    setTimeout(() => setCopiedPix(false), 2000);
  };

  const handlePinAndroidWidget = async () => {
    if (Platform.OS !== 'android') {
      setWidgetNotice(
        'O Widget de Tela Inicial é exclusivo para aparelhos Android (ao gerar o APK / build nativa do ControlEasy).',
      );
      return;
    }
    const ok = await pinControlEasyAndroidWidget();
    setWidgetNotice(
      ok
        ? 'Solicitação enviada! Confirme na janela do Android para fixar o widget.'
        : 'Para fixar manualmente, pressione e segure a tela inicial do Android -> Widgets -> ControlEasy.',
    );
  };

  return (
    <ScreenContainer bottomTabInset={false}>
      <ScreenHeader
        title="Planos ControlEasy"
        subtitle="Dois planos simples com 3 dias de teste grátis tudo incluso"
        showBack
      />

      <View style={styles.statusBanner}>
        <Sparkles size={18} color={palette.emeraldLight} />
        <Text style={styles.statusText}>Status da sua conta: {trialLabel}</Text>
      </View>

      {/* 1. Plano Grátis (3 dias tudo incluso) */}
      <SurfaceCard style={styles.planCard}>
        <View style={styles.badgeRow}>
          <Text style={styles.planTitle}>{PLANS.free.name}</Text>
          <View style={styles.freeBadge}>
            <Text style={styles.freeBadgeText}>{PLANS.free.badge}</Text>
          </View>
        </View>
        <Text style={styles.priceText}>{PLANS.free.priceLabel}</Text>
        <Text style={styles.planDesc}>{PLANS.free.description}</Text>

        <View style={styles.featureList}>
          {PLANS.free.highlights.map((item) => (
            <View key={item} style={styles.featureRow}>
              <Check size={16} color={palette.emeraldLight} />
              <Text style={styles.featureText}>{item}</Text>
            </View>
          ))}
        </View>
      </SurfaceCard>

      {/* 2. Plano Premium + Estrutura Mercado Pago (Pix e Cartão Recorrente) */}
      <LinearGradient
        colors={gradients.premiumCard}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.premiumCard}>
        <View style={styles.badgeRow}>
          <View style={styles.premiumTitleRow}>
            <Crown size={20} color="#FDE68A" />
            <Text style={styles.planTitle}>{PLANS.premium.name}</Text>
          </View>
          <View style={styles.premiumBadge}>
            <Text style={styles.premiumBadgeText}>{PLANS.premium.badge}</Text>
          </View>
        </View>

        <Text style={styles.priceText}>{PLANS.premium.priceLabel}</Text>
        <Text style={styles.premiumDesc}>{PLANS.premium.description}</Text>

        <View style={styles.featureList}>
          {PLANS.premium.highlights.map((item) => (
            <View key={item} style={styles.featureRow}>
              <Check size={16} color="#6EE7B7" />
              <Text style={styles.premiumFeatureText}>{item}</Text>
            </View>
          ))}
        </View>

        {/* Escolha de Pagamento Mercado Pago: Pix ou Cartão Recorrente */}
        <Text style={styles.mpSectionLabel}>
          FORMA DE PAGAMENTO (MERCADO PAGO)
        </Text>
        <View style={styles.mpMethodsRow}>
          <Pressable
            onPress={() => setPaymentMethod('pix')}
            style={[
              styles.mpMethodBox,
              paymentMethod === 'pix' && styles.mpMethodBoxActive,
            ]}>
            <Zap
              size={17}
              color={paymentMethod === 'pix' ? '#6EE7B7' : '#D1FAE5'}
            />
            <Text style={styles.mpMethodTitle}>Pix</Text>
            <Text style={styles.mpMethodSub}>Liberação imediata</Text>
          </Pressable>

          <Pressable
            onPress={() => setPaymentMethod('credit_card')}
            style={[
              styles.mpMethodBox,
              paymentMethod === 'credit_card' && styles.mpMethodBoxActive,
            ]}>
            <CreditCard
              size={17}
              color={paymentMethod === 'credit_card' ? '#6EE7B7' : '#D1FAE5'}
            />
            <Text style={styles.mpMethodTitle}>Cartão recorrente</Text>
            <Text style={styles.mpMethodSub}>Renovação mensal</Text>
          </Pressable>
        </View>

        {pixCopyCode ? (
          <View style={styles.pixResultBox}>
            <Text style={styles.pixResultTitle}>
              Pix Copia e Cola gerado pelo Mercado Pago:
            </Text>
            <Text style={styles.pixCodeMono} numberOfLines={2}>
              {pixCopyCode}
            </Text>
            <AppButton
              label={copiedPix ? 'Código Pix copiado!' : 'Copiar código Pix'}
              onPress={handleCopyPix}
              leftIcon={<Copy size={16} color="#03221A" />}
            />
          </View>
        ) : null}

        {checkoutNotice ? (
          <View style={styles.noticeBox}>
            <Text style={styles.noticeText}>{checkoutNotice}</Text>
          </View>
        ) : null}

        <AppButton
          label={
            paymentMethod === 'pix'
              ? 'Gerar Pix do Plano Premium'
              : 'Assinar no Cartão Recorrente'
          }
          onPress={handleSubscribe}
          loading={loadingCheckout}
          style={styles.ctaButton}
        />
      </LinearGradient>

      {/* Widget de Tela Inicial (Android) */}
      <SurfaceCard style={styles.widgetSectionCard}>
        <View style={styles.widgetHeaderRow}>
          <Smartphone size={19} color={palette.emeraldLight} />
          <Text style={styles.widgetTitle}>
            Widget de Tela Inicial (Android)
          </Text>
        </View>
        <Text style={styles.planDesc}>
          Tenha o mesmo cartão de saldo em degradê verde-esmeralda com Entradas e Saídas direto na
          tela inicial do seu Android, atualizando automaticamente a cada 30 minutos (menor
          intervalo permitido pelo sistema) e sempre que você lançar no app.
        </Text>

        {widgetNotice ? (
          <Text style={styles.widgetHintText}>{widgetNotice}</Text>
        ) : null}

        <AppButton
          label="Adicionar Widget na Tela Inicial"
          variant="secondary"
          onPress={handlePinAndroidWidget}
          disabled={!hasPremiumAccess}
        />
      </SurfaceCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: palette.incomeBg,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: palette.surfaceBorderStrong,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  statusText: {
    color: palette.emeraldLight,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.bold,
  },
  planCard: {
    marginBottom: spacing.lg,
  },
  premiumCard: {
    borderRadius: radii.xl,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: 'rgba(110, 231, 183, 0.38)',
    marginBottom: spacing.lg,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  premiumTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  planTitle: {
    color: palette.textPrimary,
    fontSize: typography.sizes.xl,
    fontFamily: typography.fontFamily.bold,
  },
  freeBadge: {
    backgroundColor: palette.incomeBg,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  freeBadgeText: {
    color: palette.emeraldLight,
    fontSize: 11,
    fontFamily: typography.fontFamily.semiBold,
  },
  premiumBadge: {
    backgroundColor: 'rgba(253, 230, 138, 0.18)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  premiumBadgeText: {
    color: '#FDE68A',
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
  },
  priceText: {
    color: palette.textPrimary,
    fontSize: typography.sizes.xxl,
    fontFamily: typography.fontFamily.extraBold,
    marginTop: spacing.sm,
    marginBottom: 6,
  },
  planDesc: {
    color: palette.textMuted,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.regular,
    lineHeight: 18,
    marginBottom: spacing.md,
  },
  premiumDesc: {
    color: '#D1FAE5',
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.regular,
    lineHeight: 18,
    marginBottom: spacing.md,
  },
  featureList: {
    gap: 10,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  featureText: {
    flex: 1,
    color: palette.textSecondary,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.regular,
  },
  premiumFeatureText: {
    flex: 1,
    color: palette.textPrimary,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.medium,
  },
  mpSectionLabel: {
    color: '#A7F3D0',
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
    letterSpacing: 0.8,
    marginTop: spacing.xl,
    marginBottom: 8,
  },
  mpMethodsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  mpMethodBox: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    padding: 12,
    gap: 3,
  },
  mpMethodBoxActive: {
    borderColor: '#6EE7B7',
    backgroundColor: 'rgba(16, 185, 129, 0.28)',
  },
  mpMethodTitle: {
    color: '#FFFFFF',
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.bold,
    marginTop: 4,
  },
  mpMethodSub: {
    color: '#D1FAE5',
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
  },
  pixResultBox: {
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    borderRadius: radii.md,
    padding: 12,
    marginTop: spacing.md,
    gap: 8,
  },
  pixResultTitle: {
    color: '#A7F3D0',
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.bold,
  },
  pixCodeMono: {
    color: '#FFFFFF',
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
  },
  noticeBox: {
    backgroundColor: 'rgba(251, 191, 36, 0.18)',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.4)',
    padding: 12,
    marginTop: spacing.md,
  },
  noticeText: {
    color: '#FEF3C7',
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.regular,
    lineHeight: 18,
  },
  ctaButton: {
    marginTop: spacing.lg,
  },
  widgetSectionCard: {
    gap: 8,
  },
  widgetHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  widgetTitle: {
    color: palette.textPrimary,
    fontSize: typography.sizes.md,
    fontFamily: typography.fontFamily.bold,
  },
  widgetHintText: {
    color: palette.emeraldLight,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.medium,
    marginBottom: 8,
    lineHeight: 18,
  },
});
