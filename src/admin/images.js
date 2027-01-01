import { slugify } from '../blog/render.js';
import { mediaUrl } from './github.js';

const MAX = 2000;
const toBlob = (canvas, type, quality) => new Promise((resolve) => canvas.toBlob(resolve, type, quality));

/**
 * Shrinks a photo for the web. Redrawing it also drops hidden data such as the GPS location.
 * Returns { src, blob }, where src is the address the image will have once published.
 */
export async function prepareImage(file) {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error(`"${file.name}" could not be opened. Use a JPG, PNG, WebP or GIF image.`);
  });
  const isGif = file.type === 'image/gif';
  if (isGif && file.size > 8e6) throw new Error(`"${file.name}" is over 8 MB. Use a smaller GIF.`);
  const scale = isGif ? 1 : Math.min(1, MAX / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  let blob = file;
  if (!isGif) {
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0, width, height);
    blob = await toBlob(canvas, 'image/webp', 0.86);
    if (blob?.type !== 'image/webp') {
      // Safari cannot write WebP. JPEG has no transparency, so put white behind the picture.
      ctx.globalCompositeOperation = 'destination-over';
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, width, height);
      blob = await toBlob(canvas, 'image/jpeg', 0.86);
    }
    if (!blob) throw new Error(`"${file.name}" is too large for this browser to process.`);
  }
  bitmap.close();
  const name = slugify(file.name.replace(/\.\w+$/, '')).slice(0, 40) || 'image';
  const id = crypto.randomUUID().slice(0, 6);
  return { src: `/blog/media/${name}-${id}-${width}x${height}.${blob.type.split('/')[1].replace('jpeg', 'jpg')}`, blob };
}

const urls = new Map();

/** Makes unpublished images visible in the editor. */
export function showMedia(media) {
  for (const [src, blob] of Object.entries(media)) if (!urls.has(src)) urls.set(src, URL.createObjectURL(blob));
}
export const resolveMedia = (src) => urls.get(src) ?? mediaUrl(src);
