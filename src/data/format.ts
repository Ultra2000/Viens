/** Dates en clair, à la française : « Sam. 12 déc. · 20h ». */

const DAYS_SHORT = ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'];
const DAYS_LONG = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const MONTHS_SHORT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const MONTHS_LONG = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];

/** « 20h », « 19h30 » */
export function formatHour(iso: string) {
  return hour(new Date(iso));
}

function hour(d: Date) {
  const m = d.getMinutes();
  return `${d.getHours()}h${m ? String(m).padStart(2, '0') : ''}`;
}

/** « Sam. 12 déc. · 20h » */
export function formatShort(iso: string) {
  const d = new Date(iso);
  return `${DAYS_SHORT[d.getDay()]} ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} · ${hour(d)}`;
}

/** « Mer. 24 déc. », sans l'heure */
export function formatDate(iso: string) {
  const d = new Date(iso);
  return `${DAYS_SHORT[d.getDay()]} ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

/** « 24 déc. » */
export function formatDayMonth(iso: string) {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

/** « Samedi 12 décembre · 20h » */
export function formatLong(iso: string) {
  const d = new Date(iso);
  return `${DAYS_LONG[d.getDay()]} ${d.getDate()} ${MONTHS_LONG[d.getMonth()]} · ${hour(d)}`;
}

/** « Samedi 12 décembre » */
export function formatLongDay(d: Date) {
  return `${DAYS_LONG[d.getDay()]} ${d.getDate()} ${MONTHS_LONG[d.getMonth()]}`;
}

/** « Décembre 2026 » */
export function formatMonth(d: Date) {
  const month = MONTHS_LONG[d.getMonth()];
  return `${month[0].toUpperCase()}${month.slice(1)} ${d.getFullYear()}`;
}

/** Pastille d'une date : « Ven. 11 » pour une date suggérée, « Mar. 6 janv. · 19h » pour une date choisie au calendrier. */
export function formatPill(iso: string, suggestions: string[]) {
  return suggestions.includes(iso) ? formatDay(iso) : formatShort(iso);
}

/** « 18 décembre 2027 » */
export function formatFullDate(iso: string) {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`;
}

/** « Ven. 11 » (pastille de date) */
export function formatDay(iso: string) {
  const d = new Date(iso);
  return `${DAYS_SHORT[d.getDay()]} ${d.getDate()}`;
}

/** « dans 10 jours », « demain », « ce soir », « aujourd’hui » (en journée) */
export function formatRelative(iso: string, now = new Date()) {
  const a = new Date(iso);
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((start(a) - start(now)) / 86_400_000);
  if (days < 0) return 'passée';
  if (days === 0) return a.getHours() < 17 ? 'aujourd’hui' : 'ce soir';
  if (days === 1) return 'demain';
  return `dans ${days} jours`;
}

/** Ancienneté d'un message : « à l'instant », « il y a 5 min », « hier », « le 3 déc. ». */
export function formatAgo(iso: string, now = new Date()) {
  const minutes = Math.round((now.getTime() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return 'à l’instant';
  if (minutes < 60) return `il y a ${minutes} min`;
  if (minutes < 24 * 60) return `il y a ${Math.round(minutes / 60)} h`;
  if (minutes < 48 * 60) return 'hier';
  return `le ${new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}`;
}

/** Les prochains vendredis et samedis à 20h, pour proposer des dates. */
export function upcomingWeekendEvenings(count: number, from = new Date()) {
  const out: string[] = [];
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 1, 20, 0, 0);
  while (out.length < count) {
    if (d.getDay() === 5 || d.getDay() === 6) out.push(d.toISOString());
    d.setDate(d.getDate() + 1);
  }
  return out;
}

/** « de Léa », « d’Inès » : pour écrire un prénom après « de ». */
export function de(name: string) {
  const first = name.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return /^([aeiouœæ]|y(?![aeiou]))/.test(first) ? `d’${name}` : `de ${name}`;
}

/** « Tom », « Tom et Lina », « Tom, Lina et 3 autres » */
export function listNames(names: string[]) {
  if (names.length <= 3) {
    return names.length > 1 ? `${names.slice(0, -1).join(', ')} et ${names[names.length - 1]}` : names[0];
  }
  return `${names.slice(0, 2).join(', ')} et ${names.length - 2} autres`;
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  const s = parts.length > 1 ? parts[0][0] + parts[1][0] : name.trim().slice(0, 2);
  return s.toUpperCase();
}

/** « 12 viennent · 4 peut-être » */
export function countLabel(yes: number, maybe: number) {
  const a = `${yes} ${yes === 1 ? 'vient' : 'viennent'}`;
  return maybe ? `${a} · ${maybe} peut-être` : a;
}

/** « Lieu · Ville », sans répéter la ville quand elle reprend le lieu (ex. « Chez moi »). */
export function placeLabel(place: string | null, city: string | null) {
  return [...new Set([place, city].filter((s): s is string => !!s))].join(' · ');
}
