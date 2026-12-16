# 0003 - 32px tiles, 32x48 characters and AI-generated art

- Status: Accepted
- Date: 2026-12-16

## Context

v1.1 replaces the colored rectangles with pixel art. 0001 planned Kenney tiles and LPC characters. Instead, the art is generated with AI and kept in `src/assets/`. The map used 40px tiles and 40x56 characters, which are not the usual pixel-art sizes.

## Decision

The art is AI-generated, replacing the Kenney and LPC packs named in 0001.

Tiles are 32px and characters are 32x48. Layouts stay in whole tiles, so only pixel values change: the map is 960x1920 (still 30x60 tiles), and speeds and ranges shrink by the same 0.8.

## Consequences

- Images are drawn to the grid and need no resizing: a building or the square is its tile area times 32, and a walk sheet is 3 by 4 frames of 32x48.
- At the same screen size the village is drawn 20% smaller and more of it is visible. The map spans fewer screens than before.
