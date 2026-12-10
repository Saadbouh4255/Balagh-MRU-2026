import photos from './demo-photo-credits.json'

/** Attribution for locally hosted illustrative Commons photographs. */
export function photoCredit(path: string | null | undefined) {
  if (!path?.includes('/demo/balagh-demo-v1/')) return null
  return photos.find(photo => path.endsWith(`-${photo.file}`)) ?? null
}
export function cardImage(path: string | null | undefined) {
  const credit = photoCredit(path)
  return credit ? `/demo-thumbs/${credit.file.replace(/\.jpg$/i,'.webp')}` : null
}
