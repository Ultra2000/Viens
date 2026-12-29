import { listNames } from './format';
import type { ChatMessage } from './types';

/** Une ligne de la discussion : un message, ou les réponses arrivées à la suite. */
export type ChatRow = { id: string; message: ChatMessage } | { id: string; events: ChatMessage[] };

/**
 * Les « Awa vient » qui se suivent ne font qu'une ligne : les vrais messages restent en vue.
 * L'identifiant est celui du premier : la ligne reste la même quand une réponse s'y ajoute.
 */
export function chatRows(messages: ChatMessage[]): ChatRow[] {
  const rows: ChatRow[] = [];
  for (const message of messages) {
    const last = rows[rows.length - 1];
    if (message.kind !== 'event') rows.push({ id: message.id, message });
    else if (last && 'events' in last) last.events.push(message);
    else rows.push({ id: message.id, events: [message] });
  }
  return rows;
}

/** Ce que dit un événement, sans le prénom (api : Support\Chat). */
function saying(event: ChatMessage) {
  const { name } = event.author;
  return event.body.startsWith(`${name} `) ? event.body.slice(name.length + 1) : null;
}

/** Chacun une fois, même s'il a changé d'avis. Deux invités de même prénom se distinguent à leur couleur. */
function people(events: ChatMessage[]) {
  return [...new Map(events.map((e) => [`${e.author.name}|${e.author.color}`, e.author.name])).values()];
}

/** « Marc, Inès et 3 autres viennent », puis « Inès et Tom ramènent quelque chose ». */
export function eventsSummary(events: ChatMessage[]): string[] {
  if (events.length === 1) return [events[0].body];

  const coming = events.filter((e) => /^vient( |$)/.test(saying(e) ?? ''));
  const bringing = events.filter((e) => saying(e)?.startsWith('ramène '));
  const others = events.filter((e) => !coming.includes(e) && !bringing.includes(e));
  const lines = others.map((e) => e.body);

  const bringers = people(bringing);
  // Le dernier de chacun est le bon : la liste complète remplace la précédente.
  if (bringers.length > 1) lines.unshift(`${listNames(bringers)} ramènent quelque chose`);
  else if (bringers.length) lines.unshift(bringing[bringing.length - 1].body);

  const comers = people(coming);
  if (comers.length > 1) lines.unshift(`${listNames(comers)} viennent`);
  else if (comers.length) lines.unshift(coming[coming.length - 1].body);

  return lines;
}
