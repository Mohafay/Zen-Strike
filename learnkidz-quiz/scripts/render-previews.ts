// Renders the preview stills into /previews (frames come from the real timeline).
//   npx tsx scripts/render-previews.ts
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';
import {browserExecutable, chromiumOptions} from './chromium';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const frames = JSON.parse(
  execFileSync('npx', ['tsx', path.join(ROOT, 'scripts/preview-frames.ts'), '--json'], {cwd: ROOT}).toString(),
) as Record<'short' | 'long', Record<string, number>>;


(async () => {
  const serveUrl = await bundle({entryPoint: path.join(ROOT, 'src/index.ts'), publicDir: path.join(ROOT, 'public')});
  for (const [id, key] of [['Short', 'short'], ['Long', 'long']] as const) {
    const composition = await selectComposition({serveUrl, id, browserExecutable, chromiumOptions});
    for (const [name, frame] of Object.entries(frames[key])) {
      const output = path.join(ROOT, 'previews', `${key}-${name}-f${frame}.png`);
      await renderStill({composition, serveUrl, frame, output, imageFormat: 'png', browserExecutable, chromiumOptions});
      console.log(`${key} ${name} frame ${frame} -> ${path.relative(ROOT, output)}`);
    }
  }
})();
