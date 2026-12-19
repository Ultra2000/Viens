import { useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatLong, formatLongDay, formatMonth } from '@/data/format';
import { colors, fonts, maxContentWidth, radius, space, stroke } from '@/theme';
import { Button } from './Button';
import { Chip } from './Chip';
import { IconButton } from './IconButton';
import { T } from './T';

export interface DatePickerProps {
  visible: boolean;
  /** Date montrée à l'ouverture (ISO 8601). Sans elle : aujourd'hui, aucun jour choisi, 20h. */
  value?: string | null;
  /** Faux : on ne choisit que le jour (l'heure reste à 20h). */
  withTime?: boolean;
  /** Fond du jour choisi. */
  accent?: string;
  onClose: () => void;
  onPick: (at: string) => void;
}

const WEEK = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const STEP = 30;
const DEFAULT_MINUTES = 20 * 60;
const SLOTS = Array.from({ length: (24 * 60) / STEP }, (_, i) => i * STEP);
const SLOT_WIDTH = 74;
const SLOT_GAP = 6;

const hourLabel = (minutes: number) => `${Math.floor(minutes / 60)}h${minutes % 60 ? String(minutes % 60).padStart(2, '0') : ''}`;

/** Calendrier en feuille : un jour à venir, puis l'heure. Le même sur iPhone, Android et le web. */
export function DatePicker({ visible, onClose, ...props }: DatePickerProps) {
  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      {/* Monté à chaque ouverture : repart de la date reçue. */}
      {visible ? <Sheet onClose={onClose} {...props} /> : null}
    </Modal>
  );
}

function Sheet({ value, withTime = true, accent = colors.partyPink, onClose, onPick }: Omit<DatePickerProps, 'visible'>) {
  const insets = useSafeAreaInsets();
  const [now] = useState(() => new Date());
  const initial = value && new Date(value).getTime() > now.getTime() ? new Date(value) : null;
  const [month, setMonth] = useState(() => firstOfMonth(initial ?? now));
  const [day, setDay] = useState<Date | null>(initial ? dayOf(initial) : null);
  const [minutes, setMinutes] = useState(initial && withTime ? initial.getHours() * 60 + initial.getMinutes() : DEFAULT_MINUTES);
  const slotList = useRef<ScrollViewInstance>(null);

  // Une heure hors des demi-heures (18h15) garde sa place dans la liste.
  const slots = SLOTS.includes(minutes) ? SLOTS : [...SLOTS, minutes].sort((a, b) => a - b);
  const [firstSlot] = useState(() => slots.indexOf(minutes));

  const today = dayOf(now);
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  // La semaine commence le lundi.
  const blanks = (month.getDay() + 6) % 7;
  const cells: (Date | null)[] = [
    ...Array.from({ length: blanks }, () => null),
    ...Array.from({ length: count }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1)),
  ];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));

  const at = day ? new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(minutes / 60), minutes % 60) : null;
  const past = !!at && at.getTime() <= now.getTime();
  const canGoBack = month.getTime() > firstOfMonth(now).getTime();
  const shift = (n: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1));

  return (
    <View style={styles.root}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Fermer le calendrier" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]} accessibilityViewIsModal>
        <View style={styles.head}>
          <View style={!canGoBack && { opacity: 0.3 }}>
            <IconButton icon="chevronLeft" label="Mois précédent" onPress={() => canGoBack && shift(-1)} />
          </View>
          <T variant="section" accessibilityRole="header" style={{ textAlign: 'center', flex: 1 }}>
            {formatMonth(month)}
          </T>
          <IconButton icon="chevronRight" label="Mois suivant" onPress={() => shift(1)} />
        </View>

        <View>
          <View style={styles.week} aria-hidden>
            {WEEK.map((d, i) => (
              <T key={i} variant="smallBold" color={colors.inkMuted} style={styles.weekDay}>{d}</T>
            ))}
          </View>
          {weeks.map((week, i) => (
            <View key={i} style={styles.week}>
              {week.map((d, j) => {
                if (!d) return <View key={j} style={styles.cell} />;
                const disabled = d.getTime() < today.getTime();
                const on = day?.getTime() === d.getTime();
                return (
                  <Pressable
                    key={j}
                    onPress={() => setDay(d)}
                    disabled={disabled}
                    accessibilityRole="radio"
                    accessibilityLabel={formatLongDay(d)}
                    accessibilityState={{ checked: on, disabled }}
                    style={styles.cell}
                  >
                    <View style={[styles.day, d.getTime() === today.getTime() && styles.today, on && { backgroundColor: accent, borderColor: colors.ink }]}>
                      <T
                        style={{ fontFamily: on ? fonts.sansBold : fonts.sansSemiBold, fontSize: 15, opacity: disabled ? 0.45 : 1 }}
                        color={disabled ? colors.inkMuted : colors.ink}
                      >
                        {String(d.getDate())}
                      </T>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>

        {withTime ? (
          <View style={{ gap: 8 }}>
            <T variant="label">À quelle heure ?</T>
            <ScrollView
              ref={slotList}
              horizontal
              showsHorizontalScrollIndicator={false}
              accessibilityRole="radiogroup"
              accessibilityLabel="Heure"
              onContentSizeChange={() => slotList.current?.scrollTo({ x: Math.max(0, (firstSlot - 1.5) * (SLOT_WIDTH + SLOT_GAP)), animated: false })}
              style={{ marginHorizontal: -space[5] }}
              contentContainerStyle={{ paddingHorizontal: space[5], gap: SLOT_GAP }}
            >
              {slots.map((m) => (
                <View key={m} style={{ width: SLOT_WIDTH }}>
                  <Chip role="radio" variant={m === minutes ? 'selected' : 'default'} onPress={() => setMinutes(m)}>
                    {hourLabel(m)}
                  </Chip>
                </View>
              ))}
            </ScrollView>
          </View>
        ) : null}

        <T variant="small" color={past ? colors.danger : colors.inkMuted} style={{ textAlign: 'center' }} accessibilityLiveRegion="polite">
          {past
            ? withTime ? 'Cette heure est déjà passée.' : 'Cette date est déjà passée.'
            : at
              ? withTime ? formatLong(at.toISOString()) : formatLongDay(at)
              : 'Touche un jour du calendrier'}
        </T>
        <Button
          disabled={!at || past}
          shadowColor={accent}
          onPress={() => {
            if (!at) return;
            onPick(at.toISOString());
            onClose();
          }}
        >
          Choisir cette date
        </Button>
      </View>
    </View>
  );
}

function dayOf(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function firstOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: 'rgba(23,19,42,0.5)' },
  sheet: {
    width: '100%',
    maxWidth: maxContentWidth,
    backgroundColor: colors.ground,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: stroke,
    borderBottomWidth: 0,
    borderColor: colors.ink,
    paddingHorizontal: space[5],
    paddingTop: 16,
    gap: 14,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  week: { flexDirection: 'row' },
  weekDay: { flex: 1, textAlign: 'center', paddingBottom: 4 },
  cell: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center' },
  day: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: stroke,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  today: { borderColor: colors.dashed },
});
