import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { colors, radius, stroke } from '@/theme';
import { Icon, type IconName } from './Icon';
import { T } from './T';

export interface IconButtonProps {
  icon: IconName;
  /** Obligatoire : un bouton icône doit avoir un nom accessible. */
  label: string;
  href?: Href;
  onPress?: () => void;
  /** Pastille de compteur (nouveautés) ; masquée à 0. */
  badge?: number;
}

/** Bouton carré 44 px cerné d'ink (retour, modifier…). */
export function IconButton({ icon, label, href, onPress, badge }: IconButtonProps) {
  const router = useRouter();
  return (
    <Pressable
      onPress={href ? () => router.push(href) : onPress}
      accessibilityRole={href ? 'link' : 'button'}
      accessibilityLabel={badge ? `${label}, ${badge} nouveauté${badge > 1 ? 's' : ''}` : label}
      hitSlop={4}
      style={({ pressed }) => [styles.box, pressed && { opacity: 0.7 }]}
    >
      <Icon name={icon} size={22} strokeWidth={2} />
      {badge ? (
        <View style={styles.badge} aria-hidden>
          <T variant="smallBold" color={colors.surface} style={{ fontSize: 11, lineHeight: 14 }}>
            {badge > 9 ? '9+' : String(badge)}
          </T>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    borderWidth: stroke,
    borderColor: colors.ink,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -7,
    right: -7,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    backgroundColor: colors.partyPink,
    borderWidth: stroke,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
