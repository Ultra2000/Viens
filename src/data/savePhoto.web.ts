import type { PartyPhoto } from './types';

/** Sur le web, la photo est téléchargée. */
export async function savePhoto(photo: PartyPhoto): Promise<'saved' | 'denied'> {
  const response = await fetch(photo.url);
  if (!response.ok) throw new Error('La photo n’a pas pu être téléchargée.');
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = `kichill-${photo.id}.jpg`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'saved';
}
