import { describe, expect, it } from 'vitest';
import { barometerFrame, beaconBlinks, rainGaugeFrame, spinFps, thermometerFrame, vaneFrame } from './instruments';

const air = (rainMm: number | null) => ({ windKmh: null, windFrom: null, hPa: null, rainMm });

describe('thermometerFrame', () => {
  it('rises with the heat from the lowest frame to the highest', () => {
    expect(thermometerFrame(-10)).toBe(0);
    expect(thermometerFrame(40)).toBe(11);
    expect(thermometerFrame(15)).toBe(6);
  });

  it('stays on the first and last frames beyond its range', () => {
    expect(thermometerFrame(-30)).toBe(0);
    expect(thermometerFrame(55)).toBe(11);
  });

  it('shows nothing when the temperature is not known', () => {
    expect(thermometerFrame(null)).toBeNull();
  });
});

describe('barometerFrame', () => {
  it('turns the needle with the pressure', () => {
    expect(barometerFrame(970)).toBe(0);
    expect(barometerFrame(1010)).toBe(4);
    expect(barometerFrame(1050)).toBe(8);
    expect(barometerFrame(900)).toBe(0);
    expect(barometerFrame(null)).toBeNull();
  });

  it('can turn a needle of fewer frames', () => {
    expect(barometerFrame(970, 5)).toBe(0);
    expect(barometerFrame(1010, 5)).toBe(2);
    expect(barometerFrame(1050, 5)).toBe(4);
  });
});

describe('vaneFrame', () => {
  it('points east on the first frame and turns clockwise', () => {
    expect(vaneFrame(90)).toBe(0);
    expect(vaneFrame(135)).toBe(1);
    expect(vaneFrame(180)).toBe(2);
    expect(vaneFrame(270)).toBe(4);
    expect(vaneFrame(0)).toBe(6);
    expect(vaneFrame(45)).toBe(7);
  });

  it('goes round past north', () => {
    expect(vaneFrame(359)).toBe(6);
    expect(vaneFrame(80)).toBe(0);
    expect(vaneFrame(360)).toBe(6);
  });

  it('shows nothing when the direction is not known', () => {
    expect(vaneFrame(null)).toBeNull();
  });
});

describe('spinFps', () => {
  it('stands still without wind and spins faster with more', () => {
    expect(spinFps(0)).toBe(0);
    expect(spinFps(null)).toBe(0);
    expect(spinFps(10)).toBeLessThan(spinFps(30));
  });

  it('spins no faster than the strip can be read', () => {
    expect(spinFps(500)).toBe(24);
  });
});

describe('rainGaugeFrame', () => {
  it('fills with what has fallen, up to full', () => {
    expect(rainGaugeFrame(air(0), 'sun')).toBe(0);
    expect(rainGaugeFrame(air(0.3), 'rain')).toBe(1);
    expect(rainGaugeFrame(air(1), 'rain')).toBe(2);
    expect(rainGaugeFrame(air(40), 'rain')).toBe(5);
  });

  it('keeps a little in the gauge while it rains, whatever the amount known', () => {
    expect(rainGaugeFrame(air(null), 'rain')).toBe(1);
    expect(rainGaugeFrame(air(0), 'rain')).toBe(1);
  });

  it('is empty under a clear sky with no amount known', () => {
    expect(rainGaugeFrame(air(null), 'sun')).toBe(0);
  });
});

describe('beaconBlinks', () => {
  it('blinks for rain and snow only', () => {
    expect(beaconBlinks('sun')).toBe(false);
    expect(beaconBlinks('rain')).toBe(true);
    expect(beaconBlinks('snow')).toBe(true);
  });
});
