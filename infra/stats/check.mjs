import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { strictEqual } from 'node:assert';

// The upstream file is static/s.js in nomideusz/zaur-stats.
// Signed-in apps always serve their own pinned copy.
const hash = readFileSync(new URL('./tracker.sha256', import.meta.url), 'utf8').trim();
for (const path of ['mail2/static/s.js', 'music/static/s.js', 'register/public/s.js']) {
  const script = readFileSync(new URL('../../apps/' + path, import.meta.url));
  strictEqual(createHash('sha256').update(script).digest('hex'), hash, path);
}
