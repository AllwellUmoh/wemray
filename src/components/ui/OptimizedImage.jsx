import { optimizedImageProps } from '@/lib/optimized-images';

export default function OptimizedImage({ src, sizes, alt = '', loading = 'lazy', decoding = 'async', ...props }) {
  return <img {...optimizedImageProps(src, sizes)} alt={alt} loading={loading} decoding={decoding} {...props} />;
}
