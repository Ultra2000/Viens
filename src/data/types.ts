/**
 * Formes des données renvoyées par l'API Laravel (api/app/Http/Resources).
 */
import type { PosterColor } from '@/theme';

export type Rsvp = 'yes' | 'maybe' | 'no';

export type PartyKind = 'cremaillere' | 'anniv' | 'afterwork' | 'evjf' | 'bde' | 'autre';

export interface Person {
  name: string;
  initials: string;
  color: PosterColor | 'white';
}

/** Les devises proposées (src/data/money.ts). */
export type Currency = 'EUR' | 'XOF' | 'XAF' | 'CAD' | 'CHF' | 'GBP' | 'USD';

export interface User {
  id: number;
  name: string;
  initials: string;
  email: string | null;
  hasEmail: boolean;
  /** Choisie dans « Moi » ; nulle : celle de la zone du téléphone. */
  currency: Currency | null;
}

export interface Guest extends Person {
  id: string;
  /** Nul pour un invité qui a seulement voté au sondage. */
  rsvp: Rsvp | null;
  /** Dates cochées au sondage ; 0 sans réponse : aucune date ne lui va. */
  dateVotes?: number;
  /** Accompagnants (« +2 »), et leurs prénoms s'il les a donnés. */
  plusOnes: number;
  plusOneNames: string[];
  /** « Vient avec +1 », « Ramène : chips »… */
  note: string | null;
  bring: string | null;
  /** Ce qu'il déclare donner au cadeau commun, dans la devise de la cagnotte. */
  giftAmount: number | null;
  /** L'organisateur a validé sa réponse (utile seulement si la soirée demande une validation). */
  approved: boolean;
  respondedAt: string | null;
}

/** Un invité qui ramène une partie d'une ligne. */
export interface BringTaker {
  name: string;
  initials: string;
  color: PosterColor;
  quantity: number;
  mine: boolean;
}

/** Une ligne de « qui ramène quoi » : 6 boissons, dont 4 déjà réservées… */
export interface BringItem {
  id: string;
  label: string;
  /** Quantité demandée. */
  quantity: number;
  /** Quantité déjà réservée par les invités. */
  reserved: number;
  complete: boolean;
  /** Prénom de l'invité qui l'a proposé ; nul si c'est une demande de l'organisateur. */
  proposedBy: string | null;
  takers: BringTaker[];
  /** Ce que je réserve (0 si rien). */
  mine: number;
  /** Le plus que je peux réserver, ma part comprise. */
  available: number;
}

export interface DateOption {
  id: string;
  /** ISO 8601 */
  at: string;
  votes: number;
}

export interface RsvpCounts {
  yes: number;
  maybe: number;
  no: number;
}

/** La photo de fond d'une affiche (url : lien qui expire). x et y : la partie à montrer quand elle est recadrée, en % (50 : au centre). */
export interface PosterCover {
  url: string;
  width: number | null;
  height: number | null;
  x: number;
  y: number;
}

/** Ce que les deux vues d'une soirée (organisateur et invité) ont en commun. */
interface PartyBase {
  code: string;
  title: string;
  color: PosterColor;
  /** Photo de fond de l'affiche ; nulle : l'affiche en couleur, avec son dessin. */
  cover: PosterCover | null;
  kind: PartyKind;
  host: Person;
  isHost: boolean;
  /** Date fixée (ISO 8601). Nulle tant que le sondage est ouvert. */
  at: string | null;
  pollRespondents: number | null;
  /** « Chez toi », « Un bar à Bastille »… */
  place: string | null;
  city: string;
  /** Adresse exacte : visible par l'organisateur, et par ceux qui ont répondu oui ou peut-être. */
  address: string | null;
  /** L'organisateur valide chaque réponse avant que l'invité voie l'adresse. */
  addressApproval: boolean;
  description: string | null;
  /** Derniers messages de l'organisateur, du plus récent au plus ancien. */
  messages: PartyMessage[];
  bringEnabled: boolean;
  kittyEnabled: boolean;
  kittyUrl: string | null;
  /** Numéro Mobile Money pour la cagnotte. */
  kittyPhone: string | null;
  kittyNetwork: string | null;
  /** L'organisateur accepte jusqu'à N personnes en plus par invité (0 : pas d'accompagnant). */
  maxPlusOnes: number;
  /** yes compte des personnes, accompagnants compris. */
  counts: RsvpCounts;
  /** Photos de la soirée, nombre de personnes qui en ont partagé, photos de l'album souvenir. */
  photos: { count: number; authors: number; album: number };
}

