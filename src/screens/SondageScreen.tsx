import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Avatar, Button, Card, EventPoster, HandNote, Icon, Screen, T, TextField } from '@/components';
import { formatDay, formatShort } from '@/data/format';
import { voteDates } from '@/data/store';
import type { Party } from '@/data/types';
import { colors, fonts, shadow, stroke } from '@/theme';

/** 5 · Sondage de dates (vue invité) */
export function SondageScreen({ party }: { party: Party }) {
  const options = party.dateOptions ?? [];
  const [name, setName] = useState('');
  const [mine, setMine] = useState<string[]>([]);
  const [sent, setSent] = useState(false);

  // Tant que ce n'est pas envoyé, on affiche le compte « comme si » pour donner un retour direct.
  const total = (party.pollRespondents ?? 0) + (sent ? 0 : 1);
  const counted = options.map((o) => ({ ...o, n: o.votes + (!sent && mine.includes(o.id) ? 1 : 0) }));
  const best = counted.reduce<(typeof counted)[number] | undefined>((a, b) => (!a || b.n > a.n ? b : a), undefined);

  function toggle(id: string) {
    if (sent) return;
    setMine((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));
  }

  function send() {
    voteDates(party.id, mine);
    setSent(true);
  }

  return (
    <Screen
      gap={14}
      footer={
        sent ? undefined : (
          <Button onPress={send} disabled={!name.trim() || mine.length === 0}>
            Envoyer mes dispos
          </Button>
        )
      }
    >
      <View style={styles.host}>
        <Avatar person={party.host} size={28} />
        <T variant="captionStrong">{party.host.name} organise</T>
      </View>

      <EventPoster title={party.title} color={party.color} height={110} titleSize={32} isHeading pop />

      {party.description ? (
        <T variant="body" color={colors.inkSoft} style={{ lineHeight: 21 }}>
          {party.description}
        </T>
      ) : null}

      {sent ? (
        <Card style={{ paddingVertical: 14, gap: 4 }}>
          <T variant="section">Merci {name.trim()} !</T>
          <T variant="body" color={colors.inkSoft}>
            {party.host.name} te préviendra dès que la date sera choisie.
          </T>
        </Card>
      ) : (
        <TextField
          label="Ton prénom"
          value={name}
          onChangeText={setName}
          placeholder="Ex. Sarah"
          autoComplete="given-name"
          textContentType="givenName"
        />
      )}

      <View accessibilityLabel="Dates proposées" style={{ gap: 8 }}>
        {counted.map((o) => {
          const on = mine.includes(o.id);
          const pct = total > 0 ? Math.round((o.n / total) * 100) : 0;
          return (
            <Pressable
              key={o.id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on, disabled: sent }}
              accessibilityLabel={`${formatShort(o.at)}, ${o.n} dispo${o.n > 1 ? 's' : ''}`}
              onPress={() => toggle(o.id)}
              style={[styles.option, on && { backgroundColor: colors.lime, boxShadow: shadow.popSm }]}
            >
              <View style={[styles.box, on && { backgroundColor: colors.ink }]}>
                {on ? <Icon name="check" color={colors.surface} size={18} strokeWidth={3} /> : null}
              </View>
              <View style={{ flex: 1, gap: 6 }}>
                <T variant="bodyStrong">{formatShort(o.at)}</T>
                <View style={styles.track}>
                  <View style={[styles.bar, { width: `${pct}%` }]} />
                </View>
              </View>
              <T variant="captionStrong" style={{ fontFamily: fonts.sansBold, minWidth: 56, textAlign: 'right' }}>
                {`${o.n} dispo${o.n > 1 ? 's' : ''}`}
              </T>
            </Pressable>
          );
        })}
      </View>

      {best && best.n > 0 ? (
        <HandNote rotate={-4} style={{ alignSelf: 'flex-end', marginRight: 4 }}>
          {`le ${formatDay(best.at).split(' ')[1]} a la cote !`}
        </HandNote>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  host: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  box: {
    width: 28,
    height: 28,
    borderRadius: 9,
    borderWidth: stroke,
    borderColor: colors.ink,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.line, overflow: 'hidden' },
  bar: { height: 8, borderRadius: 4, backgroundColor: colors.ink },
});
