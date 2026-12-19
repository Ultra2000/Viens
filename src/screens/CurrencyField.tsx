import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Chip, T } from '@/components';
import { CURRENCY_CODES, currencyInfo } from '@/data/money';
import type { Currency } from '@/data/types';
import { colors } from '@/theme';

/** « Montants en euros · Changer » : une ligne discrète, qui s'ouvre sur la liste des devises. */
export function CurrencyField({
  value,
  onChange,
  label = 'Montants',
}: {
  value: Currency;
  onChange: (currency: Currency) => void;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 8 }}>
      <View style={styles.line}>
        <T variant="caption" color={colors.inkMuted} style={{ flexShrink: 1 }}>
          {`${label} en ${currencyInfo(value).name}`}
        </T>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={open ? 'Garder cette devise' : 'Changer de devise'}
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen((o) => !o)}
          hitSlop={10}
        >
          <T variant="captionStrong" color={colors.violet}>{open ? 'OK' : 'Changer'}</T>
        </Pressable>
      </View>
      {open ? (
        <View style={styles.choices} accessibilityRole="radiogroup" accessibilityLabel="Devise">
          {CURRENCY_CODES.map((c) => (
            <Chip
              key={c}
              role="radio"
              variant={c === value ? 'selected' : 'default'}
              onPress={() => {
                onChange(c);
                setOpen(false);
              }}
            >
              {currencyInfo(c).label}
            </Chip>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
