import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { Link, type Href } from 'expo-router';
import { giftMotif, PosterArt, potMotif, Progress, Screen, T, wishlistMotif } from '@/components';
import { exchangeLabel, leadingIdea, themeColor } from '@/data/gifts';
import { money } from '@/data/money';
import { isOver } from '@/data/parties';
import { deadlineLabel } from '@/data/pots';
import { useGiftExchanges, useParties, usePots, useWishlists } from '@/data/store';
import type { GiftExchange, Party, PartyGift, Pot, Wishlist } from '@/data/types';
import { occasionLabel } from '@/data/wishes';
import { ErrorScreen, LoadingScreen } from '@/screens/StateViews';
import { colors, posterColors, radius, shadow, stroke } from '@/theme';

/** Onglet Cadeaux : mes listes d'envies, les tirages et les cagnottes en cours, et de quoi en lancer. */
export default function Cadeaux() {
  const exchanges = useGiftExchanges();
  const parties = useParties();
  const wishlists = useWishlists();
  const standalone = usePots();

  const loading = exchanges.loading || parties.loading || wishlists.loading || standalone.loading;
  const error = exchanges.error ?? parties.error ?? wishlists.error ?? standalone.error;
  const anyData = !!(exchanges.data || parties.data || wishlists.data || standalone.data);
  if (!anyData && loading) return <LoadingScreen />;
  if (!anyData && error) {
    return (
      <ErrorScreen
        message={error}
        onRetry={() => {
          exchanges.reload();
          parties.reload();
          wishlists.reload();
          standalone.reload();
        }}
      />
    );
  }

  // En cours : l'échange n'a pas encore eu lieu, la soirée du cadeau non plus.
  const draws = (exchanges.data ?? []).filter((g) => !isOver({ at: g.exchangeAt }));
  const pots = (parties.data ?? []).filter(
    (p): p is Party & { gift: PartyGift } => p.isHost && !!p.gift?.enabled && !isOver(p),
  );
  const lists = wishlists.data ?? [];
  const kitties = standalone.data ?? [];
  const before = lists.length + kitties.length + draws.length;
  const empty = before + pots.length === 0;

  return (
    <Screen
      gap={10}
      refreshControl={
        <RefreshControl
          refreshing={loading && anyData}
          onRefresh={() => {
            exchanges.reload();
            parties.reload();
            wishlists.reload();
            standalone.reload();
          }}
          tintColor={colors.ink}
        />
      }
    >
      <View style={styles.header}>
        <T variant="screenTitle" accessibilityRole="header">Cadeaux</T>
        <T variant="body" color={colors.inkMuted}>Listes d’envies, tirages et cagnottes</T>
      </View>

      {empty ? (
        <T variant="body" color={colors.inkMuted} style={{ paddingVertical: 8 }}>
          Rien en cours. Crée ta liste d’envies, lance un tirage entre potes, ou un cadeau commun où chacun met sa part.
        </T>
      ) : null}

      {lists.map((w, i) => (
        <WishlistCard key={w.id} wishlist={w} pop={i === 0} />
      ))}
      {kitties.map((p, i) => (
        <KittyCard key={p.id} pot={p} pop={lists.length === 0 && i === 0} />
      ))}
      {draws.map((g, i) => (
        <DrawCard key={g.id} gift={g} pop={lists.length + kitties.length === 0 && i === 0} />
      ))}
      {pots.map((p, i) => (
        <PotCard key={p.id} party={p} pop={before === 0 && i === 0} />
      ))}

      <View style={styles.launch}>
        <T variant="section" accessibilityRole="header">Lancer</T>
        <View style={styles.tiles}>
          <LaunchTile href="/liste/creer" title="Liste d’envies" text="Tes amis choisissent quoi t’offrir" />
          <LaunchTile href="/tirage/creer" title="Tirage de cadeaux" text="Chacun offre à quelqu’un, au hasard" />
          <LaunchTile
            href={{ pathname: '/nouveau', params: { choix: 'cadeau' } }}
            title="Cadeau commun"
            text="Tout le monde se cotise pour une personne"
          />
        </View>
      </View>
    </Screen>
  );
}

