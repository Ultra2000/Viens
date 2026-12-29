import { AccessibilityInfo, Platform } from 'react-native';

/** Le web anime en JavaScript : demander le moteur natif y afficherait un avertissement. */
export const NATIVE_DRIVER = Platform.OS !== 'web';

/** « Réduire les animations » est activé sur le téléphone : on s'en passe. */
export async function prefersStill() {
  try {
    return await AccessibilityInfo.isReduceMotionEnabled();
  } catch {
    return false;
  }
}
