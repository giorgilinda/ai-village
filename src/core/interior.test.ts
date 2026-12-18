import { describe, expect, it } from 'vitest';
import { meeting, type TableKit } from './interior';

const strip = (name: string, endWidth: number, midWidth: number, height: number) => ({
  left: `${name}-left.png`,
  mid: `${name}-mid.png`,
  right: `${name}-right.png`,
  endWidth,
  midWidth,
  height,
});
const kit: TableKit = {
  table: strip('table', 32, 64, 92),
  rug: strip('rug', 70, 64, 150),
  chairs: {
    north: { image: 'chair-north.png', size: { width: 28, height: 33 } },
    south: { image: 'chair-south.png', size: { width: 28, height: 29 } },
    headWest: { image: 'chair-head-west.png', size: { width: 29, height: 45 } },
    headEast: { image: 'chair-head-east.png', size: { width: 29, height: 45 } },
  },
  notepad: { image: 'notepad.png', size: { width: 14, height: 10 } },
  centerpiece: { image: 'centerpiece.png', size: { width: 28, height: 18 } },
  tableTop: 224,
  rugTop: 186,
  centreX: 320,
  maxDirectors: 14,
};
const count = (images: { image: string }[], image: string) => images.filter((piece) => piece.image === image).length;

describe('meeting', () => {
  it('makes the table 64 + 64 for each pair of directors, centred', () => {
    expect(meeting(kit, 12).table).toEqual({ x: 96, y: 224, width: 448, height: 92 });
    expect(meeting(kit, 3).table).toEqual({ x: 224, y: 224, width: 192, height: 92 });
  });

  it('keeps one pair of seats for none or one director', () => {
    expect(meeting(kit, 0).table.width).toBe(128);
    expect(meeting(kit, 1).table.width).toBe(128);
  });

  it('lays an end, the middle pieces and an end, for the table and for the rug', () => {
    const { pieces } = meeting(kit, 8);
    expect(count(pieces, 'table-mid.png')).toBe(4);
    expect(count(pieces, 'table-left.png')).toBe(1);
    expect(count(pieces, 'rug-mid.png')).toBe(4);
    expect(pieces.find((piece) => piece.image === 'rug-left.png')).toMatchObject({ x: 320 - (140 + 256) / 2, y: 186 });
  });

  it('seats directors north, south, north, south, from the west, leaving out the last south chair if odd', () => {
    const { pieces, seats } = meeting(kit, 3);
    expect(count(pieces, 'chair-north.png')).toBe(2);
    expect(count(pieces, 'chair-south.png')).toBe(1);
    expect(seats.map(({ at }) => at.x)).toEqual([288, 288, 352]);
    expect(seats.map(({ facing }) => facing)).toEqual(['down', 'up', 'down']);
    expect(seats[0]!.at.y).toBeLessThan(seats[1]!.at.y);
  });

  it('has a seat at each head, facing the table and clear of it', () => {
    const { heads, table } = meeting(kit, 3);
    expect(heads.west.facing).toBe('right');
    expect(heads.east.facing).toBe('left');
    expect(heads.west.at.x + 16).toBeLessThanOrEqual(table.x);
    expect(heads.east.at.x - 16).toBeGreaterThanOrEqual(table.x + table.width);
  });

  it('always has the head chairs, at the two ends', () => {
    const { pieces } = meeting(kit, 4);
    expect(count(pieces, 'chair-head-west.png')).toBe(1);
    expect(count(pieces, 'chair-head-east.png')).toBe(1);
  });

  it('puts a notepad at each director and each head, and one centrepiece', () => {
    const { pieces } = meeting(kit, 5);
    expect(count(pieces, 'notepad.png')).toBe(5 + 2);
    expect(count(pieces, 'centerpiece.png')).toBe(1);
  });

  it('seats no more than the table can take', () => {
    const { seats, table } = meeting(kit, 20);
    expect(seats).toHaveLength(14);
    expect(table.width).toBe(64 + 64 * 7);
  });

  it('draws the rug first, and the table in front of anyone north of it', () => {
    const { pieces } = meeting(kit, 4);
    expect(pieces[0]!.image).toBe('rug-left.png');
    expect(pieces[0]!.depth).toBe(0);
    expect(pieces.find((piece) => piece.image === 'table-mid.png')!.depth).toBe(224 + 92);
  });
});
