import { useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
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
  Progress,
  Screen,
  StatCard,
  T,
} from '@/components';
import { missingSummary } from '@/data/bring';
import { formatRelative, formatShort } from '@/data/format';
import { notify, shareLink } from '@/data/notify';
import { fixDate, useParty } from '@/data/store';
import type { DateOption } from '@/data/types';
import { isOver } from '@/data/parties';
import { NotFound } from '@/screens/NotFound';
import { PartyOverScreen } from '@/screens/PartyOverScreen';
import { ErrorScreen, LoadingScreen } from '@/screens/StateViews';
import { colors, posterColors, radius, shadow, stroke } from '@/theme';

/** 4 · Gestion (vue hôte) */
export default function GestionSoiree() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: party, loading, error, reload } = useParty(id);
  const [fixing, setFixing] = useState<string | null>(null);

  if (!party && loading) return <LoadingScreen />;
  if (!party && error === 'Introuvable.') return <NotFound />;
  if (!party) return <ErrorScreen message={error ?? 'Soirée introuvable.'} onRetry={reload} />;
  if (isOver(party)) return <PartyOverScreen party={party} />;

  const link = party.shareUrl;
  const accent = posterColors[party.color];
  const complete = party.items.filter((i) => i.complete).length;
  const missing = missingSummary(party.items);
  const answered = party.guests.filter((g) => g.rsvp !== null);
  const options = party.dateOptions ?? [];
  const bestDate = options.reduce<DateOption | null>((a, b) => (!a || b.votes > a.votes ? b : a), null);

  const subtitle = party.at
    ? `${formatShort(party.at)} · ${formatRelative(party.at)}`
    : `Sondage de dates · ${party.pollRespondents ?? 0} réponse${(party.pollRespondents ?? 0) > 1 ? 's' : ''}`;

  async function choose(option: DateOption) {
    setFixing(option.id);
    try {
      await fixDate(party!.id, option.at);
    } catch (e) {
      notify('Impossible de fixer la date', e instanceof Error ? e.message : undefined);
    } finally {
      setFixing(null);
    }
  }

  return (
    <Screen
      gap={14}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} tintColor={colors.ink} />}
      footer={
        <Button icon="send" shadowColor={accent} href={`/soiree/${party.id}/message`}>
          {party.messages.length ? 'Message à tous' : 'Envoyer un message à tous'}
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
        <IconButton icon="edit" label="Modifier la soirée" href={`/soiree/${party.id}/modifier`} />
      </View>

      <View style={[styles.linkCard, { backgroundColor: accent }]}>
        <T variant="smallBold">Ton lien d’invitation</T>
        <View style={styles.linkRow}>
          <Link href={`/c/${party.code}`} asChild>
            <Pressable style={styles.linkBox} accessibilityRole="link" accessibilityLabel={`Ouvrir l’invitation ${link}`}>
              <T variant="label" numberOfLines={1}>
                {link.replace(/^https?:\/\//, '')}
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
        <StatCard value={party.counts.yes} label={party.counts.yes === 1 ? 'vient' : 'viennent'} highlight />
        <StatCard value={party.counts.maybe} label="peut-être" />
        <StatCard value={party.counts.no} label="ne viennent pas" />
      </View>

      {options.length ? (
        <View style={{ gap: 8 }}>
          <T variant="section" accessibilityRole="header">Sondage de dates</T>
          <Card>
            {options.map((o, i) => (
              <CardRow key={o.id} last={i === options.length - 1}>
                <View style={{ flex: 1 }}>
                  <T variant="label">{formatShort(o.at)}</T>
                  <T variant="small" color={colors.inkMuted}>
                    {`${o.votes} dispo${o.votes > 1 ? 's' : ''}`}
                  </T>
                </View>
                <Chip variant={o.id === bestDate?.id && o.votes > 0 ? 'taken' : 'default'} onPress={() => choose(o)}>
                  {fixing === o.id ? '…' : 'Choisir'}
                </Chip>
              </CardRow>
            ))}
          </Card>
        </View>
      ) : null}

      {party.bringEnabled ? (
        <View style={{ gap: 8 }}>
          <View style={styles.sectionHead}>
            <T variant="section" accessibilityRole="header">Qui ramène quoi</T>
            {party.items.length ? (
              <T variant="captionStrong" color={colors.inkMuted}>
                {`${complete} / ${party.items.length} au complet`}
              </T>
            ) : null}
          </View>
          <Link href={`/soiree/${party.id}/apporter`} asChild>
            <Pressable accessibilityRole="link" accessibilityLabel="Gérer qui ramène quoi">
              <Card>
                {party.items.length ? (
                  party.items.map((it) => (
                    <CardRow key={it.id}>
                      <View style={{ flex: 1, gap: 4 }}>
                        <T variant="label">{it.label}</T>
                        <Progress value={it.reserved} max={it.quantity} small />
                      </View>
                      {it.complete ? (
                        <View style={styles.takenPill}>
                          <T variant="captionStrong">complet</T>
                        </View>
                      ) : (
                        <View style={styles.freePill}>
                          <T variant="captionStrong" color={colors.inkMuted}>{`${it.reserved} / ${it.quantity}`}</T>
                        </View>
                      )}
                    </CardRow>
                  ))
                ) : null}
                <CardRow last>
                  <T variant="label" style={{ flex: 1 }} color={missing ? colors.ink : colors.inkMuted}>
                    {party.items.length
                      ? missing
                        ? `Il manque encore : ${missing}`
                        : 'Tout est réservé'
                      : 'Ajoute ce qu’il faut ramener, avec les quantités'}
                  </T>
                  <Icon name="chevronRight" size={18} strokeWidth={2} />
                </CardRow>
              </Card>
            </Pressable>
          </Link>
        </View>
      ) : null}

      <Link href={`/soiree/${party.id}/cadeau`} asChild>
        <Pressable style={styles.guestsLink} accessibilityRole="link">
          <Icon name="gift" />
          <View style={{ flex: 1 }}>
            <T variant="label">Cadeau commun</T>
            <T variant="small" color={colors.inkMuted}>
              {party.gift?.enabled
                ? `${party.gift.raised} €${party.gift.goal ? ` sur ${party.gift.goal} €` : ''} · ${party.gift.ideas.length} idée${party.gift.ideas.length > 1 ? 's' : ''}${party.gift.surprise ? ' · surprise' : ''}`
                : 'Cagnotte, idées et votes, en surprise'}
            </T>
          </View>
          <Icon name="chevronRight" size={18} strokeWidth={2} />
        </Pressable>
      </Link>

      <Link href={`/soiree/${party.id}/invites`} asChild>
        <Pressable style={styles.guestsLink} accessibilityRole="link">
          {answered.length ? <AvatarStack people={answered.slice(0, 3)} /> : <Icon name="users" />}
          <T variant="label" style={{ flex: 1 }}>
            {party.guests.length ? `Voir les ${party.guests.length} réponses` : 'Pas encore de réponse'}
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
