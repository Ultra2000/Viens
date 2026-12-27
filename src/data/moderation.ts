/**
 * Signaler un message, une photo ou une soirée, masquer quelqu'un (pour soi), retirer ou bloquer un invité (organisateur).
 */
import { request } from '@/api/client';
import type { Sheet, SheetAction } from '@/components';
import { guestHeaders, removeGuest } from './store';

export type ContentType = 'message' | 'photo' | 'party';

/** Mêmes valeurs que l'API (App\Enums\ReportReason). */
const REASONS: { id: string; label: string; only?: ContentType }[] = [
  { id: 'abuse', label: 'Insultes ou harcèlement' },
  { id: 'shocking', label: 'Contenu choquant' },
  { id: 'consent', label: 'Je suis dessus et je ne veux pas', only: 'photo' },
  { id: 'other', label: 'Autre raison' },
];

async function moderate(code: string, path: string, method: 'POST' | 'DELETE', body?: object) {
  await request(`/invitations/${code}/${path}`, { method, body, ...(await guestHeaders(code)) });
}

/** L'auteur ne sait pas qui l'a signalé. */
export const reportContent = (code: string, type: ContentType, id: string, reason: string) => moderate(code, 'reports', 'POST', { type, id, reason });

/** Ne plus voir les messages et les photos de l'auteur de ce contenu. */
export const hideAuthor = (code: string, type: ContentType, id: string) => moderate(code, 'mutes', 'POST', { type, id });

export const showAuthor = (code: string, muteId: string) => moderate(code, `mutes/${muteId}`, 'DELETE');

const WHY: Record<ContentType, string> = {
  message: 'Pourquoi signaler ce message ?',
  photo: 'Pourquoi signaler cette photo ?',
  party: 'Pourquoi signaler cette soirée ?',
};

/** La raison du signalement. */
export function reportSheet(type: ContentType, onReason: (reason: string) => void): Sheet {
  return {
    title: WHY[type],
    text:
      type === 'party'
        ? 'L’équipe de Kichill l’examine. L’organisateur n’est pas prévenu.'
        : 'L’organisateur est prévenu, sans savoir par qui. L’équipe de Kichill aussi.',
    actions: REASONS.filter((r) => !r.only || r.only === type).map((r) => ({ label: r.label, run: () => onReason(r.id) })),
  };
}

/** « Signaler… », puis la raison. */
export function reportAction(type: ContentType, onReason: (reason: string) => void): SheetAction {
  return { label: 'Signaler…', next: reportSheet(type, onReason) };
}

/** « Masquer Tom… », puis la confirmation. */
export function hideAction(name: string, onConfirm: () => void): SheetAction {
  return {
    label: `Masquer ${name}…`,
    next: {
      title: `Masquer ${name} ?`,
      text: `Tu ne verras plus ses messages ni ses photos dans cette soirée. ${name} n’en saura rien, et tu peux revenir en arrière.`,
      actions: [{ label: `Masquer ${name}`, run: onConfirm }],
    },
  };
}

/** « Retirer et bloquer Tom… », puis la confirmation. Pour l'organisateur. */
export function blockAction(name: string, onConfirm: () => void): SheetAction {
  return {
    label: `Retirer et bloquer ${name}…`,
    destructive: true,
    next: {
      title: `Bloquer ${name} ?`,
      text: `Sa réponse, ses messages et ses photos sont effacés, et ${name} ne peut plus ouvrir la soirée avec son compte ou son téléphone. Quelqu’un qui a le lien peut encore répondre sous un autre nom.`,
      actions: [{ label: `Bloquer ${name}`, destructive: true, run: onConfirm }],
    },
  };
}

/** Les choix pour un invité de la liste (organisateur). */
export function guestSheet(name: string, onRemove: (block: boolean) => void): Sheet {
  return {
    title: name,
    actions: [
      {
        label: 'Retirer de la liste…',
        destructive: true,
        next: {
          title: `Retirer ${name} de la liste ?`,
          text: `Sa réponse et ce qui était prévu de ramener sont effacés. ${name} n’est pas prévenu·e et peut répondre à nouveau avec le lien.`,
          actions: [{ label: 'Retirer', destructive: true, run: () => onRemove(false) }],
        },
      },
      blockAction(name, () => onRemove(true)),
    ],
  };
}

export const blockGuest = (partyId: string, guestId: string) => removeGuest(partyId, guestId, true);
