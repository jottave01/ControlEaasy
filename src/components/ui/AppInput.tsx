import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from 'react-native';

import { palette, radii, spacing, typography } from '@/theme/tokens';

interface AppInputProps extends TextInputProps {
  label: string;
  error?: string;
  leftIcon?: React.ReactNode;
  rightElement?: React.ReactNode;
  onRightPress?: () => void;
}

export function AppInput({
  label,
  error,
  leftIcon,
  rightElement,
  onRightPress,
  style,
  ...rest
}: AppInputProps) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      <View
        style={[
          styles.inputContainer,
          focused && styles.inputContainerFocused,
          Boolean(error) && styles.inputContainerError,
        ]}>
        {leftIcon ? <View style={styles.leftIcon}>{leftIcon}</View> : null}
        <TextInput
          placeholderTextColor={palette.textSubtle}
          selectionColor={palette.emeraldLight}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          style={[styles.input, style]}
          {...rest}
        />
        {rightElement ? (
          onRightPress ? (
            <Pressable onPress={onRightPress} hitSlop={10} style={styles.rightIcon}>
              {rightElement}
            </Pressable>
          ) : (
            <View style={styles.rightIcon}>{rightElement}</View>
          )
        ) : null}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: spacing.md,
  },
  label: {
    color: palette.textSecondary,
    fontSize: typography.sizes.sm,
    fontFamily: typography.fontFamily.medium,
    marginBottom: 8,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: palette.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: palette.surfaceBorder,
    minHeight: 54,
    paddingHorizontal: 14,
  },
  inputContainerFocused: {
    borderColor: palette.emeraldBright,
    backgroundColor: palette.surfaceElevated,
  },
  inputContainerError: {
    borderColor: palette.danger,
  },
  leftIcon: {
    marginRight: 10,
  },
  rightIcon: {
    marginLeft: 10,
  },
  input: {
    flex: 1,
    color: palette.textPrimary,
    fontSize: typography.sizes.md,
    fontFamily: typography.fontFamily.regular,
    paddingVertical: 12,
  },
  errorText: {
    color: '#FCA5A5',
    fontSize: typography.sizes.xs,
    fontFamily: typography.fontFamily.medium,
    marginTop: 6,
  },
});
