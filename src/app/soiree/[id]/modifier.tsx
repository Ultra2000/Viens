import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ApiError } from '@/api/client';
import { Button, Card, CardRow, DatePicker, EventPoster, Icon, IconButton, partyMotif, Screen, Stepper, Switch, T, TextField } from '@/components';
import { isOver, MAX_PLUS_ONES } from '@/data/parties';
import { formatPill, formatShort, upcomingWeekendEvenings } from '@/data/format';
import { currencyInfo, useMyCurrency } from '@/data/money';
import { confirmAction, notify } from '@/data/notify';
import { paymentBody, paymentForm, phoneIsValid } from '@/data/payment';
import { removeCover, uploadCover, type PickedPhoto } from '@/data/photos';
import { deleteParty, updateParty, useParty, type PartyPatch } from '@/data/store';
import type { Party } from '@/data/types';
import { NotFound } from '@/screens/NotFound';
import { PaymentFields } from '@/screens/PaymentFields';
import { pickedCover, PosterPhotoButtons } from '@/screens/PosterPhotoButtons';
import type { PhotoPlace } from '@/screens/PosterPhotoPlacer';
import { ErrorScreen, FormError, LoadingScreen } from '@/screens/StateViews';
import { colors, fonts, posterColorLabels, posterColors, radius, stroke, type PosterColor } from '@/theme';

const COLORS: PosterColor[] = ['pink', 'lime', 'lilac', 'tangerine'];

/** Modifier ou supprimer une soirée (vue hôte). */
export default function ModifierSoiree() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: party, loading, error, reload } = useParty(id);

  if (!party && loading) return <LoadingScreen />;
  if (!party && error === 'Introuvable.') return <NotFound />;
  if (!party) return <ErrorScreen message={error ?? 'Soirée introuvable.'} onRetry={reload} />;
  // La clé recrée le formulaire si la soirée change d'identifiant.
  return <Formulaire key={party.id} party={party} />;
}

