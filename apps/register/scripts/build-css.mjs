// Builds public/app.css from src/app.css (@zaur/ui's tokens + base, plus register's
// own bits) and copies @zaur/ui's faces (Source Sans 3, Ioskeley Mono) next to it. The Docker image has no
// build step, so both outputs are committed: run this after touching any of
// the inputs, or packages/ui.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const fonts = join(root, '../../packages/ui/src/fonts');
const out = join(root, 'public/app.css');

execFileSync(join(root, 'node_modules/.bin/tailwindcss'), ['-i', 'src/app.css', '-o', out, '--minify'], {
  cwd: root,
  stdio: 'inherit',
});

// tokens.css points at ./fonts/ beside itself; here they are served from /fonts/.
writeFileSync(out, readFileSync(out, 'utf8').replace(/url\([^)]*?((?:IoskeleyMono|SourceSans3)-[\w-]+\.woff2)\)/g, 'url(/fonts/$1)'));

mkdirSync(join(root, 'public/fonts'), { recursive: true });
for (const file of [
  'SourceSans3-latin-normal.woff2',
  'SourceSans3-latin-ext-normal.woff2',
  'SourceSans3-latin-italic.woff2',
  'SourceSans3-latin-ext-italic.woff2',
  'SourceSans3-OFL.txt',
  'IoskeleyMono-Regular.woff2',
  'IoskeleyMono-Medium.woff2',
  'IoskeleyMono-SemiBold.woff2',
  'OFL.txt',
]) {
  copyFileSync(join(fonts, file), join(root, 'public/fonts', file));
}
