import { error, type RequestHandler } from '@sveltejs/kit';
import { requireAccount } from '#lib/server/account';
import { createConnectedClient } from '#lib/server/jmap';
import { reportError } from '#lib/server/report';

/**
 * Attachment download, proxied.
 *
 * Stalwart's `downloadUrl` needs the account's credentials, which never leave
 * the server, so the bytes come through here — the mirror of `/z/upload`.
 * A file transfer is not remote-function state either.
 *
 * The blob is streamed rather than buffered: an attachment can be tens of
 * megabytes and there is no reason for it to sit in this process's heap.
 *
 * `Range` and `If-Range` go through to Stalwart and its 206 or 416 comes back
 * as it is, so a `<video>` or `<audio>` can point straight at this URL: it
 * starts before the file has arrived and seeks without fetching what lies
 * between. A server that ignores `Range` answers 200 with the whole file,
 * which a player also accepts.
 */
export const GET: RequestHandler = async ({ url, request }) => {
	const account = requireAccount();

	const blobId = url.searchParams.get('blobId');
	if (!blobId) error(400, 'Missing blobId');
	const name = url.searchParams.get('name') ?? 'attachment';
	const type = url.searchParams.get('type') || 'application/octet-stream';

	// A mailbox shared with you keeps its blobs in its own account.
	const shared = url.searchParams.get('account');

	const asked: Record<string, string> = {};
	for (const header of ['range', 'if-range']) {
		const value = request.headers.get(header);
		if (value) asked[header] = value;
	}

	let upstream: Response;
	try {
		const own = await createConnectedClient(account);
		const client = shared ? own.forAccount(shared) : own;
		upstream = client ? await client.downloadBlob(blobId, name, type, asked) : new Response(null, { status: 404 });
	} catch (cause) {
		if (cause instanceof Error && cause.message === 'Unauthorized') error(401, 'Unauthorized');
		console.error('[api/download] Upstream download failed:', cause);
		reportError(cause, { where: 'api/download' });
		error(502, 'Download failed');
	}

	// Past the end of the file: the player needs the size in `Content-Range` to ask again.
	if (upstream.status === 416) {
		const range = upstream.headers.get('content-range');
		void upstream.body?.cancel().catch(() => {});
		return new Response(null, { status: 416, headers: range ? { 'Content-Range': range } : {} });
	}
	if (!upstream.ok || !upstream.body) {
		error(upstream.status === 404 ? 404 : 502, 'Download failed');
	}

	// `filename*` is the RFC 5987 form, so a name with non-ASCII in it survives;
	// the plain `filename` stays as a fallback with quotes and backslashes
	// stripped, since either would break out of the quoted string.
	const safe = name.replace(/["\\]/g, '');
	const disposition = `attachment; filename="${safe}"; filename*=UTF-8''${encodeURIComponent(name)}`;

	const headers = new Headers({
		'Content-Type': upstream.headers.get('content-type') ?? type,
		'Content-Disposition': disposition,
		// The blob is immutable and addressed by id, but it is also private.
		'Cache-Control': 'private, max-age=3600',
		'X-Content-Type-Options': 'nosniff',
		// The bytes are whatever the sender attached. Should one ever be opened as
		// a page (an HTML or SVG file), it runs no script and cannot be framed.
		'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox"
	});
	// `Content-Length` is the length of what is sent, a part or the whole.
	for (const header of ['content-length', 'content-range', 'accept-ranges', 'etag']) {
		const value = upstream.headers.get(header);
		if (value) headers.set(header, value);
	}

	return new Response(upstream.body, { status: upstream.status === 206 ? 206 : 200, headers });
};
