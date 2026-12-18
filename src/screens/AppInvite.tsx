import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Button, Card, IconButton, KichillLogo, Screen, T } from '@/components';
import { LITE_WEB, openInApp, openStore, stores } from '@/data/appLink';
import { useInvitation } from '@/data/store';
import { colors } from '@/theme';
import { LoadingScreen } from './StateViews';

/** « La suite est dans l'app » : télécharger, puis ouvrir la soirée avec la réponse déjà donnée. */
export function AppCard({ code, title, text }: { code: string; title: string; text: string }) {
  return (
    <Card style={{ paddingVertical: 16, gap: 10, backgroundColor: colors.lime }}>
      <View style={{ gap: 4 }}>
        <T variant="section">{title}</T>
        <T variant="body">{text}</T>
      </View>
      {stores().map((store) => (
        <Button key={store.label} onPress={() => openStore(store)}>
          {`Télécharger sur ${store.label === 'App Store' ? 'l’App Store' : store.label}`}
        </Button>
      ))}
      <Button variant="secondary" onPress={() => openInApp(code)}>
        J’ai l’app : ouvrir la soirée
      </Button>
      <T variant="small">Une fois l’app installée, reviens ici et ouvre la soirée : ta réponse te suit.</T>
    </Card>
  );
}

/**
 * Les pages de l'invité réservées à l'app (discussion, photos) quand le web est réduit.
 * L'organisateur garde tout, sur le web aussi.
 */
export function AppOnly({ code, title, children }: { code: string; title: string; children: ReactNode }) {
  if (!LITE_WEB) return children;
  return (
    <Gate code={code} title={title}>
      {children}
    </Gate>
  );
}

function Gate({ code, title, children }: { code: string; title: string; children: ReactNode }) {
  const { data, loading } = useInvitation(code);

  if (!data && loading) return <LoadingScreen />;
  if (data?.isHost) return children;
  return (
    <Screen gap={18}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 8 }}>
        <IconButton icon="chevronLeft" label="Voir l’invitation" href={`/c/${code}`} />
        <KichillLogo size={26} />
      </View>
      <AppCard code={code} title={title} text="C’est gratuit, et tu retrouves la soirée avec tous les invités." />
    </Screen>
  );
}
