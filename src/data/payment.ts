/**
 * Comment l'organisateur reçoit les parts : un lien de paiement, un numéro Mobile Money, ou les deux.
 * Kichill les affiche seulement : chacun paie depuis son appli.
 */
import { paymentLabel } from './gifts';
import type { PayInfo } from './types';
import { normalizeUrl } from './wishes';

/** Ce que l'organisateur est en train de saisir. */
export interface PaymentForm {
  url: string;
  payPhone: string;
  payNetwork: string | null;
}

export const NO_PAYMENT: PaymentForm = { url: '', payPhone: '', payNetwork: null };

export function paymentForm(info: PayInfo): PaymentForm {
  return { url: info.url ?? '', payPhone: info.payPhone ?? '', payNetwork: info.payNetwork };
}

/** Ce qu'on enregistre : le service n'a de sens qu'avec un numéro. */
export function paymentBody(form: PaymentForm): PayInfo {
  const payPhone = form.payPhone.trim() || null;
  return { url: normalizeUrl(form.url), payPhone, payNetwork: payPhone ? form.payNetwork : null };
}

/** La même règle que l'API (app/Support/PayNumber.php). */
export function phoneIsValid(phone: string) {
  return !phone.trim() || /^\+?\d(?:[ .-]{0,2}\d){7,14}$/.test(phone.trim());
}

/** « Ton numéro MTN MoMo et ton lien Wave », pour l'organisateur. */
export function myPaymentLabel(info: PayInfo) {
  const service = paymentLabel(info.url);
  const ways = [
    info.payPhone ? `ton numéro ${info.payNetwork ?? 'Mobile Money'}` : null,
    info.url ? (service ? `ton lien ${service}` : 'ton lien de paiement') : null,
  ].filter(Boolean);
  if (!ways.length) return 'Pas de moyen de paiement';
  const text = ways.join(' et ');
  return text[0].toUpperCase() + text.slice(1);
}
