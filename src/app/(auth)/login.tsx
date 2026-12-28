import { LinearGradient } from 'expo-linear-gradient';
import { Link, useRouter } from 'expo-router';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
} from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { GoogleIcon } from '@/components/ui/GoogleIcon';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { useAuth } from '@/providers/AuthProvider';
import { gradients, palette, radii, shadows, spacing, typography } from '@/theme/tokens';

export default function LoginScreen() {
  const router = useRouter();
  const {
    isConfigured,
    signInWithEmail,
    signInWithGoogle,
    enterLocalPreview,
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loadingEmail, setLoadingEmail] = useState(false);
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleEmailLogin = async () => {
    setErrorMessage(null);
    if (!email.trim() || !password) {
      setErrorMessage('Preencha seu e-mail e sua senha para entrar.');
      return;
    }

    setLoadingEmail(true);
    const { error } = await signInWithEmail(email, password);
    setLoadingEmail(false);

    if (error) {
      setErrorMessage(error);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMessage(null);
    setLoadingGoogle(true);
    const { error } = await signInWithGoogle();
    setLoadingGoogle(false);

    if (error) {
      setErrorMessage(error);
    }
  };

  return (
    <ScreenContainer bottomTabInset={false} contentContainerStyle={styles.content}>
      {/* Cabeçalho de Marca ControlEasy */}
      <View style={styles.brandSection}>
        <LinearGradient
          colors={gradients.balanceCard}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.logoBadge}>
          <Text style={styles.logoMark}>CE</Text>
        </LinearGradient>

        <View style={styles.trialBadge}>
          <Sparkles size={13} color={palette.emeraldLight} />
          <Text style={styles.trialBadgeText}>3 dias grátis com tudo liberado</Text>
        </View>

        <Text style={styles.brandTitle}>ControlEasy</Text>
        <Text style={styles.brandSubtitle}>
          Seu controle financeiro inteligente, pessoal e em casal, com visual de banco premium.
        </Text>
      </View>

      {!isConfigured ? (
        <View style={styles.setupBanner}>
          <AlertCircle size={18} color={palette.warning} />
          <View style={styles.setupBannerTexts}>
            <Text style={styles.setupBannerTitle}>Falta colar a Publishable Key no .env</Text>
            <Text style={styles.setupBannerDesc}>
              O projeto Supabase <Text style={styles.mono}>yfskpmvbpmyheahzzwgu</Text> já está
              configurado na URL. Cole sua chave pública em{' '}
              <Text style={styles.mono}>EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY</Text> para ativar o
              banco real, ou explore a navegação abaixo.
            </Text>
            <Pressable onPress={enterLocalPreview} style={styles.previewButton}>
              <Text style={styles.previewButtonText}>Explorar interface em modo prévia →</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <SurfaceCard style={styles.formCard}>
        <Text style={styles.cardHeading}>Entrar na sua conta</Text>

        {errorMessage ? (
          <View style={styles.errorBanner}>
            <AlertCircle size={16} color="#FCA5A5" />
            <Text style={styles.errorBannerText}>{errorMessage}</Text>
          </View>
        ) : null}

        <AppInput
          label="E-mail"
          placeholder="voce@exemplo.com.br"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          value={email}
          onChangeText={setEmail}
          leftIcon={<Mail size={18} color={palette.emeraldLight} />}
        />

        <AppInput
          label="Senha"
          placeholder="Digite sua senha"
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          value={password}
          onChangeText={setPassword}
          leftIcon={<Lock size={18} color={palette.emeraldLight} />}
          rightElement={
            showPassword ? (
              <EyeOff size={18} color={palette.textMuted} />
            ) : (
              <Eye size={18} color={palette.textMuted} />
            )
          }
          onRightPress={() => setShowPassword((prev) => !prev)}
        />

        <View style={styles.forgotRow}>
          <Link href="/(auth)/forgot-password" asChild>
            <Pressable hitSlop={8}>
              <Text style={styles.forgotLink}>Esqueci minha senha</Text>
            </Pressable>
          </Link>
        </View>

        <AppButton
          label="Entrar"
          onPress={handleEmailLogin}
          loading={loadingEmail}
          disabled={loadingGoogle}
        />

        <View style={styles.dividerRow}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>ou continue com</Text>
          <View style={styles.dividerLine} />
        </View>

        <AppButton
          label="Entrar com Google"
          variant="secondary"
          onPress={handleGoogleLogin}
          loading={loadingGoogle}
          disabled={loadingEmail}
          leftIcon={<GoogleIcon size={18} />}
        />
      </SurfaceCard>

      <View style={styles.footerRow}>
        <Text style={styles.footerText}>Ainda não tem conta?</Text>
        <Pressable onPress={() => router.push('/(auth)/register')} hitSlop={8}>
          <Text style={styles.footerLink}>Criar conta grátis</Text>
        </Pressable>
      </View>

      <View style={styles.securityNote}>
        <ShieldCheck size={15} color={palette.emeraldLight} />
        <Text style={styles.securityText}>
          Dados isolados com criptografia e Row Level Security por conta.
        </Text>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    justifyContent: 'center',
    paddingVertical: spacing.xl,
  },
  brandSection: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  logoBadge: {
    width: 66,
    height: 66,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(167, 243, 208, 0.35)',
    ...shadows.emeraldGlow,
  },
  logoMark: {
    color: palette.textOnEmerald,
    fontSize: 24,
    fontFamily: typography.fontFamily.extraBold,
    letterSpacing: -0.5,
  },
  trialBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: palette.incomeBg,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: palette.surfaceBorderStrong,
    marginBottom: spacing.sm,
  },
  trialBadgeText: {
    color: palette.emeraldLight,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.semiBold,
  },
  brandTitle: {
    color: palette.textPrimary,
    fontSize: 30,
    fontFamily: typography.fontFamily.extraBold,
    letterSpacing: -0.6,
  },
  brandSubtitle: {
    color: palette.textMuted,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.regular,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
    maxWidth: 330,
  },
  setupBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: palette.warningBg,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.35)',
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  setupBannerTexts: {
    flex: 1,
  },
  setupBannerTitle: {
    color: '#FDE68A',
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.bold,
    marginBottom: 4,
  },
  setupBannerDesc: {
    color: '#FEF3C7',
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.regular,
    lineHeight: 18,
  },
  mono: {
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
  },
  previewButton: {
    marginTop: 10,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(251, 191, 36, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.pill,
  },
  previewButtonText: {
    color: '#FDE68A',
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.bold,
  },
  formCard: {
    padding: spacing.xl,
  },
  cardHeading: {
    color: palette.textPrimary,
    fontSize: typography.sizes.lg,
    fontFamily: typography.fontFamily.bold,
    marginBottom: spacing.md,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: palette.dangerBg,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    padding: 12,
    marginBottom: spacing.md,
  },
  errorBannerText: {
    flex: 1,
    color: '#FECACA',
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.medium,
    lineHeight: 17,
  },
  forgotRow: {
    alignItems: 'flex-end',
    marginTop: -4,
    marginBottom: spacing.lg,
  },
  forgotLink: {
    color: palette.emeraldLight,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.semiBold,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: spacing.lg,
    gap: 10,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: palette.surfaceBorder,
  },
  dividerText: {
    color: palette.textSubtle,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.medium,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.xl,
  },
  footerText: {
    color: palette.textMuted,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.regular,
  },
  footerLink: {
    color: palette.emeraldLight,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.bold,
  },
  securityNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: spacing.lg,
  },
  securityText: {
    color: palette.textSubtle,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.regular,
  },
});
