/**
 * La taille du titre d'une affiche : la plus grande qui tient dans la place laissée par le dessin.
 * Calculée d'avance (largeurs de Bricolage Grotesque ExtraBold, en fraction du corps) :
 * ni le web ni Android ne savent réduire un texte de plusieurs lignes à notre place.
 */
const WIDTHS: Record<string, number> = {
  a: 0.6, b: 0.64, c: 0.57, d: 0.64, e: 0.58, f: 0.41, g: 0.61, h: 0.64, i: 0.29, j: 0.29, k: 0.6, l: 0.29, m: 0.96,
  n: 0.64, o: 0.61, p: 0.64, q: 0.64, r: 0.44, s: 0.56, t: 0.4, u: 0.63, v: 0.59, w: 0.88, x: 0.59, y: 0.61, z: 0.53,
  I: 0.3, J: 0.38, L: 0.51, M: 0.96, N: 0.79, W: 1, '1': 0.36,
  ' ': 0.22, '\u00a0': 0.22, '.': 0.25, ',': 0.21, '!': 0.31, '?': 0.43, ':': 0.27, '-': 0.36, '’': 0.25, "'": 0.25,
};

export const TITLE_LINE = 1.05;
/** On ne descend pas plus bas : au-delà, la fin du titre est coupée. */
const SMALLEST = 16;

function widthOf(text: string) {
  let sum = 0;
  for (const c of text.normalize('NFD').replace(/[\u0300-\u036f]/g, '')) sum += WIDTHS[c] ?? 0.72;
  return sum;
}

/** Nombre de lignes à cette taille ; un mot plus large que la place compte comme « ne tient pas ». */
function linesAt(words: number[], size: number, width: number) {
  let lines = 1;
  let x = 0;
  for (const w of words) {
    const px = w * size;
    if (px > width) return Infinity;
    if (x > 0 && x + WIDTHS[' '] * size + px > width) {
      lines += 1;
      x = px;
    } else {
      x += (x > 0 ? WIDTHS[' '] * size : 0) + px;
    }
  }
  return lines;
}

export function fitTitle(title: string, max: number, width: number, height: number) {
  // Un peu de marge : l'app et le navigateur arrondissent chacun à leur façon.
  const room = width * 0.97;
  const words = title.trim().split(/\s+/).map(widthOf);
  for (let size = max; size > SMALLEST; size -= 1) {
    const lines = linesAt(words, size, room);
    if (lines * size * TITLE_LINE <= height) return { size, lines };
  }
  return { size: SMALLEST, lines: Math.max(1, Math.floor(height / (SMALLEST * TITLE_LINE))) };
}
