import type { Guest, Party, Person } from './types';

/** L'utilisateur connecté (fictif tant qu'il n'y a pas d'API). */
export const me: Person = { name: 'Fréjus', initials: 'FB', color: 'lime' };

/** Base des liens d'invitation partagés. */
export const SHARE_BASE = 'https://viens.fr/c/';

function guests(rows: [string, Guest['rsvp'], string, Guest['color']][]): Guest[] {
  return rows.map(([name, rsvp, note, color], i) => ({
    id: `g${i + 1}`,
    name,
    initials: name.slice(0, 2).toUpperCase(),
    rsvp,
    note: note || undefined,
    color,
  }));
}

export const mockParties: Party[] = [
  {
    id: 'cremaillere',
    code: 'k7x2',
    title: 'Crémaillère',
    color: 'pink',
    kind: 'cremaillere',
    host: me,
    isHost: true,
    at: '2026-12-12T20:00:00',
    place: 'Chez toi',
    city: 'Juvisy-sur-Orge',
    address: '[ADRESSE EXACTE], Juvisy-sur-Orge',
    description: 'Nouvel appart ! On fête ça : musique, bonne bouffe et visite guidée du balcon.',
    bringEnabled: true,
    kittyEnabled: false,
    items: [
      { id: 'i1', label: 'Chips', takenBy: 'Ines' },
      { id: 'i2', label: 'Dessert', takenBy: 'Yanis' },
      { id: 'i3', label: 'Enceinte', takenBy: 'Sarah' },
      { id: 'i4', label: 'Boissons soft' },
      { id: 'i5', label: 'Glaçons' },
    ],
    guests: guests([
      ['Ines', 'yes', 'Ramène les chips', 'lime'],
      ['Yanis', 'yes', 'Ramène le dessert', 'lilac'],
      ['Sarah', 'yes', "Ramène l'enceinte", 'pink'],
      ['Mehdi', 'yes', 'Vient avec +1', 'tangerine'],
      ['Awa', 'maybe', 'Répondu hier', 'lime'],
      ['Léa', 'yes', 'Arrive vers 22h', 'lilac'],
      ['Kevin', 'maybe', 'Répondu il y a 3 j', 'pink'],
      ['Lucas', 'no', 'Déjà pris ce soir-là', 'white'],
      ['Tom', 'yes', '', 'tangerine'],
      ['Jade', 'yes', '', 'lime'],
      ['Hugo', 'maybe', '', 'lilac'],
      ['Nina', 'yes', '', 'pink'],
      ['Rayan', 'yes', '', 'tangerine'],
      ['Emma', 'maybe', '', 'lime'],
      ['Chloé', 'no', '', 'lilac'],
      ['Sami', 'yes', '', 'pink'],
      ['Manon', 'yes', '', 'tangerine'],
      ['Noah', 'yes', '', 'lime'],
    ]),
  },
  {
    id: 'ines-25',
    code: 'ines25',
    title: "Les 25 ans d'Inès",
    color: 'lime',
    kind: 'anniv',
    host: { name: 'Inès', initials: 'IN', color: 'lime' },
    isHost: false,
    me: { rsvp: 'yes', bring: 'le gâteau' },
    at: '2026-12-18T21:00:00',
    place: 'Un bar à Bastille',
    city: 'Paris 11e',
    address: '[NOM DU BAR], Paris 11e',
    description: "Un quart de siècle, ça se fête. Venez comme vous êtes, partez quand vous voulez.",
    bringEnabled: true,
    kittyEnabled: true,
    items: [{ id: 'i1', label: 'Le gâteau', takenBy: me.name }],
    guests: [],
  },
  {
    id: 'raclette',
    code: 'r4cl',
    title: 'Soirée raclette',
    color: 'lime',
    kind: 'autre',
    host: { name: 'Yanis', initials: 'YA', color: 'lilac' },
    isHost: false,
    dateOptions: [
      { id: 'a', at: '2026-12-11T20:00:00', votes: 3 },
      { id: 'b', at: '2026-12-12T20:00:00', votes: 6 },
      { id: 'c', at: '2026-12-19T20:00:00', votes: 2 },
    ],
    pollRespondents: 9,
    city: 'Montreuil',
    description:
      "La date n'est pas encore fixée. Coche tous les soirs où tu es dispo, Yanis choisira celui qui arrange le plus de monde.",
    bringEnabled: false,
    kittyEnabled: false,
    items: [],
    guests: [],
  },
];
