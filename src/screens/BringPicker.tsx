import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AddField, Card, CardRow, Chip, Icon, Progress, Stepper, T } from '@/components';
import { describe } from '@/data/bring';
import type { BringItem } from '@/data/types';
import { colors, radius } from '@/theme';

export type Proposal = { label: string; quantity: number };

/**
 * « Tu ramènes quoi ? » côté invité : il réserve une partie de chaque ligne
 * (jamais plus que ce qui reste) et peut proposer autre chose.
 * Rien n'est envoyé ici : la réponse part avec « Envoyer ma réponse ».
 */
export function BringPicker({
  items,
  value,
  onChange,
  proposals,
  onProposals,
}: {
  items: BringItem[];
  /** Quantité que je réserve, par ligne. */
  value: Record<string, number>;
  onChange: (v: Record<string, number>) => void;
  proposals: Proposal[];
  onProposals: (p: Proposal[]) => void;
}) {
  const [draft, setDraft] = useState('');

  // Ce qui reste, en tenant compte de ce que je suis en train de choisir.
  const local = items.map((item) => {
    const chosen = value[item.id] ?? 0;
    const reserved = item.reserved - item.mine + chosen;
    return { item, chosen, reserved, left: Math.max(0, item.quantity - reserved) };
  });
  const missing = local.filter((l) => l.left > 0).map((l) => describe(l.item.label, l.left));

  function set(id: string, q: number) {
    onChange({ ...value, [id]: q });
  }

  function propose() {
    const label = draft.trim();
    if (!label) return;
    const existing = items.find((i) => i.label.toLowerCase() === label.toLowerCase());
    if (existing) {
      // Déjà demandé : on le prend dans la liste plutôt que d'en faire un doublon.
      if (existing.available > (value[existing.id] ?? 0)) set(existing.id, (value[existing.id] ?? 0) + 1);
    } else if (!proposals.some((p) => p.label.toLowerCase() === label.toLowerCase())) {
      onProposals([...proposals, { label, quantity: 1 }]);
    }
    setDraft('');
  }

  return (
    <View style={{ gap: 8 }}>
      <T variant="label" accessibilityRole="header">Tu ramènes quoi ?</T>
      {missing.length ? (
        <T variant="small" color={colors.inkSoft}>
          {`Il manque encore : ${missing.join(', ')}`}
        </T>
      ) : items.length ? (
        <T variant="small" color={colors.inkSoft}>Tout ce qui était demandé est réservé. Tu peux proposer autre chose.</T>
      ) : (
        <T variant="small" color={colors.inkSoft}>Rien de demandé pour l’instant. Propose ce que tu veux ramener.</T>
      )}

      {items.length || proposals.length ? (
        <Card>
          {local.map(({ item, chosen, reserved }, i) => {
            const others = item.takers.filter((t) => !t.mine);
            const full = item.available === 0 && chosen === 0;
            const single = item.quantity === 1 && !item.proposedBy;
            return (
              <CardRow key={item.id} last={i === local.length - 1 && !proposals.length}>
                <View style={{ flex: 1, gap: 4 }}>
                  <T variant="label" color={full ? colors.inkMuted : colors.ink}>
                    {item.label}
                  </T>
                  {item.quantity > 1 ? <Progress value={reserved} max={item.quantity} small /> : null}
                  <T variant="small" color={colors.inkMuted} numberOfLines={2}>
                    {[
                      item.quantity > 1 ? `${reserved} / ${item.quantity}` : null,
                      others.length ? others.map((t) => `${t.name}${t.quantity > 1 ? ` ×${t.quantity}` : ''}`).join(', ') : null,
                      item.proposedBy && !item.takers.some((t) => t.mine) ? `proposé par ${item.proposedBy}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || (item.quantity === 1 ? 'personne pour l’instant' : '')}
                  </T>
                </View>
                {full ? (
                  <View style={styles.fullPill}>
                    <Icon name="check" size={12} strokeWidth={2.6} />
                    <T variant="smallBold" style={{ fontSize: 11 }}>complet</T>
                  </View>
                ) : single ? (
                  <Chip role="radio" variant={chosen ? 'taken' : 'default'} onPress={() => set(item.id, chosen ? 0 : 1)}>
                    {chosen ? 'Je le prends' : 'Je prends'}
                  </Chip>
                ) : (
                  <Stepper
                    value={chosen}
                    onChange={(q) => set(item.id, q)}
                    max={item.available}
                    label={`${item.label} : combien tu en ramènes`}
                    highlight
                  />
                )}
              </CardRow>
            );
          })}
          {proposals.map((p, i) => (
            <CardRow key={p.label} last={i === proposals.length - 1}>
              <View style={{ flex: 1 }}>
                <T variant="label">{p.label}</T>
                <T variant="small" color={colors.inkMuted}>ta proposition</T>
              </View>
              <Stepper
                value={p.quantity}
                onChange={(q) => onProposals(proposals.map((x) => (x === p ? { ...x, quantity: q } : x)))}
                min={1}
                max={99}
                label={`${p.label} : combien tu en ramènes`}
                highlight
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Retirer ${p.label}`}
                onPress={() => onProposals(proposals.filter((x) => x !== p))}
                hitSlop={8}
              >
                <Icon name="close" size={18} strokeWidth={2.2} />
              </Pressable>
            </CardRow>
          ))}
        </Card>
      ) : null}

      <AddField
        value={draft}
        onChangeText={setDraft}
        onAdd={propose}
        label="Proposer autre chose"
        addLabel="Ajouter ma proposition"
        placeholder="Autre chose ? Ex. un gâteau"
        maxLength={60}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fullPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.lime,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
});
