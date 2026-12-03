/**
 * Tokens du design system Viens.
 * Source : artefact « Viens » (Design System), project/tokens.json.
 */

export const colors = {
  /** Fond de tous les écrans (lilas très clair). */
  ground: '#F3F0FA',
  /** Cartes, champs, chips non sélectionnés. */
  surface: '#FFFFFF',
  /** Séparateurs de liste, fond d'interrupteur éteint. */
  line: '#E6E1F2',
  /** Texte, contours 1,5 px, ombres décalées, bouton principal. */
  ink: '#17132A',
  /** Texte courant long (message de l'hôte). */
  inkSoft: '#3B3550',
  /** Infos secondaires : lieu, compteurs, aides. */
  inkMuted: '#5E5872',
  /** Messages d'erreur. */
  danger: '#B3261E',
  /** Texte d'exemple dans les champs. */
  placeholder: '#6E6884',
  /** Contour pointillé des éléments libres. Jamais pour du texte. */
  dashed: '#8E88A3',
  /** Affiche par défaut, ombre du bouton principal. Toujours avec texte ink. */
  partyPink: '#FF5C8A',
  /** Accent positif : je viens, pris, compteur des oui. */
  lime: '#D4F25A',
  /** Affiche alternative, « Non » sélectionné. */
  lilac: '#C9BCFF',
  /** Affiche alternative. */
  tangerine: '#FF8A3D',
  /** Liens et notes manuscrites. */
  violet: '#5B3FD9',
} as const;

export type PosterColor = 'pink' | 'lime' | 'lilac' | 'tangerine';

export const posterColors: Record<PosterColor, string> = {
  pink: colors.partyPink,
  lime: colors.lime,
  lilac: colors.lilac,
  tangerine: colors.tangerine,
};

/** Couleur secondaire des formes d'une affiche (le rond accent). */
export const posterAccent: Record<PosterColor, string> = {
  pink: colors.lime,
  lime: colors.partyPink,
  lilac: colors.lime,
  tangerine: colors.lilac,
};

export const posterColorLabels: Record<PosterColor, string> = {
  pink: 'Rose',
  lime: 'Citron vert',
  lilac: 'Lilas',
  tangerine: 'Orange',
};

export const space = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  /** Marges latérales de tous les écrans. */
  5: 20,
  6: 24,
} as const;

export const radius = {
  sm: 12,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
} as const;

/** Contour ink de toutes les cartes, champs, chips et avatars. */
export const stroke = 1.5;

export const shadow = {
  /** L'affiche ou la carte mise en avant de l'écran (une par écran). */
  pop: `4px 4px 0px ${colors.ink}`,
  /** Choix sélectionné. */
  popSm: `3px 3px 0px ${colors.ink}`,
  /** Bouton principal en bas d'écran. */
  cta: `4px 4px 0px ${colors.partyPink}`,
} as const;

/**
 * En React Native, chaque graisse d'une police est une famille à part.
 * Les noms correspondent aux clés chargées dans src/app/_layout.tsx.
 */
export const fonts = {
  display: 'BricolageGrotesque_800ExtraBold',
  sans: 'DMSans_400Regular',
  sansMedium: 'DMSans_500Medium',
  sansSemiBold: 'DMSans_600SemiBold',
  sansBold: 'DMSans_700Bold',
  sansExtraBold: 'DMSans_800ExtraBold',
  hand: 'Caveat_700Bold',
} as const;

/** Largeur max du contenu sur le web (tablette, ordinateur). */
export const maxContentWidth = 480;
