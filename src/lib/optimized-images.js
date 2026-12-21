import images from '../data/optimized-images.json';

export function optimizedImageUrl(src) {
  if (typeof src !== 'string') return src;
  return images[src.split(/[?#]/, 1)[0]]?.src || src;
}

export function optimizedImageProps(src, sizes = '(max-width: 700px) 100vw, 50vw') {
  if (typeof src !== 'string') return { src };
  const image = images[src.split(/[?#]/, 1)[0]];
  return image ? { src: image.src, srcSet: image.srcSet, sizes } : { src };
}
