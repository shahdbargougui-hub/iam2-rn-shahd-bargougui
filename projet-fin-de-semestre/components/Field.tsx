import { ReactNode, useState } from 'react';
import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { colors, radius, spacing, typography } from '../theme';

type Props = TextInputProps & {
  label: string;
  error?: string;
  hint?: string;
  right?: ReactNode;
};

export function Field({ label, error, hint, right, style, onFocus, onBlur, ...inputProps }: Props) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      <View
        style={[
          styles.box,
          focused ? styles.boxFocused : null,
          error ? styles.boxError : null,
          inputProps.multiline ? styles.boxMultiline : null,
        ]}
      >
        <TextInput
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          placeholderTextColor={colors.textMuted}
          style={[styles.input, style]}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          {...inputProps}
        />
        {right}
      </View>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.xs + 2,
  },
  label: {
    ...typography.label,
  },
  box: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
    boxShadow: 'inset 0px 2px 4px rgba(8, 92, 104, 0.07)',
  },
  boxFocused: {
    borderColor: colors.primary,
    backgroundColor: colors.surface,
    boxShadow: '0px 0px 0px 4px rgba(94, 226, 234, 0.28)',
  },
  boxError: {
    borderColor: colors.missed,
    boxShadow: '0px 0px 0px 4px rgba(207, 63, 51, 0.10)',
  },
  boxMultiline: {
    alignItems: 'flex-start',
  },
  input: {
    flex: 1,
    minHeight: 54,
    paddingHorizontal: spacing.md,
    fontSize: 18,
    color: colors.text,
  },
  error: {
    fontSize: 15,
    lineHeight: 20,
    color: colors.missed,
    fontWeight: '600',
  },
  hint: {
    ...typography.caption,
  },
});
