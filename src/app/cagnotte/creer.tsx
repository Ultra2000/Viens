import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ApiError } from '@/api/client';
import { AddField, Button, Card, CardRow, Chip, HandNote, IconButton, PosterArt, potMotif, Screen, T, TextField } from '@/components';
import { currencyInfo, formatNumber, useMyCurrency } from '@/data/money';
import { NO_PAYMENT, paymentBody, phoneIsValid } from '@/data/payment';
import { deadlineLabel, MAX_POT_IDEAS, POT_OCCASIONS, potTitle } from '@/data/pots';
import { createPot } from '@/data/store';
import type { PotOccasion } from '@/data/types';
import { parseOccasion } from '@/data/wishes';
import { CurrencyField } from '@/screens/CurrencyField';
import { PaymentFields } from '@/screens/PaymentFields';
import { AccountGate, FormError } from '@/screens/StateViews';
import { colors, fonts, posterColorLabels, posterColors, radius, shadow, space, stroke, type PosterColor } from '@/theme';

const COLORS: PosterColor[] = ['pink', 'lime', 'lilac', 'tangerine'];

/** Lancer un cadeau commun sans soirée : pour qui, l'objectif, des idées, puis un lien à partager. */
export default function CreerCagnotte() {
  return (
    <AccountGate>
      <Formulaire />
    </AccountGate>
  );
}

