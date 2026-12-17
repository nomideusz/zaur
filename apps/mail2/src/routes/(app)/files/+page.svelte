<script lang="ts">
	import { Menu } from '@ark-ui/svelte/menu';
	import { Portal } from '@ark-ui/svelte/portal';
	import { ask, choose } from '#lib/confirm.svelte.ts';
	import { beforeNavigate, goto } from '$app/navigation';
	import { page } from '$app/state';
	import { fileRoleLabel, type FileNode, type FileShareRole } from '@zaur/mail-core';
	import NavIcon from '#lib/components/mail/NavIcon.svelte';
	import NewAction from '#lib/components/mail/NewAction.svelte';
	import SectionShell from '#lib/components/mail/SectionShell.svelte';
	import AttachmentPreview from '#lib/components/mail/AttachmentPreview.svelte';
	import { messageOf } from '#lib/errors';
	import { backLayer } from '#lib/back-layer.svelte.ts';
	import { getShell } from '#lib/shell.svelte.ts';
	import { attachmentKind } from '#lib/compose/attachments';
	import { uploads, type UploadJob } from '#lib/uploads.svelte.ts';
	import { attachmentBadge } from '#lib/mail/colors';
	import { withoutBranch } from '#lib/mail/folders';
	import { attachmentUrl, formatBytes, previewKind } from '#lib/mail/rows';
	import { toggleSelection } from '#lib/mail/selection';
	import { moveTargets, nextSort, readSort, sortFiles, unclaimed, type FileSort, type FileSortKey } from '#lib/files';
	import { whoami } from '../../session.remote';
	import { quota } from '../../mail.remote';
	import {
		createFileFolder,
		deleteFile,
		deleteFiles,
		fileFolders,
		fileSharing,
		folder,
		moveFiles,
		searchFiles,
		shareFile,
		unshareFile,
		updateFile
	} from '../../files.remote';

	/**
	 * Files: one folder at a time, its address in `?folder=` (and `&account=`
	 * for a folder someone shared) so Back walks up the way you came. Folders
	 * open, files preview (or download when there is nothing to preview), and
	 * anything dropped on the list uploads into it. What others share with you
	 * sits at the top level under your own; the search looks through both.
	 *
	 * Rows tick as Mail's do (the box over the glyph, Shift for a range, Select
	 * on touch), and what is ticked downloads as one zip, moves or goes at once.
	 * A row, or the ticked ones, can also be dragged onto a folder, a crumb of
	 * the path or a place in the left column.
	 */

	const shell = getShell()!;
	const who = whoami();
	const session = $derived(who.current ?? null);

	$effect(() => {
		if (who.ready && !who.current) goto('/signin', { replaceState: true });
	});

	const folderId = $derived(page.url.searchParams.get('folder'));
	/** Whose the open folder is: `null` for your own. */
	const accountId = $derived(folderId ? page.url.searchParams.get('account') : null);
	const resource = $derived(session ? folder({ id: folderId, account: accountId }) : undefined);
	const view = $derived(resource?.current ?? null);
	const canAdd = $derived(!!view?.supported && view.canAdd);
	const path = $derived(view?.path ?? []);

	/** Your own folders, as a tree, for the left column: the places files are kept in. */
	const tree = $derived(session ? fileFolders({ account: null }) : undefined);

	let query = $state('');
	let searched = $state('');
	$effect(() => {
		const text = query.trim();
		const timer = setTimeout(() => (searched = text), 250);
		return () => clearTimeout(timer);
	});
	const searching = $derived(!!query.trim());
	const results = $derived(session && searched ? searchFiles({ text: searched }) : undefined);
	const items = $derived(searching ? (results?.current ?? []) : (view?.items ?? []));

	// Push: a file uploaded from another device, put there over WebDAV, or
	// shared with you shows up without a reload.
	$effect(() =>
		shell.onLive(({ file }) => {
			if (!file) return;
			void resource?.refresh();
			void tree?.refresh();
			void results?.refresh();
		})
	);

	let editing = $state<{ id: string; account: string | null; name: string; parentId: string } | null>(null);
	/** Every folder in the account, only fetched once something is being moved. */
	const foldersResource = $derived(editing ? fileFolders({ account: editing.account }) : undefined);
	let sharing = $state<{ id: string; account: string | null } | null>(null);
	const sharingResource = $derived(sharing ? fileSharing({ id: sharing.id, account: sharing.account }) : undefined);
	let shareEmail = $state('');
	let shareRole = $state<FileShareRole>('read');
	let newFolder = $state<string | null>(null);
	let busy = $state(false);
	let notice = $state<string | null>(null);
	let dragging = $state(false);
	let previewAt = $state<number | null>(null);
	let picker = $state<HTMLInputElement>();

	/**
	 * The preview fills a phone's screen, so there it is a history entry of its
	 * own: Back closes it and leaves the folder under it (as the reader does).
	 */
	const previewLayer = backLayer('file-preview');
	function openPreview(at: number) {
		previewAt = at;
		void previewLayer.show();
	}
	// Reached twice per close — the button, then the dialog's own `close`.
	function closePreview() {
		if (previewAt === null) return;
		previewAt = null;
		void previewLayer.hide();
	}

	// A different folder, or a search, closes whatever was open in the last one
	// — and what was said about it, and what was ticked in it.
	$effect(() => {
		void folderId;
		void searching;
		editing = null;
		sharing = null;
		newFolder = null;
		previewAt = null;
		notice = null;
		selection = new Set();
		selectMode = false;
	});

	const isFolder = (node: FileNode) => node.nodeType === 'directory';
	const asAttachment = (node: FileNode) => ({
		blobId: node.blobId ?? '',
		name: node.name,
		type: node.type || 'application/octet-stream',
		size: node.size ?? 0
	});
	const folderHref = (id: string | null, account: string | null = null) =>
		id ? `/files?${new URLSearchParams({ folder: id, ...(account && { account }) })}` : '/files';
	const isShared = (node: FileNode) => Object.keys(node.shareWith ?? {}).length > 0;
	const day = (iso: string | null) =>
		iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '';

	function say(text: string) {
		notice = text;
		setTimeout(() => {
			if (notice === text) notice = null;
		}, 3000);
	}

	async function run(action: () => Promise<unknown>, done: string, failed: string): Promise<boolean> {
		busy = true;
		try {
			await action();
			say(done);
			// A folder made, renamed, moved or deleted changes the left column's tree too.
			void tree?.refresh();
			return true;
		} catch (cause) {
			say(messageOf(cause, failed));
			return false;
		} finally {
			busy = false;
		}
	}

	async function createFolder() {
		const name = newFolder?.trim();
		if (!name) return;
		const made = await run(
			() => createFileFolder({ parentId: folderId, account: accountId, name }),
			`Created “${name}”`,
			'The folder could not be created.'
		);
		if (made) newFolder = null;
	}

	async function save() {
		const edit = editing;
		if (!edit) return;
		const saved = await run(
			() => updateFile({ id: edit.id, account: edit.account, name: edit.name, parentId: edit.parentId || null }),
			'Saved',
			'That could not be changed.'
		);
		if (saved) editing = null;
	}

	async function remove(node: FileNode) {
		const folder = isFolder(node);
		const title = folder ? `Delete the folder “${node.name}”?` : `Delete “${node.name}”?`;
		if (!(await ask({ title, body: folder ? 'Everything in it goes too.' : undefined, action: folder ? 'Delete folder' : 'Delete file' }))) return;
		if (await run(() => deleteFile({ id: node.id, account: node.accountId }), `Deleted “${node.name}”`, 'That could not be deleted.')) {
			editing = null;
			selection = new Set();
			void results?.refresh();
			void quota().refresh();
		}
	}

	async function share(event: SubmitEvent) {
		event.preventDefault();
		const target = sharing;
		const email = shareEmail.trim();
		if (!target || !email) return;
		busy = true;
		try {
			const { name, notified } = await shareFile({ ...target, email, role: shareRole });
			shareEmail = '';
			say(notified ? `Shared with ${name}` : `Shared with ${name}, but the email telling them could not be sent`);
		} catch (cause) {
			say(messageOf(cause, 'That could not be shared.'));
		} finally {
			busy = false;
		}
	}

	const changeRole = (principalId: string, role: FileShareRole) =>
		sharing && run(() => shareFile({ ...sharing!, principalId, role }), 'Access changed', 'The access could not be changed.');
	const unshare = (principalId: string) =>
		sharing && run(() => unshareFile({ ...sharing!, principalId }), 'Access removed', 'The access could not be removed.');

	// ponytail: one upload a file, so the server's maxSizeUpload (512 MiB on mail.zaur.app) is the ceiling;
	// bigger means Blob/upload chunking, which Stalwart caps at 7.5 MB a blob, or WebDAV.
	/**
	 * Hand files to the app's upload queue (`#lib/uploads`), which carries on if
	 * you leave. A name already in the folder, or already on its way there, is
	 * asked about first: Replace puts the new file in place of the old one (the
	 * same file, so where it is and who it is shared with stay), Keep both gives
	 * the new one the next free name. Nothing is overwritten without asking.
	 */
	async function upload(files: File[]) {
		const into = folderId;
		const account = accountId;
		const max = view?.maxUpload ?? Infinity;
		const lower = (name: string) => name.toLowerCase();
		const here = (searching ? [] : (view?.items ?? [])).filter((node) => node.accountId === account);
		const existing = new Map(here.map((node) => [lower(node.name), node]));
		const coming = new Set(uploads.pendingNames(into, account).map(lower));
		const clashes = files.filter((file) => existing.has(lower(file.name)) || coming.has(lower(file.name)));
		let replace = false;
		if (clashes.length) {
			const one = clashes.length === 1;
			const choice = await choose({
				title: one ? `“${clashes[0]!.name}” is already here` : `${clashes.length} of these files are already here`,
				body: `Replace puts the new ${one ? 'file' : 'ones'} in place of what is there, which cannot be undone. Keep both gives the new ${one ? 'one' : 'ones'} a name of ${one ? 'its' : 'their'} own, such as “${unclaimed(clashes[0]!.name, new Set([lower(clashes[0]!.name)]))}”.`,
				action: 'Replace',
				alternative: 'Keep both'
			});
			if (choice === 'cancel') return;
			replace = choice === 'action';
		}
		const taken = new Set([...existing.keys(), ...coming]);
		const jobs: UploadJob[] = files.map((file) => {
			const old = existing.get(lower(file.name));
			// A folder of that name, a file you may not change, or one still on its way cannot be replaced: both are kept.
			if (replace && old && !isFolder(old) && old.myRights.mayModifyContent) {
				return { file, parentId: into, account, name: old.name, replace: old.id, max };
			}
			return { file, parentId: into, account, name: unclaimed(file.name, taken), max };
		});
		notice = null;
		uploads.add(jobs);
	}

	// Leaving Files while files are uploading asks first. They carry on elsewhere in Zaur; closing the tab stops them,
	// and that the queue asks about itself (the browser's own words).
	beforeNavigate((navigation) => {
		if (!uploads.active || navigation.willUnload || navigation.to?.url.pathname === navigation.from?.url.pathname) return;
		const left = uploads.left;
		const going = `${left} ${left === 1 ? 'file is' : 'files are'} still uploading`;
		if (!confirm(`${going}. Leave Files anyway?\n\nThey carry on while you are elsewhere in Zaur, but closing or reloading the tab stops them.`)) {
			navigation.cancel();
		}
	});

	/** The order, kept on this device: by name until a column's heading says otherwise. */
	const SORT_KEY = 'zaur:files-sort';
	let sort = $state<FileSort>(readSort(typeof localStorage === 'undefined' ? null : localStorage.getItem(SORT_KEY)));
	function sortBy(key: FileSortKey) {
		sort = nextSort(sort, key);
		try {
			localStorage.setItem(SORT_KEY, JSON.stringify(sort));
		} catch {
			// Storage refused (a private window): the order still holds until the page goes.
		}
	}

	/** At the top level your own come first, then what others share with you, under a heading of its own. */
	const split = $derived(!searching && !folderId && items.some((node) => node.accountId));
	const lists = $derived(
		(split
			? [
					{ label: null, nodes: items.filter((node) => !node.accountId) },
					{ label: 'Shared with you', nodes: items.filter((node) => node.accountId) }
				].filter((list) => list.nodes.length > 0)
			: [{ label: null, nodes: items }]
		).map((list) => ({ ...list, nodes: sortFiles(list.nodes, sort) }))
	);
	const shown = $derived(lists.flatMap((list) => list.nodes));

	/** The preview steps through the files in the order they are listed. */
	const previewable = $derived(shown.filter((node) => node.blobId && previewKind(asAttachment(node))).map(asAttachment));

	/* ── Selection ─────────────────────────────────────────────────────── */

	/** A node's own account and id: the same id can be in two accounts. */
	const keyOf = (node: FileNode) => `${node.accountId ?? ''}/${node.id}`;
	let selection = $state<Set<string>>(new Set());
	/** Select was tapped with nothing ticked yet: a touch screen has no pointer over a row to show its box. */
	let selectMode = $state(false);
	const order = $derived(shown.map(keyOf));
	/** What is ticked and still in the list: a row that went (deleted elsewhere, say) stops counting. */
	const chosen = $derived(shown.filter((node) => selection.has(keyOf(node))));
	const selecting = $derived(selectMode || chosen.length > 0);
	const allChosen = $derived(shown.length > 0 && chosen.length === shown.length);
	const chosenBytes = $derived(chosen.reduce((sum, node) => sum + (isFolder(node) ? 0 : (node.size ?? 0)), 0));
	/** The one account everything ticked is in; `undefined` when it spans two (yours and a share, at the top level). */
	const chosenAccount = $derived.by(() => {
		const accounts = new Set(chosen.map((node) => node.accountId));
		return accounts.size === 1 ? [...accounts][0]! : undefined;
	});
	const canMove = $derived(chosen.length > 0 && chosenAccount !== undefined && chosen.every((node) => node.myRights.mayRename));
	const deletable = $derived(chosen.filter((node) => node.myRights.mayDelete));
	/** Where the ticked can go, fetched once something is ticked that may move. */
	const moveFolders = $derived(canMove ? fileFolders({ account: chosenAccount ?? null }) : undefined);
	const moveChoices = $derived(moveTargets(moveFolders?.current ?? [], chosen));
	const chosenOwner = $derived(chosenAccount ? (view?.owners[chosenAccount] ?? 'Someone') : null);

	function toggle(node: FileNode, range: boolean) {
		selection = toggleSelection(selection, order, keyOf(node), range);
	}

	function clearSelection() {
		selection = new Set();
		selectMode = false;
	}

	/** "3 files", "a folder", "2 folders and 5 files". */
	function describe(nodes: FileNode[]): string {
		const folders = nodes.filter(isFolder).length;
		const files = nodes.length - folders;
		const count = (n: number, one: string, many: string) => (n === 1 ? one : `${n} ${many}`);
		return [folders && count(folders, 'a folder', 'folders'), files && count(files, 'a file', 'files')].filter(Boolean).join(' and ');
	}

	function zipHref(nodes: FileNode[], name: string): string {
		const params = new URLSearchParams({ ids: nodes.map((node) => node.id).join(','), name });
		if (nodes[0]?.accountId) params.set('account', nodes[0].accountId);
		return `/z/zip?${params}`;
	}

	/** One zip of what is ticked (a single file downloads as itself); none across two owners. */
	const downloadHref = $derived.by(() => {
		if (!chosen.length || chosenAccount === undefined) return null;
		const only = chosen.length === 1 ? chosen[0]! : null;
		if (only && !isFolder(only)) return only.blobId ? attachmentUrl(only.blobId, only.name, only.type ?? '') : null;
		return zipHref(chosen, searching ? 'Files' : (path.at(-1)?.name ?? 'Files'));
	});

	/** After a batch: what changed may be in the search's results and the left column's tree as well. */
	function settle() {
		selection = new Set();
		selectMode = false;
		void tree?.refresh();
		void results?.refresh();
		void quota().refresh();
	}

	async function moveNodes(nodes: FileNode[], to: string | null, toName: string) {
		const moving = nodes.filter((node) => node.parentId !== to && node.id !== to);
		if (!moving.length) return;
		busy = true;
		try {
			const result = await moveFiles({ ids: moving.map((node) => node.id), account: moving[0]!.accountId, parentId: to });
			say(
				result.failed
					? `Moved ${result.done}; ${result.failed} could not be moved${result.reason ? `: ${result.reason}` : ''}`
					: `Moved ${describe(moving)} to “${toName}”`
			);
			settle();
		} catch (cause) {
			say(messageOf(cause, 'That could not be moved.'));
		} finally {
			busy = false;
		}
	}

	async function removeChosen() {
		const targets = deletable;
		if (!targets.length) return;
		if (targets.length === 1 && chosen.length === 1) return void (await remove(targets[0]!));
		const folders = targets.filter(isFolder).length;
		const kept = chosen.length - targets.length;
		const body = [
			folders ? `${folders === 1 ? 'The folder goes' : 'The folders go'} with everything in ${folders === 1 ? 'it' : 'them'}.` : '',
			kept ? `${kept} of those selected ${kept === 1 ? 'is' : 'are'} not yours to delete, and stay${kept === 1 ? 's' : ''}.` : ''
		]
			.filter(Boolean)
			.join(' ');
		if (!(await ask({ title: `Delete ${describe(targets)}?`, body: body || undefined, action: `Delete ${targets.length}` }))) return;
		const byAccount = new Map<string | null, FileNode[]>();
		for (const node of targets) byAccount.set(node.accountId, [...(byAccount.get(node.accountId) ?? []), node]);
		busy = true;
		try {
			const outcomes = await Promise.all(
				[...byAccount].map(([account, nodes]) => deleteFiles({ ids: nodes.map((node) => node.id), account }))
			);
			const done = outcomes.reduce((sum, result) => sum + result.done, 0);
			const failed = outcomes.reduce((sum, result) => sum + result.failed, 0);
			const reason = outcomes.find((result) => result.reason)?.reason;
			say(failed ? `Deleted ${done}; ${failed} could not be deleted${reason ? `: ${reason}` : ''}` : `Deleted ${describe(targets)}`);
			settle();
		} catch (cause) {
			say(messageOf(cause, 'Those could not be deleted.'));
		} finally {
			busy = false;
		}
	}

	/* ── Dragging onto a folder ────────────────────────────────────────── */

	/** What is being dragged: the row, or every ticked row when it is one of them. */
	let dragged = $state<{ account: string | null; nodes: FileNode[] } | null>(null);
	/** The folder, crumb or place a drop would land on, by a key of its own. */
	let dropAt = $state<string | null>(null);
	/** Your own folders a drag from your own may land on in the left column: none inside what moves. */
	const sideTargets = $derived(
		dragged && dragged.account === null ? new Set(moveTargets(tree?.current ?? [], dragged.nodes).map((place) => place.id)) : null
	);

	function startDrag(event: DragEvent, node: FileNode) {
		const nodes = selection.has(keyOf(node)) ? chosen : [node];
		const movable = nodes.every((item) => item.myRights.mayRename) && new Set(nodes.map((item) => item.accountId)).size === 1;
		if (!movable || busy || !event.dataTransfer) {
			event.preventDefault();
			return;
		}
		dragged = { account: node.accountId, nodes };
		event.dataTransfer.effectAllowed = 'move';
		event.dataTransfer.setData('application/x-zaur-files', nodes.map((item) => item.id).join(','));
	}

	function endDrag() {
		dragged = null;
		dropAt = null;
	}

	/**
	 * A folder to drop onto. Not one being dragged, not the one all of it is
	 * already in, and only within the same account: nothing moves between owners.
	 */
	function dropZone(key: string, target: string | null, account: string | null, name: string, side = false) {
		const allowed = () =>
			!!dragged &&
			!busy &&
			dragged.account === account &&
			!dragged.nodes.some((node) => node.id === target) &&
			!dragged.nodes.every((node) => node.parentId === target) &&
			(!side || target === null || !!sideTargets?.has(target));
		return {
			'data-drop': dropAt === key ? 'true' : undefined,
			ondragover: (event: DragEvent) => {
				if (!allowed()) return;
				event.preventDefault();
				event.stopPropagation();
				if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
				dropAt = key;
			},
			ondragleave: (event: DragEvent) => {
				if (dropAt === key && !(event.currentTarget as Node).contains(event.relatedTarget as Node | null)) dropAt = null;
			},
			ondrop: (event: DragEvent) => {
				if (!dragged || dropAt !== key) return;
				event.preventDefault();
				event.stopPropagation();
				const nodes = dragged.nodes;
				endDrag();
				void moveNodes(nodes, target, name);
			}
		};
	}

	/* ── Keys ──────────────────────────────────────────────────────────── */

	/** Esc lets go of the selection, Ctrl/⌘ A ticks every row, Delete deletes what is ticked. */
	function onKey(event: KeyboardEvent) {
		if (event.defaultPrevented || previewAt !== null || !view?.supported) return;
		const target = event.target as HTMLElement | null;
		if (target?.closest('input, textarea, select, [contenteditable="true"], [role="dialog"], [role="menu"]')) return;
		if (event.key === 'Escape' && selecting) {
			event.preventDefault();
			clearSelection();
		} else if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'a' && shown.length) {
			event.preventDefault();
			selection = new Set(order);
		} else if ((event.key === 'Delete' || ((event.metaKey || event.ctrlKey) && event.key === 'Backspace')) && deletable.length && !busy) {
			event.preventDefault();
			void removeChosen();
		}
	}

	const sortWords: Record<FileSortKey, [string, string]> = {
		name: ['A to Z', 'Z to A'],
		modified: ['oldest first', 'newest first'],
		size: ['smallest first', 'largest first']
	};
