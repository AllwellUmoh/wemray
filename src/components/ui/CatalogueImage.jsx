import Image from 'next/image';
import { optimizedImageProps } from '@/lib/optimized-images';

export default function CatalogueImage({ src, alt = '', sizes }) {
  const optimized = optimizedImageProps(src, sizes);
  if (optimized.srcSet) return <img {...optimized} alt={alt} loading="lazy" decoding="async" />;
  const local = typeof src === 'string' && src.startsWith('/') && !src.startsWith('//');
  return <Image src={src} alt={alt} fill sizes={sizes} unoptimized={!local} />;
}
