/**
 * Cadeau commun sans soirée : occasions et petits textes partagés par les écrans.
 */
import type { PosterColor } from '@/theme';
import { de } from './format';
import { occasionLabel } from './wishes';
import type { Pot, PotOccasion } from './types';

/** Les occasions proposées à la création : nom suggéré (selon le prénom) et couleur. */
export const POT_OCCASIONS: { id: PotOccasion; label: string; title: (name: string) => string; color: PosterColor }[] = [
  { id: 'anniversaire', label: 'Anniversaire', title: (n) => `L’anniv ${de(n)}`, color: 'pink' },
  { id: 'depart', label: 'Départ', title: (n) => `Le pot de départ ${de(n)}`, color: 'lime' },
  { id: 'naissance', label: 'Naissance', title: (n) => `La naissance ${de(n)}`, color: 'lilac' },
  { id: 'mariage', label: 'Mariage', title: (n) => `Le mariage ${de(n)}`, color: 'tangerine' },
  { id: 'autre', label: 'Autre', title: (n) => `Le cadeau ${de(n)}`, color: 'lilac' },
];

/** Le nom suggéré : « Le pot de départ de Léa », ou « Cadeau commun » tant qu'on n'a pas le prénom. */
export function potTitle(occasion: PotOccasion, name: string) {
  const who = name.trim();
  if (!who) return 'Cadeau commun';
  return (POT_OCCASIONS.find((o) => o.id === occasion) ?? POT_OCCASIONS[4]).title(who).slice(0, 60);
}

/** Idées par cadeau commun, au plus (comme l'API). */
export const MAX_POT_IDEAS = 10;

/** « avant le ven. 15 janv. » */
export function deadlineLabel(deadlineOn: string | null) {
  return deadlineOn ? `avant le ${occasionLabel(deadlineOn).toLowerCase()}` : null;
}

/** Pourcentage de l'objectif atteint (0 sans objectif). */
export function potProgress(p: Pick<Pot, 'raised' | 'goal'>) {
  return p.goal ? Math.min(100, Math.round((p.raised / p.goal) * 100)) : 0;
}

export function potShareMessage(p: Pick<Pot, 'title' | 'for' | 'shareUrl' | 'deadlineOn'>) {
  const when = p.deadlineOn ? ` On participe ${deadlineLabel(p.deadlineOn)}.` : '';
  return `${p.title} : on se cotise pour offrir un cadeau à ${p.for} ! Vote pour l’idée et dis combien tu mets.${when} Chut, c’est une surprise : ${p.shareUrl}`;
}