/** Ma liste d'envies : combien de cadeaux sont déjà pris (jamais par qui). */
function WishlistCard({ wishlist, pop }: { wishlist: Wishlist; pop: boolean }) {
  const total = wishlist.items.length;
  const taken = wishlist.items.filter((i) => i.taken).length;
  const details = [wishlist.occasionOn ? occasionLabel(wishlist.occasionOn) : null, `${total} envie${total > 1 ? 's' : ''}`]
    .filter(Boolean)
    .join(' · ');
  return (
    <Link href={`/liste/${wishlist.id}`} asChild>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`Liste d’envies ${wishlist.title}, ${details}, ${taken} sur ${total} pris`}
        style={StyleSheet.flatten([styles.card, { backgroundColor: posterColors[wishlist.color] }, pop && styles.pop])}
      >
        <PosterArt motif={wishlistMotif(wishlist.occasion)} color={wishlist.color} size={72} style={styles.art} />
        <View style={[styles.pill, { backgroundColor: colors.surface }]}>
          <T variant="smallBold">Liste d’envies</T>
        </View>
        <T variant="cardTitle" numberOfLines={1} style={styles.title}>
          {wishlist.title}
        </T>
        <T variant="captionStrong" numberOfLines={1}>
          {details}
        </T>
        <View style={styles.progressRow}>
          <View style={{ flex: 1 }}>
            <Progress value={taken} max={Math.max(total, 1)} small />
          </View>
          <T variant="smallBold">{`${taken} / ${total} pris`}</T>
        </View>
      </Pressable>
    </Link>
  );
}

/** Un cadeau commun sans soirée : pour qui, l'idée en tête, la cagnotte face à l'objectif. */
function KittyCard({ pot, pop }: { pot: Pot; pop: boolean }) {
  const chosen = pot.ideas.find((i) => i.id === pot.chosenIdeaId);
  const top = leadingIdea(pot.ideas);
  const details = [
    `pour ${pot.for}`,
    chosen ? chosen.label : top ? `${top.label} en tête` : null,
    deadlineLabel(pot.deadlineOn),
  ]
    .filter(Boolean)
    .join(' · ');
  const amount = pot.goal
    ? `${money(pot.raised, pot.currency)} / ${money(pot.goal, pot.currency)}`
    : `${money(pot.raised, pot.currency)} réunis`;
  return (
    <Link href={`/cagnotte/${pot.id}`} asChild>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`Cadeau commun ${pot.title}, ${details}, ${amount}`}
        style={StyleSheet.flatten([styles.card, { backgroundColor: posterColors[pot.color] }, pop && styles.pop])}
      >
        <PosterArt motif={potMotif(pot.occasion)} color={pot.color} size={72} style={styles.art} />
        <View style={[styles.pill, { backgroundColor: colors.surface }]}>
          <T variant="smallBold">Cadeau commun</T>
        </View>
        <T variant="cardTitle" numberOfLines={1} style={styles.title}>
          {pot.title}
        </T>
        <T variant="captionStrong" numberOfLines={1}>
          {details}
        </T>
        <View style={styles.progressRow}>
          <View style={{ flex: 1 }}>
            {pot.goal ? <Progress value={pot.raised} max={pot.goal} small color={colors.ink} /> : null}
          </View>
          <T variant="smallBold">{amount}</T>
        </View>
      </Pressable>
    </Link>
  );
}

