import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { colors, fonts, radius, stroke } from '@/theme';
import { useRevealFocused } from './Screen';
import { T } from './T';

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
}

/** Libellé + champ cerné d'ink. */
export function TextField({ label, onFocus, ...input }: TextFieldProps) {
  const revealFocused = useRevealFocused();
  return (
    <View style={{ gap: 6 }}>
      <T variant="label" nativeID={`label-${label}`}>
        {label}
      </T>
      <TextInput
        accessibilityLabel={label}
        aria-labelledby={`label-${label}`}
        placeholderTextColor={colors.placeholder}
        {...input}
        onFocus={(e) => {
          onFocus?.(e);
          // Clavier déjà ouvert (passage d'un champ à l'autre) : on garde le nouveau champ en vue.
          revealFocused();
        }}
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    height: 48,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    fontFamily: fonts.sans,
    fontSize: 15,
    color: colors.ink,
  },
});
