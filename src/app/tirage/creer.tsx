import { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';
import { useRouter } from 'expo-router';
import { ApiError } from '@/api/client';
import { AddField, Avatar, Button, Card, CardRow, Chip, DatePicker, giftMotif, HandNote, Icon, IconButton, PosterArt, Screen, T, TextField } from '@/components';
import { formatDate, initials, upcomingWeekendEvenings } from '@/data/format';
import { GIFT_THEMES, themeColor } from '@/data/gifts';
import { currencyInfo, formatNumber, maxDigits, moneyTitle, shortMoney, useMyCurrency } from '@/data/money';
import { useSession } from '@/data/session';
import { createGiftExchange, useParties } from '@/data/store';
import type { GiftTheme } from '@/data/types';
import { CurrencyField } from '@/screens/CurrencyField';
import { AccountGate, FormError } from '@/screens/StateViews';
import { colors, fonts, posterColors, radius, shadow, space, stroke, type PosterColor } from '@/theme';

const AVATAR_COLORS: PosterColor[] = ['lime', 'lilac', 'pink', 'tangerine'];
const MIN_PARTICIPANTS = 3;

interface ExchangeOption {
  key: string;
  label: string;
  partyId: string | null;
  at: string | null;
}

/** Le 24 décembre à 20h de cette année, s'il n'est pas passé. */
function christmasEve(now = new Date()) {
  const d = new Date(now.getFullYear(), 11, 24, 20, 0, 0);
  return d.getTime() > now.getTime() ? d.toISOString() : null;
}

/** 7 · Tirage de cadeaux — préparer (hôte) */
export default function PreparerTirage() {
  return (
    <AccountGate>
      <Formulaire />
    </AccountGate>
  );
}

function Formulaire() {
  const router = useRouter();
  const session = useSession();
  const hostName = session.status === 'signedIn' ? session.user.name : 'Toi';
  const { data: parties } = useParties();

  const [theme, setTheme] = useState<GiftTheme>('noel');
  const [title, setTitle] = useState(GIFT_THEMES[0].title);
  const [currency, setCurrency] = useState(useMyCurrency());
  const budgets = currencyInfo(currency).budgets;
  const [budget, setBudget] = useState<number | 'autre'>(budgets[1]);
  const [customBudget, setCustomBudget] = useState('');
  const [hostIn, setHostIn] = useState(true);
  const [names, setNames] = useState<string[]>([]);
  const [newName, setNewName] = useState('');
  const [adding, setAdding] = useState(true);
  const [exclusions, setExclusions] = useState<[string, string][]>([]);
  const [editingExclusions, setEditingExclusions] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [pickingDate, setPickingDate] = useState(false);
  const [calendar, setCalendar] = useState(false);
  /** Date choisie au calendrier. */
  const [added, setAdded] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nameInput = useRef<TextInputInstance>(null);

  // L'heure d'ouverture de l'écran : les choix de date ne bougent pas pendant qu'on le remplit.
  const [now] = useState(() => new Date());
  const options = useMemo<ExchangeOption[]>(() => {
    const mine = (parties ?? [])
      .filter((p) => p.isHost && p.at && new Date(p.at).getTime() > now.getTime())
      .map((p) => ({ key: `party:${p.id}`, label: `${formatDate(p.at!)} · ${p.title}`, partyId: p.id, at: p.at }));
    const eve = christmasEve(now);
    const dates = [...new Set([...(eve ? [eve] : []), ...upcomingWeekendEvenings(3, now), ...(added ? [added] : [])])].sort().map((at) => ({
      key: `date:${at}`,
      label: at === eve ? `${formatDate(at)} · réveillon` : formatDate(at),
      partyId: null,
      at,
    }));
    return [...mine, ...dates, { key: 'none', label: 'Pas encore de date', partyId: null, at: null }];
  }, [parties, now, added]);
  const [exchangeKey, setExchangeKey] = useState<string>(() => {
    const eve = christmasEve(now);
    return eve ? `date:${eve}` : 'none';
  });
  const exchange = options.find((o) => o.key === exchangeKey) ?? options[options.length - 1];

  const color = posterColors[GIFT_THEMES.find((t) => t.id === theme)!.color];
  const everyone = [...(hostIn ? [hostName] : []), ...names];
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const label = (name: string) => (hostIn && name === hostName ? 'Toi' : name);
  const budgetValue = budget === 'autre' ? Number.parseInt(customBudget, 10) || null : budget;
  const canLaunch = title.trim().length > 0 && everyone.length + (newName.trim() ? 1 : 0) >= MIN_PARTICIPANTS && !busy;

  function pickTheme(id: GiftTheme) {
    // Le nom suit le thème tant que l'utilisateur ne l'a pas personnalisé.
    if (GIFT_THEMES.some((t) => t.title === title)) setTitle(GIFT_THEMES.find((t) => t.id === id)!.title);
    setTheme(id);
  }

  function addName() {
    const name = newName.trim().replace(/\s+/g, ' ');
    if (!name) return;
    if (everyone.some((n) => same(n, name))) {
      setError(`${name} est déjà dans la liste. Ajoute une initiale pour les distinguer.`);
      return;
    }
    setError(null);
    setNames((n) => [...n, name]);
    setNewName('');
    nameInput.current?.focus();
  }

  function removeName(name: string) {
    if (name === hostName && hostIn) setHostIn(false);
    else setNames((n) => n.filter((x) => x !== name));
    setExclusions((ex) => ex.filter(([a, b]) => a !== name && b !== name));
    if (picked === name) setPicked(null);
  }

  function pickForExclusion(name: string) {
    if (!picked) return setPicked(name);
    if (picked === name) return setPicked(null);
    const exists = exclusions.some(([a, b]) => (a === picked && b === name) || (a === name && b === picked));
    if (!exists) setExclusions((ex) => [...ex, [picked, name]]);
    setPicked(null);
  }

  const exclusionSummary = exclusions.length
    ? exclusions.map(([a, b]) => `${label(a)} et ${label(b)}`).join(' · ') + ' ne se tirent pas entre eux'
    : 'Un couple, des colocs ? Évite qu’ils se tirent entre eux.';

  async function launch() {
    // Un prénom tapé sans appuyer sur « + » compte aussi.
    const pending = newName.trim().replace(/\s+/g, ' ');
    if (pending && everyone.some((n) => same(n, pending))) {
      setError(`${pending} est déjà dans la liste. Ajoute une initiale pour les distinguer.`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const gift = await createGiftExchange({
        title,
        theme,
        budget: budgetValue,
        currency,
        partyId: exchange.partyId,
        exchangeAt: exchange.partyId ? null : exchange.at,
        hostTakesPart: hostIn,
        participants: pending ? [...names, pending] : names,
        exclusions,
      });
      router.replace(`/tirage/${gift.id}`);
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
            Personne, même pas toi, ne saura qui offre à qui.
          </T>
          <Button icon="gift" onPress={launch} disabled={!canLaunch} shadowColor={color}>
            {busy ? 'Tirage en cours…' : 'Lancer le tirage'}
          </Button>
        </View>
      }
    >
      <View style={styles.header}>
        <IconButton icon="chevronLeft" label="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <T variant="cardTitle" accessibilityRole="header" style={{ flex: 1 }}>
          Tirage de cadeaux
        </T>
        <HandNote rotate={5}>ho ho ho</HandNote>
      </View>

      <View style={[styles.cover, { backgroundColor: color }]}>
        <PosterArt motif={giftMotif(theme)} color={themeColor(theme)} size={104} style={styles.coverArt} />
        <View style={styles.coverLabel}>
          <T variant="smallBold" nativeID="label-nom-tirage">Nom de l’échange</T>
        </View>
        <TextInput
          value={title}
          onChangeText={setTitle}
          aria-labelledby="label-nom-tirage"
          accessibilityLabel="Nom de l’échange"
          maxLength={40}
          style={styles.coverInput}
        />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -space[5], flexGrow: 0 }}
        contentContainerStyle={{ paddingHorizontal: space[5], gap: 8 }}
        accessibilityRole="radiogroup"
        accessibilityLabel="Thème"
      >
        {GIFT_THEMES.map((t) => (
          <Chip key={t.id} role="radio" variant={theme === t.id ? 'selected' : 'default'} onPress={() => pickTheme(t.id)}>
            {t.label}
          </Chip>
        ))}
      </ScrollView>

      <View style={{ gap: 6 }}>
        <T variant="label" accessibilityRole="header">{moneyTitle('Budget par cadeau', currency)}</T>
        <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel="Budget">
          {[...budgets, 'autre' as const].map((b) => {
            const on = budget === b;
            return (
              <Pressable
                key={b}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => setBudget(b)}
                style={[styles.pill, on && { backgroundColor: colors.ink }]}
              >
                <T variant="label" color={on ? colors.surface : colors.ink}>
                  {b === 'autre' ? 'Autre' : shortMoney(b, currency)}
                </T>
              </Pressable>
            );
          })}
        </View>
        {budget === 'autre' ? (
          <TextField
            label={`Montant en ${currencyInfo(currency).name}`}
            value={customBudget}
            onChangeText={(v) => setCustomBudget(v.replace(/[^0-9]/g, ''))}
            placeholder={`Ex. ${formatNumber(budgets[0] * 1.5)} (vide = pas de budget)`}
            keyboardType="number-pad"
            maxLength={maxDigits(currency)}
          />
        ) : null}
        <CurrencyField
          value={currency}
          onChange={(c) => {
            setCurrency(c);
            setCustomBudget('');
            if (budget !== 'autre') setBudget(currencyInfo(c).budgets[1]);
          }}
        />
      </View>

      <Card>
        <CardRow last={!pickingDate}>
          <Icon name="calendar" size={22} />
          <View style={{ flex: 1 }}>
            <T variant="small" color={colors.inkMuted}>Échange des cadeaux</T>
            <T variant="bodyStrong">{exchange.label}</T>
          </View>
          <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setPickingDate((v) => !v)}>
            <T variant="captionStrong" color={colors.violet}>{pickingDate ? 'OK' : 'Changer'}</T>
          </Pressable>
        </CardRow>
        {pickingDate
          ? options.map((o) => (
              <Pressable
                key={o.key}
                accessibilityRole="radio"
                accessibilityState={{ checked: o.key === exchange.key }}
                onPress={() => {
                  setExchangeKey(o.key);
                  setPickingDate(false);
                }}
              >
                <CardRow>
                  <View style={[styles.radio, o.key === exchange.key && { backgroundColor: colors.ink }]} />
                  <T variant={o.key === exchange.key ? 'label' : 'body'} style={{ flex: 1 }}>
                    {o.partyId ? `${o.label} (ta soirée)` : o.label}
                  </T>
                </CardRow>
              </Pressable>
            ))
          : null}
        {pickingDate ? (
          <Pressable accessibilityRole="button" onPress={() => setCalendar(true)}>
            <CardRow last>
              <Icon name="calendar" size={20} color={colors.violet} />
              <T variant="label" color={colors.violet}>Choisir une autre date</T>
            </CardRow>
          </Pressable>
        ) : null}
      </Card>
      <DatePicker
        visible={calendar}
        value={exchange.partyId ? null : exchange.at}
        withTime={false}
        accent={color}
        onClose={() => setCalendar(false)}
        onPick={(at) => {
          setAdded(at);
          setExchangeKey(`date:${at}`);
          setPickingDate(false);
        }}
      />

      <View style={{ gap: 8 }}>
        <View style={styles.sectionHead}>
          <T variant="label" accessibilityRole="header">{`Participants · ${everyone.length}`}</T>
          <T variant="small" color={everyone.length < MIN_PARTICIPANTS ? colors.danger : colors.inkMuted}>
            {MIN_PARTICIPANTS} minimum
          </T>
        </View>
        <View style={styles.wrap}>
          {everyone.map((name, i) => (
            <Pressable
              key={name}
              accessibilityRole="button"
              accessibilityLabel={`Retirer ${label(name)}`}
              onPress={() => removeName(name)}
              style={styles.person}
            >
              <Avatar person={{ name, initials: initials(name), color: AVATAR_COLORS[i % AVATAR_COLORS.length] }} size={30} />
              <T variant="label">{label(name)}</T>
              <T variant="label" color={colors.inkMuted} aria-hidden>
                ×
              </T>
            </Pressable>
          ))}
          {!hostIn ? (
            <Pressable accessibilityRole="button" onPress={() => setHostIn(true)} style={[styles.person, styles.dashed]}>
              <T variant="label">+ Moi aussi</T>
            </Pressable>
          ) : null}
          {!adding ? (
            <Pressable accessibilityRole="button" onPress={() => setAdding(true)} style={[styles.person, styles.dashed]}>
              <T variant="label">+ Ajouter</T>
            </Pressable>
          ) : null}
        </View>
        {adding ? (
          <AddField
            ref={nameInput}
            value={newName}
            onChangeText={(v) => {
              setNewName(v);
              setError(null);
            }}
            onAdd={addName}
            label="Prénom du participant"
            addLabel="Ajouter le participant"
            placeholder="Prénom, ex. Ines"
            autoCapitalize="words"
            maxLength={40}
          />
        ) : null}
      </View>

      <Card>
        <CardRow last={!editingExclusions}>
          <View style={{ flex: 1 }}>
            <T variant="label">Exclusions</T>
            <T variant="small" color={colors.inkMuted} style={{ fontFamily: fonts.sans }}>
              {exclusionSummary}
            </T>
          </View>
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => {
              setEditingExclusions((v) => !v);
              setPicked(null);
            }}
            disabled={everyone.length < 2}
          >
            <T variant="captionStrong" color={everyone.length < 2 ? colors.inkMuted : colors.violet}>
              {editingExclusions ? 'OK' : exclusions.length ? 'Modifier' : 'Ajouter'}
            </T>
          </Pressable>
        </CardRow>
        {editingExclusions ? (
          <CardRow last style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
            <T variant="small" color={colors.inkMuted}>
              {picked ? `Qui ne doit pas tirer ${label(picked)} (et inversement) ?` : 'Touche deux personnes qui ne doivent pas se tirer.'}
            </T>
            <View style={styles.wrap}>
              {everyone.map((name) => (
                <Chip key={name} variant={picked === name ? 'selected' : 'default'} onPress={() => pickForExclusion(name)}>
                  {label(name)}
                </Chip>
              ))}
            </View>
            {exclusions.map(([a, b]) => (
              <View key={`${a}|${b}`} style={styles.sectionHead}>
                <T variant="body">{`${label(a)} ⇄ ${label(b)}`}</T>
                <Chip onPress={() => setExclusions((ex) => ex.filter(([x, y]) => !(x === a && y === b)))}>Retirer</Chip>
              </View>
            ))}
          </CardRow>
        ) : null}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  coverArt: { position: 'absolute', right: 6, top: 4 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cover: {
    height: 110,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 24,
    boxShadow: shadow.pop,
    overflow: 'hidden',
  },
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
    right: 110,
    bottom: 8,
    fontFamily: fonts.display,
    fontSize: 28,
    letterSpacing: -1,
    color: colors.ink,
    padding: 0,
  },
  row: { flexDirection: 'row', gap: 8 },
  pill: {
    flex: 1,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: stroke,
    borderColor: colors.ink,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: stroke, borderColor: colors.ink },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  person: {
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 4,
    paddingRight: 12,
    borderRadius: radius.pill,
    borderWidth: stroke,
    borderColor: colors.ink,
    backgroundColor: colors.surface,
  },
  dashed: { borderStyle: 'dashed', backgroundColor: 'transparent', paddingLeft: 14 },
});
