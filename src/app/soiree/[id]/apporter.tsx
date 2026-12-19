import { useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ApiError } from '@/api/client';
import { Button, Card, CardRow, Chip, Icon, IconButton, Progress, Screen, Stepper, T, TextField } from '@/components';
import { BRING_SUGGESTIONS, bringReminder, missingSummary, takersLabel } from '@/data/bring';
import { confirmAction, shareMessage } from '@/data/notify';
import { isOver } from '@/data/parties';
import { useRemind } from '@/data/remind';
import { addBringItem, deleteBringItem, remindGuests, updateBringItem, updateParty, useParty } from '@/data/store';
import type { BringItem, Party } from '@/data/types';
import { NotFound } from '@/screens/NotFound';
import { ErrorScreen, FormError, LoadingScreen } from '@/screens/StateViews';
import { colors, posterColors, radius, stroke } from '@/theme';

function errorText(e: unknown) {
  if (e instanceof ApiError) return Object.values(e.fields)[0]?.[0] ?? e.message;
  return 'Une erreur est survenue.';
}

/** Qui ramène quoi — gérer (hôte) : ce qu'il faut, combien, et ce qui manque encore. */
export default function QuiRameneQuoi() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: party, loading, error, reload } = useParty(id);

  if (!party && loading) return <LoadingScreen />;
  if (!party && error === 'Introuvable.') return <NotFound />;
  if (!party) return <ErrorScreen message={error ?? 'Soirée introuvable.'} onRetry={reload} />;
  return <Gerer party={party} loading={loading} reload={reload} />;
}

function Gerer({ party, loading, reload }: { party: Party; loading: boolean; reload: () => Promise<void> }) {
  const router = useRouter();
  const accent = posterColors[party.color];
  const { remind, reminding } = useRemind();
  const [label, setLabel] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const items = party.items;
  const complete = items.filter((i) => i.complete).length;
  const missing = missingSummary(items);
  const known = new Set(items.map((i) => i.label.toLowerCase()));
  const suggestions = BRING_SUGGESTIONS.filter((s) => !known.has(s.label.toLowerCase()));

  async function run(key: string, action: () => Promise<void>) {
    setBusy(key);
    setError(null);
    try {
      await action();
      return true;
    } catch (e) {
      setError(errorText(e));
      return false;
    } finally {
      setBusy(null);
    }
  }

  function share() {
    return shareMessage(party.title, bringReminder(party.title, items, party.shareUrl), party.shareUrl);
  }

  async function add() {
    if (!label.trim()) return;
    if (await run('add', () => addBringItem(party.id, label, quantity))) {
      setLabel('');
      setQuantity(1);
    }
  }

  async function remove(item: BringItem) {
    if (item.reserved > 0) {
      const ok = await confirmAction(
        `Retirer « ${item.label} » ?`,
        `${takersLabel(item.takers)} l’avai${item.takers.length > 1 ? 'ent' : 't'} réservé. Ce ne sera plus dans leur liste.`,
        'Retirer',
      );
      if (!ok) return;
    }
    run(`del:${item.id}`, () => deleteBringItem(party.id, item.id));
  }

  return (
    <Screen
      gap={14}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} tintColor={colors.ink} />}
      footer={
        party.bringEnabled && items.length ? (
          <Button
            icon={missing ? 'send' : 'share'}
            shadowColor={accent}
            disabled={reminding}
            onPress={() => (missing && !isOver(party) ? remind(() => remindGuests(party.id, 'bring'), share) : share())}
          >
            {missing ? 'Relancer pour ce qui manque' : 'Partager la liste'}
          </Button>
        ) : undefined
      }
    >
      <View style={styles.header}>
        <IconButton
          icon="chevronLeft"
          label="Retour"
          onPress={() => (router.canGoBack() ? router.back() : router.replace(`/soiree/${party.id}`))}
        />
        <View style={{ flex: 1 }}>
          <T variant="cardTitle" accessibilityRole="header">Qui ramène quoi</T>
          <T variant="caption" color={colors.inkMuted} numberOfLines={1}>
            {party.title}
          </T>
        </View>
      </View>

      {!party.bringEnabled ? (
        <Card style={{ padding: 16, gap: 10 }}>
          <T variant="body" color={colors.inkSoft}>
            Dis ce qu’il faut et en quelle quantité. Tes invités réservent leur part, et tu vois ce qui manque encore.
          </T>
          <Button
            icon="check"
            shadowColor={accent}
            onPress={() => run('enable', () => updateParty(party.id, { bringEnabled: true }).then(() => undefined))}
          >
            {busy === 'enable' ? 'Activation…' : 'Activer qui ramène quoi'}
          </Button>
        </Card>
      ) : (
        <>
          {items.length ? (
            <View style={[styles.summary, { backgroundColor: accent }]} accessible accessibilityLabel={`${complete} sur ${items.length} au complet`}>
              <View style={styles.between}>
                <T variant="stat">{`${complete} / ${items.length}`}</T>
                <T variant="smallBold">au complet</T>
              </View>
              <Progress value={complete} max={items.length} />
              <T variant="small" style={{ marginTop: 2 }}>
                {missing ? `Il manque encore : ${missing}` : 'Tout est réservé. Bien joué !'}
              </T>
            </View>
          ) : (
            <T variant="body" color={colors.inkSoft}>
              Ajoute ce qu’il faut ramener et combien. Exemple : 6 boissons. Quand tes invités en ont réservé 6, c’est complet.
            </T>
          )}

          {items.length ? (
            <Card>
              {items.map((item, i) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  last={i === items.length - 1}
                  busy={busy === `qty:${item.id}` || busy === `del:${item.id}`}
                  onQuantity={(q) => run(`qty:${item.id}`, () => updateBringItem(party.id, item.id, { quantity: q }))}
                  onRemove={() => remove(item)}
                />
              ))}
            </Card>
          ) : null}

          <View style={{ gap: 10 }}>
            <T variant="label" accessibilityRole="header">Ajouter</T>
            <View style={styles.addRow}>
              <View style={{ flex: 1 }}>
                <TextField
                  label="Quoi ?"
                  value={label}
                  onChangeText={setLabel}
                  placeholder="Ex. Boissons"
                  maxLength={60}
                  returnKeyType="done"
                  onSubmitEditing={add}
                />
              </View>
              <View style={{ gap: 6 }}>
                <T variant="label">Combien ?</T>
                <View style={styles.stepperBox}>
                  <Stepper value={quantity} onChange={setQuantity} min={1} max={99} label="Quantité demandée" />
                </View>
              </View>
            </View>
            <Button variant="secondary" icon="plus" onPress={add} disabled={!label.trim() || !!busy}>
              {busy === 'add' ? 'Ajout…' : label.trim() ? `Ajouter ${quantity > 1 ? `${quantity} × ` : ''}${label.trim()}` : 'Ajouter'}
            </Button>
            {suggestions.length ? (
              <View style={styles.chips}>
                {suggestions.map((s) => (
                  <Chip
                    key={s.label}
                    onPress={() => {
                      setLabel(s.label);
                      setQuantity(s.quantity);
                    }}
                  >
                    {`+ ${s.label}`}
                  </Chip>
                ))}
              </View>
            ) : null}
          </View>

          <FormError message={error} />

          <T variant="small" color={colors.inkMuted}>
            Tes invités peuvent aussi proposer autre chose : ça apparaît ici avec leur prénom.
          </T>
        </>
      )}
      {!party.bringEnabled ? <FormError message={error} /> : null}
    </Screen>
  );
}

