import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Svg, { Circle } from 'react-native-svg';
import { AvatarStack, Button, Card, CardRow, HandNote, IconButton, Screen, Switch, T } from '@/components';
import { useParty } from '@/data/store';
import type { Party } from '@/data/types';
import { NotFound } from '@/screens/NotFound';
import { ErrorScreen, LoadingScreen } from '@/screens/StateViews';
import { colors, fonts, posterColors, radius, shadow, stroke } from '@/theme';

/** 15 · Organiser une nouvelle soirée à partir d'une ancienne (vue hôte). */
export default function Refaire() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: party, loading, error, reload } = useParty(id);

  if (!party && loading) return <LoadingScreen />;
  if (!party && error === 'Introuvable.') return <NotFound />;
  if (!party) return <ErrorScreen message={error ?? 'Soirée introuvable.'} onRetry={reload} />;
  return <Formulaire party={party} />;
}

function Formulaire({ party }: { party: Party }) {
  const router = useRouter();
  const came = party.guests.filter((g) => g.rsvp === 'yes');
  const everyone = party.guests;

  const [title, setTitle] = useState(`${party.title}, le retour`.slice(0, 40));
  const [who, setWho] = useState<'came' | 'all'>(came.length ? 'came' : 'all');
  const [sameTheme, setSameTheme] = useState(true);
  const [sameItems, setSameItems] = useState(party.bringEnabled && party.items.length > 0);
  const [samePlace, setSamePlace] = useState(true);

  const invited = who === 'came' ? came : everyone;
  const color = sameTheme ? party.color : 'pink';
  const cover = posterColors[color];
  const placeLabel = party.place ?? party.city;

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace(`/soiree/${party.id}`);
  }

  function next() {
    router.push({
      pathname: '/creer',
      params: {
        from: party.id,
        fromTitle: party.title,
        title: title.trim() || party.title,
        ...(sameTheme ? { color: party.color, kind: party.kind } : {}),
        ...(samePlace ? { where: party.place ?? '', city: party.city, address: party.address ?? '' } : {}),
        bring: sameItems || party.bringEnabled ? '1' : '0',
        copyItems: sameItems ? '1' : '0',
        reinvite: invited.length ? who : '',
        invited: String(invited.length),
      },
    });
  }

  return (
    <Screen
      gap={14}
      footer={
        <View style={{ gap: 8 }}>
          <T variant="small" color={colors.inkMuted} style={{ textAlign: 'center' }}>
            Il ne reste qu’à choisir la date : fixe ou sondage.
          </T>
          <Button onPress={next} disabled={!title.trim()} shadowColor={cover}>
            {invited.length ? `Continuer · ${invited.length} invité${invited.length > 1 ? 's' : ''}` : 'Continuer'}
          </Button>
        </View>
      }
    >
      <View style={styles.header}>
        <IconButton icon="chevronLeft" label="Retour" onPress={close} />
        <View style={{ flex: 1 }}>
          <T variant="cardTitle" accessibilityRole="header">Nouvelle soirée</T>
          <T variant="caption" color={colors.inkMuted} numberOfLines={1}>
            {`À partir de : ${party.title}`}
          </T>
        </View>
      </View>

      <View style={[styles.cover, { backgroundColor: cover }]}>
        <Svg width={120} height={120} viewBox="0 0 120 120" style={styles.coverShapes} aria-hidden>
          <Circle cx={100} cy={18} r={44} fill={colors.ink} />
          <Circle cx={52} cy={92} r={22} fill={colors.surface} stroke={colors.ink} strokeWidth={stroke} />
        </Svg>
        <View style={styles.coverLabel}>
          <T variant="smallBold">Nom de la soirée</T>
        </View>
        <TextInput
          value={title}
          onChangeText={setTitle}
          accessibilityLabel="Nom de la nouvelle soirée"
          maxLength={40}
          style={styles.coverInput}
        />
      </View>

      {everyone.length ? (
        <View style={{ gap: 8 }}>
          <T variant="section" accessibilityRole="header">Inviter à nouveau</T>
          <Card style={{ padding: 12, gap: 10 }}>
            <View style={styles.segment} accessibilityRole="radiogroup">
              {[
                { v: 'came' as const, label: `Ceux venus · ${came.length}`, disabled: !came.length },
                { v: 'all' as const, label: `Tous les invités · ${everyone.length}`, disabled: false },
              ].map((o) => (
                <Pressable
                  key={o.v}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: who === o.v, disabled: o.disabled }}
                  disabled={o.disabled}
                  onPress={() => setWho(o.v)}
                  style={[styles.segmentOpt, who === o.v && { backgroundColor: colors.ink }]}
                >
                  <T
                    style={{
                      fontFamily: who === o.v ? fonts.sansBold : fonts.sansSemiBold,
                      fontSize: 13,
                      color: who === o.v ? colors.surface : o.disabled ? colors.inkMuted : colors.ink,
                    }}
                  >
                    {o.label}
                  </T>
                </Pressable>
              ))}
            </View>
            <View style={styles.row}>
              {invited.length ? (
                <AvatarStack people={invited.slice(0, 5)} more={invited.length > 5 ? invited.length - 5 : undefined} />
              ) : null}
              <T variant="small" color={colors.inkMuted} style={{ flex: 1 }}>
                Ceux qui ont l’app reçoivent une notification. Aux autres, tu partages le lien.
              </T>
            </View>
          </Card>
        </View>
      ) : null}

      <Card>
        <CardRow>
          <View style={{ flex: 1 }}>
            <T variant="label">Même thème et affiche</T>
            <T variant="small" color={colors.inkMuted} style={{ fontFamily: fonts.sans }}>
              Couleur et style de soirée
            </T>
          </View>
          <Switch label="Garder le même thème" value={sameTheme} onValueChange={setSameTheme} knobColor={cover} />
        </CardRow>
        {party.bringEnabled && party.items.length ? (
          <CardRow>
            <View style={{ flex: 1 }}>
              <T variant="label">Même « qui ramène quoi »</T>
              <T variant="small" color={colors.inkMuted} style={{ fontFamily: fonts.sans }} numberOfLines={2}>
                {party.items.map((i) => (i.quantity > 1 ? `${i.quantity} ${i.label}` : i.label)).join(', ')}
              </T>
            </View>
            <Switch label="Reprendre la liste qui ramène quoi" value={sameItems} onValueChange={setSameItems} knobColor={cover} />
          </CardRow>
        ) : null}
        <CardRow last>
          <View style={{ flex: 1 }}>
            <T variant="label">Même lieu</T>
            <T variant="small" color={colors.inkMuted} style={{ fontFamily: fonts.sans }} numberOfLines={1}>
              {party.address ? `${placeLabel} (adresse privée)` : placeLabel}
            </T>
          </View>
          <Switch label="Garder le même lieu" value={samePlace} onValueChange={setSamePlace} knobColor={cover} />
        </CardRow>
      </Card>

      <HandNote rotate={-4} size={24} style={styles.note}>
        en 2 clics
      </HandNote>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cover: {
    height: 120,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 22,
    boxShadow: shadow.pop,
    overflow: 'hidden',
  },
  coverShapes: { position: 'absolute', right: 0, top: 0 },
  coverLabel: {
    position: 'absolute',
    left: 16,
    top: 12,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  coverInput: {
    position: 'absolute',
    left: 14,
    right: 60,
    bottom: 8,
    fontFamily: fonts.display,
    fontSize: 30,
    letterSpacing: -1,
    color: colors.ink,
    padding: 0,
  },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.md,
    padding: 3,
  },
  segmentOpt: { flex: 1, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  note: { alignSelf: 'flex-end', marginRight: 8 },
});
