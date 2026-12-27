import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { isShortCode, resolvePartyCode, useInvitation } from '@/data/store';
import { InvitationScreen } from '@/screens/InvitationScreen';
import { NotFound } from '@/screens/NotFound';
import { SondageScreen } from '@/screens/SondageScreen';
import { ErrorScreen, LoadingScreen } from '@/screens/StateViews';

/**
 * Le lien partagé : kichill.com/c/<identifiant>.
 * Ouvert sans compte. Tant que la date est en sondage, l'invité vote ;
 * ensuite, il répond à l'invitation.
 * Les anciens liens courts (kichill.com/c/<code>) passent par la recherche de code, puis mènent au vrai lien.
 */
export default function LienInvitation() {
  const { code } = useLocalSearchParams<{ code: string }>();
  if (code && isShortCode(code)) return <AncienLien code={code} />;
  return <Invitation />;
}

function Invitation() {
  // k : clé du lien des complices, qui montre le cadeau commun en mode surprise.
  // g : jeton de l'invité qui a répondu sur le web et ouvre maintenant la soirée dans l'app.
  const { code, k, g } = useLocalSearchParams<{ code: string; k?: string; g?: string }>();
  const router = useRouter();
  const { data, loading, error, reload } = useInvitation(code, k, Platform.OS === 'web' ? undefined : g);

  if (!data && loading) return <LoadingScreen />;
  if (!data && error === 'not_found') return <NotFound guest />;
  if (!data && error?.startsWith('Tu n’as plus accès')) {
    // Bloqué par l'organisateur : réessayer ne sert à rien.
    return <ErrorScreen title="Cette soirée est fermée pour toi" message={error} retryLabel="Retour à l’accueil" onRetry={() => router.replace('/')} />;
  }
  if (!data) return <ErrorScreen message={error ?? 'Invitation introuvable.'} onRetry={reload} />;
  if (!data.at && data.dateOptions?.length) return <SondageScreen code={code} invitation={data} />;
  return <InvitationScreen code={code} invitation={data} />;
}

/** Un lien court d'avant : on retrouve la soirée par son code, puis on remplace l'adresse par le vrai lien. */
function AncienLien({ code }: { code: string }) {
  const router = useRouter();
  const { k } = useLocalSearchParams<{ k?: string }>();
  const [state, setState] = useState<'loading' | 'not_found' | string>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    resolvePartyCode(code)
      .then((link) => {
        if (cancelled) return;
        if (link) router.replace({ pathname: '/c/[code]', params: { code: link, ...(k ? { k } : {}) } });
        else setState('not_found');
      })
      .catch((e: unknown) => !cancelled && setState(e instanceof Error ? e.message : 'Invitation introuvable.'));
    return () => {
      cancelled = true;
    };
  }, [code, k, router, attempt]);

  if (state === 'loading') return <LoadingScreen />;
  if (state === 'not_found') return <NotFound guest />;
  return <ErrorScreen message={state} onRetry={() => {
        setState('loading');
        setAttempt((n) => n + 1);
      }} />;
}