/** Une soirée dans « Mes soirées » (GET /parties). */
export interface Party extends PartyBase {
  id: string;
  shareUrl: string;
  /** Le code court à dire à voix haute (organisateur seulement) ; null s'il est coupé. */
  shortCode: string | null;
  /** Ma réponse quand je suis invité (et connecté). */
  me: { rsvp: Rsvp | null; bring: string | null } | null;
  dateOptions: DateOption[] | null;
  items: BringItem[];
  /** Vide si je ne suis pas l'organisateur. */
  guests: Guest[];
  /** Bloqués par l'organisateur (vide pour les invités). */
  blocked: HiddenPerson[];
  /** Le cadeau commun (organisateur seulement). */
  gift: PartyGift | null;
}

/** Une soirée vue depuis le lien public, sans compte (GET /invitations/<code>). */
export interface Invitation extends PartyBase {
  /** Quelques personnes qui viennent, par leurs initiales : le lien circule, les prénoms n'y sont pas. */
  coming: { initials: string; color: PosterColor }[];
  /** Il vient ou hésite, mais l'organisateur n'a pas encore validé sa réponse : l'adresse attend. */
  addressPending: boolean;
  dateOptions: (DateOption & { mine: boolean })[] | null;
  items: BringItem[];
  /** L'invité qui regarde, reconnu par son jeton. bring : « 2 boissons, chips ». */
  me: {
    name: string;
    rsvp: Rsvp | null;
    bring: string | null;
    plusOnes: number;
    plusOneNames: string[];
    /** Pour recevoir les infos de la soirée (facultatif). */
    email: string | null;
  } | null;
  /** Le cadeau commun, s'il est visible avec ce lien (mode surprise : lien des complices). */
  gift: InvitationGift | null;
}

/* ---------------------------------------------------------------- Cadeau commun */

export interface GiftIdea {
  id: string;
  label: string;
  votes: number;
  /** Mon vote (vue invité). */
  mine: boolean;
}

/** Comment payer l'organisateur : son lien (Lydia, Wero, PayPal…), son numéro Mobile Money, ou les deux. */
export interface PayInfo {
  url: string | null;
  payPhone: string | null;
  /** « MTN MoMo », « Orange Money »… */
  payNetwork: string | null;
}

interface GiftBase extends PayInfo {
  enabled: boolean;
  /** Pour qui est le cadeau (« Inès »). */
  for: string | null;
  /** Objectif, dans la devise de la cagnotte. */
  goal: number | null;
  /** La devise des montants, fixée par l'organisateur : la même pour tout le monde. */
  currency: Currency;
  /** La personne fêtée ne voit pas le cadeau. */
  surprise: boolean;
  /** Total déclaré par les invités, dans la devise de la cagnotte. */
  raised: number;
  contributors: number;
  /** L'idée validée par l'organisateur : les votes sont alors fermés. */
  chosenIdeaId: string | null;
  ideas: GiftIdea[];
}

/** Le cadeau commun vu par l'organisateur. */
export interface PartyGift extends GiftBase {
  /** Lien à envoyer à tout le monde sauf la personne fêtée. */
  accompliceUrl: string | null;
}

/** Le cadeau commun vu par un invité. */
export interface InvitationGift extends GiftBase {
  me: { ideaId: string | null; amount: number | null } | null;
}

/** Un message de l'organisateur à tous, affiché sur la page d'invitation. */
export interface PartyMessage {
  id: string;
  body: string;
  /** Date d'envoi, ISO 8601. */
  at: string;
}

/* ---------------------------------------------------------------- Tirage de cadeaux */

export type GiftTheme = 'noel' | 'bureau' | 'coloc' | 'libre';

/** Ce que l'organisateur et les participants voient tous d'un tirage. */
interface DrawBase {
  code: string;
  title: string;
  theme: GiftTheme;
  /** Budget par cadeau, nul si libre. */
  budget: number | null;
  currency: Currency;
  /** Date de l'échange (ISO 8601) : celle de la soirée choisie, ou une date libre. */
  exchangeAt: string | null;
  /** La soirée où se fait l'échange, s'il y en a une. */
  party: { title: string; place: string | null; city: string } | null;
  host: Person;
}

