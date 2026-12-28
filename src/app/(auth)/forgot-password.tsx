import { useRouter } from 'expo-router';
import { AlertCircle, CheckCircle2, Mail } from 'lucide-react-native';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { useAuth } from '@/providers/AuthProvider';
import { palette, radii, spacing, typography } from '@/theme/tokens';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { sendPasswordReset } = useAuth();

  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleReset = async () => {
    setErrorMessage(null);
    if (!email.trim().includes('@')) {
      setErrorMessage('Informe o e-mail cadastrado na sua conta.');
      return;
    }

    setLoading(true);
    const { error } = await sendPasswordReset(email);
    setLoading(false);

    if (error) {
      setErrorMessage(error);
      return;
    }
    setSent(true);
  };

  return (
    <ScreenContainer bottomTabInset={false}>
      <ScreenHeader
        title="Recuperar senha"
        subtitle="Enviaremos um link seguro para você redefinir sua senha"
        showBack
      />

      {sent ? (
        <SurfaceCard style={styles.sentCard}>
          <CheckCircle2 size={44} color={palette.emeraldLight} />
          <Text style={styles.sentTitle}>E-mail enviado!</Text>
          <Text style={styles.sentDesc}>
            Confira a caixa de entrada e o spam de {email.trim()} para criar uma nova senha.
          </Text>
          <AppButton
            label="Voltar ao login"
            onPress={() => router.back()}
            style={styles.backBtn}
          />
        </SurfaceCard>
      ) : (
        <SurfaceCard>
          {errorMessage ? (
            <View style={styles.errorBanner}>
              <AlertCircle size={16} color="#FCA5A5" />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          <AppInput
            label="E-mail da conta"
            placeholder="voce@exemplo.com.br"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
            leftIcon={<Mail size={18} color={palette.emeraldLight} />}
          />

          <AppButton
            label="Enviar link de recuperação"
            onPress={handleReset}
            loading={loading}
          />
        </SurfaceCard>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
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
  errorText: {
    flex: 1,
    color: '#FECACA',
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.medium,
  },
  sentCard: {
    alignItems: 'center',
    padding: spacing.xxl,
  },
  sentTitle: {
    color: palette.textPrimary,
    fontSize: typography.sizes.xl,
    fontFamily: typography.fontFamily.bold,
    marginTop: spacing.md,
    marginBottom: 6,
  },
  sentDesc: {
    color: palette.textMuted,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.regular,
    textAlign: 'center',
    lineHeight: 20,
  },
  backBtn: {
    alignSelf: 'stretch',
    marginTop: spacing.xl,
  },
});
