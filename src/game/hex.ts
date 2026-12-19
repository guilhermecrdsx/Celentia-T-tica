import { HexCoord } from './types';

export const BOARD_COLS = 7;
export const BOARD_ROWS = 8; // 0..3 enemy, 4..7 player

export interface HexLayout {
  hexRadius: number;
  originX: number;
  originY: number;
  width: number;
  height: number;
  perspectiveY: number; // slight isometric squash for tactile depth (e.g. 0.86)
}

export function computeHexLayout(canvasWidth: number, canvasHeight: number): HexLayout {
  const perspectiveY = 0.84;
  // Width of 7 pointy-top hexes + 0.5 hex stagger
  const horizUnits = Math.sqrt(3) * (BOARD_COLS + 0.5);
  // Height of 8 rows with 1.5*r vertical step + 0.5*r padding
  const vertUnits = (1.5 * BOARD_ROWS + 0.5) * perspectiveY;

  const padX = Math.max(44, canvasWidth * 0.08);
  const padY = Math.max(26, canvasHeight * 0.06);

  const maxRByW = (canvasWidth - padX * 2) / horizUnits;
  const maxRByH = (canvasHeight - padY * 2) / vertUnits;
  const hexRadius = Math.max(18, Math.min(44, Math.min(maxRByW, maxRByH)));

  const gridW = hexRadius * horizUnits;
  const gridH = hexRadius * vertUnits;

  const originX = (canvasWidth - gridW) / 2 + (Math.sqrt(3) * hexRadius) / 2;
  const originY = (canvasHeight - gridH) / 2 + hexRadius * perspectiveY;

  return {
    hexRadius,
    originX,
    originY,
    width: canvasWidth,
    height: canvasHeight,
    perspectiveY,
  };
}

export function hexToPixel(col: number, row: number, layout: HexLayout): { x: number; y: number } {
  const w = Math.sqrt(3) * layout.hexRadius;
  const xOffset = row % 2 === 1 ? w / 2 : 0;
  const x = layout.originX + col * w + xOffset;
  const y = layout.originY + row * (layout.hexRadius * 1.5) * layout.perspectiveY;
  return { x, y };
}

export function pixelToHex(px: number, py: number, layout: HexLayout): HexCoord | null {
  let best: HexCoord | null = null;
  let bestDist = Infinity;
  const maxDist = layout.hexRadius * 0.96;

  for (let r = 0; r < BOARD_ROWS; r++) {
    for (let c = 0; c < BOARD_COLS; c++) {
      const center = hexToPixel(c, r, layout);
      const dx = px - center.x;
      const dy = (py - center.y) / layout.perspectiveY;
      const d = Math.hypot(dx, dy);
      if (d < bestDist && d <= maxDist) {
        bestDist = d;
        best = { col: c, row: r };
      }
    }
  }
  return best;
}

export function offsetToCube(col: number, row: number): { q: number; r: number; s: number } {
  const q = col - Math.floor((row - (row & 1)) / 2);
  const r = row;
  const s = -q - r;
  return { q, r, s };
}

export function hexDistance(a: HexCoord, b: HexCoord): number {
  const ca = offsetToCube(a.col, a.row);
  const cb = offsetToCube(b.col, b.row);
  return Math.max(Math.abs(ca.q - cb.q), Math.abs(ca.r - cb.r), Math.abs(ca.s - cb.s));
}

const EVEN_ROW_DIRS: Array<[number, number]> = [
  [+1, 0],
  [0, -1],
  [-1, -1],
  [-1, 0],
  [-1, +1],
  [0, +1],
];

const ODD_ROW_DIRS: Array<[number, number]> = [
  [+1, 0],
  [+1, -1],
  [0, -1],
  [-1, 0],
  [0, +1],
  [+1, +1],
];

export function getHexNeighbors(col: number, row: number): HexCoord[] {
  const dirs = row % 2 === 1 ? ODD_ROW_DIRS : EVEN_ROW_DIRS;
  const result: HexCoord[] = [];
  for (const [dc, dr] of dirs) {
    const nc = col + dc;
    const nr = row + dr;
    if (nc >= 0 && nc < BOARD_COLS && nr >= 0 && nr < BOARD_ROWS) {
      result.push({ col: nc, row: nr });
    }
  }
  return result;
}

export function hexKey(col: number, row: number): string {
  return `${col},${row}`;
}

/**
 * BFS to find the next unoccupied hex stepping toward target within attackRange.
 */
export function findNextStepBFS(
  start: HexCoord,
  target: HexCoord,
  occupied: Set<string>,
  attackRange: number
): HexCoord | null {
  if (hexDistance(start, target) <= attackRange) return null;

  const queue: Array<{ coord: HexCoord; firstStep: HexCoord | null }> = [
    { coord: start, firstStep: null },
  ];
  const visited = new Set<string>([hexKey(start.col, start.row)]);

  let bestFallback: HexCoord | null = null;
  let bestFallbackDist = hexDistance(start, target);

  while (queue.length > 0) {
    const current = queue.shift()!;
    const neighbors = getHexNeighbors(current.coord.col, current.coord.row);

    // Sort neighbors closer to target for natural diagonals
    neighbors.sort((a, b) => hexDistance(a, target) - hexDistance(b, target));

    for (const next of neighbors) {
      const k = hexKey(next.col, next.row);
      if (visited.has(k)) continue;
      if (occupied.has(k)) continue;
      visited.add(k);

      const first = current.firstStep ?? next;
      const distToTarget = hexDistance(next, target);
      if (distToTarget <= attackRange) {
        return first;
      }
      if (distToTarget < bestFallbackDist) {
        bestFallbackDist = distToTarget;
        bestFallback = first;
      }
      queue.push({ coord: next, firstStep: first });
    }
  }

  return bestFallback;
}

export function drawHexPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  perspectiveY: number
): void {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    const vx = cx + radius * Math.cos(angle);
    const vy = cy + radius * Math.sin(angle) * perspectiveY;
    if (i === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.closePath();
}