/** Un tirage vu par son organisateur (GET /gift-exchanges/<id>). Jamais qui offre à qui. */
export interface GiftExchange extends DrawBase {
  id: string;
  shareUrl: string;
  participants: (Person & {
    id: string;
    isHost: boolean;
    /** Quelqu'un s'est reconnu dans la liste (« C'est moi »). */
    claimed: boolean;
    /** Son lien personnel : il réserve directement son prénom, personne d'autre ne peut le prendre. */
    personalUrl: string;
    /** A ouvert son tirage. */
    revealed: boolean;
    wishesCount: number;
  })[];
  /** Paires de prénoms qui ne se tirent pas entre eux. */
  exclusions: [string, string][];
}

/** Un tirage vu depuis le lien de groupe, sans compte (GET /tirages/<code>). */
export interface GiftDraw extends DrawBase {
  participants: (Person & { id: string; claimed: boolean })[];
  /** La personne qui regarde, une fois qu'elle s'est reconnue. */
  me:
    | (Person & {
        id: string;
        wishes: string[];
        revealed: boolean;
        /** À qui j'offre : seulement après avoir ouvert mon tirage. */
        recipient: (Person & { wishes: string[] }) | null;
      })
    | null;
}

/* ---------------------------------------------------------------- Liste d'envies */

/** Un cadeau de la liste. taken : un ami l'a réservé (on ne sait jamais qui). */
export interface WishItem {
  id: string;
  label: string;
  /** Lien vers le produit. */
  url: string | null;
  /** Prix indicatif, dans la devise de la liste. */
  price: number | null;
  taken: boolean;
}

/** L'occasion d'une liste d'envies : elle choisit le dessin de l'affiche. */
export type WishlistOccasion = 'anniversaire' | 'noel' | 'naissance' | 'mariage' | 'autre';

interface WishlistBase {
  code: string;
  title: string;
  occasion: WishlistOccasion;
  color: PosterColor;
  /** Le jour J (AAAA-MM-JJ), facultatif. */
  occasionOn: string | null;
  /** Un petit mot pour les amis. */
  note: string | null;
  currency: Currency;
  owner: Person;
}

/** Une liste d'envies vue par la personne fêtée (GET /wishlists/<id>). */
export interface Wishlist extends WishlistBase {
  id: string;
  shareUrl: string;
  items: WishItem[];
}

/** Une liste d'envies vue depuis son lien, sans compte (GET /listes/<code>). */
export interface WishlistView extends WishlistBase {
  /** La personne qui regarde est la personne fêtée : elle ne réserve pas. */
  isOwner: boolean;
  /** mine : c'est moi qui l'offre. */
  items: (WishItem & { mine: boolean })[];
}

/* ---------------------------------------------------------------- Cadeau commun sans soirée */

/** L'occasion d'un cadeau commun sans soirée : elle choisit le dessin de l'affiche. */
export type PotOccasion = 'anniversaire' | 'depart' | 'naissance' | 'mariage' | 'autre';

interface PotBase {
  code: string;
  title: string;
  /** Pour qui est le cadeau (« Léa »). */
  for: string;
  occasion: PotOccasion;
  color: PosterColor;
  /** Objectif, dans la devise de la cagnotte. */
  goal: number | null;
  /** La devise des montants, fixée par l'organisateur : la même pour tout le monde. */
  currency: Currency;
  /** Avant quand participer (AAAA-MM-JJ). */
  deadlineOn: string | null;
  note: string | null;
  /** Total déclaré, dans la devise de la cagnotte. */
  raised: number;
  /** Combien ont mis un montant. */
  contributors: number;
  /** L'idée validée par l'organisateur : les votes sont fermés. */
  chosenIdeaId: string | null;
  owner: Person;
}

export interface PotIdea {
  id: string;
  label: string;
  votes: number;
}

/** Quelqu'un qui a rejoint, vu par l'organisateur. */
export interface PotParticipant extends Person {
  id: string;
  amount: number | null;
  /** L'idée pour laquelle il a voté. */
  idea: string | null;
}

/** Un cadeau commun vu par son organisateur (GET /pots/<id>). */
export interface Pot extends PotBase, PayInfo {
  id: string;
  shareUrl: string;
  ideas: PotIdea[];
  participants: PotParticipant[];
}

