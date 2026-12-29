import type { PosterColor } from '@/theme';
import type { PartyKind } from './types';

/** Les types de soirée proposés : le titre de départ, et la couleur du modèle. */
export const KINDS: { id: PartyKind; label: string; title: string; color: PosterColor }[] = [
  { id: 'cremaillere', label: 'Crémaillère', title: 'Crémaillère', color: 'lime' },
  { id: 'anniv', label: "Anniv'", title: 'Mon anniv', color: 'pink' },
  { id: 'afterwork', label: 'Afterwork', title: 'Afterwork', color: 'tangerine' },
  { id: 'evjf', label: 'EVJF / EVG', title: 'EVJF', color: 'lilac' },
  { id: 'bde', label: 'Soirée BDE', title: 'Soirée BDE', color: 'pink' },
];

/** Des soirées d'exemple, pour montrer des affiches avant d'avoir la sienne. */
export const EXAMPLES: { kind: PartyKind; label: string; title: string; color: PosterColor; when: string; bring: string }[] = [
  { kind: 'anniv', label: 'Anniv', title: 'Les 30 ans d’Inès', color: 'pink', when: 'Samedi · 20h', bring: 'le gâteau' },
  { kind: 'cremaillere', label: 'Crémaillère', title: 'On pend la crémaillère', color: 'lime', when: 'Vendredi · 19h30', bring: 'des chips' },
  { kind: 'afterwork', label: 'Apéro', title: 'Apéro chez Inès', color: 'tangerine', when: 'Jeudi · 18h30', bring: 'deux bouteilles' },
  { kind: 'evjf', label: 'EVJF', title: 'Inès se marie', color: 'lilac', when: 'Samedi · 14h', bring: 'la déco' },
];
