import { test } from 'node:test';
import assert from 'node:assert/strict';
import { band, rhythm } from './src/lib/rhythm.ts';

for (const rate of [44100, 48000, 96000]) {
  test('a kick lifts Zaur once and lands at ' + rate + ' Hz', () => {
    const read = rhythm();
    const bins = new Uint8Array(2048);
    bins.fill(255, 0, Math.ceil(155 * 4096 / rate));
    assert.equal(band(bins, rate, 38, 155), 1);
    assert.equal(read(bins, rate, 0).lift, 0);
    assert.ok(read(bins, rate, 130).lift > .99);
    for (let t = 270; t < 900; t += 33) assert.equal(read(bins, rate, t).lift, 0);
    for (let t = 900; t < 1800; t += 33) read(new Uint8Array(2048), rate, t);
    read(bins, rate, 1800);
    assert.ok(read(bins, rate, 1930).lift > .99);
  });
}

test('silence and treble do not trigger jumps', () => {
  const read = rhythm();
  const bins = new Uint8Array(2048);
  assert.deepEqual(read(bins, 48000, 0), { bass: 0, mid: 0, high: 0, lift: 0 });
  bins.fill(220, 380);
  assert.ok(read(bins, 48000, 500).high > .8);
  assert.equal(read(bins, 48000, 630).lift, 0);
});
