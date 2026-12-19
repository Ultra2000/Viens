import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Avatar, AvatarStack, Chip, EventPoster, HandNote, Icon, PosterArt, RsvpPicker, T, type PosterMotif } from '@/components';
import type { Rsvp } from '@/data/types';
import { colors, posterColors, radius, stroke, type PosterColor } from '@/theme';

/** Des soirées d'exemple : toucher un type change l'affiche de l'étape 1 et l'invitation de l'étape 2. */
const EXAMPLES: { label: string; title: string; color: PosterColor; motif: PosterMotif; when: string; bring: string }[] = [
  { label: 'Anniv', title: 'Les 30 ans d’Inès', color: 'pink', motif: 'anniv', when: 'Samedi · 20h', bring: 'le gâteau' },
  { label: 'Crémaillère', title: 'On pend la crémaillère', color: 'lime', motif: 'cremaillere', when: 'Vendredi · 19h30', bring: 'des chips' },
  { label: 'Apéro', title: 'Apéro chez Inès', color: 'tangerine', motif: 'afterwork', when: 'Jeudi · 18h30', bring: 'deux bouteilles' },
  { label: 'EVJF', title: 'Inès se marie', color: 'lilac', motif: 'love', when: 'Samedi · 14h', bring: 'la déco' },
];

const PHOTOS: { color: PosterColor; motif: PosterMotif; rotate: string }[] = [
  { color: 'lilac', motif: 'bde', rotate: '-5deg' },
  { color: 'tangerine', motif: 'afterwork', rotate: '3deg' },
  { color: 'pink', motif: 'anniv', rotate: '-2deg' },
];

/** Accueil : « Une soirée, trois étapes », avec de vrais morceaux de l'app à toucher. Rien n'est envoyé. */
export function PartySteps() {
  const [picked, setPicked] = useState(0);
  const [rsvp, setRsvp] = useState<Rsvp>('yes');
  const example = EXAMPLES[picked];
  const reply: Record<Rsvp, string> = {
    yes: `C’est noté ! Tu ramènes : ${example.bring}.`,
    maybe: 'Noté. Tu pourras confirmer plus tard.',
    no: 'Dommage ! Ce sera pour la prochaine.',
  };

  return (
    <View style={{ gap: 22 }}>
      <View style={styles.head}>
        <T variant="cardTitle" accessibilityRole="header" style={styles.title}>
          {'Une soirée,\ntrois étapes'}
        </T>
        <HandNote rotate={-5}>touche, pour voir</HandNote>
      </View>

      <Step n={1} title="Crée ton invitation" text="Un thème, une date, et ton affiche est prête.">
        <View accessibilityRole="radiogroup" accessibilityLabel="Exemples de soirées" style={styles.chips}>
          {EXAMPLES.map((e, i) => (
            <Chip key={e.label} role="radio" variant={i === picked ? 'selected' : 'default'} onPress={() => setPicked(i)}>
              {e.label}
            </Chip>
          ))}
        </View>
        <EventPoster title={example.title} color={example.color} motif={example.motif} height={150} titleSize={28} artSize={104} />
      </Step>

      <Step n={2} title="Partage ton lien" text="Tes potes l’ouvrent et répondent, sans rien installer.">
        <View style={styles.invite}>
          <View style={styles.row}>
            <Avatar person={{ initials: 'IN', name: 'Inès', color: 'lime' }} size={28} />
            <T variant="captionStrong" style={{ flex: 1 }}>
              Inès t’invite
            </T>
            <Icon name="calendar" size={16} />
            <T variant="captionStrong">{example.when}</T>
          </View>
          <RsvpPicker label="Exemple de réponse" value={rsvp} onChange={setRsvp} />
          <T variant="caption" color={colors.inkSoft} accessibilityLiveRegion="polite">
            {reply[rsvp]}
          </T>
          <View style={[styles.row, styles.divider]}>
            <AvatarStack
              size={30}
              people={[
                { initials: 'YA', color: 'pink' },
                { initials: 'SA', color: 'lilac' },
                { initials: 'MO', color: 'tangerine' },
              ]}
            />
            <T variant="captionStrong">{rsvp === 'yes' ? 'Yanis, Sarah, Momo et toi venez' : 'Yanis, Sarah et Momo viennent'}</T>
          </View>
        </View>
      </Step>

      <Step n={3} title="Garde les souvenirs" text="Chacun ajoute ses photos, tu choisis celles de l’album.">
        <View accessible accessibilityRole="image" accessibilityLabel="Trois photos de soirée, en exemple" style={styles.photos}>
          {PHOTOS.map((p) => (
            <View key={p.motif} style={[styles.photo, { transform: [{ rotate: p.rotate }] }]}>
              <View style={[styles.shot, { backgroundColor: posterColors[p.color] }]}>
                <PosterArt motif={p.motif} color={p.color} size={76} />
              </View>
            </View>
          ))}
        </View>
      </Step>
    </View>
  );
}

function Step({ n, title, text, children }: { n: number; title: string; text: string; children: ReactNode }) {
  return (
    <View style={{ gap: 12 }}>
      <View style={styles.stepHead}>
        <View style={styles.number}>
          <T variant="section" color={colors.surface}>
            {String(n)}
          </T>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <T variant="section" accessibilityRole="header">
            {title}
          </T>
          <T variant="body" color={colors.inkMuted}>
            {text}
          </T>
        </View>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 },
  title: { fontSize: 26, lineHeight: 28 },
  stepHead: { flexDirection: 'row', gap: 12 },
  number: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.ink,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  invite: {
    gap: 12,
    padding: 14,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.xl,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  divider: { paddingTop: 12, borderTopWidth: 1.5, borderColor: colors.line },
  photos: { flexDirection: 'row', justifyContent: 'center', gap: 10, paddingVertical: 6 },
  photo: {
    flex: 1,
    maxWidth: 130,
    padding: 6,
    paddingBottom: 18,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: 8,
  },
  shot: { aspectRatio: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderRadius: 4 },
});
