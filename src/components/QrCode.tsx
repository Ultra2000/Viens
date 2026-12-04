import { forwardRef, useMemo } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';
import { create } from 'qrcode';
import { colors } from '@/theme';

/** Marge blanche autour du code (en modules), nécessaire pour qu'il se scanne bien. */
const QUIET = 2;

/**
 * Un QR code dessiné en SVG (le calcul est fait en JS, sans module natif).
 * La ref donne accès à toDataURL de react-native-svg, pour enregistrer l'image.
 */
export const QrCode = forwardRef<Svg, { value: string; size: number; label?: string }>(function QrCode(
  { value, size, label },
  ref,
) {
  const { count, d } = useMemo(() => {
    const { modules } = create(value, { errorCorrectionLevel: 'M' });
    let path = '';
    for (let y = 0; y < modules.size; y++) {
      for (let x = 0; x < modules.size; x++) {
        if (modules.get(y, x)) path += `M${x} ${y}h1v1h-1z`;
      }
    }
    return { count: modules.size, d: path };
  }, [value]);

  const box = count + QUIET * 2;
  return (
    <Svg
      ref={ref}
      width={size}
      height={size}
      viewBox={`${-QUIET} ${-QUIET} ${box} ${box}`}
      accessibilityRole="image"
      accessibilityLabel={label ?? 'QR code'}
    >
      <Rect x={-QUIET} y={-QUIET} width={box} height={box} fill={colors.surface} />
      <Path d={d} fill={colors.ink} />
    </Svg>
  );
});
