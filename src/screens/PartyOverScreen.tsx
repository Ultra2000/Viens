import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Link, type Href } from 'expo-router';
import { AvatarStack, Button, Card, CardRow, EventPoster, HandNote, Icon, IconButton, partyMotif, Screen, StatCard, T } from '@/components';
import type { IconName } from '@/components/Icon';
import { formatAgo, formatLong } from '@/data/format';
import { shareLink } from '@/data/notify';
import type { Party } from '@/data/types';
import { colors, posterColors } from '@/theme';

/** 12 · Après la soirée (vue hôte) : le bilan, le merci, et « on remet ça ? ». */
export function PartyOverScreen({ party }: { party: Party }) {
  const accent = posterColors[party.color];
  const came = party.guests.filter((g) => g.rsvp === 'yes');
  const { count: photos, authors } = party.photos;
  const photoLink = `${party.shareUrl}/photos`;
  // Un message envoyé après le début de la soirée : le merci est parti.
  const thanked = party.messages.find((m) => new Date(m.at).getTime() > new Date(party.at!).getTime());

  return (
    <Screen
      gap={14}
      footer={
        <Button icon="plus" shadowColor={accent} href={`/soiree/${party.id}/refaire`}>
          Organiser une nouvelle soirée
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
            {`C’était ${formatLong(party.at!).split(' · ')[0].toLowerCase()}`}
          </T>
        </View>
      </View>

      <EventPoster title="Merci d’être venus" color={party.color} photo={party.cover} motif={partyMotif(party.kind)} height={100} titleSize={28} badge="Terminée" pop />

      <View accessibilityLabel="Bilan" style={styles.stats}>
        <StatCard value={party.counts.yes} label={party.counts.yes > 1 ? 'sont venus' : 'est venu'} highlight />
        <StatCard value={photos} label={photos > 1 ? 'photos' : 'photo'} />
        <StatCard value={authors} label={authors > 1 ? 'ont partagé' : 'a partagé'} />
      </View>

      <Card>
        <Row
          icon="image"
          href={`/soiree/${party.id}/photos`}
          title="Galerie photo"
          subtitle={photos ? `${photos} photo${photos > 1 ? 's' : ''} · choisis celles de l’album souvenir` : 'Pas encore de photo'}
        />
        <Row
          icon="gift"
          href={party.photos.count ? `/c/${party.code}/album` : `/soiree/${party.id}/photos`}
          title="Album souvenir"
          subtitle={party.photos.count ? 'Les plus belles photos, à partager' : 'Dès que les photos arrivent'}
        />
        <Pressable accessibilityRole="button" onPress={() => shareLink(`Les photos de ${party.title}`, photoLink)}>
          <CardRow>
            <Icon name="share" />
            <View style={{ flex: 1 }}>
              <T variant="label">Lien pour ajouter des photos</T>
              <T variant="small" color={colors.inkMuted} numberOfLines={1}>
                {photoLink.replace(/^https?:\/\//, '')}
              </T>
            </View>
            <Icon name="chevronRight" size={18} strokeWidth={2} />
          </CardRow>
        </Pressable>
        <Row
          icon="send"
          href={`/soiree/${party.id}/message?merci=1`}
          title="Message de remerciement"
          subtitle={
            thanked
              ? `Envoyé ${formatAgo(thanked.at)}`
              : came.length
              ? `Pour ${came.length === 1 ? 'celui ou celle' : `les ${came.length}`} qui ${came.length > 1 ? 'sont venus' : 'est venu'}`
              : 'Affiché en haut de l’invitation'
          }
        />
        {party.bringEnabled && party.items.length ? (
          <Row
            icon="check"
            href={`/soiree/${party.id}/apporter`}
            title="Qui a ramené quoi"
            subtitle={`${party.items.length} chose${party.items.length > 1 ? 's' : ''} sur la liste`}
          />
        ) : null}
        <Row
          last
          href={`/soiree/${party.id}/invites`}
          title={party.guests.length ? (party.guests.length > 1 ? `Voir les ${party.guests.length} réponses` : 'Voir la réponse') : 'Pas de réponse'}
          leading={came.length ? <AvatarStack people={came.slice(0, 3)} /> : <Icon name="users" />}
        />
      </Card>

      <HandNote rotate={-3} size={26} style={styles.note}>
        on remet ça ?
      </HandNote>
    </Screen>
  );
}

function Row({
  icon,
  leading,
  href,
  title,
  subtitle,
  last,
}: {
  icon?: IconName;
  leading?: ReactNode;
  href: Href;
  title: string;
  subtitle?: string;
  last?: boolean;
}) {
  return (
    <Link href={href} asChild>
      <Pressable accessibilityRole="link">
        <CardRow last={last}>
          {leading ?? (icon ? <Icon name={icon} /> : null)}
          <View style={{ flex: 1 }}>
            <T variant="label">{title}</T>
            {subtitle ? (
              <T variant="small" color={colors.inkMuted}>
                {subtitle}
              </T>
            ) : null}
          </View>
          <Icon name="chevronRight" size={18} strokeWidth={2} />
        </CardRow>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stats: { flexDirection: 'row', gap: 8 },
  note: { alignSelf: 'flex-end', marginRight: 8, marginTop: 4 },
});
