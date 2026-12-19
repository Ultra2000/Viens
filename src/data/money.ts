/**
 * Les devises : celle du compte (ou de la zone du téléphone) sert à créer ;
 * ensuite chaque cagnotte, tirage ou liste garde la sienne, la même pour tout le monde, sans conversion.
 * Les mêmes devises et plafonds sont côté API (app/Enums/Currency.php).
 */
import { useSession } from './session';
import type { Currency } from './types';

interface CurrencyInfo {
  symbol: string;
  /** « Montants en … » */
  name: string;
  /** Dans la liste de choix. */
  label: string;
  /** Montants proposés à celui qui participe. */
  amounts: number[];
  /** Budgets proposés pour un tirage. */
  budgets: number[];
  goalExample: number;
  /** Participation ou budget par personne, au plus. */
  max: number;
  /** Des services de paiement par lien courants dans la zone. */
  payment: string;
  /** Les services Mobile Money de la zone ; vide où l'on paie plutôt par lien. */
  networks: string[];
  phoneExample: string;
}

const CFA = {
  symbol: 'F CFA',
  name: 'francs CFA',
  amounts: [2000, 5000, 10000],
  budgets: [5000, 10000, 20000],
  goalExample: 100000,
  max: 1000000,
};
const OTHER = { amounts: [10, 20, 30], budgets: [10, 20, 30], goalExample: 150, max: 1000, networks: [], phoneExample: '+33 6 00 00 00 00' };

const CURRENCIES: Record<Currency, CurrencyInfo> = {
  EUR: { ...OTHER, symbol: '€', name: 'euros', label: 'Euro', payment: 'Lydia, Wero, PayPal…' },
  XOF: { ...CFA, label: 'Franc CFA (Ouest)', payment: 'Wave, PayPal…', networks: ['MTN MoMo', 'Moov Money', 'Orange Money', 'Wave'], phoneExample: '+229 01 97 00 00 00' },
  XAF: { ...CFA, label: 'Franc CFA (Centre)', payment: 'PayPal…', networks: ['MTN MoMo', 'Orange Money', 'Airtel Money', 'Moov Money'], phoneExample: '+237 6 70 00 00 00' },
  CAD: { ...OTHER, symbol: '$ CA', name: 'dollars canadiens', label: 'Dollar canadien', payment: 'PayPal…' },
  CHF: { ...OTHER, symbol: 'CHF', name: 'francs suisses', label: 'Franc suisse', payment: 'Twint, PayPal…' },
  GBP: { ...OTHER, symbol: '£', name: 'livres sterling', label: 'Livre sterling', payment: 'Monzo, PayPal…' },
  USD: { ...OTHER, symbol: '$ US', name: 'dollars américains', label: 'Dollar américain', payment: 'Venmo, PayPal…' },
};

export const CURRENCY_CODES = Object.keys(CURRENCIES) as Currency[];

export function currencyInfo(currency: Currency) {
  return CURRENCIES[currency] ?? CURRENCIES.EUR;
}

/** 5000 → « 5 000 ». Espaces insécables : un montant ne se coupe pas en fin de ligne. */
export function formatNumber(amount: number) {
  return String(amount).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
}

/** « 20 € », « 5 000 F CFA » */
export function money(amount: number, currency: Currency) {
  return `${formatNumber(amount)}\u00a0${currencyInfo(currency).symbol.replace(' ', '\u00a0')}`;
}

/** Dans un petit bouton : le symbole n'y tient que s'il est court. Sinon le titre du groupe le porte. */
export function shortMoney(amount: number, currency: Currency) {
  return isShort(currency) ? money(amount, currency) : formatNumber(amount);
}

/** « Budget par cadeau » ou « Budget par cadeau (F CFA) » */
export function moneyTitle(title: string, currency: Currency) {
  return isShort(currency) ? title : `${title} (${currencyInfo(currency).symbol})`;
}

function isShort(currency: Currency) {
  return currencyInfo(currency).symbol.length === 1;
}

/** L'icône d'un bouton de paiement : le signe euro seulement pour des euros. */
export function payIcon(currency: Currency) {
  return currency === 'EUR' ? 'euro' : 'gift';
}

/** Longueur d'un champ de montant, d'après le plafond par personne. */
export function maxDigits(currency: Currency) {
  return String(currencyInfo(currency).max).length;
}

const zones = (prefix: string, names: string) => names.split(' ').map((n) => `${prefix}/${n}`);

const BY_TIME_ZONE: Partial<Record<Currency, string[]>> = {
  XOF: zones('Africa', 'Porto-Novo Abidjan Dakar Bamako Ouagadougou Lome Niamey Bissau'),
  XAF: zones('Africa', 'Douala Libreville Ndjamena Bangui Brazzaville Malabo'),
  CAD: zones(
    'America',
    'Toronto Montreal Vancouver Edmonton Winnipeg Halifax Moncton St_Johns Regina Whitehorse Yellowknife Iqaluit Glace_Bay Goose_Bay Thunder_Bay Blanc-Sablon',
  ),
  CHF: ['Europe/Zurich', 'Europe/Vaduz'],
  GBP: zones('Europe', 'London Jersey Guernsey Isle_of_Man'),
  USD: [
    ...zones('America', 'New_York Chicago Denver Los_Angeles Phoenix Detroit Boise Anchorage Juneau Puerto_Rico'),
    'Pacific/Honolulu',
  ],
};

const BY_REGION: Partial<Record<Currency, string>> = {
  XOF: 'BJ CI SN ML BF TG NE GW',
  XAF: 'CM GA TD CF CG GQ',
  CAD: 'CA',
  CHF: 'CH LI',
  GBP: 'GB',
  USD: 'US PR',
};

/**
 * La devise de la zone, sans demander la position : d'abord le fuseau horaire du téléphone,
 * qui suit l'endroit où l'on est, puis la région de sa langue. L'euro à défaut.
 */
export function deviceCurrency(): Currency {
  try {
    const { timeZone, locale } = Intl.DateTimeFormat().resolvedOptions();
    const byZone = CURRENCY_CODES.find((c) => BY_TIME_ZONE[c]?.includes(timeZone));
    if (byZone) return byZone;
    if (/^Europe\//.test(timeZone)) return 'EUR';
    const region = /[-_]([A-Z]{2})\b/.exec(locale)?.[1];
    return CURRENCY_CODES.find((c) => region && BY_REGION[c]?.split(' ').includes(region)) ?? 'EUR';
  } catch {
    return 'EUR';
  }
}

/** La devise proposée à la création : celle choisie dans « Moi », sinon celle de la zone. */
export function useMyCurrency(): Currency {
  const session = useSession();
  return session.user?.currency ?? deviceCurrency();
}
