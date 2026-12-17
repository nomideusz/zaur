import { formatBytes } from '#lib/mail/rows';

/**
 * What the account's storage says at the foot of the left column: how much is
 * left, against what. Mail and Files draw on the same quota, so one meter
 * serves every section. Sizes are in the units Files lists them in.
 */
export interface StorageMeter {
	/** "3.2 GB free", or "Storage full". */
	free: string;
	/** "of 5 GB". */
	of: string;
	/** Used, in whole percent, 0–100. */
	percent: number;
	/** Past 90% the bar warns; at 98% it says there is no room to speak of. */
	tone: 'calm' | 'low' | 'full';
	/** The whole of it, for a screen reader and the tooltip. */
	detail: string;
}

export function storageMeter(quota: { used: number; limit: number } | null | undefined): StorageMeter | null {
	if (!quota || !(quota.limit > 0)) return null;
	const used = Math.max(0, quota.used);
	const left = Math.max(0, quota.limit - used);
	const percent = Math.min(100, Math.round((used / quota.limit) * 100));
	const share = used / quota.limit;
	return {
		free: left > 0 ? `${formatBytes(left)} free` : 'Storage full',
		of: `of ${formatBytes(quota.limit)}`,
		percent,
		tone: share >= 0.98 ? 'full' : share >= 0.9 ? 'low' : 'calm',
		detail: `${formatBytes(used)} of ${formatBytes(quota.limit)} used (${percent}%), ${formatBytes(left)} free. Mail and Files share it.`
	};
}
