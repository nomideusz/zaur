import { error, type RequestHandler } from '@sveltejs/kit';
import { mapFileNode, type FileNode, type JMAPClient } from '@zaur/mail-core';
import { connect } from '#lib/server/account';
import { reportError } from '#lib/server/report';
import { zip, ZIP_MAX_BYTES, ZIP_MAX_ENTRIES, type ZipEntry } from '#lib/server/zip';
import { unclaimed } from '#lib/files';

/**
 * Files and folders from Files as one zip: `?ids=a,b&account=…&name=…`.
 * Folders go in whole, with what is inside them, empty ones too. The tree is
 * walked first, so a zip too big to make is refused before a byte is sent;
 * then each file streams through from Stalwart as its turn comes (`zip.ts`).
 *
 * A file Stalwart will not give is left out and named in a "Not included.txt"
 * at the end: by then the download has started and cannot say so any other way.
 */

interface Placed {
	path: string;
	node: FileNode;
}

/** A name as one segment of a path inside the zip: no slashes, no climbing out. */
function segment(name: string): string {
	const clean = name.replace(/[\\/\u0000-\u001f]/g, '_').trim();
	return !clean || clean === '.' || clean === '..' ? '_' : clean;
}

async function walk(client: JMAPClient, roots: FileNode[], accountId: string | null): Promise<Placed[]> {
	const placed: Placed[] = [];
	const taken = new Set<string>();
	let level = roots.map((node) => ({ path: unclaimed(segment(node.name), taken), node }));
	let bytes = 0;
	while (level.length) {
		const folders: Placed[] = [];
		for (const item of level) {
			const folder = item.node.nodeType === 'directory';
			placed.push(folder ? { ...item, path: `${item.path}/` } : item);
			if (folder) folders.push(item);
			else bytes += item.node.size ?? 0;
		}
		if (placed.length > ZIP_MAX_ENTRIES) error(413, 'That is too many files for one zip. Download fewer at a time.');
		if (bytes > ZIP_MAX_BYTES) error(413, 'That is more than 3.9 GB, too big for one zip. Download fewer at a time.');
		// ponytail: 1000 children a folder, as `fileFolders`; page through when a folder holds more.
		const children = await Promise.all(
			folders.map((item) =>
				client
					.queryFileNodes({ parentId: item.node.id }, { limit: 1000, accountId })
					.then((nodes) => nodes.map((node) => ({ path: `${item.path}/${segment(node.name)}`, node: mapFileNode(node, accountId) })))
			)
		);
		level = children.flat();
	}
	return placed;
}

export const GET: RequestHandler = async ({ url }) => {
	const ids = [...new Set((url.searchParams.get('ids') ?? '').split(',').filter(Boolean))];
	if (!ids.length) error(400, 'Nothing to download');
	if (ids.length > 1000) error(400, 'That is more than 1000 at once');

	const client = await connect();
	const shared = url.searchParams.get('account') || null;
	if (shared && !client.getFileNodeAccountIds().includes(shared)) error(404, 'No such account');
	const accountId = shared === client.getFileNodeAccountId() ? null : shared;

	const roots = (await client.getFileNodes(ids, false, accountId)).map((node) => mapFileNode(node, accountId));
	if (!roots.length) error(404, 'It is not there any more');
	const placed = await walk(client, roots, accountId);

	// A shared mailbox's blobs are read through its own account, as `/z/download` does.
	const reader = (accountId && client.forAccount(accountId)) || client;
	const missing: string[] = [];

	async function* entries(): AsyncGenerator<ZipEntry> {
		for (const { path, node } of placed) {
			const modified = node.modified ? new Date(node.modified) : null;
			if (path.endsWith('/')) {
				yield { name: path, modified };
				continue;
			}
			const type = node.type || 'application/octet-stream';
			const upstream = node.blobId ? await reader.downloadBlob(node.blobId, node.name, type).catch(() => null) : null;
			if (!upstream?.ok || !upstream.body) {
				void upstream?.body?.cancel().catch(() => {});
				missing.push(path);
				continue;
			}
			const body = upstream.body as unknown as AsyncIterable<Uint8Array>;
			yield { name: path, modified, type, open: async () => body };
		}
		if (missing.length) {
			const note = `These could not be read from the server, so they are not in this zip:\n\n${missing.join('\n')}\n`;
			yield { name: 'Not included.txt', modified: new Date(), type: 'text/plain', open: async () => [new TextEncoder().encode(note)] };
		}
	}

	const iterator = zip(entries());
	const body = new ReadableStream<Uint8Array>({
		async pull(controller) {
			try {
				const { value, done } = await iterator.next();
				if (done) controller.close();
				else controller.enqueue(value);
			} catch (cause) {
				// Headers are gone by now: all that is left is to break the download off.
				console.error('[z/zip] The zip broke off:', cause);
				reportError(cause, { where: 'z/zip' });
				controller.error(cause);
			}
		},
		async cancel() {
			await iterator.return(undefined);
		}
	});

	const single = roots.length === 1 && roots[0]!.nodeType === 'directory' ? roots[0]!.name : null;
	const name = `${single ?? (url.searchParams.get('name') || 'Files')}.zip`;
	const safe = name.replace(/["\\\r\n]/g, '');
	return new Response(body, {
		headers: {
			'Content-Type': 'application/zip',
			'Content-Disposition': `attachment; filename="${safe}"; filename*=UTF-8''${encodeURIComponent(name)}`,
			'Cache-Control': 'private, no-store',
			'X-Content-Type-Options': 'nosniff'
		}
	});
};
