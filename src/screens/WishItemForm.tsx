import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ApiError } from '@/api/client';
import { Button, T, TextField } from '@/components';
import type { WishItemInput } from '@/data/store';
import { currencyInfo } from '@/data/money';
import type { Currency } from '@/data/types';
import { normalizeUrl, parsePrice } from '@/data/wishes';
import { colors, radius, stroke } from '@/theme';
import { FormError } from './StateViews';

/**
 * Saisir un cadeau de la liste d'envies : son nom, et si on veut un lien et un prix.
 * Sert à l'ajout (formulaire vide) comme à la modification.
 */
export function WishItemForm({
  initial,
  currency,
  submitLabel,
  onSubmit,
  onCancel,
  onDelete,
}: {
  initial?: WishItemInput;
  currency: Currency;
  submitLabel: string;
  /** Rejette en cas d'erreur : le message s'affiche sous le formulaire. */
  onSubmit: (item: WishItemInput) => Promise<void> | void;
  onCancel?: () => void;
  onDelete?: () => void;
}) {
  const [label, setLabel] = useState(initial?.label ?? '');
  const [url, setUrl] = useState(initial?.url ?? '');
  const [price, setPrice] = useState(initial?.price ? String(initial.price) : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!label.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ label: label.trim(), url: normalizeUrl(url), price: parsePrice(price) });
      if (!initial) {
        setLabel('');
        setUrl('');
        setPrice('');
      }
    } catch (e) {
      setError(e instanceof ApiError ? (Object.values(e.fields)[0]?.[0] ?? e.message) : 'Une erreur est survenue.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.form}>
      <TextField
        label="L’envie"
        value={label}
        onChangeText={setLabel}
        placeholder="Ex. Un casque audio"
        maxLength={80}
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <TextField
            label="Lien (facultatif)"
            value={url}
            onChangeText={setUrl}
            placeholder="fnac.com/…"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            maxLength={500}
          />
        </View>
        <View style={{ width: 112 }}>
          <TextField
            label={`Prix (${currencyInfo(currency).symbol})`}
            value={price}
            onChangeText={setPrice}
            placeholder="~"
            keyboardType="numeric"
            maxLength={11}
          />
        </View>
      </View>
      <FormError message={error} />
      <View style={styles.actions}>
        {onDelete ? (
          <Pressable accessibilityRole="button" onPress={onDelete} hitSlop={6} style={{ marginRight: 'auto' }}>
            <T variant="captionStrong" color={colors.danger}>
              Retirer
            </T>
          </Pressable>
        ) : null}
        {onCancel ? (
          <Button variant="ghost" onPress={onCancel}>
            Annuler
          </Button>
        ) : null}
        <Button variant="secondary" icon={initial ? 'check' : 'plus'} onPress={submit} disabled={!label.trim() || busy}>
          {busy ? 'Un instant…' : submitLabel}
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: 10,
    padding: 14,
    borderRadius: radius.lg,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderStyle: 'dashed',
    backgroundColor: colors.surface,
  },
  row: { flexDirection: 'row', gap: 8 },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8 },
});