/** Un cadeau commun vu depuis son lien, sans compte (GET /cagnottes/<code>). On ne sait comment payer qu'une fois qu'on a rejoint. */
export interface PotView extends PotBase, PayInfo {
  isOwner: boolean;
  ideas: (PotIdea & { mine: boolean })[];
  /** Ceux qui participent (sans leurs montants). */
  names: Person[];
  me: { name: string; ideaId: string | null; amount: number | null } | null;
}

/* ---------------------------------------------------------------- Photos */

/** Une photo de la soirée (GET /invitations/<code>/photos). */
export interface PartyPhoto {
  id: string;
  url: string;
  /** Miniature (480 px) pour la grille. */
  thumbUrl: string;
  width: number | null;
  height: number | null;
  author: Person;
  byHost: boolean;
  /** Choisie pour l'album souvenir. */
  inAlbum: boolean;
  /** Je peux la retirer (la mienne, ou je suis l'organisateur). */
  mine: boolean;
  /** L'auteur, pour le bloquer (organisateur seulement). */
  guestId: string | null;
  /** Je peux masquer son auteur. */
  canHide: boolean;
  canReport: boolean;
  at: string;
}

/** Quelqu'un que j'ai masqué, ou que l'organisateur a bloqué. */
export interface HiddenPerson {
  id: string;
  name: string;
}

export interface PhotoGallery {
  /** Renseigné pour l'organisateur : il peut gérer la galerie. */
  partyId: string | null;
  title: string;
  /** Date de la soirée (ISO 8601). */
  at: string | null;
  shareUrl: string;
  /** Photos de l'album souvenir. */
  albumCount: number;
  color: PosterColor;
  /** Photo de fond de l'affiche. */
  cover: PosterCover | null;
  kind: PartyKind;
  /** La soirée a commencé : on peut ajouter des photos. */
  canAdd: boolean;
  /** Les photos hors album sont effacées ce jour-là, un an après la soirée (ISO 8601). */
  expiresAt: string | null;
  /** Ceux qui ont partagé, le plus généreux en premier. */
  authors: string[];
  muted: HiddenPerson[];
  photos: PartyPhoto[];
}

/** Une soirée dans « Souvenirs » (GET /me/souvenirs). */
export interface Souvenir {
  id: string;
  code: string;
  title: string;
  color: PosterColor;
  at: string | null;
  isHost: boolean;
  photos: number;
  /** Personnes qui ont partagé des photos. */
  authors: number;
  /** Photos de l'album souvenir (0 : pas encore d'album). */
  album: number;
  /** Jusqu'à 3 miniatures, celles de l'album d'abord. */
  covers: string[];
}

/* ---------------------------------------------------------------- Activité */

/** Une ligne du fil d'activité de l'organisateur (GET /me/activity). */
export interface ActivityItem {
  id: string;
  kind: 'rsvp' | 'poll' | 'gift' | 'draw' | 'photo' | 'wish' | 'message' | 'report';
  /** « Sarah vient », « Yanis participe 15 € »… */
  title: string;
  /** « Mon anniv · ramène : chips » */
  detail: string;
  actor: { name: string; initials: string; color: PosterColor | 'white' } | null;
  /** Écran de l'app à ouvrir. */
  href: string;
  /** ISO 8601 */
  at: string;
  read: boolean;
}

export interface ActivityFeed {
  unread: number;
  items: ActivityItem[];
}

/** 20 · Un message de la discussion. event : « Yanis ramène le dessert » ; poll : body est la question. */
export interface ChatMessage {
  id: string;
  kind: 'text' | 'event' | 'poll';
  body: string;
  author: Person;
  byHost: boolean;
  mine: boolean;
  /** L'auteur, pour le bloquer (organisateur seulement). */
  guestId: string | null;
  /** Je peux masquer son auteur. */
  canHide: boolean;
  at: string;
  poll: { total: number; options: { id: string; label: string; votes: number; mine: boolean }[] } | null;
}

export interface Chat {
  /** Pour l'organisateur seulement. */
  partyId: string | null;
  code: string;
  title: string;
  color: PosterColor;
  host: string;
  /** L'organisateur et les invités qui ne disent pas « non ». */
  people: number;
  me: { name: string; isHost: boolean };
  muted: HiddenPerson[];
  pinned: ChatMessage | null;
  /** Du plus ancien au plus récent. */
  messages: ChatMessage[];
}
