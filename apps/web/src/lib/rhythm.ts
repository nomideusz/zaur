// The shared analyser uses a linear FFT. Average by frequency, not bin number,
// so Bluetooth and built-in outputs respond to the same part of a song.
export function band(bins: Uint8Array, rate: number, low: number, high: number) {
  const scale = 2 * bins.length / rate;
  const start = Math.ceil(low * scale);
  const end = Math.min(bins.length, Math.ceil(high * scale));
  let sum = 0;
  for (let i = start; i < end; i++) sum += bins[i] ?? 0;
  return sum / (255 * Math.max(1, end - start));
}

export function rhythm() {
  let average = 0, previous = 0, jump = -Infinity, strength = 0;
  return (bins: Uint8Array, rate: number, now: number) => {
    const bass = band(bins, rate, 38, 155);
    const mid = band(bins, rate, 250, 1500);
    const high = band(bins, rate, 4500, 10500);
    // Compare each attack with the recent floor. A sustained note only
    // triggers once. Never launch while the previous jump is in flight.
    if (bass > Math.max(.22, average + .075) && bass - previous > .025 && now - jump > 270) {
      jump = now;
      strength = Math.min(1, (bass - average) * 3);
    }
    average += (bass - average) * .12;
    previous = bass;
    const phase = Math.min(1, (now - jump) / 265);
    return { bass, mid, high, lift: strength * 4 * phase * (1 - phase) };
  };
}
