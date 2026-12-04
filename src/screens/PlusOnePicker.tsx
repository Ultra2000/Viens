import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { T } from '@/components';
import { colors, fonts, shadow, stroke } from '@/theme';

const EXAMPLES = ['Camille', 'Léo', 'Inès', 'Noah', 'Jade'];

/**
 * 21 · « Tu viens accompagné·e ? » : combien de personnes en plus (dans la limite de l'organisateur),
 * et leurs prénoms si on veut.
 */
export function PlusOnePicker({
  host,
  max,
  value,
  names,
  onChange,
  onNames,
}: {
  host: string;
  max: number;
  value: number;
  names: string[];
  onChange: (value: number) => void;
  onNames: (names: string[]) => void;
}) {
  const canLess = value > 0;
  const canMore = value < max;

  function setName(i: number, name: string) {
    const next = [...names];
    next[i] = name;
    onNames(next);
  }

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <T variant="bodyStrong" style={{ fontFamily: fonts.sansExtraBold }}>Tu viens accompagné·e ?</T>
          <T variant="small" color={colors.inkMuted}>
            {`${host} accepte jusqu’à ${max} personne${max > 1 ? 's' : ''} en plus`}
          </T>
        </View>
        <View
          style={styles.stepper}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Personnes en plus"
          accessibilityValue={{ min: 0, max, now: value, text: `+${value}` }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName === 'increment' && canMore) onChange(value + 1);
            if (e.nativeEvent.actionName === 'decrement' && canLess) onChange(value - 1);
          }}
        >
          <StepButton label="−" onPress={() => onChange(value - 1)} disabled={!canLess} />
          <T variant="stat" style={styles.value}>{`+${value}`}</T>
          <StepButton label="+" onPress={() => onChange(value + 1)} disabled={!canMore} />
        </View>
      </View>

      {Array.from({ length: value }, (_, i) => (
        <View key={i} style={{ gap: 4 }}>
          <T variant="smallBold" nativeID={`plus-one-${i}`}>{`Prénom de ton +${i + 1} (facultatif)`}</T>
          <TextInput
            value={names[i] ?? ''}
            onChangeText={(text) => setName(i, text)}
            placeholder={`Ex. ${EXAMPLES[i % EXAMPLES.length]}`}
            placeholderTextColor={colors.placeholder}
            accessibilityLabel={`Prénom de ton +${i + 1}`}
            aria-labelledby={`plus-one-${i}`}
            autoCapitalize="words"
            maxLength={40}
            style={styles.input}
          />
        </View>
      ))}
    </View>
  );
}

function StepButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={4}
      importantForAccessibility="no"
      style={({ pressed }) => [styles.step, disabled && { backgroundColor: colors.line }, pressed && { opacity: 0.6 }]}
    >
      <T variant="section" style={{ fontSize: 22, lineHeight: 24 }} color={disabled ? colors.inkMuted : colors.ink}>
        {label}
      </T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 20,
    boxShadow: shadow.pop,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  step: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: stroke,
    borderColor: colors.ink,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: { minWidth: 34, textAlign: 'center', fontSize: 24 },
  input: {
    height: 44,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 12,
    backgroundColor: colors.ground,
    paddingHorizontal: 12,
    fontFamily: fonts.sans,
    fontSize: 15,
    color: colors.ink,
  },
});
