import { useRouter } from 'expo-router';
import { Crown, LogOut, Mail, ShieldCheck, User, Users } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { useAuth } from '@/providers/AuthProvider';
import { palette, radii, spacing, typography } from '@/theme/tokens';

export default function ProfileScreen() {
  const router = useRouter();
  const { profile, user, household, trialLabel, signOut } = useAuth();

  return (
    <ScreenContainer bottomTabInset={false}>
      <ScreenHeader
        title="Minha Conta"
        subtitle="Dados do perfil, segurança e assinatura"
        showBack
      />

      <SurfaceCard style={styles.profileCard}>
        <View style={styles.avatarCircle}>
          <User size={28} color={palette.emeraldLight} />
        </View>
        <Text style={styles.name}>{profile?.full_name ?? 'Usuário ControlEasy'}</Text>
        <View style={styles.emailRow}>
          <Mail size={14} color={palette.textMuted} />
          <Text style={styles.email}>{profile?.email ?? user?.email ?? '—'}</Text>
        </View>

        <View style={styles.householdBadge}>
          <ShieldCheck size={15} color={palette.emeraldLight} />
          <Text style={styles.householdText}>
            Espaço isolado: {household?.name ?? 'Meu Controle'}
          </Text>
        </View>
      </SurfaceCard>

      <View style={styles.linksGroup}>
        <Pressable
          onPress={() => router.push('/plans')}
          style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}>
          <Crown size={20} color={palette.emeraldLight} />
          <View style={styles.menuTexts}>
            <Text style={styles.menuTitle}>Plano e Assinatura</Text>
            <Text style={styles.menuSub}>{trialLabel}</Text>
          </View>
        </Pressable>

        <Pressable
          onPress={() => router.push('/family')}
          style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}>
          <Users size={20} color={palette.emeraldLight} />
          <View style={styles.menuTexts}>
            <Text style={styles.menuTitle}>Modo Casal e Família</Text>
            <Text style={styles.menuSub}>Convidar parceiro(a) para o orçamento</Text>
          </View>
        </Pressable>
      </View>

      <AppButton
        label="Sair da conta"
        variant="danger"
        onPress={signOut}
        leftIcon={<LogOut size={18} color="#FCA5A5" />}
        style={styles.logoutBtn}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  profileCard: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  avatarCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: palette.incomeBg,
    borderWidth: 1,
    borderColor: palette.surfaceBorderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  name: {
    color: palette.textPrimary,
    fontSize: typography.sizes.xl,
    fontFamily: typography.fontFamily.bold,
  },
  emailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  email: {
    color: palette.textMuted,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.regular,
  },
  householdBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: palette.surfaceElevated,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginTop: spacing.md,
  },
  householdText: {
    color: palette.textSecondary,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.medium,
  },
  linksGroup: {
    marginTop: spacing.lg,
    gap: 12,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: palette.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    padding: spacing.md,
  },
  menuTexts: {
    flex: 1,
  },
  menuTitle: {
    color: palette.textPrimary,
    fontSize: typography.sizes.md,
    fontFamily: typography.fontFamily.bold,
  },
  menuSub: {
    color: palette.textMuted,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.regular,
    marginTop: 2,
  },
  logoutBtn: {
    marginTop: spacing.xxl,
  },
  pressed: {
    opacity: 0.8,
  },
});
