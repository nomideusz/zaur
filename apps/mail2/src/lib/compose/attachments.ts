import type { DraftAttachment, OutgoingAttachment } from './types';

export const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;
export const MAX_ATTACHMENT_COUNT = 10;

/**
 * Short mono badge label: the file's extension when there is one, else a
 * readable summary of the MIME type. 'report.pdf' → pdf, an extensionless
 * image/png → png, anything unrecognized → file.
 */
export function attachmentKind(name: string, type: string): string {
	const ext = name.includes('.') ? (name.split('.').pop() ?? '').toLowerCase() : '';
	if (ext && /^[a-z0-9]{1,5}$/.test(ext)) return ext;
	const mime = type.toLowerCase();
	if (mime.startsWith('image/')) return mime.slice('image/'.length) || 'image';
	if (mime.startsWith('text/')) {
		const subtype = mime.slice('text/'.length);
		return (subtype === 'plain' ? 'txt' : subtype) || 'text';
	}
	if (mime.startsWith('audio/')) return mime.slice('audio/'.length) || 'audio';
	if (mime.startsWith('video/')) return mime.slice('video/'.length) || 'video';
	if (mime === 'application/zip') return 'zip';
	if (mime === 'application/pdf') return 'pdf';
	return 'file';
}

/** 22 KB / 612 KB / 1.5 MB — matches the handoff's chip examples. */
export function formatAttachmentSize(bytes: number): string {
	if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
	const mb = bytes / (1024 * 1024);
	return `${mb >= 10 ? Math.round(mb) : Math.round(mb * 10) / 10} MB`;
}

/** Ready-to-send chips only: uploading and failed attachments stay local. */
export function outgoingAttachments(list: DraftAttachment[]): OutgoingAttachment[] {
	return list
		.filter((attachment) => attachment.status === 'ready' && attachment.blobId)
		.map((attachment) => ({
			blobId: attachment.blobId!,
			name: attachment.name,
			type: attachment.type,
			size: attachment.size
		}));
}

/** Rehydrate a chip from a server message's attachment part. */
export function attachmentFromServer(part: {
	blobId: string;
	name: string;
	type: string;
	size: number;
}): DraftAttachment {
	return {
		id: crypto.randomUUID(),
		name: part.name || 'attachment',
		type: part.type || 'application/octet-stream',
		size: part.size,
		blobId: part.blobId,
		status: 'ready'
	};
}

/** How far an upload has got: bytes that have left the browser, of how many. */
export type UploadProgress = (sent: number, total: number) => void;

/**
 * POST a file to /z/upload by XMLHttpRequest, which is the one way a browser
 * says how much of a request body has gone: fetch has no word for it. A
 * request that got no answer fails in words `messageOf` knows for that.
 */
function sendWithProgress(file: File, type: string, onProgress: UploadProgress): Promise<{ status: number; body: string }> {
	return new Promise((resolve, reject) => {
		const request = new XMLHttpRequest();
		request.open('POST', '/z/upload');
		request.setRequestHeader('Content-Type', type);
		request.upload.onprogress = (event) => {
			if (event.lengthComputable) onProgress(event.loaded, event.total);
		};
		// The last progress event is not promised; this one is, when the body has all gone.
		request.upload.onload = () => onProgress(file.size, file.size);
		request.onload = () => resolve({ status: request.status, body: request.responseText });
		request.onerror = request.onabort = request.ontimeout = () => reject(new Error('NetworkError: the upload got no answer'));
		request.send(file);
	});
}

/**
 * Send a file's bytes to the account (via /z/upload) and get its blob back.
 * With `onProgress` the caller hears how much has been sent as it goes; all of
 * it sent is not the end, the server still has to hand the file to Stalwart.
 */
export async function uploadFile(file: File, onProgress?: UploadProgress): Promise<OutgoingAttachment> {
	const type = file.type || 'application/octet-stream';
	const response = onProgress
		? await sendWithProgress(file, type, onProgress)
		: await fetch('/z/upload', { method: 'POST', headers: { 'Content-Type': type }, body: file }).then(async (answer) => ({
				status: answer.status,
				body: await answer.text()
			}));
	let payload: { blobId?: string; size?: number; type?: string; error?: string; retryAt?: number } = {};
	try {
		payload = JSON.parse(response.body);
	} catch {
		// Not the endpoint's JSON: a proxy's page, or nothing at all. The status says the rest.
	}
	if (response.status < 200 || response.status >= 300 || !payload.blobId) {
		// A 429 says when the server takes uploads again (see /z/upload): `retryAt`, in ms since the epoch.
		throw Object.assign(new Error(payload.error ?? `Upload failed (${response.status})`), {
			retryAt: response.status === 429 && typeof payload.retryAt === 'number' ? payload.retryAt : undefined
		});
	}
	return {
		blobId: payload.blobId,
		name: file.name,
		type: payload.type ?? file.type,
		size: payload.size ?? file.size
	};
}

/**
 * "Attached", "attachment", "I am attaching", "enclosed"; in Polish "w
 * załączniku", "w załączeniu", "załączam", "załączony". Whole words: the
 * letters around them are tested by hand, `\b` not knowing `ł` for a letter.
 */
const SPEAKS_OF_ATTACHMENT =
	/(?<![\p{L}])(attached|attaching|attachments?|enclosed|załącznik\p{L}*|załączeni\p{L}*|załączam\p{L}*|załączon\p{L}*|załączył\p{L}*)(?![\p{L}])/iu;

/**
 * The writer says something is attached and nothing is: the paperclip wears
 * the waiting-on-you mark, and Send asks before it goes. Only the writer's own
 * words count: not the signature, not the mail being answered or forwarded
 * (everything under the `---` that `quote.ts` puts above it, and `>` lines).
 * A picture set in the message is taken for what was meant.
 */
export function owesAttachment(draft: {
	body: string;
	signature: string;
	bodyHtml?: string;
	attachments: readonly unknown[];
}): boolean {
	if (draft.attachments.length > 0) return false;
	if (draft.bodyHtml && /<img\b/i.test(draft.bodyHtml)) return false;
	const own = (draft.signature ? draft.body.replace(draft.signature, '') : draft.body)
		.split(/\n---\n(?:On .* wrote:|Forwarded message:)/)[0]
		.split('\n')
		.filter((line) => !line.startsWith('>'))
		.join('\n');
	return SPEAKS_OF_ATTACHMENT.test(own);
}

