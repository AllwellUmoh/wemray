import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const root = process.cwd();
const publicDir = path.join(root, 'public');
const outputDir = path.join(publicDir, 'images', 'optimized');
const manifestFile = path.join(root, 'src', 'data', 'optimized-images.json');

async function findImages(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.name === 'optimized' || entry.name === 'uploads') continue;
    const location = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await findImages(location));
    else if (/\.(jpe?g|png)$/i.test(entry.name)) files.push(location);
  }
  return files;
}

async function variant(input, width, height) {
  return sharp(input).rotate()
    .resize({ width, height, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82, alphaQuality: 90, effort: 5 })
    .toBuffer({ resolveWithObject: true });
}

await mkdir(outputDir, { recursive: true });
const files = (await Promise.all(['images', 'portfolio'].map((dir) => findImages(path.join(publicDir, dir))))).flat().sort();
const manifest = {};
for (const file of files) {
  const original = await readFile(file);
  if (original.length < 120_000) continue;
  const large = await variant(original, 1440, 2000);
  if (large.data.length >= original.length * 0.9) continue;
  const small = await variant(original, 640, 900);
  const variants = small.info.width < large.info.width ? [small, large] : [large];
  const urls = [];
  for (const image of variants) {
    const hash = createHash('sha256').update(image.data).digest('hex').slice(0, 16);
    const filename = `${hash}.webp`;
    await writeFile(path.join(outputDir, filename), image.data);
    urls.push({ url: `/images/optimized/${filename}`, width: image.info.width });
  }
  const source = '/' + path.relative(publicDir, file).split(path.sep).join('/');
  manifest[source] = { src: urls.at(-1).url, srcSet: urls.map(({ url, width }) => `${url} ${width}w`).join(', ') };
}
await writeFile(manifestFile, JSON.stringify(manifest, null, 2) + '\n');
const cssImages = [
  'photo-1504307651254-35680f356dfd',
  'photo-1561070791-2526d30994b5',
  'photo-1498050108023-c5249f4df085',
  'photo-1677442136019-21780ecad995',
  'contact-hero',
  'about-hero',
  'services-hero',
  'academy-hero',
];
const cssVariables = cssImages.map((name) => {
  const original = `/images/${name}.jpg`;
  return `  --site-image-${name}: url("${manifest[original]?.src || original}");`;
});
await writeFile(path.join(root, 'src', 'styles', 'optimized-images.css'), `:root {\n${cssVariables.join('\n')}\n}\n`);
console.log(`Optimized ${Object.keys(manifest).length} images.`);
