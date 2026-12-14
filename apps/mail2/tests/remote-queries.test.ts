import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

// Kit throws when a query reads the page's url, route or params, and only when
// the line runs: one behind a condition (Stalwart sign-in, on a server with
// passkeys) took three settings pages down in production and no check saw it.
const READS_PAGE = /getRequestEvent\(\)\s*\.(url|route|params)\b|\bevent\.(url|route|params)\b|\{[^{}]*\b(url|route|params)\b[^{}]*\}\s*=\s*getRequestEvent\(/;
const routes = new URL('../src/routes/', import.meta.url);

/** Each top-level query, from its `export const` to the next top-level statement's end. */
const queriesIn = (source: string) =>
	source
		.replaceAll('\r\n', '\n')
		.replace(/^\s*\/\/.*$/gm, '')
		.split(/^(?=(?:export )?(?:const|function|async function) )/m)
		.filter((block) => /^(?:export )?const \w+ = query(?:\.\w+)?\(/.test(block));

test('no query reads the page’s url, route or params', () => {
	let seen = 0;
	for (const file of readdirSync(routes).filter((name) => name.endsWith('.remote.ts'))) {
		for (const block of queriesIn(readFileSync(new URL(file, routes), 'utf8'))) {
			seen += 1;
			assert.ok(!READS_PAGE.test(block), `${file}: ${block.slice(0, block.indexOf('\n'))}`);
		}
	}
	assert.ok(seen > 10, `found only ${seen} queries`);
});

test('the check sees the line that broke', () => {
	const [block] = queriesIn('export const a = query(async () => {\n\treturn here(getRequestEvent().url.origin);\n});\n');
	assert.ok(READS_PAGE.test(block!));
});
