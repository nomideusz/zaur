import { t } from './i18n';

/** Where the sky on the first screen can stand: places whose light, weather or horizon differ most. Names in sky.city.*.
 * None inside the polar circles: zaur-world draws daylight through a polar night. */
export const places = {
	krakow: { lat: 50.0614, lon: 19.9366 },
	london: { lat: 51.5074, lon: -0.1278 },
	reykjavik: { lat: 64.1466, lon: -21.9426 },
	newyork: { lat: 40.7128, lon: -74.006 },
	rio: { lat: -22.9068, lon: -43.1729 },
	nairobi: { lat: -1.2921, lon: 36.8219 },
	kathmandu: { lat: 27.7172, lon: 85.324 },
	tokyo: { lat: 35.6762, lon: 139.6503 },
	sydney: { lat: -33.8688, lon: 151.2093 }
} as const;

/** A listed place, or the visitor's own. */
export type Place = keyof typeof places | 'here';

export const skyTitle = (place: Place) => (place === 'here' ? t('sky.titleHere') : t('sky.title', { city: t(`sky.city.${place}`) }));

/**
 * The visitor's position, asked of the browser and never guessed from their address.
 * Rounded to about 10 km before anything sees it: the weather and the horizon need no more.
 */
export const whereAmI = () =>
	new Promise<{ lat: number; lon: number } | null>((resolve) => {
		if (!navigator.geolocation) return resolve(null);
		const round = (n: number) => Math.round(n * 10) / 10;
		navigator.geolocation.getCurrentPosition(
			({ coords }) => resolve({ lat: round(coords.latitude), lon: round(coords.longitude) }),
			() => resolve(null),
			{ timeout: 12_000, maximumAge: 600_000 }
		);
	});
