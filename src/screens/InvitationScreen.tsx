import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Link } from 'expo-router';
import { ApiError } from '@/api/client';
import { Avatar, Button, Card, EventPoster, Icon, RsvpPicker, Screen, T, TextField } from '@/components';
import { missingSummary } from '@/data/bring';
import { formatLong, formatRelative, placeLabel } from '@/data/format';
import { addToCalendar, notify } from '@/data/notify';
import { hasStarted, isOver } from '@/data/parties';
import { registerForPush } from '@/data/push';
import { respond } from '@/data/store';
import type { Invitation, Rsvp } from '@/data/types';
import { colors, posterColors, stroke } from '@/theme';
import { BringPicker, type Proposal } from './BringPicker';
import { GiftSection } from './GiftSection';
import { HostMessages } from './HostMessages';
import { FormError } from './StateViews';

/** Ce que j'ai déjà réservé, par ligne. */
function myChoices(invitation: Invitation) {
  return Object.fromEntries(invitation.items.filter((i) => i.mine > 0).map((i) => [i.id, i.mine]));
}

/** Après la soirée : ce qu'on avait répondu. */
const WAS: Record<Rsvp, string> = {
  yes: 'Tu étais de la partie, merci d’être venu·e !',
  maybe: 'Tu avais dit peut-être.',
  no: 'Tu n’avais pas pu venir. On te garde une place pour la prochaine !',
};

const DONE: Record<Rsvp, string> = {
  yes: 'C’est noté, à bientôt !',
  maybe: 'Noté. Tu pourras confirmer plus tard.',
  no: 'Dommage ! On te prévient pour la prochaine.',
};

/** 3 · Invitation (vue invité, sans compte) */
export function InvitationScreen({ code, invitation }: { code: string; invitation: Invitation }) {
  const [name, setName] = useState(invitation.me?.name ?? '');
  const [rsvp, setRsvp] = useState<Rsvp | null>(invitation.me?.rsvp ?? null);
  const [bring, setBring] = useState(() => myChoices(invitation));
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [editing, setEditing] = useState(!invitation.me?.rsvp);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const answered = !!invitation.me?.rsvp && !editing;
  const missing = missingSummary(invitation.items);
  const canSend = name.trim().length > 0 && !!rsvp && !busy;
  const accent = posterColors[invitation.color];
  // Soirée passée : plus de réponse à donner, place aux photos.
  const over = isOver(invitation);

  async function send() {
    if (!rsvp) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await respond(code, {
        name,
        rsvp,
        bring: [...Object.entries(bring).map(([itemId, quantity]) => ({ itemId, quantity })), ...proposals],
      });
      // Mes propositions sont maintenant des lignes de la liste.
      setBring(myChoices(updated));
      setProposals([]);
      setEditing(false);
      // Sur l'app (avec un compte) : proposer d'être prévenu des messages de l'organisateur.
      if (rsvp !== 'no' && !invitation.isHost) registerForPush({ ask: true });
    } catch (e) {
      setError(
        e instanceof ApiError
          ? (e.field('bring') ?? Object.values(e.fields)[0]?.[0] ?? e.message)
          : 'Une erreur est survenue.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      gap={16}
      footer={
        <View style={{ gap: 10 }}>
          {over ? (
            <Button icon="image" shadowColor={accent} href={`/c/${code}/photos`}>
              {invitation.photos.count ? 'Voir et ajouter des photos' : 'Ajouter mes photos'}
            </Button>
          ) : answered ? (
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
        <T variant="captionStrong">
          {invitation.isHost
            ? 'Aperçu de ton invitation'
            : over
              ? `${invitation.host.name} te dit merci`
              : `${invitation.host.name} t’invite`}
        </T>
      </View>

      <EventPoster
        title={invitation.title}
        color={invitation.color}
        height={190}
        titleSize={invitation.title.length > 14 ? 36 : 44}
        note={over ? 'c’était top !' : "t'es invité·e !"}
        isHeading
        pop
        style={{ boxShadow: `5px 5px 0px ${colors.ink}`, borderRadius: 26 }}
      />

      <HostMessages host={invitation.host} messages={invitation.messages} accent={accent} />

      {hasStarted(invitation.at) ? (
        <Link href={`/c/${code}/photos`} asChild>
          <Pressable accessibilityRole="link" style={styles.photos}>
            <Icon name="image" />
            <View style={{ flex: 1 }}>
              <T variant="label">{invitation.photos.count ? `Photos · ${invitation.photos.count}` : 'Les photos de la soirée'}</T>
              <T variant="small" color={colors.inkMuted}>
                Ajoute les tiennes, même les floues
              </T>
            </View>
            <Icon name="chevronRight" size={18} strokeWidth={2} />
          </Pressable>
        </Link>
      ) : null}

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
                {over ? null : <T variant="body" color={colors.inkMuted}> · adresse visible après ta réponse</T>}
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

      {over ? (
        <Card style={styles.done}>
          <T variant="section">Cette soirée est passée</T>
          <T variant="body" color={colors.inkSoft}>
            {invitation.me?.rsvp
              ? WAS[invitation.me.rsvp]
              : 'Plus besoin de répondre : ajoute tes photos ou regarde celles des autres.'}
          </T>
        </Card>
      ) : answered && invitation.me?.rsvp ? (
        <Card style={styles.done}>
          <T variant="section">{DONE[invitation.me.rsvp]}</T>
          {invitation.me.bring ? (
            <T variant="body" color={colors.inkSoft}>
              Tu ramènes : {invitation.me.bring}
            </T>
          ) : null}
          {invitation.me.rsvp === 'yes' && invitation.bringEnabled && missing ? (
            <T variant="body" color={colors.inkSoft}>
              Il manque encore : {missing}
            </T>
          ) : null}
          {invitation.kittyUrl ? (
            <T variant="body" color={colors.inkSoft}>
              Cagnotte : {invitation.kittyUrl}
            </T>
          ) : null}
          <Button variant="ghost" onPress={() => setEditing(true)} style={{ alignSelf: 'flex-start', marginLeft: -8 }}>
            {invitation.me.rsvp === 'yes' && invitation.bringEnabled ? 'Changer ma réponse ou ce que je ramène' : 'Changer ma réponse'}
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

          {rsvp === 'yes' && invitation.bringEnabled ? (
            <BringPicker
              items={invitation.items}
              value={bring}
              onChange={setBring}
              proposals={proposals}
              onProposals={setProposals}
            />
          ) : null}
          <FormError message={error} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  host: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  photos: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 52,
  },
  info: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  done: { paddingVertical: 14, gap: 4, backgroundColor: colors.surface },
});
