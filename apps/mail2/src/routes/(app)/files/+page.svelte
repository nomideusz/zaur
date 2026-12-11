<script lang="ts">
	import { ask } from '#lib/confirm.svelte.ts';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { fileRoleLabel, type FileNode, type FileShareRole } from '@zaur/mail-core';
	import NavIcon from '#lib/components/mail/NavIcon.svelte';
	import NewAction from '#lib/components/mail/NewAction.svelte';
	import SectionShell from '#lib/components/mail/SectionShell.svelte';
	import AttachmentPreview from '#lib/components/mail/AttachmentPreview.svelte';
	import { messageOf } from '#lib/errors';
	import { backLayer } from '#lib/back-layer.svelte.ts';
	import { getShell } from '#lib/shell.svelte.ts';
	import { attachmentKind, uploadFile } from '#lib/compose/attachments';
	import { attachmentBadge } from '#lib/mail/colors';
	import { withoutBranch } from '#lib/mail/folders';
	import { attachmentUrl, formatBytes, previewKind } from '#lib/mail/rows';
	import { whoami } from '../../session.remote';
	import {
		addFile,
		createFileFolder,
		deleteFile,
		fileFolders,
		fileSharing,
		folder,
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
	let uploading = $state<string | null>(null);
	/** How much of the file being uploaded has left the browser, in percent; null when nothing is on its way. */
	let uploadPercent = $state<number | null>(null);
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
	// — and what was said about it.
	$effect(() => {
		void folderId;
		void searching;
		editing = null;
		sharing = null;
		newFolder = null;
		previewAt = null;
		notice = null;
	});

	const isFolder = (node: FileNode) => node.nodeType === 'directory';
	const asAttachment = (node: FileNode) => ({
		blobId: node.blobId ?? '',
		name: node.name,
		type: node.type || 'application/octet-stream',
		size: node.size ?? 0
	});
	const previewable = $derived(
		items.filter((node) => node.blobId && previewKind(asAttachment(node))).map(asAttachment)
	);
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
	async function upload(files: File[]) {
		const into = folderId;
		const account = accountId;
		const max = view?.maxUpload ?? Infinity;
		let done = 0;
		for (const file of files) {
			const what = files.length > 1 ? `${done + 1} of ${files.length}` : `“${file.name}”`;
			uploading = `Uploading ${what}…`;
			uploadPercent = null;
			try {
				if (file.size > max) throw new Error(`“${file.name}” is over ${formatBytes(max)}`);
				const blob = await uploadFile(file, (sent, total) => {
					if (total > 0 && sent < total) {
						uploadPercent = Math.floor((sent / total) * 100);
					} else {
						uploadPercent = null;
						uploading = `Saving ${what}…`;
					}
				});
				await addFile({ parentId: into, account, blobId: blob.blobId, name: file.name, type: blob.type });
				done += 1;
			} catch (cause) {
				say(messageOf(cause, `“${file.name}” could not be uploaded.`));
			}
		}
		uploading = null;
		uploadPercent = null;
		if (done === files.length) say(done === 1 ? `Uploaded “${files[0]!.name}”` : `Uploaded ${done} files`);
	}

	/** At the top level your own come first, then what others share with you, under a heading of its own. */
	const split = $derived(!searching && !folderId && items.some((node) => node.accountId));
	const lists = $derived(
		split
			? [
					{ label: null, nodes: items.filter((node) => !node.accountId) },
					{ label: 'Shared with you', nodes: items.filter((node) => node.accountId) }
				].filter((list) => list.nodes.length > 0)
			: [{ label: null, nodes: items }]
	);
</script>

<svelte:head><title>{shell.title('Files')}</title></svelte:head>

{#snippet glyph(node: FileNode)}
	{#if isFolder(node)}
		<span class="grid size-[22px] shrink-0 place-items-center text-[var(--z-strong)]"><NavIcon name="folder" class="size-[18px]" /></span>
	{:else}
		{@const badge = attachmentBadge(node.type ?? '')}
		<span
			aria-hidden="true"
			class="flex size-[22px] shrink-0 items-center justify-center rounded-[3px] border text-[8px] font-bold uppercase"
			style:background-color={badge.bg}
			style:border-color={badge.border}
			style:color={badge.text}
		>
			{attachmentKind(node.name, node.type ?? '').slice(0, 4)}
		</span>
	{/if}
{/snippet}

<!-- The places files are kept in, in the left column, as Mail's folders are. -->
{#snippet side()}
	<ul class="flex flex-col gap-[3px]" role="list">
		<li>
			<a href="/files" class="z-nav-row" aria-current={!folderId && !searching ? 'true' : undefined} data-sveltekit-preload-data="hover">
				<span class="z-nav-glyph"><NavIcon name="files" class="size-[19px]" /></span>
				<span class="min-w-0 flex-1 truncate">All files</span>
			</a>
		</li>
		{#each tree?.current ?? [] as place (place.id)}
			<li>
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
		<li class="z-line z-file" data-state={shareOpen ? 'open' : undefined}>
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
			{#if isFolder(node)}
				<a href={folderHref(node.id, node.accountId)} class="z-line-main">{@render row()}</a>
			{:else if at >= 0}
				<button type="button" class="z-line-main" title="Open {node.name}" onclick={() => openPreview(at)}>{@render row()}</button>
			{:else}
				<a href={attachmentUrl(node.blobId ?? '', node.name, node.type ?? '')} download={node.name} class="z-line-main" title="Download {node.name}">
					{@render row()}
				</a>
			{/if}
			<span class="z-line-figure w-[104px] text-right max-md:hidden">{day(node.modified)}</span>
			<span class="z-line-figure w-[58px] text-right max-md:hidden">{isFolder(node) ? '' : formatBytes(node.size ?? 0)}</span>
			<!-- One width whatever a row may do, so the columns before it line up. -->
			<span class="z-file-acts flex shrink-0 items-center justify-end md:w-[104px]">
				{#if searching}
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

<SectionShell
	title="Files"
	{side}
	create={() => ({ label: 'Upload', icon: 'upload', disabled: !canAdd || !!uploading, run: () => picker?.click() })}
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
			<div class="z-files-col">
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
									<a href={folderHref(crumb.id, accountId)} class="truncate text-[var(--z-muted)] hover:text-[var(--z-ink)] hover:underline">{crumb.name}</a>
								{/if}
							{/each}
							{#if accountId && view}
								<span class="ml-1.5 shrink-0 truncate text-[13px] font-normal text-[var(--z-soft)]">shared by {view.owners[accountId] ?? 'someone else'}</span>
							{/if}
						</nav>
					{/if}
					<span class="flex min-w-0 items-center gap-3">
						{#if uploading || notice}
							<!-- A phone gives it the width: an error cut to "is alread…" says nothing. -->
							<span class="min-w-0 truncate text-[13px] font-normal text-[var(--z-muted)] max-md:whitespace-normal" role="status">{uploading ?? notice}</span>
							{#if uploading && uploadPercent !== null}
								<span class="shrink-0 text-[13px] font-normal tabular-nums text-[var(--z-muted)]" aria-hidden="true">{uploadPercent}%</span>
							{/if}
						{/if}
						{#if !searching && canAdd}
							<button type="button" class="z-head-word pointer-coarse:min-h-10" disabled={busy} onclick={() => (newFolder = '')}>
								<NavIcon name="plus" class="size-[11px]" />
								<span>New folder</span>
							</button>
						{/if}
					</span>
				</div>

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
					{#each lists as list (list.label)}
						{#if list.label}<h2 class="z-list-heading !static">{list.label}</h2>{/if}
						<ul role="list">
							{#each list.nodes as node (`${node.accountId ?? ''}/${node.id}`)}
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

	@media (max-width: 767px) {
		.z-file-panel {
			padding-left: 0;
		}
	}
</style>
