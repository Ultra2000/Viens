/**
 * Client HTTP de l'API Kichill (Laravel, api/).
 *
 * L'adresse vient de EXPO_PUBLIC_API_URL (fichier .env.local).
 * Sur un vrai téléphone, « localhost » désigne le téléphone lui-même :
 * mets l'adresse IP de ton ordinateur sur le Wi-Fi, ex. http://192.168.1.20:8000/api/v1
 */

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000/api/v1').replace(/\/$/, '');

/** La politique de confidentialité : une page publique servie par l'API (le même lien est donné aux stores). */
export const PRIVACY_URL = `${API_URL.replace(/\/api\/v1$/, '')}/confidentialite`;

/** Les conditions d'utilisation, au même endroit. */
export const TERMS_URL = `${API_URL.replace(/\/api\/v1$/, '')}/conditions`;

/** Écran de l'organisateur ouvert sans compte : ErrorScreen propose alors de se connecter. */
export const SIGNED_OUT = 'Connecte-toi pour ouvrir cette page.';

/** Une lecture sans réponse au bout de ce délai est abandonnée : l'écran propose alors de réessayer. */
const READ_TIMEOUT_MS = 30_000;

/** Message par défaut de Laravel quand une limite est atteinte ; les nôtres sont en français. */
const DEFAULT_LIMIT_MESSAGE = 'Too Many Attempts.';

/** Message par défaut de Laravel pour ce qui appartient à quelqu'un d'autre : pour l'utilisateur, ça n'existe pas. */
const DEFAULT_FORBIDDEN_MESSAGE = 'This action is unauthorized.';

/** Le message d'une limite atteinte : celui du serveur s'il en donne un. */
export function limitMessage(message: unknown) {
  return typeof message === 'string' && message && message !== DEFAULT_LIMIT_MESSAGE ? message : 'Doucement ! Réessaie dans une minute.';
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    /** Erreurs de validation Laravel, par champ. */
    public fields: Record<string, string[]> = {},
  ) {
    super(message);
  }

  /** Le premier message d'erreur d'un champ, s'il y en a un. */
  field(name: string) {
    return this.fields[name]?.[0];
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  token?: string | null;
  guestToken?: string | null;
  /** Jeton d'un participant à un tirage de cadeaux. */
  giftToken?: string | null;
  /** Clé du lien des complices (cadeau commun en mode surprise). */
  giftKey?: string | null;
  /** Jeton de l'appareil d'un ami sur une liste d'envies. */
  wishToken?: string | null;
  /** Jeton de l'appareil d'un participant à un cadeau commun sans soirée. */
  potToken?: string | null;
  /** En-têtes en plus (conditions acceptées). */
  headers?: Record<string, string>;
}

export async function request<T>(path: string, { method = 'GET', body, token, guestToken, giftToken, giftKey, wishToken, potToken, headers: extra }: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json', ...extra };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  if (guestToken) headers['X-Guest-Token'] = guestToken;
  if (giftToken) headers['X-Gift-Token'] = giftToken;
  if (giftKey) headers['X-Gift-Key'] = giftKey;
  if (wishToken) headers['X-Wish-Token'] = wishToken;
  if (potToken) headers['X-Pot-Token'] = potToken;

  // Seulement les lectures : une écriture abandonnée peut avoir été enregistrée quand même.
  const abort = method === 'GET' ? new AbortController() : null;
  const timer = abort ? setTimeout(() => abort.abort(), READ_TIMEOUT_MS) : undefined;
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: abort?.signal,
    });
  } catch {
    throw new ApiError('Impossible de joindre le serveur. Vérifie ta connexion.', 0);
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 204 || response.status === 202) return undefined as T;

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      response.status === 401
        ? SIGNED_OUT
        : response.status === 404 || data?.message === DEFAULT_FORBIDDEN_MESSAGE
        ? 'Introuvable.'
        : response.status === 429
          ? limitMessage(data?.message)
          : (data?.message as string | undefined) ?? 'Une erreur est survenue.';
    throw new ApiError(message, response.status, data?.errors ?? {});
  }

  return data as T;
}
