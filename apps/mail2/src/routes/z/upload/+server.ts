import { createWriteStream, openAsBlob } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream as NodeReadableStream } from 'node:stream/web';
import { error, json, type RequestHandler } from '@sveltejs/kit';
import { requireAccount } from '#lib/server/account';
import { createConnectedClient } from '#lib/server/jmap';
import { reportError } from '#lib/server/report';
import { formatBytes } from '#lib/mail/rows';

/** "14:00", for a message: the client words the time in its own zone, this is only its fallback. */
const clock = (at: number) => new Date(at).toISOString().slice(11, 16) + ' UTC';

/**
 * Raw blob upload, for compose attachments and Files: the file bytes go
 * through as the request body, the server forwards them to Stalwart's JMAP
 * upload endpoint and returns `{ blobId, size, type }`. File transfers are not
 * remote-function state, so this is a plain endpoint — same shape as webmail
 * 1.0's /api/jmap/upload proxy.
 *
 * The body is spooled to a temporary file rather than held in memory: a file
 * in Files can be as big as Stalwart takes (`maxSizeUpload`, 50 MB by
 * default, 512 MiB on mail.zaur.app), and a file-backed Blob is read from disk as it is sent — twice,
 * should the token need refreshing. What caps a request is the image's
 * `BODY_SIZE_LIMIT` (512M, matching Stalwart's 512 MiB): raise both together.
 *
 * Stalwart also caps how much one account uploads in a window of time
 * (its JMAP settings `uploadQuota`, `maxUploadCount`, `uploadTtl`: 25 GiB or
 * 1000 files on mail.zaur.app, in Stalwart's default window of an hour),
 * counted in windows that start on whole multiples of the ttl since the
 * epoch, so every hour on the hour. A refused upload is counted too. Past it the
 * answer is a 429 with `retryAt`, when the next window opens: Files' queue
 * waits until then and carries on (`#lib/uploads`). `UPLOAD_WINDOW_SECONDS`
 * is that ttl, should the server's be changed.
 */
export const POST: RequestHandler = async ({ request }) => {
	const account = requireAccount();
	if (!request.body) error(400, 'Empty upload');

	const type = request.headers.get('content-type') ?? 'application/octet-stream';
	const dir = await mkdtemp(join(tmpdir(), 'mail2-upload-'));
	try {
		const path = join(dir, 'body');
		await pipeline(Readable.fromWeb(request.body as NodeReadableStream), createWriteStream(path));
		const data = await openAsBlob(path, { type });
		if (!data.size) error(400, 'Empty upload');

		try {
			const client = await createConnectedClient(account);
			return json(await client.uploadBlob(data, type));
		} catch (cause) {
			if (cause instanceof Error && cause.message === 'Unauthorized') {
				error(401, 'Unauthorized');
			}
			const said = cause instanceof Error ? cause.message : '';
			if (/^Upload failed: 429\b/.test(said)) {
				const window = Math.max(60, Number(process.env.UPLOAD_WINDOW_SECONDS) || 3600) * 1000;
				const retryAt = (Math.floor(Date.now() / window) + 1) * window;
				const limit = /quota of (\d+) files or (\d+) bytes/.exec(said);
				const what = limit ? `${formatBytes(Number(limit[2]))} or ${limit[1]} files` : 'a limited amount';
				return json(
					{ error: `The server takes ${what} of uploads an hour, and that is used up until ${clock(retryAt)}`, retryAt },
					{ status: 429, headers: { 'Retry-After': String(Math.ceil((retryAt - Date.now()) / 1000)) } }
				);
			}
			console.error('[api/upload] Upstream upload failed:', cause);
			reportError(cause, { where: 'api/upload' });
			return json({ error: 'Upload failed' }, { status: 502 });
		}
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
};
