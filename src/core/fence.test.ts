import { describe, expect, it } from 'vitest';
import { fencePieces, gateWalls, type FenceConfig, type GateConfig } from './fence';

const fence: FenceConfig = { area: { column: 0, row: 2, columns: 12, rows: 8 } };

function pieceAt(pieces: ReturnType<typeof fencePieces>, column: number, row: number) {
  return pieces.find((piece) => piece.tile.column === column && piece.tile.row === row)?.piece;
}

describe('fencePieces', () => {
  const pieces = fencePieces(fence, 32);

  it('runs once around the edge of the area and nowhere inside it', () => {
    expect(pieces).toHaveLength(12 * 2 + 6 * 2);
    expect(pieceAt(pieces, 5, 5)).toBeUndefined();
    expect(pieceAt(pieces, 12, 2)).toBeUndefined();
  });

  it('puts a corner post on each corner, facing along the fence', () => {
    expect(pieceAt(pieces, 0, 2)).toBe('corner-left');
    expect(pieceAt(pieces, 0, 9)).toBe('corner-left');
    expect(pieceAt(pieces, 11, 2)).toBe('corner-right');
    expect(pieceAt(pieces, 11, 9)).toBe('corner-right');
  });

  it('uses horizontal pieces on the north and south sides and vertical ones on the east and west', () => {
    for (const column of [1, 2, 3]) {
      expect(['h', 'h-ring']).toContain(pieceAt(pieces, column, 2));
      expect(['h', 'h-ring']).toContain(pieceAt(pieces, column, 9));
    }
    for (const row of [3, 4]) {
      expect(pieceAt(pieces, 0, row)).toBe('v');
      expect(pieceAt(pieces, 11, row)).toBe('v');
    }
  });

  it('puts a post every fifth tile along a run, from the corner', () => {
    expect(pieceAt(pieces, 5, 2)).toBe('post');
    expect(pieceAt(pieces, 5, 9)).toBe('post');
    expect(pieceAt(pieces, 0, 7)).toBe('post-v');
    expect(pieceAt(pieces, 11, 7)).toBe('post-v');
  });

  it('lists each tile once', () => {
    const keys = pieces.map(({ tile }) => `${tile.column},${tile.row}`);

    expect(new Set(keys).size).toBe(keys.length);
  });

  it('leaves out the tiles the gate stands on', () => {
    const gate: GateConfig = { at: { x: 160, y: 320 }, width: 64, height: 48, opening: 32, closedImage: 'c', openImage: 'o' };
    const withGate = fencePieces(fence, 32, gate);

    // The gate spans x 128 to 192, so the tiles whose middle is inside it: columns 4 and 5.
    expect(pieceAt(withGate, 4, 9)).toBeUndefined();
    expect(pieceAt(withGate, 5, 9)).toBeUndefined();
    expect(pieceAt(withGate, 3, 9)).toBeDefined();
    expect(pieceAt(withGate, 6, 9)).toBeDefined();
    expect(withGate).toHaveLength(pieces.length - 2);
  });
});

describe('gateWalls', () => {
  const gate: GateConfig = { at: { x: 500, y: 1000 }, width: 200, height: 150, opening: 80, closedImage: 'c', openImage: 'o' };

  it('is one wall across the foot of the gate while it is closed', () => {
    expect(gateWalls(gate, 32, false)).toEqual([{ x: 400, y: 968, width: 200, height: 32 }]);
  });

  it('leaves the opening free once it is open, and keeps the posts and wings', () => {
    expect(gateWalls(gate, 32, true)).toEqual([
      { x: 400, y: 968, width: 60, height: 32 },
      { x: 540, y: 968, width: 60, height: 32 },
    ]);
  });
});
