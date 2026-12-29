import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Link } from 'expo-router';
import { ApiError } from '@/api/client';
import { Avatar, Button, Card, ConfettiBurst, EventPoster, Icon, partyMotif, PopIn, RsvpPicker, Screen, T, TextField } from '@/components';
import { LITE_WEB } from '@/data/appLink';
import { missingSummary } from '@/data/bring';
import { placeLabel } from '@/data/format';
import { addToCalendar, notify } from '@/data/notify';
import { hasStarted, isOver } from '@/data/parties';
import { registerForPush } from '@/data/push';
import { respond } from '@/data/store';
import type { Invitation, Rsvp } from '@/data/types';
import { colors, posterColors, stroke } from '@/theme';
import { AppCard } from './AppInvite';
import { BringPicker, type Proposal } from './BringPicker';
import { GiftSection } from './GiftSection';
import { AccountNote, GuestPushPrompt } from './GuestAccount';
import { HostMessages } from './HostMessages';
import { PayNumber } from './PayNumber';
import { PlusOnePicker } from './PlusOnePicker';
import { ComingRow, WhenBlock } from './InvitationFacts';
import { MyNameField, useMyName } from './MyName';
import { PublicBack } from './PublicBack';
import { ReportParty } from './ReportParty';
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

/** « Tu viens avec Camille et 1 autre personne ». */
function companionsLabel(count: number, names: string[]) {
  const others = count - names.length;
  const s = others > 1 ? 's' : '';
  const rest = names.length ? `${others} autre${s} personne${s}` : `${others} personne${s}`;
  const parts = others > 0 ? [...names, rest] : names;
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} et ${parts[parts.length - 1]}` : parts[0];
  return `Tu viens avec ${list}.`;
}

/** 3 · Invitation (vue invité) */
export function InvitationScreen({ code, invitation }: { code: string; invitation: Invitation }) {
  const me = useMyName(invitation.me?.name);
  const { name } = me;
  const [rsvp, setRsvp] = useState<Rsvp | null>(invitation.me?.rsvp ?? null);
  const [bring, setBring] = useState(() => myChoices(invitation));
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [plusOnes, setPlusOnes] = useState(invitation.me?.plusOnes ?? 0);
  const [plusOneNames, setPlusOneNames] = useState<string[]>(invitation.me?.plusOneNames ?? []);
  const [email, setEmail] = useState(invitation.me?.email ?? '');
  const [editing, setEditing] = useState(!invitation.me?.rsvp);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [celebrating, setCelebrating] = useState(false);

  const answered = !!invitation.me?.rsvp && !editing;
  const missing = missingSummary(invitation.items);
  const canSend = name.trim().length > 0 && !!rsvp && !busy;
  const accent = posterColors[invitation.color];
  // Soirée passée : plus de réponse à donner, place aux photos.
  const over = isOver(invitation);
  // Web réduit : l'invité répond ici, la discussion et les photos l'attendent dans l'app.
  const lite = LITE_WEB && !invitation.isHost;
  // L'organisateur peut avoir baissé sa limite depuis : on s'y tient.
  const companions = rsvp === 'yes' ? Math.min(plusOnes, invitation.maxPlusOnes) : 0;
  const cta = invitation.me?.rsvp
    ? 'Mettre à jour ma réponse'
    : rsvp === 'yes'
      ? companions
        ? `Je viens ! Nous serons ${companions + 1}`
        : 'Je viens !'
      : 'Envoyer ma réponse';

  async function send() {
    if (!rsvp) return;
    const wasComing = invitation.me?.rsvp === 'yes';
    setBusy(true);
    setError(null);
    try {
      const updated = await respond(code, {
        name,
        rsvp,
        bring: [...Object.entries(bring).map(([itemId, quantity]) => ({ itemId, quantity })), ...proposals],
        plusOnes: companions,
        plusOneNames,
        email,
      });
      // Mes propositions sont maintenant des lignes de la liste.
      setBring(myChoices(updated));
      setProposals([]);
      setEditing(false);
      if (rsvp === 'yes' && !wasComing) setCelebrating(true);
      // Dans l'app (la réponse a créé le compte si besoin) : proposer d'être prévenu de la suite.
      if (rsvp !== 'no' && !invitation.isHost) registerForPush({ ask: true });
    } catch (e) {
      setError(
        e instanceof ApiError
          ? (e.field('bring') ?? e.field('email') ?? e.field('plusOnes') ?? Object.values(e.fields)[0]?.[0] ?? e.message)
          : 'Une erreur est survenue.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      gap={16}
      overlay={celebrating ? <ConfettiBurst onEnd={() => setCelebrating(false)} /> : null}
      footer={
        <View style={{ gap: 10 }}>
          {over && lite ? null : over ? (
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
              {busy ? 'Envoi…' : cta}
            </Button>
          )}
          {over ? null : (
            <AccountNote
              answered={answered}
              webText={lite ? 'Pas besoin d’appli ni de compte pour répondre' : 'Pas d’appli ni de compte à créer'}
            />
          )}
        </View>
      }
    >
      <View style={styles.host}>
        <PublicBack mine={invitation.isHost} />
        <Avatar person={invitation.host} size={28} />
        <T variant="captionStrong">
          {invitation.isHost
            ? 'Aperçu de ton invitation'
            : over
              ? `${invitation.host.name} te dit merci`
              : `${invitation.host.name} t’invite`}
        </T>
      </View>

      <PopIn>
        <EventPoster
          title={invitation.title}
          color={invitation.color}
          photo={invitation.cover}
          motif={partyMotif(invitation.kind)}
          layout="stack"
          height={240}
          titleSize={44}
          note={over ? 'c’était top !' : "t'es invité·e !"}
          isHeading
          pop
          style={{ boxShadow: `5px 5px 0px ${colors.ink}`, borderRadius: 26 }}
        />
      </PopIn>

      <HostMessages host={invitation.host} messages={invitation.messages} accent={accent} />

      {answered && !over && invitation.me?.rsvp !== 'no' && !invitation.isHost ? <GuestPushPrompt /> : null}

      {lite && (over || (answered && invitation.me?.rsvp !== 'no')) ? (
        <AppCard
          code={code}
          title={over ? 'Les photos sont dans l’app' : 'La suite est dans l’app'}
          text={over ? 'Retrouve celles des autres et ajoute les tiennes, même les floues.' : 'Discute avec les autres invités, et partage tes photos le jour J.'}
        />
      ) : null}

      {hasStarted(invitation.at) && !lite ? (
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

      {invitation.me?.rsvp && !over && !lite ? (
        <Link href={`/c/${code}/discussion`} asChild>
          <Pressable accessibilityRole="link" style={styles.photos}>
            <Icon name="chat" />
            <View style={{ flex: 1 }}>
              <T variant="label">Discussion de la soirée</T>
              <T variant="small" color={colors.inkMuted}>
                Covoit, courses, sondages : parle à tout le monde
              </T>
            </View>
            <Icon name="chevronRight" size={18} strokeWidth={2} />
          </Pressable>
        </Link>
      ) : null}

      {invitation.gift ? <GiftSection code={code} invitation={invitation} gift={invitation.gift} /> : null}

      <View style={{ gap: 8 }}>
        {invitation.at ? <WhenBlock at={invitation.at} color={invitation.color} /> : null}
        <View style={styles.info}>
          <Icon name="pin" />
          <T variant="body" style={{ flex: 1 }}>
            {invitation.address ? (
              <>
                <T variant="bodyStrong">{invitation.address}</T>
                <T variant="body" color={colors.inkMuted}>{` · ${placeLabel(invitation.place, invitation.city)}`}</T>
              </>
            ) : (
              <>
                {placeLabel(invitation.place, invitation.city)}
                {over ? null : (
                  <T variant="body" color={colors.inkMuted}>
                    {invitation.addressPending
                      ? ` · l’adresse t’arrivera quand ${invitation.host.name} aura validé ta réponse`
                      : invitation.addressApproval
                        ? ' · adresse envoyée après ta réponse, une fois validée'
                        : ' · adresse visible si tu viens'}
                  </T>
                )}
              </>
            )}
          </T>
        </View>
        {invitation.description ? (
          <T variant="body" color={colors.inkSoft} style={{ lineHeight: 21 }}>
            {invitation.description}
          </T>
        ) : null}
        <ComingRow invitation={invitation} asking={!answered && !over} over={over} />
      </View>

      {over ? (
        <Card style={styles.done}>
          <T variant="section">Cette soirée est passée</T>
          <T variant="body" color={colors.inkSoft}>
            {invitation.me?.rsvp
              ? WAS[invitation.me.rsvp]
              : 'Plus besoin de répondre : place aux photos.'}
          </T>
        </Card>
      ) : answered && invitation.me?.rsvp ? (
        <Card style={styles.done}>
          <T variant="section">{DONE[invitation.me.rsvp]}</T>
          {invitation.me.rsvp === 'yes' && invitation.me.plusOnes ? (
            <T variant="body" color={colors.inkSoft}>
              {companionsLabel(invitation.me.plusOnes, invitation.me.plusOneNames)}
            </T>
          ) : null}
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
          {invitation.kittyPhone ? (
            <View style={{ gap: 6 }}>
              <T variant="body" color={colors.inkSoft}>{`Pour la cagnotte, envoie ta part à ${invitation.host.name} :`}</T>
              <PayNumber phone={invitation.kittyPhone} network={invitation.kittyNetwork} />
            </View>
          ) : null}
          {invitation.kittyUrl ? (
            <Pressable accessibilityRole="link" onPress={() => Linking.openURL(invitation.kittyUrl!)} hitSlop={6}>
              <T variant="body" color={colors.inkSoft}>
                Cagnotte : <T variant="bodyStrong" color={colors.violet}>{invitation.kittyUrl}</T>
              </T>
            </Pressable>
          ) : null}
          {invitation.me.email && invitation.me.rsvp !== 'no' ? (
            <T variant="small" color={colors.inkMuted}>
              {`Les infos de la soirée arrivent à ${invitation.me.email}`}
            </T>
          ) : null}
          <Button variant="ghost" onPress={() => setEditing(true)} style={{ alignSelf: 'flex-start', marginLeft: -8 }}>
            {invitation.me.rsvp === 'yes' && invitation.bringEnabled ? 'Changer ma réponse ou ce que je ramène' : 'Changer ma réponse'}
          </Button>
        </Card>
      ) : (
        <>
          <View style={{ gap: 12 }}>
            <T variant="cardTitle" accessibilityRole="header">Tu viens ?</T>
            <RsvpPicker value={rsvp} onChange={setRsvp} inviting />
            <MyNameField me={me} />
          </View>

          {rsvp === 'yes' && invitation.maxPlusOnes > 0 ? (
            <PlusOnePicker
              host={invitation.host.name}
              max={invitation.maxPlusOnes}
              value={companions}
              names={plusOneNames}
              onChange={setPlusOnes}
              onNames={setPlusOneNames}
            />
          ) : null}

          {rsvp && rsvp !== 'no' && !invitation.isHost ? (
            <View style={{ gap: 6 }}>
              <TextField
                label="Reçois les infos de la soirée (facultatif)"
                value={email}
                onChangeText={setEmail}
                placeholder="Ton e-mail"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                maxLength={120}
              />
              <T variant="small" color={colors.inkMuted}>
                Pour le rappel de la veille, les changements d’heure, le code de l’immeuble et les photos. Jamais de pub.
              </T>
            </View>
          ) : null}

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

      {invitation.isHost ? null : <ReportParty code={code} />}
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
  info: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  done: { paddingVertical: 14, gap: 4, backgroundColor: colors.surface },
});
