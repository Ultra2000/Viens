import { useState } from 'react';
import { listNames } from './format';
import { confirmAction } from './notify';
import type { ReminderResult } from './store';

function summary({ sent, recent, withoutAccount }: ReminderResult) {
  return [
    sent.length ? `${listNames(sent)} ${sent.length > 1 ? 'ont' : 'a'} reçu ta relance sur Kichill.` : null,
    recent.length ? `${listNames(recent)} ${recent.length > 1 ? 'ont' : 'a'} déjà reçu une relance il y a moins d’une heure.` : null,
    withoutAccount.length ? `Pas de compte pour ${listNames(withoutAccount)} : envoie un message.` : 'Tu peux aussi envoyer un message.',
  ]
    .filter(Boolean)
    .join(' ');
}

/**
 * Relancer : d'abord sur les comptes, puis le partage du téléphone pour les autres.
 * Si personne n'a de compte, le partage s'ouvre directement.
 */
export function useRemind() {
  const [reminding, setReminding] = useState(false);

  async function remind(send: () => Promise<ReminderResult>, share: () => Promise<void>) {
    setReminding(true);
    try {
      const result = await send();
      const reached = result.sent.length + result.recent.length > 0;
      if (reached && !(await confirmAction(result.sent.length ? 'Relance envoyée' : 'Déjà relancé', summary(result), 'Envoyer un message', false, 'Fermer'))) return;
    } catch (e) {
      const why = e instanceof Error ? e.message : 'Une erreur est survenue.';
      if (!(await confirmAction('La relance n’est pas partie', `${why} Tu peux envoyer un message à la place.`, 'Envoyer un message', false, 'Fermer'))) return;
    } finally {
      setReminding(false);
    }
    await share();
  }

  return { remind, reminding };
}
