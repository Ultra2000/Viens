import { Pressable, StyleSheet } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { colors, radius, stroke } from '@/theme';
import { Icon, type IconName } from './Icon';

export interface IconButtonProps {
  icon: IconName;
  /** Obligatoire : un bouton icône doit avoir un nom accessible. */
  label: string;
  href?: Href;
  onPress?: () => void;
}

/** Bouton carré 44 px cerné d'ink (retour, modifier…). */
export function IconButton({ icon, label, href, onPress }: IconButtonProps) {
  const router = useRouter();
  return (
    <Pressable
      onPress={href ? () => router.push(href) : onPress}
      accessibilityRole={href ? 'link' : 'button'}
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => [styles.box, pressed && { opacity: 0.7 }]}
    >
      <Icon name={icon} size={22} strokeWidth={2} />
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
});