function Formulaire() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [occasion, setOccasion] = useState<PotOccasion>('anniversaire');
  // null : le nom suit le prénom et l'occasion ; sinon, celui écrit à la main.
  const [customTitle, setCustomTitle] = useState<string | null>(null);
  const [color, setColor] = useState<PosterColor>(POT_OCCASIONS[0].color);
  const [goal, setGoal] = useState('');
  const [currency, setCurrency] = useState(useMyCurrency());
  const [pay, setPay] = useState(NO_PAYMENT);
  const [day, setDay] = useState('');
  const [note, setNote] = useState('');
  const [idea, setIdea] = useState('');
  const [ideas, setIdeas] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const title = customTitle ?? potTitle(occasion, name);
  const deadlineOn = parseOccasion(day);
  const deadlineInvalid = day.trim() !== '' && !deadlineOn;
  const canCreate = name.trim().length > 0 && title.trim().length > 0 && !deadlineInvalid && phoneIsValid(pay.payPhone) && !busy;

  function pickOccasion(id: PotOccasion) {
    // La couleur suit l'occasion tant qu'on ne l'a pas changée.
    if (POT_OCCASIONS.some((o) => o.id === occasion && o.color === color)) {
      setColor(POT_OCCASIONS.find((o) => o.id === id)!.color);
    }
    setOccasion(id);
  }

  function addIdea() {
    const label = idea.trim();
    if (!label) return;
    if (ideas.some((i) => i.toLowerCase() === label.toLowerCase())) {
      setError('Cette idée est déjà dans la liste.');
      return;
    }
    setError(null);
    setIdeas((all) => [...all, label]);
    setIdea('');
  }

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const pot = await createPot({
        title,
        for: name.trim(),
        occasion,
        color,
        goal: Number.parseInt(goal, 10) || null,
        currency,
        ...paymentBody(pay),
        deadlineOn,
        note: note.trim() || null,
        ideas,
      });
      router.replace(`/cagnotte/${pot.id}`);
    } catch (e) {
      setError(e instanceof ApiError ? (Object.values(e.fields)[0]?.[0] ?? e.message) : 'Une erreur est survenue.');
      setBusy(false);
    }
  }

  return (
    <Screen
      gap={14}
      footer={
        <View style={{ gap: 10 }}>
          <FormError message={error} />
          <T variant="small" color={colors.inkMuted} style={{ textAlign: 'center' }}>
            Chacun te paie directement. Kichill ne touche jamais à l’argent.
          </T>
          <Button icon="gift" onPress={create} disabled={!canCreate} shadowColor={posterColors[color]}>
            {busy ? 'Un instant…' : 'Lancer le cadeau commun'}
          </Button>
        </View>
      }
    >
      <View style={styles.header}>
        <IconButton icon="chevronLeft" label="Retour" onPress={close} />
        <T variant="cardTitle" accessibilityRole="header" style={{ flex: 1 }}>
          Cadeau commun
        </T>
        <HandNote rotate={5}>on se cotise</HandNote>
      </View>

      <TextField
        label="Pour qui ?"
        value={name}
        onChangeText={setName}
        placeholder="Ex. Léa"
        autoCapitalize="words"
        maxLength={40}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -space[5], flexGrow: 0 }}
        contentContainerStyle={{ paddingHorizontal: space[5], gap: 8 }}
        accessibilityRole="radiogroup"
        accessibilityLabel="Occasion"
      >
        {POT_OCCASIONS.map((o) => (
          <Chip key={o.id} role="radio" variant={occasion === o.id ? 'selected' : 'default'} onPress={() => pickOccasion(o.id)}>
            {o.label}
          </Chip>
        ))}
      </ScrollView>

      <View style={[styles.cover, { backgroundColor: posterColors[color] }]}>
        <PosterArt motif={potMotif(occasion)} color={color} size={112} style={styles.coverShapes} />
        <View style={styles.coverLabel}>
          <T variant="smallBold" nativeID="label-nom-cagnotte">
            Nom du cadeau commun
          </T>
        </View>
        <TextInput
          value={title}
          onChangeText={setCustomTitle}
          aria-labelledby="label-nom-cagnotte"
          accessibilityLabel="Nom du cadeau commun"
          maxLength={60}
          multiline
          style={styles.coverInput}
        />
      </View>

      <View accessibilityRole="radiogroup" accessibilityLabel="Couleur" style={styles.row}>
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

      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <TextField
            label={`Objectif (${currencyInfo(currency).symbol})`}
            value={goal}
            onChangeText={(v) => setGoal(v.replace(/[^0-9]/g, ''))}
            placeholder={`Ex. ${formatNumber(currencyInfo(currency).goalExample)}`}
            keyboardType="number-pad"
            maxLength={9}
          />
        </View>
        <View style={{ flex: 1 }}>
          <TextField
            label="Avant le"
            value={day}
            onChangeText={setDay}
            placeholder="JJ/MM"
            keyboardType="numbers-and-punctuation"
            maxLength={10}
          />
        </View>
      </View>
      {day.trim() ? (
        <T variant="small" color={deadlineInvalid ? colors.danger : colors.inkMuted} style={{ marginTop: -8 }}>
          {deadlineInvalid ? 'Écris la date comme 15/01.' : deadlineOn ? `On participe ${deadlineLabel(deadlineOn)}` : ''}
        </T>
      ) : null}

      <CurrencyField value={currency} onChange={setCurrency} />

      <View style={{ gap: 4 }}>
        <PaymentFields value={pay} onChange={setPay} currency={currency} linkLabel="Ton lien de paiement (facultatif)" />
        <T variant="small" color={colors.inkMuted}>
          Facultatif. Affiché à ceux qui participent, pour qu’ils t’envoient leur part.
        </T>
      </View>

      <View style={{ gap: 8 }}>
        <T variant="section" accessibilityRole="header">
          {ideas.length ? `Idées de cadeau · ${ideas.length}` : 'Idées de cadeau'}
        </T>
        <T variant="small" color={colors.inkMuted} style={{ marginTop: -4 }}>
          Facultatif : chacun vote pour sa préférée, tu choisis à la fin.
        </T>
        {ideas.length ? (
          <Card>
            {ideas.map((label, i) => (
              <CardRow key={label} last={i === ideas.length - 1}>
                <T variant="bodyStrong" style={{ flex: 1 }}>
                  {label}
                </T>
                <IconButton icon="close" label={`Retirer ${label}`} onPress={() => setIdeas((all) => all.filter((x) => x !== label))} />
              </CardRow>
            ))}
          </Card>
        ) : null}
        {ideas.length < MAX_POT_IDEAS ? (
          <AddField
            value={idea}
            onChangeText={(v) => {
              setIdea(v);
              setError(null);
            }}
            onAdd={addIdea}
            label="Proposer une idée"
            addLabel="Ajouter l’idée"
            placeholder={ideas.length ? '+ Une autre idée' : 'Ex. un appareil photo instantané'}
            maxLength={60}
          />
        ) : null}
      </View>

      <TextField
        label="Un petit mot (facultatif)"
        value={note}
        onChangeText={setNote}
        placeholder="Ex. Chut, on lui offre le jour de son départ !"
        multiline
        maxLength={280}
      />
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
  coverShapes: { position: 'absolute', right: 4, top: 4 },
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
    right: 100,
    bottom: 10,
    fontFamily: fonts.display,
    fontSize: 24,
    lineHeight: 26,
    letterSpacing: -1,
    color: colors.ink,
    padding: 0,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  swatch: { width: 36, height: 36, borderRadius: 18, borderColor: colors.ink },
});