/** Un tirage : thème en couleur, budget, date de l'échange, qui a déjà vu son tirage. */
function DrawCard({ gift, pop }: { gift: GiftExchange; pop: boolean }) {
  const seen = gift.participants.filter((p) => p.revealed).length;
  const total = gift.participants.length;
  const details = [gift.budget ? money(gift.budget, gift.currency) : null, exchangeLabel(gift)].filter(Boolean).join(' · ');
  return (
    <Link href={`/tirage/${gift.id}`} asChild>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`Tirage ${gift.title}, ${details}, ${seen} sur ${total} ont vu leur tirage`}
        style={StyleSheet.flatten([styles.card, { backgroundColor: posterColors[themeColor(gift.theme)] }, pop && styles.pop])}
      >
        <PosterArt motif={giftMotif(gift.theme)} color={themeColor(gift.theme)} size={72} style={styles.art} />
        <View style={[styles.pill, { backgroundColor: colors.surface }]}>
          <T variant="smallBold">Tirage</T>
        </View>
        <T variant="cardTitle" numberOfLines={1} style={styles.title}>
          {gift.title}
        </T>
        <T variant="captionStrong" numberOfLines={1}>
          {details}
        </T>
        <View style={styles.progressRow}>
          <View style={{ flex: 1 }}>
            <Progress value={seen} max={total} small />
          </View>
          <T variant="smallBold">{`${seen} / ${total} ont vu leur tirage`}</T>
        </View>
      </Pressable>
    </Link>
  );
}

/** Un cadeau commun : l'idée en tête, la cagnotte face à l'objectif. */
function PotCard({ party, pop }: { party: Party & { gift: PartyGift }; pop: boolean }) {
  const gift = party.gift;
  const chosen = gift.ideas.find((i) => i.id === gift.chosenIdeaId);
  const top = leadingIdea(gift.ideas);
  const idea = chosen
    ? `Idée retenue : ${chosen.label}`
    : top
      ? `${top.label} en tête des votes`
      : gift.ideas.length
        ? `${gift.ideas.length} idée${gift.ideas.length > 1 ? 's' : ''} à voter`
        : 'Pas encore d’idée';
  const amount = gift.goal
    ? `${money(gift.raised, gift.currency)} / ${money(gift.goal, gift.currency)}`
    : `${money(gift.raised, gift.currency)} récoltés`;
  const href: Href = `/soiree/${party.id}/cadeau`;
  return (
    <Link href={href} asChild>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`Cadeau commun, ${party.title}, ${idea}, ${amount}`}
        style={StyleSheet.flatten([styles.card, { backgroundColor: colors.surface }, pop && styles.pop])}
      >
        <View style={[styles.pill, { backgroundColor: colors.lime }]}>
          <T variant="smallBold">{gift.surprise ? 'Cadeau commun · surprise' : 'Cadeau commun'}</T>
        </View>
        <T variant="cardTitle" numberOfLines={1} style={styles.title}>
          {party.title}
        </T>
        <T variant="caption" color={colors.inkMuted} numberOfLines={1}>
          {idea}
        </T>
        <View style={styles.progressRow}>
          {gift.goal ? (
            <View style={{ flex: 1 }}>
              <Progress value={gift.raised} max={gift.goal} small color={colors.partyPink} />
            </View>
          ) : (
            <View style={{ flex: 1 }} />
          )}
          <T variant="smallBold">{amount}</T>
        </View>
      </Pressable>
    </Link>
  );
}

function LaunchTile({ href, title, text }: { href: Href; title: string; text: string }) {
  return (
    <Link href={href} asChild>
      <Pressable accessibilityRole="link" style={styles.tile}>
        <T variant="label" style={{ fontFamily: 'DMSans_800ExtraBold' }}>
          {title}
        </T>
        <T variant="small" color={colors.inkMuted}>
          {text}
        </T>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  header: { paddingTop: 8, marginBottom: 8 },
  card: {
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 14,
    overflow: 'hidden',
  },
  pop: { boxShadow: shadow.pop },
  art: { position: 'absolute', right: 8, top: 6 },
  pill: {
    alignSelf: 'flex-start',
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  title: { marginTop: 10, marginRight: 72, fontSize: 22, lineHeight: 26 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  launch: { gap: 8, marginTop: 10 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: {
    flexGrow: 1,
    flexBasis: 150,
    gap: 4,
    padding: 12,
    borderRadius: radius.lg,
    borderWidth: stroke,
    borderStyle: 'dashed',
    borderColor: colors.ink,
    backgroundColor: colors.surface,
  },
});
