import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, T, TextField } from '@/components';
import { currencyInfo } from '@/data/money';
import { phoneIsValid, type PaymentForm } from '@/data/payment';
import type { Currency } from '@/data/types';
import { colors } from '@/theme';

/**
 * Comment recevoir les parts. Là où l'on paie par Mobile Money, le numéro vient en premier ;
 * ailleurs, seulement le lien.
 */
export function PaymentFields({
  value,
  onChange,
  currency,
  linkLabel = 'Ton lien de paiement',
}: {
  value: PaymentForm;
  onChange: (value: PaymentForm) => void;
  currency: Currency;
  linkLabel?: string;
}) {
  const info = currencyInfo(currency);
  // Un numéro déjà enregistré reste modifiable, quelle que soit la devise.
  const [hadPhone] = useState(!!value.payPhone);
  const withPhone = info.networks.length > 0 || hadPhone || !!value.payPhone;
  const networks = value.payNetwork && !info.networks.includes(value.payNetwork) ? [...info.networks, value.payNetwork] : info.networks;

  return (
    <View style={{ gap: 12 }}>
      {withPhone ? (
        <View style={{ gap: 8 }}>
          <TextField
            label="Ton numéro Mobile Money"
            value={value.payPhone}
            onChangeText={(payPhone) => onChange({ ...value, payPhone })}
            placeholder={`Ex. ${info.phoneExample}`}
            keyboardType="phone-pad"
            autoComplete="tel"
            maxLength={24}
          />
          {value.payPhone.trim() && networks.length ? (
            <View style={styles.networks} accessibilityRole="radiogroup" accessibilityLabel="Service Mobile Money">
              {networks.map((n) => (
                <Chip
                  key={n}
                  role="radio"
                  variant={n === value.payNetwork ? 'selected' : 'default'}
                  onPress={() => onChange({ ...value, payNetwork: n })}
                >
                  {n}
                </Chip>
              ))}
            </View>
          ) : null}
          {/* Assez long pour être complet, mais mal écrit : on le dit sans attendre l'enregistrement. */}
          {value.payPhone.trim().length >= 8 && !phoneIsValid(value.payPhone) ? (
            <T variant="small" color={colors.danger}>
              {`Écris le numéro en entier, comme ${info.phoneExample}.`}
            </T>
          ) : null}
        </View>
      ) : null}
      <TextField
        label={withPhone ? 'Ou un lien de paiement' : linkLabel}
        value={value.url}
        onChangeText={(url) => onChange({ ...value, url })}
        placeholder={`Lien ${info.payment}`}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        maxLength={240}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  networks: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
