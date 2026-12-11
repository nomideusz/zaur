/**
 * Server-side SQLite store (node:sqlite, WAL) for state that must survive
 * restarts and stay correct under concurrent access: session records and
 * rate-limit buckets. Replaces the JSON-file session store, whose whole-file
 * read-modify-write cycle was O(all sessions) per mutation and a last-writer-wins
 * race, and the in-memory rate limiter, which reset on every deploy.
 *
 * This module is deliberately free of SvelteKit imports ($env, $app) so the
 * plain `node --test` unit tests can exercise it against ':memory:'.
 * Env-aware wiring lives in `store-instance.ts`.
 */
import { existsSync, mkdirSync, readFileSync, renameSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export interface SessionRow {
	id: string;
	username: string;
	sealedData: string;
	/** Epoch ms. */
	createdAt: number;
	/** Epoch ms. */
	updatedAt: number;
	/** Epoch ms, or null for sliding expiry off updatedAt. */
	expiresAt: number | null;
}

export function openStoreDb(dbPath: string): DatabaseSync {
	if (dbPath !== ':memory:') {
		mkdirSync(path.dirname(dbPath), { recursive: true });
	}
	const db = new DatabaseSync(dbPath);
	db.exec(`
		PRAGMA journal_mode = WAL;
		PRAGMA synchronous = NORMAL;
		PRAGMA busy_timeout = 5000;
		CREATE TABLE IF NOT EXISTS sessions (
			id TEXT PRIMARY KEY,
			username TEXT NOT NULL DEFAULT '',
			sealed_data TEXT NOT NULL,
			created_at INTEGER NOT NULL,
			updated_at INTEGER NOT NULL,
			expires_at INTEGER
		);
		CREATE INDEX IF NOT EXISTS idx_sessions_updated_at ON sessions (updated_at);
		CREATE TABLE IF NOT EXISTS session_accounts (
			session_id TEXT NOT NULL,
			account_key TEXT NOT NULL,
			created_at INTEGER NOT NULL,
			updated_at INTEGER NOT NULL,
			user_agent TEXT,
			ip_hash TEXT,
			PRIMARY KEY (session_id, account_key)
		);
		CREATE INDEX IF NOT EXISTS idx_session_accounts_account ON session_accounts (account_key);
		CREATE TABLE IF NOT EXISTS rate_limits (
			key TEXT PRIMARY KEY,
			count INTEGER NOT NULL,
			reset_at INTEGER NOT NULL
		);
		CREATE TABLE IF NOT EXISTS step_up_proofs (
			session_id TEXT NOT NULL,
			account_key TEXT NOT NULL,
			verified_at INTEGER NOT NULL,
			expires_at INTEGER NOT NULL,
			PRIMARY KEY (session_id, account_key)
		);
		CREATE TABLE IF NOT EXISTS totp_setups (
			session_id TEXT NOT NULL,
			account_key TEXT NOT NULL,
			sealed_data TEXT NOT NULL,
			expires_at INTEGER NOT NULL,
			PRIMARY KEY (session_id, account_key)
		);
		CREATE TABLE IF NOT EXISTS account_prefs (
			account_key TEXT PRIMARY KEY,
			prefs TEXT NOT NULL,
			updated_at INTEGER NOT NULL
		);
		CREATE TABLE IF NOT EXISTS push_subscriptions (
			id TEXT PRIMARY KEY,
			session_id TEXT NOT NULL,
			subscription TEXT NOT NULL,
			muted_accounts TEXT NOT NULL DEFAULT '[]',
			created_at INTEGER NOT NULL,
			updated_at INTEGER NOT NULL
		);
		CREATE INDEX IF NOT EXISTS idx_push_subscriptions_session ON push_subscriptions (session_id);
		CREATE TABLE IF NOT EXISTS push_states (
			subscription_id TEXT NOT NULL,
			account_key TEXT NOT NULL,
			email_state TEXT NOT NULL,
			updated_at INTEGER NOT NULL,
			PRIMARY KEY (subscription_id, account_key)
		);
	`);
	return db;
}

/* ── Sessions ─────────────────────────────────────────────────────────────── */

interface RawSessionRow {
	id: string;
	username: string;
	sealed_data: string;
	created_at: number;
	updated_at: number;
	expires_at: number | null;
}

function toRow(raw: RawSessionRow): SessionRow {
	return {
		id: raw.id,
		username: raw.username,
		sealedData: raw.sealed_data,
		createdAt: raw.created_at,
		updatedAt: raw.updated_at,
		expiresAt: raw.expires_at
	};
}

export function getSessionRow(db: DatabaseSync, id: string): SessionRow | null {
	const raw = db
		.prepare('SELECT id, username, sealed_data, created_at, updated_at, expires_at FROM sessions WHERE id = ?')
		.get(id) as RawSessionRow | undefined;
	return raw ? toRow(raw) : null;
}

export function hasSessionRow(db: DatabaseSync, id: string): boolean {
	return db.prepare('SELECT 1 FROM sessions WHERE id = ?').get(id) !== undefined;
}

/** Upsert; `createdAt` is preserved when the row already exists. */
export function putSessionRow(db: DatabaseSync, row: SessionRow): void {
	db.prepare(
		`INSERT INTO sessions (id, username, sealed_data, created_at, updated_at, expires_at)
		 VALUES (?, ?, ?, ?, ?, ?)
		 ON CONFLICT(id) DO UPDATE SET
			username = excluded.username,
			sealed_data = excluded.sealed_data,
			updated_at = excluded.updated_at,
			expires_at = excluded.expires_at`
	).run(row.id, row.username, row.sealedData, row.createdAt, row.updatedAt, row.expiresAt);
}

/** Bump the sliding-expiry timestamp without rewriting the sealed payload. */
export function touchSessionRow(db: DatabaseSync, id: string, updatedAt: number): void {
	db.prepare('UPDATE sessions SET updated_at = ? WHERE id = ?').run(updatedAt, id);
}

export function deleteSessionRow(db: DatabaseSync, id: string): void {
	db.prepare('DELETE FROM session_accounts WHERE session_id = ?').run(id);
	db.prepare('DELETE FROM step_up_proofs WHERE session_id = ?').run(id);
	db.prepare('DELETE FROM totp_setups WHERE session_id = ?').run(id);
	db.prepare('DELETE FROM sessions WHERE id = ?').run(id);
}

/** Drop sessions past their explicit expiry or idle beyond `maxAgeMs`. */
export function pruneSessionRows(db: DatabaseSync, now: number, maxAgeMs: number): number {
	const result = db
		.prepare(
			'DELETE FROM sessions WHERE (expires_at IS NOT NULL AND expires_at < ?) OR updated_at < ?'
		)
		.run(now, now - maxAgeMs);
	return Number(result.changes);
}

/**
 * One-time import of the legacy JSON session store. Rows already present in
 * SQLite win. The JSON file is renamed to `<file>.imported` afterwards so the
 * import never re-runs and the old data stays around for a manual rollback.
 */
export function importLegacySessionsJson(db: DatabaseSync, jsonPath: string): number {
	if (!existsSync(jsonPath)) return 0;

	let parsed: unknown;
	try {
		parsed = JSON.parse(readFileSync(jsonPath, 'utf8'));
	} catch {
		return 0;
	}
	if (!parsed || typeof parsed !== 'object') return 0;

	const insert = db.prepare(
		`INSERT OR IGNORE INTO sessions (id, username, sealed_data, created_at, updated_at, expires_at)
		 VALUES (?, ?, ?, ?, ?, ?)`
	);
	let imported = 0;
	for (const record of Object.values(parsed as Record<string, unknown>)) {
		if (!record || typeof record !== 'object') continue;
		const r = record as {
			id?: string;
			username?: string;
			sealedData?: string;
			createdAt?: string;
			updatedAt?: string;
			expiresAt?: string;
		};
		if (!r.id || !r.sealedData) continue;
		const createdAt = Date.parse(r.createdAt ?? '') || Date.now();
		const updatedAt = Date.parse(r.updatedAt ?? '') || createdAt;
		const expiresAt = r.expiresAt ? Date.parse(r.expiresAt) || null : null;
		insert.run(r.id, r.username ?? '', r.sealedData, createdAt, updatedAt, expiresAt);
		imported++;
	}
	renameSync(jsonPath, `${jsonPath}.imported`);
	return imported;
}

/* ── Rate limits ──────────────────────────────────────────────────────────── */

export interface RateLimitOutcome {
	allowed: boolean;
	retryAfterSec: number;
}

/**
 * Atomic fixed-window rate limit: one upsert starts a fresh window when the
 * previous one has lapsed, otherwise increments the counter. The count keeps
 * growing past the limit inside a window (the window is never extended), which
 * matches the previous in-memory behavior.
 */
export function checkRateLimitRow(
	db: DatabaseSync,
	key: string,
	limit: number,
	windowMs: number,
	now = Date.now()
): RateLimitOutcome {
	const row = db
		.prepare(
			`INSERT INTO rate_limits (key, count, reset_at) VALUES (:key, 1, :fresh)
			 ON CONFLICT(key) DO UPDATE SET
				count = CASE WHEN rate_limits.reset_at <= :now THEN 1 ELSE rate_limits.count + 1 END,
				reset_at = CASE WHEN rate_limits.reset_at <= :now THEN :fresh ELSE rate_limits.reset_at END
			 RETURNING count, reset_at`
		)
		.get({ key, now, fresh: now + windowMs }) as { count: number; reset_at: number };

	if (row.count > limit) {
		return {
			allowed: false,
			retryAfterSec: Math.max(1, Math.ceil((row.reset_at - now) / 1000))
		};
	}
	return { allowed: true, retryAfterSec: 0 };
}

export function pruneRateLimitRows(db: DatabaseSync, now = Date.now()): void {
	db.prepare('DELETE FROM rate_limits WHERE reset_at <= ?').run(now);
}

/* ── Account security state ──────────────────────────────────────────────── */

export interface SessionAccountRow {
	sessionId: string;
	accountKey: string;
	createdAt: number;
	updatedAt: number;
	userAgent: string | null;
	ipHash: string | null;
}

export function syncSessionAccountRows(
	db: DatabaseSync,
	sessionId: string,
	accountKeys: string[],
	now = Date.now()
): void {
	const keys = new Set(accountKeys);
	for (const row of db
		.prepare('SELECT account_key FROM session_accounts WHERE session_id = ?')
		.all(sessionId) as { account_key: string }[]) {
		if (!keys.has(row.account_key)) {
			db.prepare('DELETE FROM session_accounts WHERE session_id = ? AND account_key = ?').run(
				sessionId,
				row.account_key
			);
		}
	}
	const upsert = db.prepare(
		`INSERT INTO session_accounts (session_id, account_key, created_at, updated_at)
		 VALUES (?, ?, ?, ?)
		 ON CONFLICT(session_id, account_key) DO UPDATE SET updated_at = excluded.updated_at`
	);
	for (const key of keys) upsert.run(sessionId, key, now, now);
}

export function setSessionAccountDevice(
	db: DatabaseSync,
	sessionId: string,
	accountKey: string,
	userAgent: string | null,
	ipHash: string | null
): void {
	db.prepare(
		`UPDATE session_accounts SET user_agent = ?, ip_hash = ?, updated_at = ?
		 WHERE session_id = ? AND account_key = ?`
	).run(userAgent, ipHash, Date.now(), sessionId, accountKey);
}

export function listSessionAccountRows(
	db: DatabaseSync,
	accountKey: string
): SessionAccountRow[] {
	return (
		db
			.prepare(
				`SELECT session_id, account_key, created_at, updated_at, user_agent, ip_hash
				 FROM session_accounts WHERE account_key = ? ORDER BY updated_at DESC`
			)
			.all(accountKey) as {
			session_id: string;
			account_key: string;
			created_at: number;
			updated_at: number;
			user_agent: string | null;
			ip_hash: string | null;
		}[]
	).map((row) => ({
		sessionId: row.session_id,
		accountKey: row.account_key,
		createdAt: row.created_at,
		updatedAt: row.updated_at,
		userAgent: row.user_agent,
		ipHash: row.ip_hash
	}));
}

/**
 * Client preferences that belong to the account rather than the browser.
 *
 * There is no standard place in JMAP for a client's own settings, and the one
 * webmail 1.0 reaches for first — a `WebmailSettings` datatype — is a custom
 * capability that is not documented anywhere in this repo. Its fallback writes
 * a message into the user's own Archive, which shows up in their mailbox, in
 * search and against their quota.
 *
 * This store is already deployed, already shared by both apps, and already the
 * thing a login lives in. The trade is explicit: these follow the account
 * across devices, but they live on this deployment rather than in the mail
 * account, so they do not travel to a different server. Preferences are not
 * mail; losing them costs a trip to the settings page.
 */
export function getAccountPrefs(db: DatabaseSync, accountKey: string): string | null {
	const row = db
		.prepare('SELECT prefs FROM account_prefs WHERE account_key = ?')
		.get(accountKey) as { prefs?: string } | undefined;
	return row?.prefs ?? null;
}

export function putAccountPrefs(
	db: DatabaseSync,
	accountKey: string,
	prefs: string,
	now = Date.now()
): void {
	db.prepare(
		`INSERT INTO account_prefs (account_key, prefs, updated_at)
		 VALUES (?, ?, ?)
		 ON CONFLICT(account_key) DO UPDATE SET prefs = excluded.prefs, updated_at = excluded.updated_at`
	).run(accountKey, prefs, now);
}

/* ── Web Push subscriptions ───────────────────────────────────────────────── */

/**
 * One row per browser that asked for new-mail notifications (Mail 2.0). It is
 * owned by the session that created it: the watcher notifies for every account
 * in that session, and the row goes when the session does. `subscription` is
 * the browser's PushSubscription JSON; `id` is derived from its endpoint, so a
 * browser re-subscribing updates its row instead of adding one.
 */
export interface PushSubscriptionRow {
	id: string;
	sessionId: string;
	subscription: string;
	mutedAccounts: string[];
	createdAt: number;
	updatedAt: number;
}

interface RawPushSubscriptionRow {
	id: string;
	session_id: string;
	subscription: string;
	muted_accounts: string;
	created_at: number;
	updated_at: number;
}

function toPushRow(raw: RawPushSubscriptionRow): PushSubscriptionRow {
	let muted: unknown;
	try {
		muted = JSON.parse(raw.muted_accounts);
	} catch {
		muted = [];
	}
	return {
		id: raw.id,
		sessionId: raw.session_id,
		subscription: raw.subscription,
		mutedAccounts: Array.isArray(muted) ? muted.filter((key) => typeof key === 'string') : [],
		createdAt: raw.created_at,
		updatedAt: raw.updated_at
	};
}

/** Insert or refresh; a re-subscribe keeps the row's mutes and creation time. */
export function putPushSubscription(
	db: DatabaseSync,
	row: { id: string; sessionId: string; subscription: string },
	now = Date.now()
): void {
	db.prepare(
		`INSERT INTO push_subscriptions (id, session_id, subscription, created_at, updated_at)
		 VALUES (?, ?, ?, ?, ?)
		 ON CONFLICT(id) DO UPDATE SET session_id = excluded.session_id,
		   subscription = excluded.subscription, updated_at = excluded.updated_at`
	).run(row.id, row.sessionId, row.subscription, now, now);
}

export function getPushSubscription(db: DatabaseSync, id: string): PushSubscriptionRow | null {
	const raw = db.prepare('SELECT * FROM push_subscriptions WHERE id = ?').get(id) as
		| RawPushSubscriptionRow
		| undefined;
	return raw ? toPushRow(raw) : null;
}

export function listPushSubscriptions(db: DatabaseSync): PushSubscriptionRow[] {
	const rows = db
		.prepare('SELECT * FROM push_subscriptions ORDER BY created_at')
		.all() as unknown as RawPushSubscriptionRow[];
	return rows.map(toPushRow);
}

export function setPushSubscriptionMuted(
	db: DatabaseSync,
	id: string,
	mutedAccounts: string[],
	now = Date.now()
): void {
	db.prepare('UPDATE push_subscriptions SET muted_accounts = ?, updated_at = ? WHERE id = ?').run(
		JSON.stringify(mutedAccounts),
		now,
		id
	);
}

export function deletePushSubscription(db: DatabaseSync, id: string): void {
	db.prepare('DELETE FROM push_subscriptions WHERE id = ?').run(id);
	dropOrphanPushStates(db);
}

export function deletePushSubscriptionsForSession(db: DatabaseSync, sessionId: string): void {
	db.prepare('DELETE FROM push_subscriptions WHERE session_id = ?').run(sessionId);
	dropOrphanPushStates(db);
}

/** Browsers re-subscribe on every load; a row nobody has refreshed in `maxAgeMs` is abandoned. */
export function prunePushSubscriptions(db: DatabaseSync, now: number, maxAgeMs: number): number {
	const pruned = Number(
		db.prepare('DELETE FROM push_subscriptions WHERE updated_at < ?').run(now - maxAgeMs).changes
	);
	dropOrphanPushStates(db);
	return pruned;
}

/* ── Push: how far each device has been told ───────────────────────────────── */

/**
 * The JMAP Email state up to which a device has been told about an account's
 * mail. Kept here rather than in the watcher's memory so that a restart tells
 * of what arrived while nothing was watching, instead of starting from "now".
 */
export function getPushEmailState(
	db: DatabaseSync,
	subscriptionId: string,
	accountKey: string
): string | null {
	const row = db
		.prepare('SELECT email_state FROM push_states WHERE subscription_id = ? AND account_key = ?')
		.get(subscriptionId, accountKey) as { email_state: string } | undefined;
	return row?.email_state ?? null;
}

export function setPushEmailState(
	db: DatabaseSync,
	subscriptionId: string,
	accountKey: string,
	emailState: string,
	now = Date.now()
): void {
	db.prepare(
		`INSERT INTO push_states (subscription_id, account_key, email_state, updated_at)
		 VALUES (?, ?, ?, ?)
		 ON CONFLICT(subscription_id, account_key) DO UPDATE SET
		   email_state = excluded.email_state, updated_at = excluded.updated_at`
	).run(subscriptionId, accountKey, emailState, now);
}

/** An account the device mutes or signs out of: unmuted later, it starts from then, not from here. */
export function clearPushEmailState(db: DatabaseSync, subscriptionId: string, accountKey: string): void {
	db.prepare('DELETE FROM push_states WHERE subscription_id = ? AND account_key = ?').run(
		subscriptionId,
		accountKey
	);
}

function dropOrphanPushStates(db: DatabaseSync): void {
	db.exec('DELETE FROM push_states WHERE subscription_id NOT IN (SELECT id FROM push_subscriptions)');
}

export function putStepUpProof(
	db: DatabaseSync,
	sessionId: string,
	accountKey: string,
	verifiedAt: number,
	expiresAt: number
): void {
	db.prepare(
		`INSERT INTO step_up_proofs (session_id, account_key, verified_at, expires_at)
		 VALUES (?, ?, ?, ?)
		 ON CONFLICT(session_id, account_key) DO UPDATE SET
			verified_at = excluded.verified_at, expires_at = excluded.expires_at`
	).run(sessionId, accountKey, verifiedAt, expiresAt);
}

export function hasStepUpProof(
	db: DatabaseSync,
	sessionId: string,
	accountKey: string,
	now = Date.now()
): boolean {
	return (
		db
			.prepare(
				'SELECT 1 FROM step_up_proofs WHERE session_id = ? AND account_key = ? AND expires_at >= ?'
			)
			.get(sessionId, accountKey, now) !== undefined
	);
}

export function putTotpSetup(
	db: DatabaseSync,
	sessionId: string,
	accountKey: string,
	sealedData: string,
	expiresAt: number
): void {
	db.prepare(
		`INSERT INTO totp_setups (session_id, account_key, sealed_data, expires_at)
		 VALUES (?, ?, ?, ?)
		 ON CONFLICT(session_id, account_key) DO UPDATE SET
			sealed_data = excluded.sealed_data, expires_at = excluded.expires_at`
	).run(sessionId, accountKey, sealedData, expiresAt);
}

export function consumeTotpSetup(
	db: DatabaseSync,
	sessionId: string,
	accountKey: string,
	now = Date.now()
): string | null {
	const row = db
		.prepare(
			`DELETE FROM totp_setups WHERE session_id = ? AND account_key = ? AND expires_at >= ?
			 RETURNING sealed_data`
		)
		.get(sessionId, accountKey, now) as { sealed_data: string } | undefined;
	return row?.sealed_data ?? null;
}

export function pruneSecurityRows(db: DatabaseSync, now = Date.now()): void {
	db.prepare('DELETE FROM step_up_proofs WHERE expires_at < ?').run(now);
	db.prepare('DELETE FROM totp_setups WHERE expires_at < ?').run(now);
	db.prepare('DELETE FROM session_accounts WHERE session_id NOT IN (SELECT id FROM sessions)').run();
}
