import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Crown, Lock } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import {
  PREMIUM_FEATURE_LABELS,
  type PremiumFeatureKey,
} from '@/constants/plans';
import { useAuth } from '@/providers/AuthProvider';
import { gradients, palette, radii, spacing, typography } from '@/theme/tokens';

interface PremiumFeatureGateProps {
  feature: PremiumFeatureKey;
  children: React.ReactNode;
  compact?: boolean;
}

export function PremiumFeatureGate({
  feature,
  children,
  compact = false,
}: PremiumFeatureGateProps) {
  const router = useRouter();
  const { hasPremiumAccess } = useAuth();

  if (hasPremiumAccess) {
    return <>{children}</>;
  }

  const info = PREMIUM_FEATURE_LABELS[feature];

  if (compact) {
    return (
      <Pressable
        onPress={() => router.push('/plans')}
        style={({ pressed }) => [styles.compactCard, pressed && styles.pressed]}>
        <View style={styles.lockBadge}>
          <Lock size={16} color="#FDE68A" />
        </View>
        <View style={styles.compactTexts}>
          <View style={styles.titleRow}>
            <Text style={styles.compactTitle}>{info.title}</Text>
            <View style={styles.proPill}>
              <Crown size={11} color="#FDE68A" />
              <Text style={styles.proPillText}>PREMIUM</Text>
            </View>
          </View>
          <Text style={styles.compactDesc}>{info.description}</Text>
        </View>
      </Pressable>
    );
  }

  return (
    <LinearGradient
      colors={gradients.premiumCard}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.fullCard}>
      <View style={styles.headerBadge}>
        <Crown size={15} color="#FDE68A" />
        <Text style={styles.headerBadgeText}>RECURSO DO PLANO PREMIUM</Text>
      </View>

      <Text style={styles.fullTitle}>{info.title}</Text>
      <Text style={styles.fullDesc}>
        Seu período grátis de 3 dias terminou. Desbloqueie {info.title.toLowerCase()} e todas as
        automações com IA assinando o Plano Premium.
      </Text>

      <AppButton
        label="Ver Plano Premium"
        onPress={() => router.push('/plans')}
        style={styles.cta}
      />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  compactCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: palette.surface,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.30)',
    padding: spacing.lg,
  },
  lockBadge: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: 'rgba(253, 230, 138, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.32)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactTexts: {
    flex: 1,
    gap: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  compactTitle: {
    color: palette.textPrimary,
    fontSize: typography.sizes.md,
    fontFamily: typography.fontFamily.bold,
  },
  proPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(253, 230, 138, 0.16)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  proPillText: {
    color: '#FDE68A',
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
    letterSpacing: 0.6,
  },
  compactDesc: {
    color: palette.textMuted,
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.regular,
    lineHeight: 17,
  },
  fullCard: {
    borderRadius: radii.xxl,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.35)',
  },
  headerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: 'rgba(253, 230, 138, 0.16)',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radii.pill,
    marginBottom: spacing.md,
  },
  headerBadgeText: {
    color: '#FDE68A',
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    letterSpacing: 0.7,
  },
  fullTitle: {
    color: palette.textPrimary,
    fontSize: typography.sizes.xl,
    fontFamily: typography.fontFamily.extraBold,
    marginBottom: 8,
  },
  fullDesc: {
    color: '#D1FAE5',
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.regular,
    lineHeight: 20,
  },
  cta: {
    marginTop: spacing.xl,
  },
  pressed: {
    opacity: 0.84,
  },
});
