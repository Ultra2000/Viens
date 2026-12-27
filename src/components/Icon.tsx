import type { ReactNode } from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors } from '@/theme';

export type IconName =
  | 'plus'
  | 'minus'
  | 'more'
  | 'download'
  | 'flag'
  | 'close'
  | 'calendar'
  | 'pin'
  | 'send'
  | 'edit'
  | 'share'
  | 'check'
  | 'chevronLeft'
  | 'chevronRight'
  | 'users'
  | 'gift'
  | 'euro'
  | 'bell'
  | 'image'
  | 'chat'
  | 'pushpin'
  | 'poll'
  | 'draw'
  | 'user'
  | 'redo'
  | 'heart'
  | 'link'
  | 'bag';

const shapes: Record<IconName, ReactNode> = {
  plus: <Path d="M12 5v14M5 12h14" />,
  more: <Path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth={3.6} />,
  download: <Path d="M12 3v12M7 10l5 5 5-5M5 20h14" />,
  flag: <Path d="M6 21V4h11l-2 4 2 4H6" />,
  minus: <Path d="M5 12h14" />,
  close: <Path d="M6 6l12 12M18 6L6 18" />,
  calendar: (
    <>
      <Rect x={3} y={5} width={18} height={16} rx={3} />
      <Path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
  pin: (
    <>
      <Path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z" />
      <Circle cx={12} cy={10} r={2.5} />
    </>
  ),
  send: <Path d="M4 12l16-8-6 16-3-7z" />,
  edit: <Path d="M4 20h4L19 9l-4-4L4 16z" />,
  share: <Path d="M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" />,
  check: <Path d="M5 12l5 5 9-10" />,
  chevronLeft: <Path d="M15 6l-6 6 6 6" />,
  chevronRight: <Path d="M9 6l6 6-6 6" />,
  users: (
    <>
      <Circle cx={9} cy={8} r={3.5} />
      <Path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6" />
    </>
  ),
  gift: (
    <>
      <Rect x={3} y={8} width={18} height={5} rx={1} />
      <Path d="M5 13v8h14v-8M12 8v13M12 8S10.5 3 7.5 3a2.25 2.25 0 0 0 0 5M12 8s1.5-5 4.5-5a2.25 2.25 0 0 1 0 5" />
    </>
  ),
  euro: <Path d="M17 6.5A7 7 0 1 0 17 17.5M4 10h9M4 14h9" />,
  bell: <Path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4" />,
  chat: <Path d="M4 5h16v11H9l-5 4z" />,
  pushpin: <Path d="M12 17v5M8 3h8l-1 6 3 3H6l3-3z" />,
  poll: <Path d="M5 20V10M12 20V4M19 20v-7" />,
  draw: <Path d="M4 7h11l-3-3M20 17H9l3 3" />,
  user: (
    <>
      <Circle cx={12} cy={8} r={4} />
      <Path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
    </>
  ),
  redo: <Path d="M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5" />,
  heart: <Path d="M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.3a4.2 4.2 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z" />,
  bag: (
    <>
      <Rect x={3} y={7} width={18} height={13} rx={2} />
      <Path d="M8 7V5h8v2" />
    </>
  ),
  link: <Path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />,
  image: (
    <>
      <Rect x={3} y={4} width={18} height={16} rx={3} />
      <Circle cx={9} cy={9.5} r={1.8} />
      <Path d="M21 16l-5-5-9 9" />
    </>
  ),
};

export const iconNames = Object.keys(shapes) as IconName[];

export interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  /** Donne un nom accessible ; sans lui, l'icône est décorative. */
  label?: string;
}

/** Icônes au trait 24 px, trait 1,8, bouts arrondis. Jamais d'emoji. */
export function Icon({ name, size = 20, color = colors.ink, strokeWidth = 1.8, label }: IconProps) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessible={label ? true : undefined}
      accessibilityLabel={label}
      aria-hidden={label ? undefined : true}
    >
      {shapes[name]}
    </Svg>
  );
}
