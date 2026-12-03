import { View } from 'react-native';
import { Button, EventPoster, Screen, T } from '@/components';
import { colors } from '@/theme';

/** Lien inconnu, soirée ou tirage supprimé. */
export function NotFound({ guest, draw }: { guest?: boolean; draw?: boolean }) {
  return (
    <Screen>
      <EventPoster title="Oups" color="lilac" height={150} titleSize={44} isHeading pop />
      <View style={{ gap: 8 }}>
        <T variant="section">{draw ? 'Ce tirage est introuvable' : 'Cette soirée est introuvable'}</T>
        <T variant="body" color={colors.inkSoft}>
          {guest && draw
            ? 'Le lien est peut-être incomplet, ou le tirage a été supprimé. Demande le lien à la personne qui l’organise.'
            : guest
              ? 'Le lien est peut-être incomplet, ou la soirée a été annulée. Demande un nouveau lien à la personne qui t’a invité·e.'
              : draw
                ? 'Il a peut-être été supprimé.'
                : 'Elle a peut-être été supprimée.'}
        </T>
      </View>
      {guest ? null : (
        <Button variant="secondary" href="/">
          Retour à l’accueil
        </Button>
      )}
    </Screen>
  );
}
