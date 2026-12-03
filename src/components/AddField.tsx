import { forwardRef } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';
import { colors, fonts, radius, stroke } from '@/theme';
import { Icon } from './Icon';
import { useRevealFocused } from './Screen';

export interface AddFieldProps extends Pick<TextInputProps, 'placeholder' | 'maxLength' | 'autoCapitalize'> {
  value: string;
  onChangeText: (v: string) => void;
  onAdd: () => void;
  /** Nom accessible du champ (« Prénom du participant »). */
  label: string;
  /** Nom accessible du bouton (« Ajouter le participant »). */
  addLabel: string;
}

/** Un champ d'une ligne suivi d'un bouton « + » ink, pour remplir une liste. */
export const AddField = forwardRef<TextInputInstance, AddFieldProps>(function AddField(
  { value, onChangeText, onAdd, label, addLabel, ...input },
  ref,
) {
  const revealFocused = useRevealFocused();
  const empty = !value.trim();
  return (
    <View style={styles.row}>
      <TextInput
        ref={ref}
        value={value}
        onChangeText={onChangeText}
        onSubmitEditing={onAdd}
        onFocus={revealFocused}
        submitBehavior="submit"
        returnKeyType="done"
        placeholderTextColor={colors.placeholder}
        accessibilityLabel={label}
        style={styles.input}
        {...input}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={addLabel}
        onPress={onAdd}
        disabled={empty}
        style={[styles.button, empty && { opacity: 0.4 }]}
      >
        <Icon name="plus" color={colors.surface} size={22} strokeWidth={2.4} />
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  input: {
    flex: 1,
    minWidth: 0,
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
  button: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
