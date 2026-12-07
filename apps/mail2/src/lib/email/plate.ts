/**
 * A picture on the dark page that was drawn for a white one: see-through, and
 * dark where it is not (a signature's black logo, a diagram's lines). It would
 * vanish there, so the frame puts a light plate behind it. A picture with no
 * see-through part brings its own ground, and a bright one reads on dark as it is.
 *
 * `rgba` is the picture's pixels, four bytes each, as a canvas gives them.
 */
export function needsLightPlate(rgba: ArrayLike<number>): boolean {
	let clear = 0;
	let solid = 0;
	let light = 0;
	for (let i = 0; i + 3 < rgba.length; i += 4) {
		if (rgba[i + 3] < 128) {
			clear += 1;
			continue;
		}
		solid += 1;
		light += (0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2]) / 255;
	}
	if (solid === 0 || clear / (clear + solid) < 0.05) return false;
	return light / solid < 0.3;
}
