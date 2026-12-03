import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ApiError } from '@/api/client';
import { Avatar, Button, Card, Chip, EventPoster, Icon, RsvpPicker, Screen, T, TextField } from '@/components';
import { formatLong, formatRelative, placeLabel } from '@/data/format';
import { addToCalendar, notify } from '@/data/notify';
import { respond } from '@/data/store';
import type { Invitation, Rsvp } from '@/data/types';
import { colors, posterColors } from '@/theme';
import { GiftSection } from './GiftSection';
import { HostMessages } from './HostMessages';
import { FormError } from './StateViews';

const DONE: Record<Rsvp, string> = {
  yes: 'C’est noté, à bientôt !',
  maybe: 'Noté. Tu pourras confirmer plus tard.',
  no: 'Dommage ! On te prévient pour la prochaine.',
};

/** 3 · Invitation (vue invité, sans compte) */
export function InvitationScreen({ code, invitation }: { code: string; invitation: Invitation }) {
  const myItem = invitation.items.find((i) => i.mine);
  const [name, setName] = useState(invitation.me?.name ?? '');
  const [rsvp, setRsvp] = useState<Rsvp | null>(invitation.me?.rsvp ?? null);
  const [itemId, setItemId] = useState<string | undefined>(myItem?.id);
  const [editing, setEditing] = useState(!invitation.me?.rsvp);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const answered = !!invitation.me?.rsvp && !editing;
  // Pendant la modification, l'objet que j'avais pris reste choisissable.
  const freeItems = invitation.items.filter((i) => !i.takenBy || i.mine);
  const takenItems = invitation.items.filter((i) => i.takenBy && !i.mine);
  const canSend = name.trim().length > 0 && !!rsvp && !busy;
  const accent = posterColors[invitation.color];

  async function send() {
    if (!rsvp) return;
    setBusy(true);
    setError(null);
    try {
      await respond(code, { name, rsvp, itemId });
      setEditing(false);
    } catch (e) {
      setError(e instanceof ApiError ? (e.field('itemId') ?? e.field('name') ?? e.message) : 'Une erreur est survenue.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      gap={16}
      footer={
        <View style={{ gap: 10 }}>
          {answered ? (
            <Button
              icon="calendar"
              shadowColor={accent}
              onPress={() =>
                invitation.at
                  ? addToCalendar(code)
                  : notify('Pas encore de date', 'Tu pourras l’ajouter à ton agenda dès que la date sera fixée.')
              }
            >
              Ajouter à l’agenda
            </Button>
          ) : (
            <Button onPress={send} disabled={!canSend} shadowColor={accent}>
              {busy ? 'Envoi…' : invitation.me?.rsvp ? 'Mettre à jour ma réponse' : 'Envoyer ma réponse'}
            </Button>
          )}
          <T variant="small" color={colors.inkMuted} style={{ textAlign: 'center' }}>
            Pas d’appli ni de compte à créer
          </T>
        </View>
      }
    >
      <View style={styles.host}>
        <Avatar person={invitation.host} size={28} />
        <T variant="captionStrong">{invitation.isHost ? 'Aperçu de ton invitation' : `${invitation.host.name} t’invite`}</T>
      </View>

      <EventPoster
        title={invitation.title}
        color={invitation.color}
        height={190}
        titleSize={invitation.title.length > 14 ? 36 : 44}
        note="t'es invité·e !"
        isHeading
        pop
        style={{ boxShadow: `5px 5px 0px ${colors.ink}`, borderRadius: 26 }}
      />

      <HostMessages host={invitation.host} messages={invitation.messages} accent={accent} />

      {invitation.gift ? <GiftSection code={code} invitation={invitation} gift={invitation.gift} /> : null}

      <View style={{ gap: 8 }}>
        {invitation.at ? (
          <View style={styles.info}>
            <Icon name="calendar" />
            <T variant="bodyStrong">{formatLong(invitation.at)}</T>
            <T variant="caption" color={colors.inkMuted}>· {formatRelative(invitation.at)}</T>
          </View>
        ) : null}
        <View style={styles.info}>
          <Icon name="pin" />
          <T variant="body" style={{ flex: 1 }}>
            {invitation.address ? (
              <T variant="bodyStrong">{invitation.address}</T>
            ) : (
              <>
                {placeLabel(invitation.place, invitation.city)}
                <T variant="body" color={colors.inkMuted}> · adresse visible après ta réponse</T>
              </>
            )}
          </T>
        </View>
        {invitation.description ? (
          <T variant="body" color={colors.inkSoft} style={{ lineHeight: 21 }}>
            {invitation.description}
          </T>
        ) : null}
      </View>

      {answered && invitation.me?.rsvp ? (
        <Card style={styles.done}>
          <T variant="section">{DONE[invitation.me.rsvp]}</T>
          {myItem ? (
            <T variant="body" color={colors.inkSoft}>
              Tu ramènes : {myItem.label.toLowerCase()}
            </T>
          ) : null}
          {invitation.kittyUrl ? (
            <T variant="body" color={colors.inkSoft}>
              Cagnotte : {invitation.kittyUrl}
            </T>
          ) : null}
          <Button variant="ghost" onPress={() => setEditing(true)} style={{ alignSelf: 'flex-start', marginLeft: -8 }}>
            Changer ma réponse
          </Button>
        </Card>
      ) : (
        <>
          <View style={{ gap: 10 }}>
            <TextField
              label="Ton prénom"
              value={name}
              onChangeText={setName}
              placeholder="Ex. Yanis"
              autoComplete="given-name"
              textContentType="givenName"
              returnKeyType="done"
              maxLength={40}
            />
            <RsvpPicker value={rsvp} onChange={setRsvp} />
          </View>

          {rsvp === 'yes' && invitation.bringEnabled && invitation.items.length ? (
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
          <FormError message={error} />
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
