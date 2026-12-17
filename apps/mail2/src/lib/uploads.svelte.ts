import { uploadFile } from '#lib/compose/attachments';
import { messageOf } from '#lib/errors';
import { formatBytes } from '#lib/mail/rows';
import { addFile, replaceFile } from '../routes/files.remote';
import { quota } from '../routes/mail.remote';

/**
 * Files' uploads, one queue for the whole app. It lives here rather than in
 * the Files page so it outlasts the page: a batch keeps going while you read
 * mail, Files shows where it has got to when you come back, and the left
 * column says so meanwhile. Closing or reloading the tab would stop it, so
 * while anything is on its way the browser asks first.
 *
 * Files go one at a time, in the order given; a batch added while another is
 * going joins the end of it and the count, so "3 of 44" is always the place
 * in the whole run. A file that fails is counted and named, and the rest go on.
 */

export interface UploadJob {
	file: File;
	/** Where it goes: a folder (`null` for the top level), in an account (`null` for your own). */
	parentId: string | null;
	account: string | null;
	/** The name it is filed under: the file's own, or the next free one when that is taken. */
	name: string;
	/** A file to put it in place of, by id, when the person chose Replace. */
	replace?: string;
	/** The server's limit for one upload, in bytes. */
	max: number;
}

class Uploads {
	/** Not started yet. */
	queue = $state<UploadJob[]>([]);
	/** The one on its way, and how far: `percent` while its bytes go, then `saving` while the server files it. */
	current = $state<{ job: UploadJob; percent: number | null; saving: boolean } | null>(null);
	/** In this run: how many in all, how many finished either way, and those that failed. */
	total = $state(0);
	finished = $state(0);
	failed = $state<{ name: string; reason: string }[]>([]);
	replaced = $state(0);
	renamed = $state(0);
	/** What the last run came to, for a while after it ends. */
	summary = $state<string | null>(null);
	#running = false;

	get active(): boolean {
		return this.current !== null || this.queue.length > 0;
	}

	/** Still to go, the one on its way included. */
	get left(): number {
		return this.queue.length + (this.current ? 1 : 0);
	}

	/** "Uploading 3 of 44…", "Saving “plan.pdf”…", or null when nothing is going. */
	get status(): string | null {
		const now = this.current;
		if (!now) return null;
		const what = this.total > 1 ? `${Math.min(this.finished + 1, this.total)} of ${this.total}` : `“${now.job.name}”`;
		return `${now.saving ? 'Saving' : 'Uploading'} ${what}…`;
	}

	/** Names on their way into a folder, so a second batch into it takes them as taken. */
	pendingNames(parentId: string | null, account: string | null): string[] {
		const jobs = [...(this.current ? [this.current.job] : []), ...this.queue];
		return jobs.filter((job) => job.parentId === parentId && job.account === account).map((job) => job.name);
	}

	add(jobs: UploadJob[]) {
		if (!jobs.length) return;
		if (!this.active) {
			this.total = 0;
			this.finished = 0;
			this.failed = [];
			this.replaced = 0;
			this.renamed = 0;
		}
		this.summary = null;
		this.queue.push(...jobs);
		this.total += jobs.length;
		void this.#run();
	}

	/** Leave the rest: the file on its way finishes, nothing after it starts. */
	stop() {
		this.total -= this.queue.length;
		this.queue = [];
	}

	// Closing the tab asks first: the browser shows its own words.
	#unload = (event: BeforeUnloadEvent) => event.preventDefault();

	async #run() {
		if (this.#running) return;
		this.#running = true;
		window.addEventListener('beforeunload', this.#unload);
		try {
			while (this.queue.length) {
				const job = this.queue.shift()!;
				this.current = { job, percent: null, saving: false };
				try {
					if (job.file.size > job.max) throw new Error(`“${job.file.name}” is over ${formatBytes(job.max)}`);
					const blob = await uploadFile(job.file, (sent, total) => {
						if (!this.current) return;
						if (total > 0 && sent < total) {
							this.current.percent = Math.floor((sent / total) * 100);
						} else {
							this.current.percent = null;
							this.current.saving = true;
						}
					});
					if (job.replace) {
						await replaceFile({ id: job.replace, account: job.account, blobId: blob.blobId, type: blob.type });
						this.replaced += 1;
					} else {
						await addFile({ parentId: job.parentId, account: job.account, blobId: blob.blobId, name: job.name, type: blob.type });
						if (job.name !== job.file.name) this.renamed += 1;
					}
				} catch (cause) {
					this.failed.push({ name: job.file.name, reason: messageOf(cause, `“${job.file.name}” could not be uploaded.`) });
				}
				this.finished += 1;
				this.current = null;
			}
		} finally {
			this.current = null;
			this.#running = false;
			window.removeEventListener('beforeunload', this.#unload);
			void quota().refresh();
			this.#sum();
		}
	}

	#sum() {
		const done = this.finished - this.failed.length;
		const notes = [this.replaced && `${this.replaced} replaced`, this.renamed && `${this.renamed} renamed, as the name was taken`]
			.filter(Boolean)
			.join(', ');
		const only = this.total === 1 && done === 1;
		let text = only ? 'Uploaded the file' : `Uploaded ${done} ${done === 1 ? 'file' : 'files'}`;
		if (this.failed.length) {
			const first = this.failed[0]!;
			text = `${done ? `Uploaded ${done} of ${this.total}; ` : ''}${this.failed.length === 1 ? `“${first.name}” failed` : `${this.failed.length} failed`}: ${first.reason}`;
		}
		const summary = notes && !this.failed.length ? `${text} (${notes})` : text;
		this.summary = summary;
		// The failures stay until the next run, or a while longer than the rest.
		setTimeout(() => {
			if (this.summary === summary) this.summary = null;
		}, this.failed.length ? 15_000 : 6_000);
	}
}

export const uploads = new Uploads();
