import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AuthProvider, useAuth } from '@/providers/AuthProvider';
import { palette } from '@/theme/tokens';
import {
  AndroidWidgetAutoSync,
  ensureAndroidWidgetTaskRegistered,
} from '@/widgets/widgetSync';

SplashScreen.preventAutoHideAsync();
ensureAndroidWidgetTaskRegistered();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 30,
      retry: 1,
    },
  },
});

const controlEasyNavigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: palette.emeraldBright,
    background: palette.bgPrimary,
    card: palette.surface,
    text: palette.textPrimary,
    border: palette.surfaceBorder,
    notification: palette.emeraldLight,
  },
};

function RootNavigator({ fontsLoaded }: { fontsLoaded: boolean }) {
  const { isReady, isAuthenticated } = useAuth();

  useEffect(() => {
    if (fontsLoaded && isReady) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, isReady]);

  if (!fontsLoaded || !isReady) {
    return (
      <View style={styles.loadingScreen}>
        <ActivityIndicator size="large" color={palette.emeraldLight} />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: palette.bgPrimary },
      }}>
      <Stack.Protected guard={isAuthenticated}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="quick-add"
          options={{
            presentation: 'transparentModal',
            animation: 'fade',
            headerShown: false,
          }}
        />
        <Stack.Screen
          name="transaction-form"
          options={{
            presentation: 'modal',
            headerShown: false,
          }}
        />
        <Stack.Screen name="cards/index" options={{ headerShown: false }} />
        <Stack.Screen name="cards/import-pdf" options={{ headerShown: false }} />
        <Stack.Screen name="debts/index" options={{ headerShown: false }} />
        <Stack.Screen name="family/index" options={{ headerShown: false }} />
        <Stack.Screen name="plans/index" options={{ headerShown: false }} />
        <Stack.Screen name="profile/index" options={{ headerShown: false }} />
      </Stack.Protected>

      <Stack.Protected guard={!isAuthenticated}>
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      </Stack.Protected>

      <Stack.Screen name="auth/callback" options={{ headerShown: false }} />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ThemeProvider value={controlEasyNavigationTheme}>
          <StatusBar style="light" />
          <AndroidWidgetAutoSync />
          <RootNavigator fontsLoaded={fontsLoaded || Boolean(fontError)} />
        </ThemeProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

const styles = StyleSheet.create({
  loadingScreen: {
    flex: 1,
    backgroundColor: palette.bgPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
