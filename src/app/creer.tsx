import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Card, CardRow, Chip, DatePicker, HandNote, Icon, IconButton, partyMotif, Screen, Stepper, Switch, T, TextField } from '@/components';
import { currencyInfo, useMyCurrency } from '@/data/money';
import { MAX_PLUS_ONES } from '@/data/parties';
import { formatPill, formatShort, upcomingWeekendEvenings } from '@/data/format';
import { NO_PAYMENT, paymentBody, phoneIsValid } from '@/data/payment';
import { registerForPush } from '@/data/push';
import { notify } from '@/data/notify';
import { uploadCover, type PickedPhoto } from '@/data/photos';
import { createParty, useParty } from '@/data/store';
import type { PartyKind } from '@/data/types';
import { PaymentFields } from '@/screens/PaymentFields';
import { pickedCover, PosterPhotoButtons } from '@/screens/PosterPhotoButtons';
import type { PhotoPlace } from '@/screens/PosterPhotoPlacer';
import { PosterTitleField } from '@/screens/PosterTitleField';
import { AccountGate, FormError } from '@/screens/StateViews';
import {
  colors,
  fonts,
  posterColorLabels,
  posterColors,
  radius,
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

/** Dates d'un sondage, au plus (comme l'API). */
const MAX_DATES = 10;

const COLORS: PosterColor[] = ['pink', 'lime', 'lilac', 'tangerine'];

/** Préremplissage quand on part d'une ancienne soirée (15 · « Organiser une nouvelle soirée »). */
type FromParams = {
  from?: string;
  fromTitle?: string;
  title?: string;
  color?: PosterColor;
  kind?: PartyKind;
  /** Reprendre la photo de l'affiche. */
  cover?: '0' | '1';
  where?: string;
  city?: string;
  address?: string;
  approval?: '0' | '1';
  bring?: '0' | '1';
  copyItems?: '0' | '1';
  reinvite?: 'came' | 'all' | '';
  invited?: string;
};

/** 2 · Créer une soirée */
export default function Creer() {
  return (
    <AccountGate>
      <Formulaire />
    </AccountGate>
  );
}

function Formulaire() {
  const router = useRouter();
  const from = useLocalSearchParams<FromParams>();
  const suggestions = useMemo(() => upcomingWeekendEvenings(3), []);

  const [title, setTitle] = useState(from.title || 'Crémaillère');
  const [kind, setKind] = useState<PartyKind>(KINDS.some((k) => k.id === from.kind) ? from.kind! : 'cremaillere');
  const [color, setColor] = useState<PosterColor>(COLORS.includes(from.color!) ? from.color! : 'pink');
  const { data: source } = useParty(from.from);
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  /** Place de la photo sur l'affiche ; nulle tant qu'on ne l'a pas déplacée. */
  const [place, setPlace] = useState<PhotoPlace | null>(null);
  const [keepCover, setKeepCover] = useState(from.cover === '1');
  const [poll, setPoll] = useState(true);
  /** Dates choisies au calendrier, en plus des suggestions. */
  const [added, setAdded] = useState<string[]>([]);
  const [calendar, setCalendar] = useState(false);
  const [dates, setDates] = useState<string[]>(suggestions.slice(0, 2));
  const [where, setWhere] = useState(from.where || from.city || '');
  const [address, setAddress] = useState(from.address ?? '');
  const [bring, setBring] = useState(from.bring !== '0');
  const [kitty, setKitty] = useState(false);
  const currency = useMyCurrency();
  const [pay, setPay] = useState(NO_PAYMENT);
  const [approval, setApproval] = useState(from.approval === '1');
  const [plusOnes, setPlusOnes] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cover = posterColors[color];
  /** La photo choisie, sinon celle de l'ancienne soirée si on la garde. */
  const shownPhoto = photo ? pickedCover(photo, place) : keepCover && source?.cover ? { ...source.cover, ...place } : null;

  function pickKind(k: (typeof KINDS)[number]) {
    // Le titre suit le type tant que l'utilisateur ne l'a pas personnalisé.
    if (KINDS.some((x) => x.title === title)) setTitle(k.title);
    setKind(k.id);
  }

  function toggleDate(at: string) {
    if (!poll) return setDates([at]);
    setDates((d) => (d.includes(at) ? d.filter((x) => x !== at) : [...d, at].sort()));
  }

  function addDate(at: string) {
    if (!suggestions.includes(at)) setAdded((d) => (d.includes(at) ? d : [...d, at]));
    setDates((d) => (poll ? [...new Set([...d, at])].sort() : [at]));
  }

  function switchMode(nextPoll: boolean) {
    setPoll(nextPoll);
    if (!nextPoll) setDates((d) => d.slice(0, 1));
  }

  const full = poll && dates.length >= MAX_DATES;
  const kittyPay = paymentBody(kitty ? pay : NO_PAYMENT);
  const kittyLink = kittyPay.url;
  const kittyValid = !kittyLink || /^https:\/\/\S+\.\S+$/.test(kittyLink);
  const canCreate = kittyValid && phoneIsValid(kittyPay.payPhone ?? '') && title.trim().length > 0 && dates.length > 0 && (!poll || dates.length >= 2);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      // La ville de l'ancienne soirée ne suit que si le lieu n'a pas changé.
      const samePlace = !!from.from && where.trim() === (from.where || from.city || '');
      const party = await createParty({
        title,
        color,
        kind,
        dates,
        poll,
        where,
        address: address.trim(),
        bringEnabled: bring,
        kittyEnabled: kitty,
        kittyUrl: kittyLink,
        kittyPhone: kittyPay.payPhone,
        kittyNetwork: kittyPay.payNetwork,
        addressApproval: approval,
        maxPlusOnes: plusOnes,
        ...(samePlace ? { city: from.city } : {}),
        ...(from.from
          ? {
              fromPartyId: from.from,
              copyItems: from.copyItems === '1',
              copyCover: keepCover && !photo,
              ...(keepCover && !photo && place ? { coverX: place.x, coverY: place.y } : {}),
              reinvite: from.reinvite || undefined,
            }
          : {}),
      });
      // La soirée existe déjà : une photo qui ne part pas ne doit pas la bloquer.
      if (photo) {
        await uploadCover(party.id, photo, place).catch((e: unknown) =>
          notify(
            'Soirée créée, sans la photo',
            `${e instanceof Error ? e.message : 'La photo n’est pas partie.'} Tu peux la remettre dans « Modifier la soirée ».`,
          ),
        );
      }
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
        <View style={{ gap: 8 }}>
          <FormError message={error} />
          <Button onPress={submit} disabled={!canCreate || busy} shadowColor={cover}>
            {busy ? 'Création…' : 'Créer et partager le lien'}
          </Button>
        </View>
      }
    >
      <View style={styles.header}>
        <IconButton icon="chevronLeft" label="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <View style={{ flex: 1 }}>
          <T variant="cardTitle" accessibilityRole="header">Nouvelle soirée</T>
          {from.from ? (
            <T variant="caption" color={colors.inkMuted} numberOfLines={1}>
              {`À partir de : ${from.fromTitle ?? ''}`}
            </T>
          ) : null}
        </View>
      </View>

      <PosterTitleField value={title} onChange={setTitle} color={color} motif={partyMotif(kind)} photo={shownPhoto} />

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
      <PosterPhotoButtons
        photo={shownPhoto}
        title={title.trim() || 'Ma soirée'}
        color={color}
        motif={partyMotif(kind)}
        onPick={(p) => {
          setPhoto(p);
          setPlace(null);
        }}
        onPlace={setPlace}
        onRemove={() => {
          setPhoto(null);
          setPlace(null);
          setKeepCover(false);
        }}
      />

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
          {[...suggestions, ...added].sort().map((at) => {
            const on = dates.includes(at);
            return (
              <Pressable
                key={at}
                accessibilityRole={poll ? 'checkbox' : 'radio'}
                accessibilityState={{ checked: on }}
                accessibilityLabel={formatShort(at)}
                onPress={() => toggleDate(at)}
                disabled={full && !on}
                style={[styles.date, on ? { backgroundColor: cover } : styles.dateOff]}
              >
                <T variant="captionStrong" style={{ fontFamily: fonts.sansBold }}>{formatPill(at, suggestions)}</T>
              </Pressable>
            );
          })}
          {full ? null : (
            <Pressable accessibilityRole="button" onPress={() => setCalendar(true)} style={[styles.date, styles.dateAdd]}>
              <Icon name="calendar" size={16} />
              <T variant="captionStrong">{poll ? 'Ajouter une date' : 'Autre date ou heure'}</T>
            </Pressable>
          )}
        </View>
        <DatePicker
          visible={calendar}
          value={poll ? null : dates[0]}
          accent={cover}
          onClose={() => setCalendar(false)}
          onPick={addDate}
        />
        <T variant="small" color={colors.inkMuted}>
          {poll
            ? `${dates.length} date${dates.length > 1 ? 's' : ''} proposée${dates.length > 1 ? 's' : ''} · tes invités votent`
            : dates[0]
              ? formatShort(dates[0])
              : 'Choisis une date'}
        </T>
      </View>

      <View style={{ gap: 6 }}>
        <TextField label="Où ?" value={where} onChangeText={setWhere} placeholder="Ex. Chez moi, Lyon" maxLength={120} />
        <T variant="small" color={colors.inkMuted}>Visible par tous ceux qui ont le lien.</T>
      </View>
      <View style={{ gap: 6 }}>
        <TextField
          label="Adresse exacte (facultatif)"
          value={address}
          onChangeText={setAddress}
          placeholder="Ex. 12 rue des Lilas, code 4821"
          maxLength={255}
        />
        <T variant="small" color={colors.inkMuted}>
          {approval ? 'Visible seulement par les invités que tu valides.' : 'Visible seulement par ceux qui viennent ou hésitent.'}
        </T>
      </View>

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
        <CardRow>
          <View style={{ flex: 1 }}>
            <T variant="label">Accompagnants</T>
            <T variant="small" color={colors.inkMuted} style={{ fontFamily: fonts.sans }}>
              {plusOnes ? `Jusqu’à ${plusOnes} personne${plusOnes > 1 ? 's' : ''} en plus par invité` : 'Chacun vient seul'}
            </T>
          </View>
          <Stepper label="Personnes en plus par invité" value={plusOnes} onChange={setPlusOnes} max={MAX_PLUS_ONES} highlight />
        </CardRow>
        <CardRow>
          <View style={{ flex: 1 }}>
            <T variant="label">Valider les réponses</T>
            <T variant="small" color={colors.inkMuted} style={{ fontFamily: fonts.sans }}>
              L’adresse n’apparaît qu’aux invités que tu approuves
            </T>
          </View>
          <Switch label="Valider les réponses avant de montrer l’adresse" value={approval} onValueChange={setApproval} knobColor={cover} />
        </CardRow>
        <CardRow last>
          <View style={{ flex: 1 }}>
            <T variant="label">Cagnotte</T>
            <T variant="small" color={colors.inkMuted} style={{ fontFamily: fonts.sans }}>
              {currencyInfo(currency).networks.length ? 'Numéro Mobile Money ou lien' : `Lien ${currencyInfo(currency).payment}`}
            </T>
          </View>
          <Switch label="Activer la cagnotte" value={kitty} onValueChange={setKitty} knobColor={cover} />
        </CardRow>
      </Card>
      {kitty ? (
        <View style={{ gap: 6 }}>
          <PaymentFields value={pay} onChange={setPay} currency={currency} linkLabel="Lien de la cagnotte (facultatif)" />
          <T variant="small" color={kittyValid ? colors.inkMuted : colors.danger}>
            {kittyValid
              ? 'Tu peux aussi l’ajouter plus tard, dans « Modifier la soirée ».'
              : 'Colle le lien complet, il doit commencer par https://'}
          </T>
        </View>
      ) : null}
      {from.from && from.reinvite && Number(from.invited) > 0 ? (
        <T variant="small" color={colors.inkMuted}>
          {`${from.invited} ancien${Number(from.invited) > 1 ? 's' : ''} invité${Number(from.invited) > 1 ? 's' : ''} prévenu${Number(from.invited) > 1 ? 's' : ''} à la création, s’ils ont l’app. Aux autres, partage le lien.`}
        </T>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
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
  dateAdd: { flexDirection: 'row', gap: 6, backgroundColor: colors.surface, borderStyle: 'dashed', borderColor: colors.ink },
});
