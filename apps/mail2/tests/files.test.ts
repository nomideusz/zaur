import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crc32, inflateRawSync } from 'node:zlib';
import { moveTargets, nextSort, readSort, sortFiles, unclaimed } from '../src/lib/files.ts';
import { zip, type ZipEntry } from '../src/lib/server/zip.ts';
import { storageMeter } from '../src/lib/storage.ts';

const node = (name: string, extra: Partial<{ nodeType: string; modified: string; size: number }> = {}) => ({
	nodeType: 'file',
	name,
	modified: null as string | null,
	size: null as number | null,
	...extra
});

test('folders lead whatever the order, and a tie falls back to the name', () => {
	const nodes = [
		node('b.txt', { size: 5, modified: '2026-01-02T00:00:00Z' }),
		node('Zeta', { nodeType: 'directory' }),
		node('a.txt', { size: 5, modified: '2026-03-01T00:00:00Z' }),
		node('Alpha', { nodeType: 'directory' }),
		node('c.txt', { size: 900, modified: '2025-01-01T00:00:00Z' })
	];
	const names = (key: 'name' | 'modified' | 'size', descending: boolean) =>
		sortFiles(nodes, { key, descending }).map((item) => item.name);
	assert.deepEqual(names('name', false), ['Alpha', 'Zeta', 'a.txt', 'b.txt', 'c.txt']);
	assert.deepEqual(names('name', true), ['Zeta', 'Alpha', 'c.txt', 'b.txt', 'a.txt']);
	assert.deepEqual(names('size', true), ['Alpha', 'Zeta', 'c.txt', 'a.txt', 'b.txt']);
	assert.deepEqual(names('modified', true), ['Alpha', 'Zeta', 'a.txt', 'b.txt', 'c.txt']);
});

test('numbers in names sort as numbers', () => {
	const sorted = sortFiles([node('file10'), node('file2'), node('file1')], { key: 'name', descending: false });
	assert.deepEqual(sorted.map((item) => item.name), ['file1', 'file2', 'file10']);
});

test('a heading turns its own column round and starts another at its likeliest end', () => {
	assert.deepEqual(nextSort({ key: 'name', descending: false }, 'name'), { key: 'name', descending: true });
	assert.deepEqual(nextSort({ key: 'name', descending: false }, 'size'), { key: 'size', descending: true });
	assert.deepEqual(nextSort({ key: 'size', descending: true }, 'name'), { key: 'name', descending: false });
	assert.deepEqual(readSort('{"key":"modified","descending":true}'), { key: 'modified', descending: true });
	assert.deepEqual(readSort('{"key":"colour"}'), { key: 'name', descending: false });
	assert.deepEqual(readSort('not json'), { key: 'name', descending: false });
});

test('a taken name gets the next free number, whatever its case', () => {
	const taken = new Set(['report.pdf', 'report (2).pdf', 'notes']);
	assert.equal(unclaimed('Report.pdf', taken), 'Report (3).pdf');
	assert.equal(unclaimed('Report.pdf', taken), 'Report (4).pdf');
	assert.equal(unclaimed('notes', taken), 'notes (2)');
	assert.equal(unclaimed('.env', taken), '.env');
	assert.equal(unclaimed('.env', taken), '.env (2)');
	assert.equal(unclaimed('fresh.txt', taken), 'fresh.txt');
});

test('a selection cannot move into itself, below itself, or where it already is', () => {
	const tree = [
		{ id: 'a', depth: 0 },
		{ id: 'a1', depth: 1 },
		{ id: 'a1x', depth: 2 },
		{ id: 'a2', depth: 1 },
		{ id: 'b', depth: 0 }
	];
	const ids = (list: { id: string }[]) => list.map((item) => item.id);
	assert.deepEqual(ids(moveTargets(tree, [{ id: 'a1', parentId: 'a' }])), ['a2', 'b']);
	assert.deepEqual(ids(moveTargets(tree, [{ id: 'f', parentId: 'b' }])), ['a', 'a1', 'a1x', 'a2']);
	// From two places, either one is somewhere the other can go.
	assert.deepEqual(ids(moveTargets(tree, [{ id: 'f', parentId: 'b' }, { id: 'g', parentId: 'a' }])), ['a', 'a1', 'a1x', 'a2', 'b']);
});