</script>

<svelte:head><title>{shell.title('Files')}</title></svelte:head>
<svelte:window onkeydown={onKey} />

{#snippet glyph(node: FileNode)}
	{#if isFolder(node)}
		<span class="z-file-glyph grid size-[22px] shrink-0 place-items-center text-[var(--z-strong)]"><NavIcon name="folder" class="size-[18px]" /></span>
	{:else}
		{@const badge = attachmentBadge(node.type ?? '')}
		<span
			aria-hidden="true"
			class="z-file-glyph flex size-[22px] shrink-0 items-center justify-center rounded-[3px] border text-[8px] font-bold uppercase"
			style:background-color={badge.bg}
			style:border-color={badge.border}
			style:color={badge.text}
		>
			{attachmentKind(node.name, node.type ?? '').slice(0, 4)}
		</span>
	{/if}
{/snippet}

<!-- The places files are kept in, in the left column, as Mail's folders are. Each takes a dragged row. -->
{#snippet side()}
	<ul class="flex flex-col gap-[3px]" role="list">
		<li class="z-file-place" {...dropZone('side:', null, null, 'All files', true)}>
			<a href="/files" class="z-nav-row" aria-current={!folderId && !searching ? 'true' : undefined} data-sveltekit-preload-data="hover">
				<span class="z-nav-glyph"><NavIcon name="files" class="size-[19px]" /></span>
				<span class="min-w-0 flex-1 truncate">All files</span>
			</a>
		</li>
		{#each tree?.current ?? [] as place (place.id)}
			<li class="z-file-place" {...dropZone(`side:${place.id}`, place.id, null, place.name, true)}>
				<a
					href={folderHref(place.id)}
					class="z-nav-row"
					style:padding-left="{24 + place.depth * 14}px"
					aria-current={!accountId && !searching && folderId === place.id ? 'true' : undefined}
					data-sveltekit-preload-data="hover"
				>
					<span class="z-nav-glyph"><NavIcon name="folder" class="size-[19px]" /></span>
					<span class="min-w-0 flex-1 truncate">{place.name}</span>
				</a>
			</li>
		{/each}
	</ul>
{/snippet}

{#snippet sharePanel(node: FileNode)}
	{@const people = sharingResource?.current}
	<div class="z-file-panel space-y-2">
		<p class="z-caption">Shared with</p>
		{#if sharingResource?.error}
			<p class="text-[12.5px] text-[var(--z-ch-discard-ink)]">{messageOf(sharingResource.error, 'Could not load who this is shared with.')}</p>
		{:else if !people}
			<div class="z-skeleton h-[30px] rounded-[5px] bg-[var(--z-sunken)]" aria-hidden="true"></div>
		{:else if !people.length}
			<p class="text-[12.5px] text-[var(--z-soft)]">Nobody yet. Only you can see it.</p>
		{:else}
			<ul role="list" class="space-y-1.5">
				{#each people as person (person.principalId)}
					<li class="flex flex-wrap items-center gap-2">
						<span class="min-w-0 flex-1 truncate text-[13px] text-[var(--z-ink)]">
							{person.name || person.email || person.principalId}
							{#if person.name && person.email}<span class="z-mono text-[12px] text-[var(--z-soft)]">{person.email}</span>{/if}
						</span>
						<select
							class="z-field !h-[30px]"
							aria-label="What {person.name || person.email || 'they'} may do"
							value={person.role}
							disabled={busy}
							onchange={(event) => void changeRole(person.principalId, event.currentTarget.value as FileShareRole)}
						>
							<option value="read">Can view</option>
							<option value="write">Can edit</option>
						</select>
						<button type="button" class="btn-tactile !h-[30px]" disabled={busy} onclick={() => void unshare(person.principalId)}>Remove</button>
					</li>
				{/each}
			</ul>
		{/if}
		<form class="flex flex-wrap items-center gap-2" onsubmit={share}>
			<input
				type="email"
				bind:value={shareEmail}
				placeholder="Their address on this server"
				aria-label="Share with"
				class="z-field min-w-0 flex-1 !h-[30px] max-md:basis-full max-md:text-base"
				{@attach (input) => input.focus()}
				onkeydown={(event) => event.key === 'Escape' && (sharing = null)}
			/>
			<select class="z-field !h-[30px]" aria-label="What they may do" bind:value={shareRole}>
				<option value="read">Can view</option>
				<option value="write">Can edit</option>
			</select>
			<button type="submit" class="btn-tactile !h-[30px]" disabled={busy || !shareEmail.trim()}>Share</button>
			<button type="button" class="z-text-btn" onclick={() => (sharing = null)}>Done</button>
		</form>
	</div>
{/snippet}

<!-- One file or folder: a line of the list, the form that renames and moves it, or the line with who it is shared with under it. -->
{#snippet line(node: FileNode)}
	{@const at = previewable.findIndex((item) => item.blobId === node.blobId)}
	{@const owner = node.accountId ? view?.owners[node.accountId] : null}
	{#if editing?.id === node.id && editing.account === node.accountId}
		<li class="z-line z-file-edit" data-state="edit">
			{@render glyph(node)}
			<input
				type="text"
				maxlength="255"
				bind:value={editing.name}
				aria-label="Name"
				class="z-field min-w-0 flex-1 !h-[30px] max-md:basis-[calc(100%-34px)] max-md:text-base"
				disabled={!node.myRights.mayRename}
				{@attach (input) => input.focus()}
				onkeydown={(event) => {
					if (event.key === 'Enter') void save();
					if (event.key === 'Escape') editing = null;
				}}
			/>
			{#if node.myRights.mayRename}
				<!-- On a phone the folder picker takes what the buttons leave, so Delete stays on their row. -->
				<select
					class="z-field min-w-0 !h-[30px] max-md:flex-1 max-md:basis-0"
					aria-label="Inside"
					value={editing.parentId}
					disabled={!foldersResource?.current}
					onchange={(event) => editing && (editing.parentId = event.currentTarget.value)}
				>
					<option value="">{owner ? `${owner}’s files` : 'All files'}</option>
					{#each withoutBranch(foldersResource?.current ?? [], isFolder(node) ? node : null) as choice (choice.id)}
						<option value={choice.id}>{'   '.repeat(choice.depth)}{choice.name}</option>
					{/each}
				</select>
				<button type="button" class="btn-tactile !h-[30px]" disabled={busy || !editing.name.trim()} onclick={save}>Save</button>
			{/if}
			<button type="button" class="z-text-btn" onclick={() => (editing = null)}>Cancel</button>
			{#if node.myRights.mayDelete}
				<!-- Apart from the rest, and the one dashed edge in the row. -->
				<button type="button" class="btn-tactile btn-danger ml-3 !h-[30px]" disabled={busy} onclick={() => void remove(node)}>Delete</button>
			{/if}
		</li>
	{:else}
		{@const shareOpen = sharing?.id === node.id && sharing.account === node.accountId}
		{@const ticked = selection.has(keyOf(node))}
		{@const zone = isFolder(node) ? dropZone(`row:${keyOf(node)}`, node.id, node.accountId, node.name) : {}}
		<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
		<li
			class="z-line z-file"
			data-state={ticked ? 'selected' : shareOpen ? 'open' : undefined}
			draggable={node.myRights.mayRename ? 'true' : undefined}
			ondragstart={(event) => startDrag(event, node)}
			ondragend={endDrag}
			{...zone}
		>
			<!-- The box that ticks the row, over its glyph: under the pointer, or on every row once anything is ticked. -->
			<button
				type="button"
				class="z-file-check"
				role="checkbox"
				aria-checked={ticked}
				aria-label="Select {node.name}"
				title={ticked ? 'Deselect (Shift for a range)' : 'Select (Shift for a range)'}
				tabindex={selecting ? 0 : -1}
				onclick={(event) => toggle(node, event.shiftKey)}
			>
				<span class="hobday-checkbox !size-4" data-checked={ticked} aria-hidden="true"></span>
			</button>
			{#snippet row()}
				{@render glyph(node)}
				<span class="min-w-0 flex-1">
					<span class="z-line-name block">
						{fileRoleLabel(node.role) ?? node.name}
						{#if owner && (searching || !folderId)}<span class="z-mono ml-1.5 text-[var(--z-soft)]">{owner}</span>{/if}
					</span>
					<!-- A phone's row is the name's: size and "shared" go under it, not beside it. -->
					{#if !isFolder(node) || isShared(node)}
						<span class="z-mono block truncate text-[12px] text-[var(--z-soft)] md:hidden">
							{[isFolder(node) ? '' : formatBytes(node.size ?? 0), isShared(node) ? 'Shared' : ''].filter(Boolean).join(' · ')}
						</span>
					{/if}
				</span>
				{#if isShared(node)}<span class="z-chip max-md:hidden" title="Shared with other people">Shared</span>{/if}
			{/snippet}
			<!-- While anything is ticked (or with Shift held), a click on a row ticks it rather than opening it. -->
			{#if isFolder(node)}
				<a
					href={folderHref(node.id, node.accountId)}
					class="z-line-main"
					aria-label={selecting ? `Select ${node.name}` : undefined}
					onclick={(event) => {
						if (!selecting && !event.shiftKey) return;
						event.preventDefault();
						toggle(node, event.shiftKey);
					}}
				>
					{@render row()}
				</a>
			{:else if at >= 0}
				<button
					type="button"
					class="z-line-main"
					title={selecting ? undefined : `Open ${node.name}`}
					aria-label={selecting ? `Select ${node.name}` : undefined}
					onclick={(event) => (selecting || event.shiftKey ? toggle(node, event.shiftKey) : openPreview(at))}
				>
					{@render row()}
				</button>
			{:else}
				<a
					href={attachmentUrl(node.blobId ?? '', node.name, node.type ?? '')}
					download={node.name}
					class="z-line-main"
					title={selecting ? undefined : `Download ${node.name}`}
					aria-label={selecting ? `Select ${node.name}` : undefined}
					onclick={(event) => {
						if (!selecting && !event.shiftKey) return;
						event.preventDefault();
						toggle(node, event.shiftKey);
					}}
				>
					{@render row()}
				</a>
			{/if}
			<span class="z-line-figure w-[104px] text-right max-md:hidden">{day(node.modified)}</span>
			<span class="z-line-figure w-[58px] text-right max-md:hidden">{isFolder(node) ? '' : formatBytes(node.size ?? 0)}</span>
			<!-- One width whatever a row may do, so the columns before it line up. While ticking, the row's own words step aside. -->
			<span class="z-file-acts flex shrink-0 items-center justify-end md:w-[104px]">
				{#if selecting}
					<!-- Nothing: the bar above acts on what is ticked. -->
				{:else if searching}
					{#if !node.accountId}
						<a href={folderHref(node.parentId)} class="z-text-btn" title="Open the folder it is in">Folder</a>
					{/if}
				{:else}
					{#if node.myRights.mayShare}
						<button
							type="button"
							class="z-text-btn"
							aria-label="Share {node.name}"
							aria-expanded={shareOpen}
							onclick={() => {
								editing = null;
								shareEmail = '';
								shareRole = 'read';
								sharing = shareOpen ? null : { id: node.id, account: node.accountId };
							}}
						>
							Share
						</button>
					{/if}
					{#if node.myRights.mayRename || node.myRights.mayDelete}
						<button
							type="button"
							class="z-text-btn"
							aria-label="Edit {node.name}"
							onclick={() => {
								sharing = null;
								editing = { id: node.id, account: node.accountId, name: node.name, parentId: node.parentId ?? '' };
							}}
						>
							Edit
						</button>
					{/if}
				{/if}
			</span>
			{#if shareOpen}{@render sharePanel(node)}{/if}
		</li>
	{/if}
{/snippet}

<!-- A column's heading: the order it gives, turned round on a second click. -->
{#snippet sortHead(key: FileSortKey, label: string, className: string)}
	{@const active = sort.key === key}
	{@const next = nextSort(sort, key)}
	<button
		type="button"
		class="z-file-sort {className}"
		data-active={active || undefined}
		aria-label="Sort by {label.toLowerCase()}, {sortWords[key][next.descending ? 1 : 0]}"
		aria-pressed={active}
		title="Sort by {label.toLowerCase()}"
		onclick={() => sortBy(key)}
	>
		<span>{label}</span>
		{#if active}
			<svg class="size-[10px] shrink-0 transition-transform {sort.descending ? '' : 'rotate-180'}" viewBox="0 0 10 10" fill="none" aria-hidden="true">
				<path d="M2 3.5l3 3 3-3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />
			</svg>
		{/if}
	</button>
{/snippet}

<!-- What is ticked, and what can be done with all of it at once. It takes the heading's place, so it stays in view while scrolling. -->
{#snippet selectionBar()}
	<div class="z-list-heading z-file-bar" role="toolbar" aria-label="Selected files">
		<button type="button" class="z-icon-btn size-8 shrink-0 pointer-coarse:size-11" onclick={clearSelection} title="Clear selection (Esc)" aria-label="Clear selection">
			<svg class="size-4" viewBox="0 0 16 16" fill="none" aria-hidden="true">
				<path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
			</svg>
		</button>
		<span class="mr-auto min-w-0 truncate font-semibold tabular-nums" role="status">
			{chosen.length} selected{#if chosenBytes}<span class="z-mono ml-1.5 text-[12px] font-normal text-[var(--z-soft)]">{formatBytes(chosenBytes)}</span>{/if}
		</span>
		<button type="button" class="z-text-btn" title="Ctrl/⌘ A" disabled={busy || !shown.length} onclick={() => (allChosen ? (selection = new Set()) : (selection = new Set(order)))}>
			{allChosen ? 'Deselect all' : 'Select all'}
		</button>
		<span class="flex items-center gap-1.5">
			{#if downloadHref && !busy}
				<a
					href={downloadHref}
					download
					class="btn-tactile !h-8 !px-2.5 pointer-coarse:!h-11"
					title={chosen.length === 1 && !isFolder(chosen[0]!) ? 'Download' : 'Download as a .zip'}
				>
					Download
				</a>
			{:else}
				<button
					type="button"
					class="btn-tactile !h-8 !px-2.5 pointer-coarse:!h-11"
					disabled
					title={chosen.length && chosenAccount === undefined ? 'Your own and shared files download separately' : undefined}
				>
					Download
				</button>
			{/if}
			<Menu.Root positioning={{ placement: 'bottom-end', gutter: 6, overflowPadding: 12 }} lazyMount unmountOnExit>
				<Menu.Trigger
					class="btn-tactile !h-8 !px-2.5 pointer-coarse:!h-11"
					disabled={busy || !canMove}
					title={!chosen.length ? undefined : chosenAccount === undefined ? 'Your own and shared files move separately' : !canMove ? 'Some of these you may not move' : 'Move to a folder'}
				>
					Move to…
				</Menu.Trigger>
				<Portal>
					<Menu.Positioner>
						<Menu.Content class="z-menu z-40 w-64 max-h-[var(--available-height)] overflow-y-auto pointer-coarse:[&_.z-menu-item]:min-h-11">
							<div class="z-menu-caption">Move {describe(chosen)} to</div>
							{#if !chosen.every((node) => node.parentId === null)}
								<Menu.Item class="z-menu-item" value="top" onSelect={() => void moveNodes(chosen, null, chosenOwner ? `${chosenOwner}’s files` : 'All files')}>
									<NavIcon name="files" class="size-[15px] shrink-0 text-[var(--z-muted)]" />
									<span class="truncate">{chosenOwner ? `${chosenOwner}’s files` : 'All files'}</span>
								</Menu.Item>
							{/if}
							{#if !moveFolders?.current}
								<div class="z-menu-caption" aria-live="polite">{moveFolders?.error ? 'The folders did not load' : 'Loading folders…'}</div>
							{/if}
							{#each moveChoices as choice (choice.id)}
								<Menu.Item class="z-menu-item" value={choice.id} onSelect={() => void moveNodes(chosen, choice.id, choice.name)}>
									<span class="flex min-w-0 items-center gap-2" style:padding-left="{choice.depth * 14}px">
										<NavIcon name="folder" class="size-[15px] shrink-0 text-[var(--z-muted)]" />
										<span class="truncate">{choice.name}</span>
									</span>
								</Menu.Item>
							{/each}
						</Menu.Content>
					</Menu.Positioner>
				</Portal>
			</Menu.Root>
			<button
				type="button"
				class="btn-tactile btn-danger ml-1 !h-8 !px-2.5 pointer-coarse:!h-11"
				disabled={busy || !deletable.length}
				title={chosen.length && !deletable.length ? 'None of these are yours to delete' : 'Delete (Del)'}
				onclick={() => void removeChosen()}
			>
				Delete
			</button>
		</span>
	</div>
{/snippet}

<SectionShell
	title="Files"
	{side}
	create={() => ({ label: 'Upload', icon: 'upload', disabled: !canAdd, run: () => picker?.click() })}
>
	<input
		bind:this={picker}
		type="file"
		multiple
		hidden
		onchange={(event) => {
			const files = [...(event.currentTarget.files ?? [])];
			event.currentTarget.value = '';
			if (files.length) void upload(files);
		}}
	/>

	<!-- On touch every button and field in the list is a fingertip tall, as the header's are (base.css); a phone's selects are 16px, under which iOS zooms the page on focus. -->
	<div
		class="flex min-h-0 flex-1 flex-col bg-[var(--z-canvas)] transition-colors pointer-coarse:[&_:is(.btn-tactile,.z-segment,.z-field)]:min-h-10 pointer-coarse:[&_:is(.btn-tactile,.z-segment)]:min-w-10 max-md:[&_select]:text-base {dragging ? '!bg-[var(--z-accent-tint)]' : ''}"
		role="region"
		aria-label="Files in this folder"
		ondragover={(event) => {
			if (!canAdd || searching || !event.dataTransfer?.types.includes('Files')) return;
			event.preventDefault();
			dragging = true;
		}}
		ondragleave={(event) => {
			if (!event.currentTarget.contains(event.relatedTarget as Node | null)) dragging = false;
		}}
		ondrop={(event) => {
			if (!dragging) return;
			event.preventDefault();
			dragging = false;
			const files = [...(event.dataTransfer?.files ?? [])];
			if (files.length) void upload(files);
		}}
	>
		<!-- The list is a column, not the window's width: a name and its date stay within one glance of each other. -->
		<div class="z-pane-head z-files-col">
			<label class="z-search">
				<NavIcon name="search" class="size-[15px]" />
				<input
					type="search"
					bind:value={query}
					placeholder="Search files"
					aria-label="Search files"
					class="max-md:!text-base"
					onkeydown={(event) => event.key === 'Escape' && (query = '')}
				/>
			</label>
			<NewAction site="head" class={shell.whenRailed} />
		</div>

		<div class="min-h-0 flex-1 overflow-y-auto pb-3">
			<div class="z-files-col" data-selecting={selecting || undefined}>
				{#if selecting}
					{@render selectionBar()}
				{:else}
					<!-- Where you are, and at its far end what the folder can be given. -->
					<div class="z-list-heading !items-center">
						{#if searching}
							<span class="truncate" aria-live="polite">
								{results?.current ? `${items.length >= 50 ? '50+' : items.length} found` : results?.error ? 'Search' : 'Searching…'}
							</span>
						{:else}
							<nav class="flex min-w-0 items-center gap-1.5" aria-label="Folder path">
								{#each [{ id: null, name: 'All files' }, ...path] as crumb, at (crumb.id)}
									{#if at > 0}<span class="text-[var(--z-faint)]" aria-hidden="true">/</span>{/if}
									{#if at === path.length}
										<span class="truncate text-[var(--z-ink)]" aria-current="page">{crumb.name}</span>
									{:else}
										<!-- A crumb takes a dragged row too: up the path is where things most often go. -->
										<a
											href={folderHref(crumb.id, accountId)}
											class="z-file-crumb truncate text-[var(--z-muted)] hover:text-[var(--z-ink)] hover:underline"
											{...dropZone(`crumb:${crumb.id ?? ''}`, crumb.id, accountId, crumb.name)}
										>
											{crumb.name}
										</a>
									{/if}
								{/each}
								{#if accountId && view}
									<span class="ml-1.5 shrink-0 truncate text-[13px] font-normal text-[var(--z-soft)]">shared by {view.owners[accountId] ?? 'someone else'}</span>
								{/if}
							</nav>
						{/if}
						<span class="flex min-w-0 items-center gap-3">
							{#if uploads.status || notice || uploads.summary}
								<!-- A phone gives it the width: an error cut to "is alread…" says nothing. -->
								<span class="min-w-0 truncate text-[13px] font-normal text-[var(--z-muted)] max-md:whitespace-normal" role="status" title={uploads.waitingWhy ?? uploads.current?.job.name}>
									{uploads.status ?? notice ?? uploads.summary}
								</span>
								{#if uploads.current?.percent != null}
									<span class="shrink-0 text-[13px] font-normal tabular-nums text-[var(--z-muted)]" aria-hidden="true">{uploads.current.percent}%</span>
								{/if}
								{#if uploads.left > 1 || (uploads.waitingUntil !== null && uploads.left)}
									<button type="button" class="z-head-word pointer-coarse:min-h-10" title="The file on its way finishes; the rest are not sent" onclick={() => uploads.stop()}>
										Stop
									</button>
								{/if}
							{/if}
							{#if shown.length && view?.supported}
								<button type="button" class="z-head-word pointer-coarse:min-h-10" title="Select files (Ctrl/⌘ A for all)" onclick={() => (selectMode = true)}>
									Select
								</button>
							{/if}
							{#if !searching && folderId && shown.length && path.length}
								<a
									href={zipHref([{ id: folderId, accountId } as FileNode], path.at(-1)!.name)}
									download
									class="z-head-word pointer-coarse:min-h-10 max-md:hidden"
									title="Download this folder as a .zip"
								>
									Download
								</a>
							{/if}
							{#if !searching && canAdd}
								<button type="button" class="z-head-word pointer-coarse:min-h-10" disabled={busy} onclick={() => (newFolder = '')}>
									<NavIcon name="plus" class="size-[11px]" />
									<span>New folder</span>
								</button>
							{/if}
						</span>
					</div>
				{/if}

				{#if (searching ? results : resource)?.error}
					{@const failed = (searching ? results : resource)?.error}
					<div class="z-list-state">
						<p class="z-list-state-title">{searching ? 'The search did not run' : 'Your files did not load'}</p>
						<p>{messageOf(failed, searching ? 'The search failed.' : 'Could not load your files.')}</p>
						<div class="mt-3 flex gap-2">
							<button type="button" class="btn-tactile" onclick={() => (searching ? results : resource)?.refresh()}>Try again</button>
							{#if folderId && !searching}<a href="/files" class="btn-tactile">All files</a>{/if}
						</div>
					</div>
				{:else if !view || (searching && !results?.current)}
					<ul class="px-[14px] pt-1" aria-hidden="true">
						{#each [1, 2, 3, 4, 5] as n (n)}<li class="z-skeleton mb-[7px] h-[28px] rounded-[5px] bg-[var(--z-sunken)]"></li>{/each}
					</ul>
				{:else if !view.supported}
					<div class="z-list-state">
						<p class="z-list-state-title">No file storage on this server</p>
						<p>This mail server does not offer file storage over JMAP, so there is nothing to show here.</p>
					</div>
				{:else}
					{#if newFolder !== null}
						<ul role="list">
							<li class="z-line z-file-edit" data-state="edit">
								{@render glyph({ nodeType: 'directory' } as FileNode)}
								<input
									type="text"
									maxlength="255"
									bind:value={newFolder}
									placeholder="Folder name"
									aria-label="New folder name"
									class="z-field min-w-0 flex-1 !h-[30px] max-md:basis-[calc(100%-34px)] max-md:text-base"
									{@attach (input) => input.focus()}
									onkeydown={(event) => {
										if (event.key === 'Enter') void createFolder();
										if (event.key === 'Escape') newFolder = null;
									}}
								/>
								<button type="button" class="btn-tactile !h-[30px]" disabled={busy || !newFolder.trim()} onclick={createFolder}>Create</button>
								<button type="button" class="z-text-btn" onclick={() => (newFolder = null)}>Cancel</button>
							</li>
						</ul>
					{/if}
					{#if shown.length > 1}
						<!-- The columns' headings, over the columns they sort. A phone has no columns: the same three, side by side. -->
						<div class="z-file-cols" role="group" aria-label="Sort">
							{@render sortHead('name', 'Name', 'md:flex-1')}
							{@render sortHead('modified', 'Modified', 'md:w-[104px] md:justify-end')}
							{@render sortHead('size', 'Size', 'md:w-[58px] md:justify-end')}
							<span class="shrink-0 max-md:hidden md:w-[104px]" aria-hidden="true"></span>
						</div>
					{/if}
					{#each lists as list (list.label)}
						{#if list.label}<h2 class="z-list-heading !static">{list.label}</h2>{/if}
						<ul role="list">
							{#each list.nodes as node (keyOf(node))}
								{@render line(node)}
							{/each}
						</ul>
					{/each}
					{#if items.length === 0 && newFolder === null}
						<div class="z-list-state">
							{#if searching}
								<p class="z-list-state-title">Nothing called “{query.trim()}”</p>
								<p>The search looks at the names of files and folders, yours and shared.</p>
							{:else}
								<p class="z-list-state-title">{folderId ? 'This folder is empty' : 'No files yet'}</p>
								{#if canAdd}
									<!-- Nothing can be dropped on a touch screen. -->
									<p class="pointer-coarse:hidden">Drop files here, or use Upload.</p>
									<p class="hidden pointer-coarse:block">Use Upload to add files.</p>
								{/if}
							{/if}
						</div>
					{/if}
				{/if}
			</div>
		</div>
	</div>
</SectionShell>

{#if previewLayer.open && previewAt !== null && previewable.length > 0}
	<AttachmentPreview items={previewable} bind:index={previewAt} onClose={closePreview} />
{/if}

<style>
	/* A column against the list's own left edge: wide enough for a long name, its date and its size, and no wider. */
	.z-files-col {
		width: 100%;
		max-width: 920px;
	}

	/* A row's own words are quiet until the row is under the pointer (or a finger, which has none). */
	.z-file-acts :global(.z-text-btn) {
		color: var(--z-muted);
	}

	@media (hover: hover) {
		.z-file:hover .z-file-acts :global(.z-text-btn),
		.z-file-acts :global(.z-text-btn:focus-visible),
		.z-file-acts :global(.z-text-btn[aria-expanded='true']) {
			color: var(--z-ink);
		}
	}

	/* The line being renamed or moved: its fields in the row's place. */
	.z-file-edit {
		flex-wrap: wrap;
		gap: 8px;
		padding-block: 6px;
	}

	/* Who a file is shared with opens under its line, on the line's lighter ground, from the name's own edge. */
	.z-file {
		flex-wrap: wrap;
	}

	.z-file-panel {
		flex-basis: 100%;
		padding: 2px 0 12px 34px;
	}

	/*
	 * The box over the glyph, where the row starts. Hidden at rest; shown under
	 * the pointer, on a ticked row, and on every row while anything is ticked,
	 * when the glyph under it steps aside.
	 */
	.z-file-check {
		position: absolute;
		top: 0;
		bottom: 0;
		left: 14px;
		z-index: 1;
		display: grid;
		width: 22px;
		place-items: center;
		opacity: 0;
		pointer-events: none;
	}

	.z-file-check:focus-visible {
		opacity: 1;
		outline: 1px solid var(--z-ink);
		outline-offset: -1px;
	}

	[data-selecting] .z-file-check,
	.z-file[data-state='selected'] .z-file-check {
		opacity: 1;
		pointer-events: auto;
	}

	[data-selecting] .z-file :global(.z-file-glyph),
	.z-file[data-state='selected'] :global(.z-file-glyph) {
		opacity: 0;
	}

	@media (hover: hover) {
		.z-file:hover .z-file-check {
			opacity: 1;
			pointer-events: auto;
		}

		.z-file:hover :global(.z-file-glyph) {
			opacity: 0;
		}
	}

	/* Ticked: the selection's tint, edge to edge, and no seam drawn against it (as Mail's rows). */
	.z-file[data-state='selected'] {
		background: var(--z-accent-tint);
	}

	.z-file[data-state='selected']::before,
	.z-file[data-state='selected']::after,
	:global(.z-line[data-state='selected'] + .z-line)::before {
		display: none;
	}

	/* A folder, crumb or place a dragged row would land on. */
	[data-drop] {
		background: var(--z-accent-tint);
		outline: 1px solid var(--z-accent);
		outline-offset: -1px;
		border-radius: 4px;
	}

	.z-file-crumb[data-drop] {
		padding-inline: 4px;
		margin-inline: -4px;
		color: var(--z-ink);
	}

	/* The bar that stands in for the heading while anything is ticked. */
	.z-file-bar {
		flex-wrap: wrap;
		align-items: center;
		justify-content: flex-start;
		gap: 6px 10px;
		padding-top: 9px;
		padding-left: 6px;
		color: var(--z-ink);
	}

	/* The columns' headings: the order the list is in, in the columns' own type and places. */
	.z-file-cols {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 0 14px 4px 48px;
	}

	.z-file-sort {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		flex-shrink: 0;
		font-size: 11.5px;
		color: var(--z-soft);
	}

	.z-file-sort:hover,
	.z-file-sort[data-active] {
		color: var(--z-ink);
	}

	@media (max-width: 767px) {
		.z-file-panel {
			padding-left: 0;
		}

		.z-file-cols {
			justify-content: flex-end;
			gap: 16px;
			padding-left: 14px;
		}

		.z-file-sort {
			min-height: 32px;
			font-size: 13px;
		}
	}
</style>
