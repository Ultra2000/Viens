import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Avatar, Button, Card, EventPoster, HandNote, Icon, partyMotif, PopIn, Screen, T } from '@/components';
import { formatDay, formatShort, placeLabel } from '@/data/format';
import { registerForPush } from '@/data/push';
import { GUEST_ACCOUNTS } from '@/data/session';
import { voteDates } from '@/data/store';
import type { Invitation } from '@/data/types';
import { colors, fonts, posterColors, shadow, stroke } from '@/theme';
import { GiftSection } from './GiftSection';
import { AccountNote, GuestPushPrompt } from './GuestAccount';
import { HostMessages } from './HostMessages';
import { MyNameField, useMyName } from './MyName';
import { PublicBack } from './PublicBack';
import { ReportParty } from './ReportParty';
import { FormError } from './StateViews';

/** 5 · Sondage de dates (vue invité) */
export function SondageScreen({ code, invitation }: { code: string; invitation: Invitation }) {
  const options = invitation.dateOptions ?? [];
  const voted = !!invitation.me;
  const me = useMyName(invitation.me?.name);
  const { name } = me;
  const [mine, setMine] = useState<string[]>(options.filter((o) => o.mine).map((o) => o.id));
  /** « Aucune date ne me va » : exclut les autres choix. */
  const [none, setNone] = useState(voted && mine.length === 0);
  const [editing, setEditing] = useState(!voted);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Les compteurs du serveur incluent déjà mes votes enregistrés ; on y ajoute mes changements en cours.
  const counted = options.map((o) => {
    const on = mine.includes(o.id);
    return { ...o, on, n: o.votes + (on && !o.mine ? 1 : 0) - (!on && o.mine ? 1 : 0) };
  });
  const total = Math.max((invitation.pollRespondents ?? 0) + (voted ? 0 : 1), 1);
  const best = counted.reduce<(typeof counted)[number] | undefined>((a, b) => (!a || b.n > a.n ? b : a), undefined);

  function toggle(id: string) {
    if (!editing) return;
    setNone(false);
    setMine((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));
  }

  function toggleNone() {
    if (!editing) return;
    setMine([]);
    setNone((v) => !v);
  }

  async function send() {
    setBusy(true);
    setError(null);
    try {
      await voteDates(code, { name, optionIds: mine });
      setEditing(false);
      // Dans l'app : être prévenu quand la date est choisie.
      if (!invitation.isHost) registerForPush({ ask: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Une erreur est survenue.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      gap={14}
      footer={
        editing ? (
          <View style={{ gap: 10 }}>
            <Button onPress={send} disabled={!name.trim() || (mine.length === 0 && !none) || busy}>
              {busy ? 'Envoi…' : voted ? 'Mettre à jour mes dispos' : 'Envoyer mes dispos'}
            </Button>
            <AccountNote answered={false} />
          </View>
        ) : GUEST_ACCOUNTS && !invitation.isHost ? (
          <AccountNote answered />
        ) : undefined
      }
    >
      <View style={styles.host}>
        <PublicBack mine={invitation.isHost} />
        <Avatar person={invitation.host} size={28} />
        <T variant="captionStrong">{invitation.host.name} organise</T>
      </View>

      <PopIn>
        <EventPoster title={invitation.title} color={invitation.color} photo={invitation.cover} motif={partyMotif(invitation.kind)} height={110} titleSize={32} isHeading pop />
      </PopIn>

      <HostMessages host={invitation.host} messages={invitation.messages} accent={posterColors[invitation.color]} />

      {invitation.gift ? <GiftSection code={code} invitation={invitation} gift={invitation.gift} /> : null}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name="pin" />
        <T variant="body" style={{ flex: 1 }}>{placeLabel(invitation.place, invitation.city)}</T>
      </View>

      {invitation.description ? (
        <T variant="body" color={colors.inkSoft} style={{ lineHeight: 21 }}>
          {invitation.description}
        </T>
      ) : null}

      {!editing && !invitation.isHost ? <GuestPushPrompt /> : null}

      {!editing ? (
        <Card style={{ paddingVertical: 14, gap: 4 }}>
          <T variant="section">Merci {name.trim()} !</T>
          <T variant="body" color={colors.inkSoft}>
            {none ? `C’est noté : aucune date ne te va. ${invitation.host.name} le verra. ` : ''}
            {GUEST_ACCOUNTS
              ? `${invitation.host.name} te préviendra dès que la date sera choisie.`
              : 'Garde ce lien : la date choisie s’affichera ici.'}
          </T>
          <Button variant="ghost" onPress={() => setEditing(true)} style={{ alignSelf: 'flex-start', marginLeft: -8 }}>
            Changer mes dispos
          </Button>
        </Card>
      ) : (
        <MyNameField me={me} />
      )}

      <View accessibilityLabel="Dates proposées" style={{ gap: 8 }}>
        {counted.map((o) => {
          const pct = Math.min(100, Math.round((o.n / total) * 100));
          return (
            <Pressable
              key={o.id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: o.on, disabled: !editing }}
              accessibilityLabel={`${formatShort(o.at)}, ${o.n} dispo${o.n > 1 ? 's' : ''}`}
              onPress={() => toggle(o.id)}
              style={[styles.option, o.on && { backgroundColor: colors.lime, boxShadow: shadow.popSm }]}
            >
              <View style={[styles.box, o.on && { backgroundColor: colors.ink }]}>
                {o.on ? <Icon name="check" color={colors.surface} size={18} strokeWidth={3} /> : null}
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
        {editing || none ? (
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: none, disabled: !editing }}
            onPress={toggleNone}
            style={[styles.option, none && { backgroundColor: colors.lilac, boxShadow: shadow.popSm }]}
          >
            <View style={[styles.box, none && { backgroundColor: colors.ink }]}>
              {none ? <Icon name="check" color={colors.surface} size={18} strokeWidth={3} /> : null}
            </View>
            <T variant="bodyStrong" style={{ flex: 1 }}>Aucune date ne me va</T>
          </Pressable>
        ) : null}
      </View>

      <FormError message={error} />

      {best && best.n > 0 ? (
        <HandNote rotate={-4} style={{ alignSelf: 'flex-end', marginRight: 4 }}>
          {`le ${formatDay(best.at).split(' ')[1]} a la cote !`}
        </HandNote>
      ) : null}

      {invitation.isHost ? null : <ReportParty code={code} />}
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
