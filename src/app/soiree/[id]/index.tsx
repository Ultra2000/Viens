import { Pressable, StyleSheet, View } from 'react-native';
import { Link, useLocalSearchParams } from 'expo-router';
import {
  AvatarStack,
  Button,
  Card,
  CardRow,
  Chip,
  HandNote,
  Icon,
  IconButton,
  Screen,
  StatCard,
  T,
} from '@/components';
import { formatRelative, formatShort } from '@/data/format';
import { SHARE_BASE } from '@/data/mock';
import { notify, shareLink } from '@/data/notify';
import { useParty } from '@/data/store';
import { colors, posterColors, radius, shadow, stroke } from '@/theme';
import { NotFound } from '@/screens/NotFound';

/** 4 · Gestion (vue hôte) */
export default function GestionSoiree() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const party = useParty(id);
  if (!party) return <NotFound />;

  const link = `${SHARE_BASE}${party.code}`;
  const yes = party.guests.filter((g) => g.rsvp === 'yes');
  const maybe = party.guests.filter((g) => g.rsvp === 'maybe');
  const no = party.guests.filter((g) => g.rsvp === 'no');
  const taken = party.items.filter((i) => i.takenBy).length;
  const accent = posterColors[party.color];
  const bestDate = party.dateOptions?.reduce((a, b) => (b.votes > a.votes ? b : a));

  const subtitle = party.at
    ? `${formatShort(party.at)} · ${formatRelative(party.at)}`
    : `Sondage de dates · ${party.pollRespondents ?? 0} réponse${(party.pollRespondents ?? 0) > 1 ? 's' : ''}`;

  return (
    <Screen
      gap={14}
      footer={
        <Button
          icon="send"
          shadowColor={accent}
          onPress={() => notify('Message à tous', 'L’envoi de messages arrivera avec l’API.')}
        >
          Envoyer un message à tous
        </Button>
      }
    >
      <View style={styles.header}>
        <IconButton icon="chevronLeft" label="Retour" href="/" />
        <View style={{ flex: 1 }}>
          <T variant="cardTitle" accessibilityRole="header" numberOfLines={1}>
            {party.title}
          </T>
          <T variant="caption" color={colors.inkMuted}>
            {subtitle}
          </T>
        </View>
        <IconButton icon="edit" label="Modifier la soirée" href="/creer" />
      </View>

      <View style={[styles.linkCard, { backgroundColor: accent }]}>
        <T variant="smallBold">Ton lien d’invitation</T>
        <View style={styles.linkRow}>
          <Link href={`/c/${party.code}`} asChild>
            <Pressable style={styles.linkBox} accessibilityRole="link" accessibilityLabel={`Ouvrir l’invitation ${link}`}>
              <T variant="label" numberOfLines={1}>
                {link.replace('https://', '')}
              </T>
            </Pressable>
          </Link>
          <Button variant="secondary" icon="share" onPress={() => shareLink(party.title, link)} style={styles.shareBtn}>
            Partager
          </Button>
        </View>
        <HandNote rotate={4} size={20} color={colors.ink} style={styles.linkNote}>
          envoie-le partout
        </HandNote>
      </View>

      <View accessibilityLabel="Réponses" style={styles.stats}>
        <StatCard value={yes.length} label={yes.length === 1 ? 'vient' : 'viennent'} highlight />
        <StatCard value={maybe.length} label="peut-être" />
        <StatCard value={no.length} label="ne viennent pas" />
      </View>

      {party.dateOptions && bestDate ? (
        <Card>
          {party.dateOptions.map((o, i, all) => (
            <CardRow key={o.id} last={i === all.length - 1}>
              <T variant="label" style={{ flex: 1 }}>
                {formatShort(o.at)}
              </T>
              <Chip variant={o.id === bestDate.id && o.votes > 0 ? 'taken' : 'free'}>
                {`${o.votes} dispo${o.votes > 1 ? 's' : ''}`}
              </Chip>
            </CardRow>
          ))}
        </Card>
      ) : null}

      {party.bringEnabled ? (
        <View style={{ gap: 8 }}>
          <View style={styles.sectionHead}>
            <T variant="section" accessibilityRole="header">Qui ramène quoi</T>
            <T variant="captionStrong" color={colors.inkMuted}>
              {taken} / {party.items.length} pris
            </T>
          </View>
          <Card>
            {party.items.map((it, i) => (
              <CardRow key={it.id} last={i === party.items.length - 1}>
                <T variant="label" style={{ flex: 1 }}>
                  {it.label}
                </T>
                {it.takenBy ? (
                  <View style={styles.takenPill}>
                    <T variant="captionStrong">{it.takenBy}</T>
                  </View>
                ) : (
                  <View style={styles.freePill}>
                    <T variant="captionStrong" color={colors.inkMuted}>libre</T>
                  </View>
                )}
              </CardRow>
            ))}
          </Card>
        </View>
      ) : null}

      <Link href={`/soiree/${party.id}/invites`} asChild>
        <Pressable style={styles.guestsLink} accessibilityRole="link">
          {party.guests.length ? <AvatarStack people={party.guests.slice(0, 3)} /> : <Icon name="users" />}
          <T variant="label" style={{ flex: 1 }}>
            {party.guests.length
              ? `Voir les ${party.guests.length} réponses`
              : 'Pas encore de réponse'}
          </T>
          <Icon name="chevronRight" size={18} strokeWidth={2} />
        </Pressable>
      </Link>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  linkCard: {
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 20,
    boxShadow: shadow.pop,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  linkRow: { flexDirection: 'row', gap: 8, marginTop: 6 },
  linkBox: {
    flex: 1,
    height: 44,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  shareBtn: { borderRadius: radius.sm },
  linkNote: { position: 'absolute', right: 16, top: 6 },
  stats: { flexDirection: 'row', gap: 8 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  takenPill: { backgroundColor: colors.lime, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  freePill: {
    borderWidth: stroke,
    borderStyle: 'dashed',
    borderColor: colors.dashed,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 2,
  },
  guestsLink: {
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
});