function Formulaire({ party }: { party: Party }) {
  const router = useRouter();
  const [title, setTitle] = useState(party.title);
  const [color, setColor] = useState<PosterColor>(party.color);
  /** Nouvelle photo de l'affiche, ou « none » pour la retirer ; nulle : on n'y touche pas. */
  const [photo, setPhoto] = useState<PickedPhoto | 'none' | null>(null);
  /** Nouvelle place de la photo sur l'affiche ; nulle : on n'y touche pas. */
  const [photoPlace, setPhotoPlace] = useState<PhotoPlace | null>(null);
  const [at, setAt] = useState(party.at);
  /** Date choisie au calendrier, en plus des suggestions. */
  const [added, setAdded] = useState<string | null>(null);
  const [calendar, setCalendar] = useState(false);
  const [place, setPlace] = useState(party.place ?? '');
  const [city, setCity] = useState(party.city);
  const [address, setAddress] = useState(party.address ?? '');
  const [approval, setApproval] = useState(party.addressApproval);
  const [description, setDescription] = useState(party.description ?? '');
  const [bring, setBring] = useState(party.bringEnabled);
  const [kitty, setKitty] = useState(party.kittyEnabled);
  const [plusOnes, setPlusOnes] = useState(party.maxPlusOnes);
  const currency = useMyCurrency();
  const [pay, setPay] = useState(() =>
    paymentForm({ url: party.kittyUrl, payPhone: party.kittyPhone, payNetwork: party.kittyNetwork }),
  );
  const [busy, setBusy] = useState<'save' | 'delete' | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Date actuelle + les prochains week-ends, sans doublon.
  const suggestions = useMemo(() => upcomingWeekendEvenings(3), []);
  const dateChoices = [party.at, added].reduce<string[]>(
    (all, d) => (d && !all.some((x) => sameTime(x, d)) ? [...all, d] : all),
    [...suggestions],
  );
  dateChoices.sort((a, b) => new Date(a).getTime() - new Date(b).getTime());

  const accent = posterColors[color];
  const shownPhoto =
    photo === 'none' ? null : photo ? pickedCover(photo, photoPlace) : party.cover && { ...party.cover, ...photoPlace };
  const kittyPay = paymentBody(pay);
  const kittyValid = !kitty || !kittyPay.url || /^https:\/\/\S+\.\S+$/.test(kittyPay.url);
  const canSave = title.trim().length > 0 && city.trim().length > 0 && kittyValid && (!kitty || phoneIsValid(pay.payPhone)) && !busy;

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace(`/soiree/${party.id}`);
  }

  /** N'envoie que ce qui a changé. */
  function changes(): PartyPatch {
    const patch: PartyPatch = {};
    const text = (v: string) => v.trim() || null;
    if (title.trim() !== party.title) patch.title = title.trim();
    if (color !== party.color) patch.color = color;
    // Une nouvelle photo part avec sa place ; ici, celle d'avant qu'on a seulement déplacée.
    if (!photo && party.cover && photoPlace && (photoPlace.x !== party.cover.x || photoPlace.y !== party.cover.y)) {
      patch.coverX = photoPlace.x;
      patch.coverY = photoPlace.y;
    }
    if (at && party.at && !sameTime(at, party.at)) patch.startsAt = at;
    if (text(place) !== party.place) patch.place = text(place);
    if (city.trim() !== party.city) patch.city = city.trim();
    if (text(address) !== party.address) patch.address = text(address);
    if (approval !== party.addressApproval) patch.addressApproval = approval;
    if (text(description) !== party.description) patch.description = text(description);
    if (bring !== party.bringEnabled) patch.bringEnabled = bring;
    if (kitty !== party.kittyEnabled) patch.kittyEnabled = kitty;
    if (plusOnes !== party.maxPlusOnes) patch.maxPlusOnes = plusOnes;
    // Cagnotte coupée : on garde ce qui était enregistré, sans le montrer.
    if (kitty) {
      if (kittyPay.url !== party.kittyUrl) patch.kittyUrl = kittyPay.url;
      if (kittyPay.payPhone !== party.kittyPhone) patch.kittyPhone = kittyPay.payPhone;
      if (kittyPay.payNetwork !== party.kittyNetwork) patch.kittyNetwork = kittyPay.payNetwork;
    }
    return patch;
  }

  async function save() {
    const patch = changes();
    if (Object.keys(patch).length === 0 && !photo) return close();
    setBusy('save');
    setError(null);
    try {
      if (photo === 'none') {
        if (party.cover) await removeCover(party.id);
      } else if (photo) await uploadCover(party.id, photo, photoPlace);
      setPhoto(null);
      if (Object.keys(patch).length) await updateParty(party.id, patch);
      close();
    } catch (e) {
      setError(
        e instanceof ApiError
          ? (e.field('photo') ?? e.field('kittyPhone') ?? e.field('kittyUrl') ?? e.field('title') ?? e.field('city') ?? e.field('startsAt') ?? e.message)
          : 'Une erreur est survenue.',
      );
      setBusy(null);
    }
  }

  async function remove() {
    const ok = await confirmAction(
      'Supprimer la soirée ?',
      `« ${party.title} » et toutes les réponses seront effacées. Le lien d’invitation ne marchera plus.${
        !isOver(party) && party.guests.some((g) => g.rsvp !== 'no') ? ' Les invités qui comptaient venir seront prévenus.' : ''
      }`,
      'Supprimer',
    );
    if (!ok) return;
    setBusy('delete');
    setError(null);
    try {
      const { told, toTell } = await deleteParty(party.id);
      router.dismissTo('/');
      const lines = [
        told ? `${told} invité${told > 1 ? 's' : ''} prévenu${told > 1 ? 's' : ''}.` : null,
        toTell.length ? `À prévenir toi-même (ni compte, ni e-mail) : ${toTell.join(', ')}.` : null,
      ].filter(Boolean);
      if (lines.length) notify('Soirée annulée', lines.join('\n'));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Une erreur est survenue.');
      setBusy(null);
    }
  }

  return (
    <Screen
      gap={16}
      footer={
        <View style={{ gap: 8 }}>
          <FormError message={error} />
          <Button onPress={save} disabled={!canSave} shadowColor={accent}>
            {busy === 'save' ? 'Enregistrement…' : 'Enregistrer'}
          </Button>
        </View>
      }
    >
      <View style={styles.header}>
        <IconButton icon="chevronLeft" label="Retour" onPress={close} />
        <T variant="cardTitle" accessibilityRole="header">Modifier la soirée</T>
      </View>

      <EventPoster
        title={title.trim() || party.title}
        color={color}
        photo={shownPhoto}
        motif={partyMotif(party.kind)}
        height={150}
        titleSize={32}
        pop
      />

      <TextField label="Nom de la soirée" value={title} onChangeText={setTitle} maxLength={40} />

      <View style={{ gap: 6 }}>
        <T variant="label">Couleur de l’affiche</T>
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
        <View style={{ marginTop: 6 }}>
          <PosterPhotoButtons
            photo={shownPhoto}
            title={title.trim() || party.title}
            color={color}
            motif={partyMotif(party.kind)}
            onPick={(p) => {
              setPhoto(p);
              setPhotoPlace(null);
            }}
            onPlace={setPhotoPlace}
            onRemove={() => {
              setPhoto('none');
              setPhotoPlace(null);
            }}
          />
        </View>
      </View>

      <View style={{ gap: 6 }}>
        <T variant="label" accessibilityRole="header">Quand ?</T>
        {at ? (
          <>
            <View style={styles.dates} accessibilityRole="radiogroup" accessibilityLabel="Date de la soirée">
              {dateChoices.map((d) => {
                const on = sameTime(d, at);
                return (
                  <Pressable
                    key={d}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={formatShort(d)}
                    onPress={() => setAt(d)}
                    style={[styles.date, { backgroundColor: on ? accent : colors.surface }]}
                  >
                    <T variant="captionStrong" style={{ fontFamily: fonts.sansBold }}>{formatPill(d, suggestions)}</T>
                  </Pressable>
                );
              })}
              <Pressable accessibilityRole="button" onPress={() => setCalendar(true)} style={[styles.date, styles.dateAdd]}>
                <Icon name="calendar" size={16} />
                <T variant="captionStrong">Autre date ou heure</T>
              </Pressable>
            </View>
            <T variant="small" color={colors.inkMuted}>
              {formatShort(at)}
            </T>
            <DatePicker
              visible={calendar}
              value={at}
              accent={accent}
              onClose={() => setCalendar(false)}
              onPick={(d) => {
                setAdded(d);
                setAt(d);
              }}
            />
          </>
        ) : (
          <T variant="body" color={colors.inkSoft}>
            Date en sondage : choisis-la depuis la page de la soirée, quand tes invités auront voté.
          </T>
        )}
      </View>

      <TextField label="Lieu" value={place} onChangeText={setPlace} placeholder="Ex. Chez moi" maxLength={120} />
      <TextField label="Ville" value={city} onChangeText={setCity} placeholder="Ex. Juvisy-sur-Orge" maxLength={120} />
      <View style={{ gap: 4 }}>
        <TextField
          label="Adresse exacte"
          value={address}
          onChangeText={setAddress}
          placeholder="Numéro, rue, code, étage…"
          maxLength={255}
          autoComplete="street-address"
          textContentType="fullStreetAddress"
        />
        <T variant="small" color={colors.inkMuted}>
          Visible seulement par ceux qui ont répondu oui ou peut-être.
        </T>
      </View>
      <Card>
        <CardRow last>
          <View style={{ flex: 1 }}>
            <T variant="label">Valider les réponses</T>
            <T variant="small" color={colors.inkMuted} style={{ fontFamily: fonts.sans }}>
              Tu approuves chaque invité avant qu’il voie l’adresse
            </T>
          </View>
          <Switch label="Valider les réponses avant de montrer l’adresse" value={approval} onValueChange={setApproval} knobColor={accent} />
        </CardRow>
      </Card>
      <TextField
        label="Un mot pour tes invités"
        value={description}
        onChangeText={setDescription}
        placeholder="Le programme, le dress code, le code de la porte…"
        maxLength={2000}
        multiline
      />

      <Card>
        <CardRow>
          <View style={{ flex: 1 }}>
            <T variant="label">Qui ramène quoi</T>
            <T variant="small" color={colors.inkMuted} style={{ fontFamily: fonts.sans }}>
              Les invités choisissent dans ta liste
            </T>
          </View>
          <Switch label="Activer qui ramène quoi" value={bring} onValueChange={setBring} knobColor={accent} />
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
        <CardRow last>
          <View style={{ flex: 1 }}>
            <T variant="label">Cagnotte</T>
            <T variant="small" color={colors.inkMuted} style={{ fontFamily: fonts.sans }}>
              {currencyInfo(currency).networks.length ? 'Numéro Mobile Money ou lien' : `Lien ${currencyInfo(currency).payment}`}
            </T>
          </View>
          <Switch label="Activer la cagnotte" value={kitty} onValueChange={setKitty} knobColor={accent} />
        </CardRow>
      </Card>

      {kitty ? (
        <View style={{ gap: 4 }}>
          <PaymentFields value={pay} onChange={setPay} currency={currency} linkLabel="Lien de la cagnotte" />
          {!kittyValid ? (
            <T variant="small" color={colors.danger}>
              Le lien doit commencer par https://
            </T>
          ) : null}
        </View>
      ) : null}


      <Button
        variant="ghost"
        onPress={remove}
        disabled={!!busy}
        style={{ alignSelf: 'flex-start', marginLeft: -8 }}
      >
        {busy === 'delete' ? 'Suppression…' : 'Supprimer la soirée'}
      </Button>
    </Screen>
  );
}

function sameTime(a: string, b: string) {
  return new Date(a).getTime() === new Date(b).getTime();
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  swatch: { width: 36, height: 36, borderRadius: 18, borderColor: colors.ink },
  dates: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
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
  dateAdd: { flexDirection: 'row', gap: 6, backgroundColor: colors.surface, borderStyle: 'dashed' },
});