function ItemRow({
  item,
  last,
  busy,
  onQuantity,
  onRemove,
}: {
  item: BringItem;
  last: boolean;
  busy: boolean;
  onQuantity: (q: number) => void;
  onRemove: () => void;
}) {
  return (
    <CardRow last={last}>
      <View style={{ flex: 1, gap: 4 }}>
        <View style={styles.titleRow}>
          <T variant="label" style={{ flexShrink: 1 }}>
            {item.label}
          </T>
          {item.complete ? (
            <View style={styles.completePill}>
              <Icon name="check" size={12} strokeWidth={2.6} />
              <T variant="smallBold" style={{ fontSize: 11 }}>complet</T>
            </View>
          ) : null}
        </View>
        <Progress value={item.reserved} max={item.quantity} small />
        <T variant="small" color={colors.inkMuted} numberOfLines={2}>
          {[
            `${item.reserved} / ${item.quantity} réservé${item.reserved > 1 ? 's' : ''}`,
            // Une proposition que seul son auteur ramène : « proposé par Awa » suffit.
            item.proposedBy && item.takers.length === 1 && item.takers[0].name === item.proposedBy
              ? `proposé par ${item.proposedBy}`
              : [item.takers.length ? takersLabel(item.takers) : null, item.proposedBy ? `proposé par ${item.proposedBy}` : null]
                  .filter(Boolean)
                  .join(' · '),
          ]
            .filter(Boolean)
            .join(' · ')}
        </T>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 6 }}>
        <Stepper
          value={item.quantity}
          onChange={onQuantity}
          min={Math.max(1, item.reserved)}
          max={99}
          label={`${item.label} : quantité demandée`}
          disabled={busy}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Retirer ${item.label}`}
          onPress={onRemove}
          disabled={busy}
          hitSlop={8}
          style={styles.remove}
        >
          <T variant="captionStrong" color={colors.danger}>Retirer</T>
        </Pressable>
      </View>
    </CardRow>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  summary: {
    gap: 6,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  between: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  completePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.lime,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  remove: { paddingVertical: 2 },
  addRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-end' },
  stepperBox: { height: 52, justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
