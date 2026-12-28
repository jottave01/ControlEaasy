import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { palette, spacing } from '@/theme/tokens';

interface ScreenContainerProps {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
  bottomTabInset?: boolean;
  contentContainerStyle?: StyleProp<ViewStyle>;
}

export function ScreenContainer({
  children,
  scroll = true,
  padded = true,
  bottomTabInset = true,
  contentContainerStyle,
}: ScreenContainerProps) {
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(insets.top, Platform.OS === 'web' ? 18 : 10) + 6;
  const bottomPadding = bottomTabInset
    ? Math.max(insets.bottom, 12) + 96
    : Math.max(insets.bottom, 20);

  const innerStyle: StyleProp<ViewStyle> = [
    styles.responsiveColumn,
    padded && styles.padded,
    { paddingTop: topPadding, paddingBottom: bottomPadding },
    contentContainerStyle,
  ];

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {scroll ? (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={innerStyle}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.flexFill, innerStyle]}>{children}</View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.bgPrimary,
  },
  scroll: {
    flex: 1,
  },
  flexFill: {
    flex: 1,
  },
  responsiveColumn: {
    width: '100%',
    maxWidth: 540,
    alignSelf: 'center',
  },
  padded: {
    paddingHorizontal: spacing.lg,
  },
});
