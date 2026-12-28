import { useRouter } from 'expo-router';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Sparkles,
  User as UserIcon,
} from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { GoogleIcon } from '@/components/ui/GoogleIcon';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { useAuth } from '@/providers/AuthProvider';
import { palette, radii, spacing, typography } from '@/theme/tokens';

export default function RegisterScreen() {
  const router = useRouter();
  const { signUpWithEmail, signInWithGoogle } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);

  const handleRegister = async () => {
    setErrorMessage(null);

    if (fullName.trim().length < 2) {
      setErrorMessage('Informe seu nome para personalizar sua conta.');
      return;
    }
    if (!email.trim().includes('@')) {
      setErrorMessage('Informe um endereço de e-mail válido.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('Crie uma senha com pelo menos 6 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('As senhas digitadas não conferem.');
      return;
    }

    setLoading(true);
    const { error, needsEmailConfirmation } = await signUpWithEmail(fullName, email, password);
    setLoading(false);

    if (error) {
      setErrorMessage(error);
      return;
    }

    if (needsEmailConfirmation) {
      setConfirmationSent(true);
    }
  };

  const handleGoogle = async () => {
    setErrorMessage(null);
    setLoadingGoogle(true);
    const { error } = await signInWithGoogle();
    setLoadingGoogle(false);
    if (error) setErrorMessage(error);
  };

  return (
    <ScreenContainer bottomTabInset={false}>
      <ScreenHeader
        title="Criar sua conta"
        subtitle="Comece com 3 dias grátis com todos os recursos Premium liberados"
        showBack
      />

      {confirmationSent ? (
        <SurfaceCard style={styles.confirmCard}>
          <CheckCircle2 size={46} color={palette.emeraldLight} />
          <Text style={styles.confirmTitle}>Verifique seu e-mail</Text>
          <Text style={styles.confirmDesc}>
            Enviamos um link de confirmação para <Text style={styles.bold}>{email.trim()}</Text>.
            Assim que confirmar, seus 3 dias grátis com tudo liberado já estarão ativos!
          </Text>
          <AppButton
            label="Ir para o Login"
            onPress={() => router.replace('/(auth)/login')}
            style={styles.confirmBtn}
          />
        </SurfaceCard>
      ) : (
        <>
          <View style={styles.benefitCard}>
            <Sparkles size={18} color={palette.emeraldLight} />
            <Text style={styles.benefitText}>
              <Text style={styles.bold}>Plano Grátis (3 dias tudo incluso): </Text>
              experimente IA por voz, importação de fatura em PDF, previsão de fim de mês e modo
              casal sem cartão de crédito.
            </Text>
          </View>

          <SurfaceCard style={styles.formCard}>
            {errorMessage ? (
              <View style={styles.errorBanner}>
                <AlertCircle size={16} color="#FCA5A5" />
                <Text style={styles.errorBannerText}>{errorMessage}</Text>
              </View>
            ) : null}

            <AppInput
              label="Seu nome"
              placeholder="Ex.: Gabriel Silva"
              autoCapitalize="words"
              value={fullName}
              onChangeText={setFullName}
              leftIcon={<UserIcon size={18} color={palette.emeraldLight} />}
            />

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
              placeholder="Mínimo de 6 caracteres"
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

            <AppInput
              label="Confirmar senha"
              placeholder="Repita a senha criada"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              leftIcon={<Lock size={18} color={palette.emeraldLight} />}
            />

            <AppButton
              label="Criar conta e iniciar 3 dias grátis"
              onPress={handleRegister}
              loading={loading}
              disabled={loadingGoogle}
              style={styles.submitBtn}
            />

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>ou</Text>
              <View style={styles.dividerLine} />
            </View>

            <AppButton
              label="Cadastrar com Google"
              variant="secondary"
              onPress={handleGoogle}
              loading={loadingGoogle}
              disabled={loading}
              leftIcon={<GoogleIcon size={18} />}
            />
          </SurfaceCard>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Já possui uma conta?</Text>
            <Pressable onPress={() => router.back()} hitSlop={8}>
              <Text style={styles.footerLink}>Fazer login</Text>
            </Pressable>
          </View>
        </>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  benefitCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: palette.incomeBg,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: palette.surfaceBorderStrong,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  benefitText: {
    flex: 1,
    color: palette.textSecondary,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.regular,
    lineHeight: 18,
  },
  bold: {
    fontFamily: typography.fontFamily.bold,
    color: palette.textPrimary,
  },
  formCard: {
    padding: spacing.xl,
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
  },
  submitBtn: {
    marginTop: spacing.xs,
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
  confirmCard: {
    alignItems: 'center',
    padding: spacing.xxl,
  },
  confirmTitle: {
    color: palette.textPrimary,
    fontSize: typography.sizes.xl,
    fontFamily: typography.fontFamily.bold,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  confirmDesc: {
    color: palette.textMuted,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.regular,
    textAlign: 'center',
    lineHeight: 21,
  },
  confirmBtn: {
    alignSelf: 'stretch',
    marginTop: spacing.xl,
  },
});
