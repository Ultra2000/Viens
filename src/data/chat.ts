/**
 * 20 · La discussion d'une soirée.
 *
 * Tant qu'elle est ouverte (et l'app au premier plan), on la recharge toutes les quelques secondes.
 * Sinon, une notification prévient des nouveaux messages.
 */
import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { ApiError, request } from '@/api/client';
import { useSession } from './session';
import { guestHeaders } from './store';
import { termsHeader } from './terms';
import type { Chat } from './types';

/** Rythme du rechargement, discussion ouverte. */
const REFRESH_MS = 4000;

async function call(code: string, path = '', method: 'GET' | 'POST' | 'DELETE' = 'GET', body?: unknown) {
  return request<Chat>(`/invitations/${code}/chat${path}`, {
    method,
    body,
    ...(await guestHeaders(code)),
    headers: method === 'POST' ? await termsHeader() : undefined,
  });
}

export function useChat(code: string | undefined) {
  const [data, setData] = useState<Chat | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  /** Une action en cours renvoie la discussion à jour : un rechargement plus ancien ne doit pas l'écraser. */
  const stamp = useRef(0);
  /** Un rechargement ou une action est en route : on l'attend, sinon une connexion lente n'en verrait jamais aboutir aucun. */
  const pending = useRef(0);
  /** Ouverte par une notification, l'app relit d'abord le compte : sans lui, l'hôte passerait pour un inconnu. */
  const ready = useSession().status !== 'loading';

  const refresh = useCallback(() => {
    if (!code || (pending.current && pending.current === stamp.current)) return;
    const mine = ++stamp.current;
    pending.current = mine;
    call(code)
      .then((chat) => {
        if (mine !== stamp.current) return;
        setData(chat);
        setError(null);
      })
      .catch((e) => {
        if (mine !== stamp.current) return;
        // Soirée annulée, ou réponse retirée : la discussion n'est plus à lire.
        if (e instanceof ApiError && (e.status === 403 || e.status === 404)) setData(null);
        setError(
          e instanceof ApiError && e.status === 403
            ? e.message
            : e instanceof ApiError && e.status === 404
              ? 'Introuvable.'
              : e instanceof Error
                ? e.message
                : 'Une erreur est survenue.',
        );
      })
      .finally(() => {
        if (pending.current === mine) pending.current = 0;
        if (mine === stamp.current) setLoading(false);
      });
  }, [code]);

  useFocusEffect(
    useCallback(() => {
      if (!ready) return;
      refresh();
      const timer = setInterval(() => {
        if (AppState.currentState === 'active') refresh();
      }, REFRESH_MS);
      const sub = AppState.addEventListener('change', (state) => {
        if (state === 'active') refresh();
      });
      return () => {
        clearInterval(timer);
        sub.remove();
        // Écran quitté, ou autre soirée : ce qui arrive encore ne compte plus.
        stamp.current++;
      };
    }, [ready, refresh]),
  );

  /** Lance une action ; la réponse (la discussion à jour) remplace l'affichage. */
  const act = useCallback(
    async (path: string, method: 'POST' | 'DELETE', body?: unknown) => {
      if (!code) return;
      const mine = ++stamp.current;
      pending.current = mine;
      try {
        const chat = await call(code, path, method, body);
        if (mine === stamp.current) setData(chat);
      } finally {
        if (pending.current === mine) pending.current = 0;
      }
    },
    [code],
  );

  /** Recharge tout de suite, même si un rechargement est en route (il date d'avant l'action). */
  const reload = useCallback(() => {
    stamp.current++;
    refresh();
  }, [refresh]);

  return {
    data,
    error,
    loading,
    refresh,
    reload,
    send: (body: string) => act('', 'POST', { body: body.trim() }),
    sendPoll: (question: string, options: string[]) =>
      act('', 'POST', { poll: { question: question.trim(), options: options.map((o) => o.trim()).filter(Boolean) } }),
    vote: (messageId: string, optionId: string) => act(`/${messageId}/vote`, 'POST', { optionId: Number(optionId) }),
    pin: (messageId: string) => act(`/${messageId}/pin`, 'POST'),
    remove: (messageId: string) => act(`/${messageId}`, 'DELETE'),
  };
}
