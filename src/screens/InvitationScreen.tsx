import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Avatar, Button, Card, Chip, EventPoster, Icon, RsvpPicker, Screen, T, TextField } from '@/components';
import { formatLong, formatRelative } from '@/data/format';
import { notify } from '@/data/notify';
import { respond } from '@/data/store';
import type { Party, Rsvp } from '@/data/types';
import { colors, posterColors } from '@/theme';

const DONE: Record<Rsvp, string> = {
  yes: 'C’est noté, à bientôt !',
  maybe: 'Noté. Tu pourras confirmer plus tard.',
  no: 'Dommage ! On te prévient pour la prochaine.',
};

/** 3 · Invitation (vue invité, sans compte) */
export function InvitationScreen({ party }: { party: Party }) {
  const [name, setName] = useState('');
  const [rsvp, setRsvp] = useState<Rsvp | null>(party.me?.rsvp ?? null);
  const [itemId, setItemId] = useState<string | undefined>();
  const [sent, setSent] = useState(!!party.me);

  const freeItems = party.items.filter((i) => !i.takenBy);
  const takenItems = party.items.filter((i) => i.takenBy);
  const canSend = party.me ? !!rsvp : name.trim().length > 0 && !!rsvp;

  function send() {
    if (!rsvp) return;
    if (!party.me) respond(party.id, name, rsvp, rsvp === 'yes' ? itemId : undefined);
    setSent(true);
  }

  return (
    <Screen
      gap={16}
      footer={
        <View style={{ gap: 10 }}>
          {sent ? (
            <Button
              icon="calendar"
              shadowColor={posterColors[party.color]}
              onPress={() => notify('Ajouter à l’agenda', 'L’ajout au calendrier arrivera bientôt.')}
            >
              Ajouter à l’agenda
            </Button>
          ) : (
            <Button onPress={send} disabled={!canSend} shadowColor={posterColors[party.color]}>
              Envoyer ma réponse
            </Button>
          )}
          <T variant="small" color={colors.inkMuted} style={{ textAlign: 'center' }}>
            Pas d’appli ni de compte à créer
          </T>
        </View>
      }
    >
      <View style={styles.host}>
        <Avatar person={party.host} size={28} />
        <T variant="captionStrong">{party.host.name} t’invite</T>
      </View>

      <EventPoster
        title={party.title}
        color={party.color}
        height={190}
        titleSize={party.title.length > 14 ? 36 : 44}
        note="t'es invité·e !"
        isHeading
        pop
        style={{ boxShadow: `5px 5px 0px ${colors.ink}`, borderRadius: 26 }}
      />

      <View style={{ gap: 8 }}>
        {party.at ? (
          <View style={styles.info}>
            <Icon name="calendar" />
            <T variant="bodyStrong">{formatLong(party.at)}</T>
            <T variant="caption" color={colors.inkMuted}>· {formatRelative(party.at)}</T>
          </View>
        ) : null}
        <View style={styles.info}>
          <Icon name="pin" />
          <T variant="body" style={{ flex: 1 }}>
            {sent && party.address ? (
              <T variant="bodyStrong">{party.address}</T>
            ) : (
              <>
                {party.city}
                <T variant="body" color={colors.inkMuted}> · adresse visible après ta réponse</T>
              </>
            )}
          </T>
        </View>
        {party.description ? (
          <T variant="body" color={colors.inkSoft} style={{ lineHeight: 21 }}>
            {party.description}
          </T>
        ) : null}
      </View>

      {sent ? (
        <Card style={styles.done}>
          <T variant="section">{rsvp ? DONE[rsvp] : ''}</T>
          {rsvp === 'yes' && (party.me?.bring || itemId) ? (
            <T variant="body" color={colors.inkSoft}>
              Tu ramènes : {party.me?.bring ?? party.items.find((i) => i.id === itemId)?.label.toLowerCase()}
            </T>
          ) : null}
          <Button variant="ghost" onPress={() => setSent(false)} style={{ alignSelf: 'flex-start', marginLeft: -8 }}>
            Changer ma réponse
          </Button>
        </Card>
      ) : (
        <>
          <View style={{ gap: 10 }}>
            {party.me ? null : (
              <TextField
                label="Ton prénom"
                value={name}
                onChangeText={setName}
                placeholder="Ex. Yanis"
                autoComplete="given-name"
                textContentType="givenName"
                returnKeyType="done"
              />
            )}
            <RsvpPicker value={rsvp} onChange={setRsvp} />
          </View>

          {rsvp === 'yes' && party.bringEnabled && party.items.length ? (
            <View style={{ gap: 8 }}>
              <T variant="label" accessibilityRole="header">Tu ramènes quoi ?</T>
              <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Tu ramènes quoi ?">
                {freeItems.map((it) => (
                  <Chip
                    key={it.id}
                    role="radio"
                    variant={itemId === it.id ? 'taken' : 'default'}
                    onPress={() => setItemId(itemId === it.id ? undefined : it.id)}
                  >
                    {it.label}
                  </Chip>
                ))}
                {takenItems.map((it) => (
                  <Chip key={it.id} variant="free">{`${it.label} · pris par ${it.takenBy}`}</Chip>
                ))}
              </View>
            </View>
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  host: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  info: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  done: { paddingVertical: 14, gap: 4, backgroundColor: colors.surface },
});