/** The entries of a zip, read back from its central directory. */
function unzip(bytes: Buffer): { name: string; data: Buffer | null }[] {
	const end = bytes.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
	assert.ok(end >= 0, 'no end of central directory');
	const count = bytes.readUInt16LE(end + 10);
	let at = bytes.readUInt32LE(end + 16);
	const out: { name: string; data: Buffer | null }[] = [];
	for (let i = 0; i < count; i++) {
		assert.equal(bytes.readUInt32LE(at), 0x02014b50);
		const method = bytes.readUInt16LE(at + 10);
		const crc = bytes.readUInt32LE(at + 16);
		const packed = bytes.readUInt32LE(at + 20);
		const size = bytes.readUInt32LE(at + 24);
		const nameLength = bytes.readUInt16LE(at + 28);
		const offset = bytes.readUInt32LE(at + 42);
		const name = bytes.subarray(at + 46, at + 46 + nameLength).toString('utf8');
		assert.equal(bytes.readUInt32LE(offset), 0x04034b50, `no local header for ${name}`);
		const start = offset + 30 + bytes.readUInt16LE(offset + 26);
		let data: Buffer | null = null;
		if (!name.endsWith('/')) {
			assert.equal(method, 8);
			data = inflateRawSync(bytes.subarray(start, start + packed));
			assert.equal(data.length, size);
			assert.equal(crc32(data), crc);
			// The descriptor after the data says the same.
			assert.equal(bytes.readUInt32LE(start + packed), 0x08074b50);
			assert.equal(bytes.readUInt32LE(start + packed + 4), crc);
		}
		out.push({ name, data });
		at += 46 + nameLength;
	}
	return out;
}

async function collect(entries: ZipEntry[]): Promise<Buffer> {
	const chunks: Uint8Array[] = [];
	for await (const chunk of zip(entries)) chunks.push(chunk);
	return Buffer.concat(chunks);
}

const source = (...parts: string[]) => async () =>
	(async function* () {
		for (const part of parts) yield new TextEncoder().encode(part);
	})();

test('a zip holds its folders and files, read back whole', async () => {
	const big = 'x'.repeat(200_000);
	const bytes = await collect([
		{ name: 'Trip/' },
		{ name: 'Trip/notes – día 1.txt', open: source('hello ', 'world'), type: 'text/plain' },
		{ name: 'Trip/photo.jpg', open: source(big), type: 'image/jpeg', modified: new Date('2026-05-04T10:20:30Z') },
		{ name: 'Trip/empty/' },
		{ name: 'empty.bin', open: source() }
	]);
	const read = unzip(bytes);
	assert.deepEqual(
		read.map((entry) => entry.name),
		['Trip/', 'Trip/notes – día 1.txt', 'Trip/photo.jpg', 'Trip/empty/', 'empty.bin']
	);
	assert.equal(read[1]!.data!.toString(), 'hello world');
	assert.equal(read[2]!.data!.toString(), big);
	assert.equal(read[4]!.data!.length, 0);
});

test('compressible files shrink and packed ones are stored as they are', async () => {
	const text = 'abc'.repeat(50_000);
	const small = await collect([{ name: 'a.txt', open: source(text), type: 'text/plain' }]);
	const stored = await collect([{ name: 'a.jpg', open: source(text), type: 'image/jpeg' }]);
	assert.ok(small.length < 5_000);
	assert.ok(stored.length > text.length);
});

test('a source that fails mid-file breaks the zip off', async () => {
	const failing = async () =>
		(async function* () {
			yield new TextEncoder().encode('start');
			throw new Error('upstream went away');
		})();
	await assert.rejects(collect([{ name: 'a.txt', open: failing }]), /upstream went away/);
});

test('the meter says what is left, and warns as it runs out', () => {
	const gb = 1024 ** 3;
	const calm = storageMeter({ used: 1.5 * gb, limit: 5 * gb })!;
	assert.equal(calm.free, '3.5 GB free');
	assert.equal(calm.of, 'of 5.0 GB');
	assert.equal(calm.percent, 30);
	assert.equal(calm.tone, 'calm');
	assert.equal(storageMeter({ used: 4.6 * gb, limit: 5 * gb })!.tone, 'low');
	const full = storageMeter({ used: 6 * gb, limit: 5 * gb })!;
	assert.deepEqual([full.free, full.percent, full.tone], ['Storage full', 100, 'full']);
	assert.equal(storageMeter(null), null);
	assert.equal(storageMeter({ used: 10, limit: 0 }), null);
});
