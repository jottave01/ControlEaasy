import { useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { palette, typography } from '@/theme/tokens';

export default function AuthCallbackScreen() {
  const router = useRouter();

  useEffect(() => {
    const timer = setTimeout(() => {
      router.replace('/');
    }, 600);
    return () => clearTimeout(timer);
  }, [router]);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={palette.emeraldLight} />
      <Text style={styles.text}>Autenticando no ControlEasy...</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: palette.bgPrimary,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  text: {
    color: palette.textSecondary,
    fontSize: typography.sizes.md,
    fontFamily: typography.fontFamily.medium,
  },
});
