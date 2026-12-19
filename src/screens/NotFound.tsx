import { View } from 'react-native';
import { Button, EventPoster, Screen, T } from '@/components';
import { colors } from '@/theme';

/** Adresse ou lien inconnu, soirée, tirage ou liste d'envies supprimés. */
export function NotFound({ guest, draw, wishlist, pot, page }: { guest?: boolean; draw?: boolean; wishlist?: boolean; pot?: boolean; page?: boolean }) {
  const title = page
    ? 'Cette page n’existe pas'
    : pot
    ? 'Ce cadeau commun est introuvable'
    : wishlist ? 'Cette liste est introuvable' : draw ? 'Ce tirage est introuvable' : 'Cette soirée est introuvable';
  const text =
    page
      ? 'Le lien est peut-être incomplet. Demande-le à la personne qui te l’a envoyé.'
      : guest && pot
      ? 'Le lien est peut-être incomplet, ou le cadeau commun a été supprimé. Demande le lien à la personne qui l’organise.'
      : pot
        ? 'Il a peut-être été supprimé.'
        : guest && wishlist
      ? 'Le lien est peut-être incomplet, ou la liste a été supprimée. Demande le lien à la personne fêtée.'
      : guest && draw
        ? 'Le lien est peut-être incomplet, ou le tirage a été supprimé. Demande le lien à la personne qui l’organise.'
        : guest
          ? 'Le lien est peut-être incomplet, ou la soirée a été annulée. Demande un nouveau lien à la personne qui t’a invité·e.'
          : wishlist
            ? 'Elle a peut-être été supprimée.'
            : draw
              ? 'Il a peut-être été supprimé.'
              : 'Elle a peut-être été supprimée.';
  return (
    <Screen>
      <EventPoster title="Oups" color="lilac" height={150} titleSize={44} isHeading pop />
      <View style={{ gap: 8 }}>
        <T variant="section">{title}</T>
        <T variant="body" color={colors.inkSoft}>
          {text}
        </T>
      </View>
      <Button variant="secondary" href="/">
        Retour à l’accueil
      </Button>
    </Screen>
  );
}
