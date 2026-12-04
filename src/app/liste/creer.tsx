import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Circle } from 'react-native-svg';
import { ApiError } from '@/api/client';
import { Button, Card, CardRow, HandNote, IconButton, Screen, T, TextField } from '@/components';
import { createWishlist, type WishItemInput } from '@/data/store';
import { MAX_WISH_ITEMS, occasionLabel, parseOccasion, wishDetails } from '@/data/wishes';
import { FormError } from '@/screens/StateViews';
import { WishItemForm } from '@/screens/WishItemForm';
import { colors, fonts, posterColorLabels, posterColors, radius, shadow, stroke, type PosterColor } from '@/theme';

const COLORS: PosterColor[] = ['pink', 'lime', 'lilac', 'tangerine'];

/** Créer sa liste d'envies : les cadeaux qui feraient plaisir, puis un lien à partager aux amis. */
export default function CreerListe() {
  const router = useRouter();
  const [title, setTitle] = useState('Mon anniversaire');
  const [color, setColor] = useState<PosterColor>('lilac');
  const [occasion, setOccasion] = useState('');
  const [note, setNote] = useState('');
  const [items, setItems] = useState<WishItemInput[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const occasionOn = parseOccasion(occasion);
  const occasionInvalid = occasion.trim() !== '' && !occasionOn;
  const canCreate = title.trim().length > 0 && items.length > 0 && !occasionInvalid && !busy;

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const wishlist = await createWishlist({
        title,
        color,
        occasionOn,
        note: note.trim() || null,
        items,
      });
      router.replace(`/liste/${wishlist.id}`);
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
          <T variant="small" color={colors.inkMuted} style={{ textAlign: 'center' }}>
            {items.length
              ? 'Tu verras ce qui est pris, jamais par qui.'
              : 'Ajoute au moins une envie pour créer ta liste.'}
          </T>
          <Button icon="heart" onPress={create} disabled={!canCreate} shadowColor={posterColors[color]}>
            {busy ? 'Un instant…' : 'Créer ma liste'}
          </Button>
        </View>
      }
    >
      <View style={styles.header}>
        <IconButton icon="chevronLeft" label="Retour" onPress={close} />
        <T variant="cardTitle" accessibilityRole="header" style={{ flex: 1 }}>
          Liste d’envies
        </T>
        <HandNote rotate={5}>fais-toi plaisir</HandNote>
      </View>

      <View style={[styles.cover, { backgroundColor: posterColors[color] }]}>
        <Svg width={120} height={120} viewBox="0 0 120 120" style={styles.coverShapes} aria-hidden>
          <Circle cx={100} cy={18} r={44} fill={colors.ink} />
          <Circle cx={52} cy={92} r={22} fill={colors.surface} stroke={colors.ink} strokeWidth={stroke} />
        </Svg>
        <View style={styles.coverLabel}>
          <T variant="smallBold" nativeID="label-nom-liste">
            Nom de la liste
          </T>
        </View>
        <TextInput
          value={title}
          onChangeText={setTitle}
          aria-labelledby="label-nom-liste"
          accessibilityLabel="Nom de la liste"
          maxLength={60}
          style={styles.coverInput}
        />
      </View>

      <View accessibilityRole="radiogroup" accessibilityLabel="Couleur de la liste" style={styles.row}>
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

      <View style={{ gap: 4 }}>
        <TextField
          label="Le jour J (facultatif)"
          value={occasion}
          onChangeText={setOccasion}
          placeholder="JJ/MM, ex. 15/01"
          keyboardType="numbers-and-punctuation"
          maxLength={10}
        />
        <T variant="small" color={occasionInvalid ? colors.danger : colors.inkMuted}>
          {occasionInvalid ? 'Écris la date comme 15/01.' : occasionOn ? occasionLabel(occasionOn) : 'Ton anniversaire, par exemple.'}
        </T>
      </View>

      <View style={{ gap: 8 }}>
        <T variant="section" accessibilityRole="header">
          {items.length ? `Tes envies · ${items.length}` : 'Tes envies'}
        </T>
        {items.length ? (
          <Card>
            {items.map((item, i) => (
              <CardRow key={`${item.label}-${i}`} last={i === items.length - 1}>
                <View style={{ flex: 1 }}>
                  <T variant="bodyStrong">{item.label}</T>
                  {wishDetails(item) ? (
                    <T variant="small" color={colors.inkMuted}>
                      {wishDetails(item)}
                    </T>
                  ) : null}
                </View>
                <IconButton icon="close" label={`Retirer ${item.label}`} onPress={() => setItems((all) => all.filter((_, j) => j !== i))} />
              </CardRow>
            ))}
          </Card>
        ) : null}
        {items.length < MAX_WISH_ITEMS ? (
          <WishItemForm submitLabel="Ajouter" onSubmit={(item) => setItems((all) => [...all, item])} />
        ) : null}
      </View>

      <TextField
        label="Un petit mot pour tes amis (facultatif)"
        value={note}
        onChangeText={setNote}
        placeholder="Ex. Pas d’obligation, venez surtout !"
        multiline
        maxLength={280}
      />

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
    right: 100,
    bottom: 10,
    fontFamily: fonts.display,
    fontSize: 26,
    letterSpacing: -1,
    color: colors.ink,
    padding: 0,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  swatch: { width: 36, height: 36, borderRadius: 18, borderColor: colors.ink },
});
