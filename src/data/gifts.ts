/**
 * Tirage de cadeaux : thèmes et petits textes partagés par les écrans.
 */
import type { PosterColor } from '@/theme';
import { formatDayMonth, placeLabel } from './format';
import type { GiftExchange, GiftTheme } from './types';

export const GIFT_THEMES: { id: GiftTheme; label: string; title: string; color: PosterColor }[] = [
  { id: 'noel', label: 'Noël', title: 'Noël entre potes', color: 'tangerine' },
  { id: 'bureau', label: 'Fin d’année au bureau', title: 'Secret Santa du bureau', color: 'lilac' },
  { id: 'coloc', label: 'Coloc', title: 'Noël de la coloc', color: 'lime' },
  { id: 'libre', label: 'Libre', title: 'Échange de cadeaux', color: 'pink' },
];

export function themeColor(theme: GiftTheme): PosterColor {
  return GIFT_THEMES.find((t) => t.id === theme)?.color ?? 'tangerine';
}

type GiftSummary = Pick<GiftExchange, 'title' | 'budget' | 'exchangeAt' | 'party'>;

/** « Noël entre potes · 20 € · 24 déc. » */
export function drawSubtitle(g: GiftSummary) {
  return [g.title, g.budget ? `${g.budget} €` : null, g.exchangeAt ? formatDayMonth(g.exchangeAt) : null]
    .filter(Boolean)
    .join(' · ');
}

/** « échange le 24 déc. · Chez Ines » */
export function exchangeLabel(g: GiftSummary) {
  const where = g.party ? placeLabel(g.party.place, g.party.city) : null;
  if (!g.exchangeAt) return where ? `échange : ${where}` : 'date de l’échange à fixer';
  return [`échange le ${formatDayMonth(g.exchangeAt)}`, where].filter(Boolean).join(' · ');
}

/** Message de partage du lien de groupe, éventuellement adressé à quelques prénoms. */
export function drawShareMessage(g: GiftSummary & { shareUrl: string; host: { name: string } }, names: string[] = []) {
  const who = names.length
    ? `${names.join(', ').replace(/, ([^,]*)$/, ' et $1')} : votre tirage vous attend !`
    : `${g.title} : ton tirage de cadeaux t’attend !`;
  const budget = g.budget ? ` Budget : ${g.budget} €.` : '';
  return `${who}${budget} Choisis ton prénom et découvre à qui tu offres : ${g.shareUrl}`;
}
