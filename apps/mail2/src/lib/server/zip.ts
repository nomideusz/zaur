import { pipeline, Readable } from 'node:stream';
import { crc32, createDeflateRaw } from 'node:zlib';

/**
 * A zip written as it goes, for downloading folders and selections from
 * Files: each file is read from its source while the one before it is still
 * on its way to the browser, so nothing sits whole in memory or on disk.
 *
 * Every entry is deflated with a data descriptor after it (its size and CRC
 * are only known once it has passed), which every unzipper reads. What is
 * already compressed (pictures, video, audio, archives) is stored in
 * deflate's own uncompressed blocks: no time spent squeezing it.
 *
 * ponytail: no ZIP64, so a zip stops at 4 GB and 65,535 entries. The caller
 * refuses more (`ZIP_MAX_BYTES`, `ZIP_MAX_ENTRIES`) before anything is sent.
 */

export const ZIP_MAX_BYTES = 3_900_000_000;
export const ZIP_MAX_ENTRIES = 65_000;

export interface ZipEntry {
	/** The path inside the zip, `/`-separated; a folder's ends in `/`. */
	name: string;
	modified?: Date | null;
	/** The bytes; none for a folder. */
	open?: () => Promise<AsyncIterable<Uint8Array> | Iterable<Uint8Array>>;
	/** The media type, to skip compressing what already is. */
	type?: string | null;
}

const PACKED = /^(image|video|audio)\/|zip|compressed|x-7z|x-rar|gzip|x-bzip|x-xz|zstd|pdf|epub|font\//i;

function dos(date: Date | null | undefined): { time: number; date: number } {
	const at = date && !Number.isNaN(date.getTime()) && date.getFullYear() >= 1980 ? date : new Date(1980, 0, 1);
	return {
		time: (at.getHours() << 11) | (at.getMinutes() << 5) | (at.getSeconds() >> 1),
		date: ((at.getFullYear() - 1980) << 9) | ((at.getMonth() + 1) << 5) | at.getDate()
	};
}

/** UTF-8 names (bit 11), and sizes after the data (bit 3). */
const FLAGS = 0x0808;

function localHeader(name: Buffer, stamp: { time: number; date: number }, method: number): Buffer {
	const head = Buffer.alloc(30);
	head.writeUInt32LE(0x04034b50, 0);
	head.writeUInt16LE(20, 4);
	head.writeUInt16LE(FLAGS, 6);
	head.writeUInt16LE(method, 8);
	head.writeUInt16LE(stamp.time, 10);
	head.writeUInt16LE(stamp.date, 12);
	// CRC and sizes stay 0 here: they follow the data.
	head.writeUInt16LE(name.length, 26);
	return Buffer.concat([head, name]);
}

function descriptor(crc: number, packed: number, size: number): Buffer {
	const tail = Buffer.alloc(16);
	tail.writeUInt32LE(0x08074b50, 0);
	tail.writeUInt32LE(crc >>> 0, 4);
	tail.writeUInt32LE(packed, 8);
	tail.writeUInt32LE(size, 12);
	return tail;
}

interface Written {
	name: Buffer;
	stamp: { time: number; date: number };
	method: number;
	crc: number;
	packed: number;
	size: number;
	offset: number;
	folder: boolean;
}

function centralEntry(entry: Written): Buffer {
	const head = Buffer.alloc(46);
	head.writeUInt32LE(0x02014b50, 0);
	// Made by Unix (3), spec 2.0; so the permissions below are read.
	head.writeUInt16LE((3 << 8) | 20, 4);
	head.writeUInt16LE(20, 6);
	head.writeUInt16LE(FLAGS, 8);
	head.writeUInt16LE(entry.method, 10);
	head.writeUInt16LE(entry.stamp.time, 12);
	head.writeUInt16LE(entry.stamp.date, 14);
	head.writeUInt32LE(entry.crc >>> 0, 16);
	head.writeUInt32LE(entry.packed, 20);
	head.writeUInt32LE(entry.size, 24);
	head.writeUInt16LE(entry.name.length, 28);
	// rwxr-xr-x for a folder, rw-r--r-- for a file; and DOS's directory bit.
	const mode = entry.folder ? 0o40755 : 0o100644;
	head.writeUInt32LE(((mode << 16) | (entry.folder ? 0x10 : 0)) >>> 0, 38);
	head.writeUInt32LE(entry.offset, 42);
	return Buffer.concat([head, entry.name]);
}

function end(count: number, size: number, offset: number): Buffer {
	const tail = Buffer.alloc(22);
	tail.writeUInt32LE(0x06054b50, 0);
	tail.writeUInt16LE(count, 8);
	tail.writeUInt16LE(count, 10);
	tail.writeUInt32LE(size, 12);
	tail.writeUInt32LE(offset, 16);
	return tail;
}

/** The zip's bytes, entry by entry. A source that fails mid-file ends the stream with its error. */
export async function* zip(entries: AsyncIterable<ZipEntry> | Iterable<ZipEntry>): AsyncGenerator<Uint8Array> {
	const written: Written[] = [];
	let offset = 0;

	for await (const entry of entries) {
		const folder = entry.name.endsWith('/');
		const name = Buffer.from(entry.name, 'utf8');
		const stamp = dos(entry.modified);
		const method = folder ? 0 : 8;
		const head = localHeader(name, stamp, method);
		const record: Written = { name, stamp, method, crc: 0, packed: 0, size: 0, offset, folder };
		yield head;
		offset += head.length;

		if (!folder) {
			const source = entry.open ? await entry.open() : [];
			async function* counted() {
				for await (const chunk of source) {
					record.crc = crc32(chunk, record.crc);
					record.size += chunk.length;
					yield chunk;
				}
			}
			const deflate = createDeflateRaw({ level: PACKED.test(entry.type ?? '') ? 0 : 6 });
			// `pipeline` tears the deflater down when the source fails, so the loop below throws too.
			const packed = pipeline(Readable.from(counted()), deflate, () => {});
			for await (const chunk of packed as AsyncIterable<Buffer>) {
				record.packed += chunk.length;
				yield chunk;
			}
			const tail = descriptor(record.crc, record.packed, record.size);
			yield tail;
			offset += record.packed + tail.length;
		}
		written.push(record);
	}

	const directory = Buffer.concat(written.map(centralEntry));
	yield directory;
	yield end(written.length, directory.length, offset);
}
