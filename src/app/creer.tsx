import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Circle } from 'react-native-svg';
import { Button, Card, CardRow, Chip, HandNote, IconButton, Screen, Switch, T, TextField } from '@/components';
import { formatDay, formatShort, upcomingWeekendEvenings } from '@/data/format';
import { registerForPush } from '@/data/push';
import { createParty } from '@/data/store';
import type { PartyKind } from '@/data/types';
import { FormError } from '@/screens/StateViews';
import {
  colors,
  fonts,
  posterColorLabels,
  posterColors,
  radius,
  shadow,
  space,
  stroke,
  type PosterColor,
} from '@/theme';

const KINDS: { id: PartyKind; label: string; title: string }[] = [
  { id: 'cremaillere', label: 'Crémaillère', title: 'Crémaillère' },
  { id: 'anniv', label: "Anniv'", title: 'Mon anniv' },
  { id: 'afterwork', label: 'Afterwork', title: 'Afterwork' },
  { id: 'evjf', label: 'EVJF / EVG', title: 'EVJF' },
  { id: 'bde', label: 'Soirée BDE', title: 'Soirée BDE' },
];

const COLORS: PosterColor[] = ['pink', 'lime', 'lilac', 'tangerine'];

/** 2 · Créer une soirée */
export default function Creer() {
  const router = useRouter();
  const suggestions = useMemo(() => upcomingWeekendEvenings(8), []);

  const [title, setTitle] = useState('Crémaillère');
  const [kind, setKind] = useState<PartyKind>('cremaillere');
  const [color, setColor] = useState<PosterColor>('pink');
  const [poll, setPoll] = useState(true);
  const [dateCount, setDateCount] = useState(3);
  const [dates, setDates] = useState<string[]>(suggestions.slice(0, 2));
  const [where, setWhere] = useState('');
  const [bring, setBring] = useState(true);
  const [kitty, setKitty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cover = posterColors[color];

  function pickKind(k: (typeof KINDS)[number]) {
    // Le titre suit le type tant que l'utilisateur ne l'a pas personnalisé.
    if (KINDS.some((x) => x.title === title)) setTitle(k.title);
    setKind(k.id);
  }

  function toggleDate(at: string) {
    if (!poll) return setDates([at]);
    setDates((d) => (d.includes(at) ? d.filter((x) => x !== at) : [...d, at].sort()));
  }

  function switchMode(nextPoll: boolean) {
    setPoll(nextPoll);
    if (!nextPoll) setDates((d) => d.slice(0, 1));
  }

  const canCreate = title.trim().length > 0 && dates.length > 0 && (!poll || dates.length >= 2);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const party = await createParty({ title, color, kind, dates, poll, where, bringEnabled: bring, kittyEnabled: kitty });
      router.replace(`/soiree/${party.id}`);
      // Le bon moment pour demander : il veut savoir quand ses invités répondent.
      registerForPush({ ask: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Une erreur est survenue.');
      setBusy(false);
    }
  }

  return (
    <Screen
      gap={14}
      footer={
        <Button onPress={submit} disabled={!canCreate || busy} shadowColor={cover}>
          {busy ? 'Création…' : 'Créer et partager le lien'}
        </Button>
      }
    >
      <View style={styles.header}>
        <IconButton icon="chevronLeft" label="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <T variant="cardTitle" accessibilityRole="header">Nouvelle soirée</T>
      </View>

      <View style={[styles.cover, { backgroundColor: cover }]}>
        <Svg width={120} height={120} viewBox="0 0 120 120" style={styles.coverShapes} aria-hidden>
          <Circle cx={100} cy={18} r={44} fill={colors.ink} />
          <Circle cx={52} cy={92} r={22} fill={colors.surface} stroke={colors.ink} strokeWidth={stroke} />
        </Svg>
        <View style={styles.coverLabel}>
          <T variant="smallBold" nativeID="label-nom">Nom de la soirée</T>
        </View>
        <TextInput
          value={title}
          onChangeText={setTitle}
          aria-labelledby="label-nom"
          accessibilityLabel="Nom de la soirée"
          maxLength={40}
          style={styles.coverInput}
        />
      </View>

      <View style={styles.row}>
        <View accessibilityRole="radiogroup" accessibilityLabel="Couleur de l'affiche" style={styles.row}>
          {COLORS.map((c) => (
            <Pressable
              key={c}
              accessibilityRole="radio"
              accessibilityLabel={posterColorLabels[c]}
              accessibilityState={{ checked: c === color }}
              onPress={() => setColor(c)}
              hitSlop={4}
              style={[styles.swatch, { backgroundColor: posterColors[c], borderWidth: c === color ? 3 : stroke }]}
            />
          ))}
        </View>
        <HandNote rotate={-4} size={21} style={{ marginLeft: 6 }}>choisis ton vibe</HandNote>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -space[5] }}
        contentContainerStyle={{ paddingHorizontal: space[5], gap: 8 }}
        accessibilityRole="radiogroup"
        accessibilityLabel="Type de soirée"
      >
        {KINDS.map((k) => (
          <Chip key={k.id} role="radio" variant={kind === k.id ? 'selected' : 'default'} onPress={() => pickKind(k)}>
            {k.label}
          </Chip>
        ))}
      </ScrollView>

      <View style={{ gap: 6 }}>
        <T variant="label" accessibilityRole="header">Quand ?</T>
        <View style={styles.segment} accessibilityRole="radiogroup">
          {[
            { v: false, label: 'Date fixe' },
            { v: true, label: 'Sondage de dates' },
          ].map((o) => (
            <Pressable
              key={o.label}
              accessibilityRole="radio"
              accessibilityState={{ checked: poll === o.v }}
              onPress={() => switchMode(o.v)}
              style={[styles.segmentOpt, poll === o.v && { backgroundColor: colors.ink }]}
            >
              <T
                style={{
                  fontFamily: poll === o.v ? fonts.sansBold : fonts.sansSemiBold,
                  fontSize: 13,
                  color: poll === o.v ? colors.surface : colors.ink,
                }}
              >
                {o.label}
              </T>
            </Pressable>
          ))}
        </View>
        <View style={styles.dates}>
          {suggestions.slice(0, dateCount).map((at) => {
            const on = dates.includes(at);
            return (
              <Pressable
                key={at}
                accessibilityRole={poll ? 'checkbox' : 'radio'}
                accessibilityState={{ checked: on }}
                accessibilityLabel={formatShort(at)}
                onPress={() => toggleDate(at)}
                style={[styles.date, on ? { backgroundColor: cover } : styles.dateOff]}
              >
                <T variant="captionStrong" style={{ fontFamily: fonts.sansBold }}>{formatDay(at)}</T>
              </Pressable>
            );
          })}
          {dateCount < suggestions.length ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => setDateCount((n) => n + 1)}
              style={[styles.date, styles.dateAdd]}
            >
              <T variant="captionStrong">+ date</T>
            </Pressable>
          ) : null}
        </View>
        <T variant="small" color={colors.inkMuted}>
          {poll
            ? `${dates.length} date${dates.length > 1 ? 's' : ''} proposée${dates.length > 1 ? 's' : ''} · tes invités votent`
            : dates[0]
              ? formatShort(dates[0])
              : 'Choisis une date'}
        </T>
      </View>

      <TextField label="Où ?" value={where} onChangeText={setWhere} placeholder="Adresse ou « chez moi »" />

      <Card>
        <CardRow>
          <View style={{ flex: 1 }}>
            <T variant="label">Qui ramène quoi</T>
            <T variant="small" color={colors.inkMuted} style={{ fontFamily: fonts.sans }}>
              Tu dis quoi et combien, tes invités réservent
            </T>
          </View>
          <Switch label="Activer qui ramène quoi" value={bring} onValueChange={setBring} knobColor={cover} />
        </CardRow>
        <CardRow last>
          <View style={{ flex: 1 }}>
            <T variant="label">Cagnotte</T>
            <T variant="small" color={colors.inkMuted} style={{ fontFamily: fonts.sans }}>
              Lien Lydia, Wero ou PayPal
            </T>
          </View>
          <Switch label="Activer la cagnotte" value={kitty} onValueChange={setKitty} knobColor={cover} />
        </CardRow>
      </Card>
      <FormError message={error} />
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
    right: 90,
    bottom: 8,
    fontFamily: fonts.display,
    fontSize: 34,
    letterSpacing: -1,
    color: colors.ink,
    padding: 0,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  swatch: { width: 36, height: 36, borderRadius: 18, borderColor: colors.ink },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.md,
    padding: 3,
  },
  segmentOpt: { flex: 1, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  dates: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  date: {
    minWidth: 76,
    flexGrow: 1,
    height: 40,
    borderRadius: radius.sm,
    borderWidth: stroke,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  dateOff: { backgroundColor: colors.surface },
  dateAdd: { backgroundColor: colors.surface, borderStyle: 'dashed', borderColor: colors.ink },
});
