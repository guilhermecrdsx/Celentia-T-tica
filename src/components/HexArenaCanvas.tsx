import React, { useEffect, useRef, useState } from 'react';
import { getChampionArtUrl } from '../game/championArt';
import { ASSET_PATHS, CHAMPION_MAP, ITEMS, TIER_COLORS } from '../game/data';
import {
  BOARD_COLS,
  BOARD_ROWS,
  computeHexLayout,
  drawHexPath,
  HexLayout,
  hexToPixel,
  pixelToHex,
} from '../game/hex';
import {
  ArchetypeVisual,
  CombatStateSnapshot,
  CombatUnit,
  HexCoord,
  ItemId,
  RivalUnitBlueprint,
  RoundPhase,
  UnitInstance,
  WaterSpot,
} from '../game/types';
import { ItemTooltipPortal } from './ItemSquareTile';

interface HexArenaCanvasProps {
  phase: RoundPhase;
  playerBoard: UnitInstance[];
  enemyPreview: RivalUnitBlueprint[];
  combatSnapshot: CombatStateSnapshot | null;
  waterSpots?: WaterSpot[];
  selectedUnitUid: string | null;
  draggingUnitUid: string | null;
  draggedUnit: UnitInstance | null;
  equippingItem: ItemId | null;
  isRemovingItems?: boolean;
  isDraggingItem?: boolean;
  gold: number;
  maxBoardUnits: number;
  scoutingName: string | null;
  mergeFlashCoords: Array<{ col: number; row: number; timestamp: number; star: 2 | 3 }>;
  sandboxMode?: boolean;
  onLayoutChange: (layout: HexLayout) => void;
  onHexClick: (coord: HexCoord) => void;
  onUnitSelect: (uid: string | null) => void;
  onStartBoardDrag: (uid: string) => void;
  onDropOnHex: (coord: HexCoord) => void;
  onDropItemOnHex?: (coord: HexCoord) => void;
  onHoverUnit: (unit: { uid: string; champId: string; star: 1 | 2 | 3; items: ItemId[]; team: 'player' | 'enemy' } | null) => void;
}

function drawUnitIcon(
  ctx: CanvasRenderingContext2D,
  visual: ArchetypeVisual,
  x: number,
  y: number,
  r: number,
  accent: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = accent;
  ctx.fillStyle = accent;
  ctx.lineWidth = Math.max(1.5, r * 0.12);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const s = r * 0.56;
  switch (visual) {
    case 'knight':
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.85, -s * 0.5);
      ctx.lineTo(s * 0.7, s * 0.45);
      ctx.lineTo(0, s);
      ctx.lineTo(-s * 0.7, s * 0.45);
      ctx.lineTo(-s * 0.85, -s * 0.5);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.65);
      ctx.lineTo(0, s * 0.65);
      ctx.stroke();
      break;
    case 'archer':
      ctx.beginPath();
      ctx.arc(-s * 0.2, 0, s * 0.8, -Math.PI * 0.4, Math.PI * 0.4);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 0.75, 0);
      ctx.lineTo(s * 0.85, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(s * 0.85, 0);
      ctx.lineTo(s * 0.4, -s * 0.35);
      ctx.lineTo(s * 0.4, s * 0.35);
      ctx.closePath();
      ctx.fill();
      break;
    case 'assassin':
      ctx.beginPath();
      ctx.moveTo(-s * 0.75, s * 0.75);
      ctx.lineTo(s * 0.75, -s * 0.75);
      ctx.moveTo(s * 0.75, s * 0.75);
      ctx.lineTo(-s * 0.75, -s * 0.75);
      ctx.stroke();
      break;
    case 'mage':
    case 'titan':
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const rad = i % 2 === 0 ? s * 0.95 : s * 0.38;
        const a = (i * Math.PI) / 4;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      break;
    case 'hammer':
      ctx.fillRect(-s * 0.8, -s * 0.75, s * 1.6, s * 0.65);
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.1);
      ctx.lineTo(0, s * 0.9);
      ctx.stroke();
      break;
    case 'cleric':
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.8);
      ctx.lineTo(0, s * 0.8);
      ctx.moveTo(-s * 0.8, 0);
      ctx.lineTo(s * 0.8, 0);
      ctx.stroke();
      break;
    case 'spear':
      ctx.beginPath();
      ctx.moveTo(-s * 0.75, s * 0.75);
      ctx.lineTo(s * 0.5, -s * 0.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(s * 0.9, -s * 0.9);
      ctx.lineTo(s * 0.15, -s * 0.55);
      ctx.lineTo(s * 0.55, -s * 0.15);
      ctx.closePath();
      ctx.fill();
      break;
    case 'cannon':
      ctx.fillRect(-s * 0.85, -s * 0.38, s * 1.4, s * 0.65);
      ctx.beginPath();
      ctx.arc(s * 0.7, -s * 0.05, s * 0.24, 0, Math.PI * 2);
      ctx.fill();
      break;
    default:
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.85);
      ctx.lineTo(s * 0.8, 0);
      ctx.lineTo(0, s * 0.85);
      ctx.lineTo(-s * 0.8, 0);
      ctx.closePath();
      ctx.stroke();
      break;
  }
  ctx.restore();
}

export const HexArenaCanvas: React.FC<HexArenaCanvasProps> = ({
  phase,
  playerBoard,
  enemyPreview,
  combatSnapshot,
  waterSpots = [],
  selectedUnitUid,
  draggingUnitUid,
  draggedUnit,
  equippingItem,
  isRemovingItems = false,
  isDraggingItem = false,
  gold,
  maxBoardUnits,
  scoutingName,
  mergeFlashCoords,
  sandboxMode = false,
  onLayoutChange,
  onHexClick,
  onUnitSelect,
  onStartBoardDrag,
  onDropOnHex,
  onDropItemOnHex,
  onHoverUnit,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const layoutRef = useRef<HexLayout>(computeHexLayout(820, 520));
  const bgImgRef = useRef<HTMLImageElement | null>(null);
  const champImgCacheRef = useRef<Map<string, HTMLImageElement | 'missing'>>(new Map());
  const [imgLoadTick, setImgLoadTick] = useState(0);
  const [hoveredHex, setHoveredHex] = useState<HexCoord | null>(null);
  const [pointerPos, setPointerPos] = useState<{ x: number; y: number } | null>(null);
  const renderedItemBoxesRef = useRef<
    Array<{ itemId: ItemId; x: number; y: number; size: number }>
  >([]);
  const [hoveredBoardItem, setHoveredBoardItem] = useState<{
    itemId: ItemId;
    rect: { left: number; right: number; top: number; bottom: number };
  } | null>(null);

  const getChampionImage = (champId: string): HTMLImageElement | null => {
    const artUrl = getChampionArtUrl(champId);
    if (!artUrl) return null;

    const cache = champImgCacheRef.current;
    const entry = cache.get(champId);
    if (entry === 'missing') return null;
    if (entry) return entry.complete && entry.naturalWidth > 0 ? entry : null;

    const img = new Image();
    img.src = artUrl;
    cache.set(champId, img);
    img.onload = () => setImgLoadTick((t) => t + 1);
    img.onerror = () => {
      cache.set(champId, 'missing');
    };
    return null;
  };

  // Preload arena backdrop image once and redraw immediately on load
  useEffect(() => {
    const img = new Image();
    img.src = ASSET_PATHS.arenaBackdrop;
    img.onload = () => {
      bgImgRef.current = img;
      setImgLoadTick((t) => t + 1);
    };
  }, []);

  // Resize observer
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.max(360, Math.floor(rect.width));
      const h = Math.max(320, Math.floor(rect.height));
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = window.devicePixelRatio || 1;
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;
      }
      const nextLayout = computeHexLayout(w, h);
      layoutRef.current = nextLayout;
      onLayoutChange(nextLayout);
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [onLayoutChange]);

  // Draw loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const layout = layoutRef.current;
    const { width, height, hexRadius, perspectiveY } = layout;

    renderedItemBoxesRef.current = [];
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    // 1. Arena backdrop image with dark tactical scrim
    if (bgImgRef.current) {
      const img = bgImgRef.current;
      const scale = Math.max(width / img.width, height / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.globalAlpha = 0.42;
      ctx.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh);
      ctx.globalAlpha = 1;
    }

    const vignette = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.25,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.72
    );
    vignette.addColorStop(0, 'rgba(11, 15, 26, 0.28)');
    vignette.addColorStop(1, 'rgba(7, 10, 18, 0.88)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);

    // 2. Interest gold orbs on left ledge (max 5 orbs = +5g interest)
    const interestCount = Math.min(5, Math.floor(gold / 10));
    const orbX = Math.max(22, layout.originX - hexRadius * 1.75);
    const orbStartY = height * 0.34;
    for (let i = 0; i < 5; i++) {
      const oy = orbStartY + i * 28;
      const active = i < interestCount;
      ctx.beginPath();
      ctx.arc(orbX, oy, 7, 0, Math.PI * 2);
      ctx.fillStyle = active ? '#D4A853' : 'rgba(30, 41, 59, 0.75)';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = active ? '#FEF08A' : 'rgba(100, 116, 139, 0.45)';
      ctx.stroke();
      if (active) {
        ctx.beginPath();
        ctx.arc(orbX, oy, 11, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(212, 168, 83, 0.3)';
        ctx.stroke();
      }
    }

    // 3. Draw Hex Grid (8 rows x 7 cols)
    const canPlaceBoard = phase === 'PREP' && !scoutingName;
    const isMoving = Boolean(draggingUnitUid || selectedUnitUid) && canPlaceBoard;

    for (let r = 0; r < BOARD_ROWS; r++) {
      const isPlayerSide = r >= 4;
      for (let c = 0; c < BOARD_COLS; c++) {
        const { x, y } = hexToPixel(c, r, layout);
        const isHovered = hoveredHex?.col === c && hoveredHex?.row === r;

        drawHexPath(ctx, x, y, hexRadius * 0.94, perspectiveY);

        if (isPlayerSide) {
          ctx.fillStyle =
            isHovered && canPlaceBoard
              ? 'rgba(212, 168, 83, 0.24)'
              : isMoving
                ? 'rgba(30, 46, 74, 0.68)'
                : 'rgba(18, 28, 48, 0.64)';
        } else {
          ctx.fillStyle =
            isHovered && canPlaceBoard && sandboxMode
              ? 'rgba(244, 63, 94, 0.26)'
              : 'rgba(28, 18, 30, 0.56)';
        }
        ctx.fill();

        ctx.lineWidth =
          isHovered && canPlaceBoard && (isPlayerSide || sandboxMode) ? 2 : 1.1;
        if (isHovered && canPlaceBoard && (isPlayerSide || sandboxMode)) {
          ctx.strokeStyle = isPlayerSide ? '#F5C451' : '#FB7185';
        } else if (isPlayerSide) {
          ctx.strokeStyle = isMoving
            ? 'rgba(212, 168, 83, 0.48)'
            : 'rgba(148, 163, 184, 0.24)';
        } else {
          ctx.strokeStyle =
            sandboxMode && isMoving
              ? 'rgba(251, 113, 133, 0.5)'
              : 'rgba(225, 29, 72, 0.24)';
        }
        ctx.stroke();
      }
    }

    // Midline divider between enemy and player halves
    const midY =
      (hexToPixel(0, 3, layout).y + hexToPixel(0, 4, layout).y) / 2;
    ctx.beginPath();
    ctx.moveTo(layout.originX - hexRadius, midY);
    ctx.lineTo(
      layout.originX + Math.sqrt(3) * hexRadius * (BOARD_COLS - 0.15),
      midY
    );
    ctx.strokeStyle = 'rgba(212, 168, 83, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([6, 6]);
    ctx.stroke();
    ctx.setLineDash([]);

    // 3a. Render fixed Água buff spots (PREP & COMBAT)
    const activeWaterSpots =
      phase !== 'PREP' && combatSnapshot ? combatSnapshot.waterSpots : waterSpots;

    if (activeWaterSpots.length > 0) {
      const pulse =
        phase !== 'PREP' && combatSnapshot
          ? 0.82 + Math.sin(combatSnapshot.elapsed * 4.5) * 0.18
          : 0.92;
      for (const ws of activeWaterSpots) {
        const { x, y } = hexToPixel(ws.col, ws.row, layout);
        ctx.save();
        drawHexPath(ctx, x, y, hexRadius * 0.91, perspectiveY);
        const waterGrad = ctx.createRadialGradient(x, y, 2, x, y, hexRadius * 0.92);
        waterGrad.addColorStop(0, `rgba(125, 211, 252, ${0.42 * pulse})`);
        waterGrad.addColorStop(0.55, `rgba(14, 165, 233, ${0.32 * pulse})`);
        waterGrad.addColorStop(1, `rgba(2, 132, 199, ${0.24 * pulse})`);
        ctx.fillStyle = waterGrad;
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle =
          ws.team === 'player'
            ? `rgba(56, 189, 248, ${0.95 * pulse})`
            : `rgba(34, 211, 238, ${0.75 * pulse})`;
        ctx.stroke();

        // Inner aqua ripple ellipse
        ctx.beginPath();
        ctx.ellipse(x, y, hexRadius * 0.56, hexRadius * 0.56 * perspectiveY, 0, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(186, 230, 253, ${0.55 * pulse})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Water droplet glyph in the center of the hex
        const dr = hexRadius * 0.25;
        ctx.beginPath();
        ctx.moveTo(x, y - dr * 1.15);
        ctx.bezierCurveTo(x + dr * 0.95, y - dr * 0.1, x + dr * 0.9, y + dr * 0.95, x, y + dr * 0.95);
        ctx.bezierCurveTo(x - dr * 0.9, y + dr * 0.95, x - dr * 0.95, y - dr * 0.1, x, y - dr * 1.15);
        ctx.closePath();
        ctx.fillStyle = 'rgba(224, 242, 254, 0.82)';
        ctx.fill();
        ctx.restore();
      }
    }

    // 3b. Render burning hexes from Fogo synergy
    if (phase !== 'PREP' && combatSnapshot && combatSnapshot.burningTiles.length > 0) {
      const pulse = 0.78 + Math.sin(combatSnapshot.elapsed * 9) * 0.22;
      for (const bt of combatSnapshot.burningTiles) {
        const { x, y } = hexToPixel(bt.col, bt.row, layout);
        ctx.save();
        drawHexPath(ctx, x, y, hexRadius * 0.9, perspectiveY);
        const fireGrad = ctx.createRadialGradient(x, y, 2, x, y, hexRadius * 0.9);
        fireGrad.addColorStop(0, `rgba(254, 240, 138, ${0.42 * pulse})`);
        fireGrad.addColorStop(0.55, `rgba(249, 115, 22, ${0.52 * pulse})`);
        fireGrad.addColorStop(1, `rgba(185, 28, 28, ${0.38 * pulse})`);
        ctx.fillStyle = fireGrad;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = `rgba(251, 146, 60, ${0.9 * pulse})`;
        ctx.stroke();

        // Subtle flickering flame tongues
        for (let f = -1; f <= 1; f++) {
          const fx = x + f * hexRadius * 0.28;
          const fh = hexRadius * (0.34 + Math.sin(combatSnapshot.elapsed * 12 + f * 2.1 + bt.col) * 0.1);
          ctx.beginPath();
          ctx.moveTo(fx - 4, y + 6);
          ctx.quadraticCurveTo(fx, y + 6 - fh * 1.4, fx + 4, y + 6);
          ctx.fillStyle = f === 0 ? 'rgba(254, 240, 138, 0.85)' : 'rgba(249, 115, 22, 0.8)';
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // 4. Draw Merge Flash rings
    const now = performance.now();
    for (const mf of mergeFlashCoords) {
      const age = (now - mf.timestamp) / 1000;
      if (age < 0.85) {
        const p = hexToPixel(mf.col, mf.row, layout);
        const progress = age / 0.85;
        ctx.save();
        ctx.beginPath();
        ctx.arc(p.x, p.y, hexRadius * (0.6 + progress * 1.4), 0, Math.PI * 2);
        ctx.strokeStyle = mf.star === 3 ? '#FDE047' : '#D4A853';
        ctx.globalAlpha = 1 - progress;
        ctx.lineWidth = 4 * (1 - progress);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Helper to draw a single unit token
    const drawUnitToken = (params: {
      uid: string;
      champId: string;
      star: 1 | 2 | 3;
      team: 'player' | 'enemy';
      x: number;
      y: number;
      hp: number;
      maxHp: number;
      shield: number;
      magicShield?: number;
      mana: number;
      maxMana: number;
      items: ItemId[];
      stunned?: boolean;
      slowed?: boolean;
      reviving?: boolean;
      hitFlash?: number;
      selected?: boolean;
      equipHighlight?: boolean;
      removeHighlight?: boolean;
      waterBuffed?: boolean;
      intangible?: boolean;
      dimmed?: boolean;
    }) => {
      const def = CHAMPION_MAP[params.champId];
      if (!def) return;

      const baseTokenR = hexRadius * (params.star === 3 ? 0.68 : params.star === 2 ? 0.62 : 0.56);
      const tokenR = def.isBoss ? baseTokenR * 1.15 : baseTokenR;
      const tierStyle = TIER_COLORS[def.cost] ?? TIER_COLORS[1];

      ctx.save();
      if (params.intangible) {
        ctx.globalAlpha = 0.38;
      } else if (params.dimmed) {
        ctx.globalAlpha = 0.4;
      }

      // Ground shadow
      ctx.beginPath();
      ctx.ellipse(
        params.x,
        params.y + tokenR * 0.52,
        tokenR * 0.88,
        tokenR * 0.42,
        0,
        0,
        Math.PI * 2
      );
      ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
      ctx.fill();

      // Stage Boss golden-crimson aura ring
      if (def.isBoss) {
        ctx.beginPath();
        ctx.arc(params.x, params.y, tokenR + 5.5, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.9)';
        ctx.lineWidth = 2.6;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(params.x, params.y, tokenR + 9.5, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }

      // Water spot blessing aura ring
      if (params.waterBuffed) {
        ctx.beginPath();
        ctx.arc(params.x, params.y, tokenR + 4.5, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.92)';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(params.x, params.y, tokenR + 8, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      // Equip / Remove target ring or Selected ring
      if (params.removeHighlight) {
        ctx.beginPath();
        ctx.arc(params.x, params.y, tokenR + 6, 0, Math.PI * 2);
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([4, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (params.equipHighlight) {
        ctx.beginPath();
        ctx.arc(params.x, params.y, tokenR + 6, 0, Math.PI * 2);
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([4, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (params.selected) {
        ctx.beginPath();
        ctx.arc(params.x, params.y, tokenR + 5, 0, Math.PI * 2);
        ctx.strokeStyle = '#F5C451';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      // Main unit medallion
      const grad = ctx.createRadialGradient(
        params.x - tokenR * 0.3,
        params.y - tokenR * 0.35,
        tokenR * 0.1,
        params.x,
        params.y,
        tokenR
      );
      grad.addColorStop(0, params.hitFlash && params.hitFlash > 0.2 ? '#FFFFFF' : def.primaryColor);
      grad.addColorStop(1, '#0F172A');

      ctx.beginPath();
      ctx.arc(params.x, params.y, tokenR, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      // Outer team/tier border
      ctx.lineWidth = params.star === 3 ? 3.2 : 2.2;
      ctx.strokeStyle =
        params.team === 'enemy'
          ? '#F43F5E'
          : params.star === 3
            ? '#FDE047'
            : tierStyle.border;
      ctx.stroke();

      // Archetype glyph or custom portrait inside token
      const customImg = !def.isNeutral ? getChampionImage(params.champId) : null;
      if (customImg) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(params.x, params.y, tokenR - 1.5, 0, Math.PI * 2);
        ctx.clip();
        const scale = Math.max((tokenR * 2) / customImg.width, (tokenR * 2) / customImg.height);
        const dw = customImg.width * scale;
        const dh = customImg.height * scale;
        ctx.drawImage(customImg, params.x - dw / 2, params.y - dh / 2, dw, dh);
        if (params.hitFlash && params.hitFlash > 0.2) {
          ctx.fillStyle = `rgba(255,255,255,${params.hitFlash * 0.5})`;
          ctx.fillRect(params.x - tokenR, params.y - tokenR, tokenR * 2, tokenR * 2);
        }
        ctx.restore();
      } else {
        drawUnitIcon(ctx, def.visual, params.x, params.y, tokenR, def.accentColor);
      }

      // Slow / Stun / Reviving / Intangible status ring
      if (params.intangible) {
        ctx.beginPath();
        ctx.arc(params.x, params.y, tokenR + 6, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.95)';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([5, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#E9D5FF';
        ctx.font = '700 9px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('SOMBRA', params.x, params.y - tokenR - 20);
      } else if (params.reviving) {
        ctx.beginPath();
        ctx.arc(params.x, params.y, tokenR + 4, 0, Math.PI * 2);
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 3;
        ctx.stroke();
      } else if (params.stunned) {
        ctx.fillStyle = '#FDE047';
        ctx.font = 'bold 11px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('⚡', params.x, params.y - tokenR - 18);
      } else if (params.slowed) {
        ctx.beginPath();
        ctx.arc(params.x, params.y, tokenR + 2, 0, Math.PI * 2);
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Star badges / Boss label above unit
      if (def.isBoss) {
        ctx.font = `800 ${Math.max(9, Math.round(hexRadius * 0.25))}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FDE047';
        ctx.fillText('CHEFE', params.x, params.y - tokenR - 12);
      } else {
        const starText = params.star === 3 ? '★★★' : params.star === 2 ? '★★' : '★';
        ctx.font = `700 ${Math.max(9, Math.round(hexRadius * 0.26))}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle =
          params.star === 3 ? '#FDE047' : params.star === 2 ? '#CBD5E1' : '#CD7F32';
        ctx.fillText(starText, params.x, params.y - tokenR - 12);
      }

      // Health & Mana Bars
      const barW = Math.max(38, tokenR * 2.15);
      const barH = 5.5;
      const barX = params.x - barW / 2;
      const barY = params.y - tokenR - 9;

      // Bar background
      ctx.fillStyle = 'rgba(7, 10, 18, 0.9)';
      ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 5);

      const hpRatio = Math.max(0, Math.min(1, params.hp / Math.max(1, params.maxHp)));
      ctx.fillStyle = params.team === 'player' ? '#10B981' : '#E11D48';
      ctx.fillRect(barX, barY, barW * hpRatio, barH);

      // Shield bar overlay
      if (params.shield > 0) {
        const shieldRatio = Math.min(1, params.shield / Math.max(1, params.maxHp));
        ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
        ctx.fillRect(barX, barY, barW * shieldRatio, 2.2);
      }

      // Magic Shield bar overlay (Coração Místico)
      if (params.magicShield && params.magicShield > 0) {
        const magicRatio = Math.min(1, params.magicShield / Math.max(1, params.maxHp));
        ctx.fillStyle = 'rgba(192, 132, 252, 0.92)';
        ctx.fillRect(barX, barY + barH - 2, barW * magicRatio, 2.0);
      }

      // Mana bar
      const manaRatio = Math.max(0, Math.min(1, params.mana / Math.max(1, params.maxMana)));
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(barX, barY + barH + 1, barW * manaRatio, 2.5);

      // Equipped Item Squares under token (side-by-side)
      if (params.items.length > 0) {
        const pipSize = 9;
        const gap = 3;
        const totalW = params.items.length * pipSize + (params.items.length - 1) * gap;
        const startX = params.x - totalW / 2;
        const py = params.y + tokenR + 2;
        params.items.forEach((itemId, idx) => {
          const itemDef = ITEMS[itemId];
          const ix = startX + idx * (pipSize + gap);
          ctx.fillStyle = itemDef?.color ?? '#D4A853';
          ctx.fillRect(ix, py, pipSize, pipSize);
          ctx.strokeStyle = itemDef?.isSpecial ? '#FEF08A' : '#0B0F1A';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(ix, py, pipSize, pipSize);
          renderedItemBoxesRef.current.push({ itemId, x: ix, y: py, size: pipSize });
        });
      }

      // Champion short name beneath (during PREP for readability)
      if (phase === 'PREP') {
        ctx.font = `600 ${Math.max(10, Math.round(hexRadius * 0.27))}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(241, 245, 249, 0.92)';
        ctx.fillText(def.name, params.x, params.y + tokenR + (params.items.length > 0 ? 20 : 12));
      }

      ctx.restore();
    };

    // 5. Render Units (Combat vs Prep)
    if (phase !== 'PREP' && combatSnapshot) {
      // Draw effects below/over units
      for (const fx of combatSnapshot.effects) {
        const t = fx.age / fx.duration;
        const alpha = Math.max(0, 1 - t);
        ctx.save();
        ctx.globalAlpha = alpha * 0.85;
        if (fx.kind === 'beam' && fx.toX !== undefined && fx.toY !== undefined) {
          ctx.beginPath();
          ctx.moveTo(fx.x, fx.y);
          ctx.lineTo(fx.toX, fx.toY);
          ctx.strokeStyle = fx.color;
          ctx.lineWidth = Math.max(2, fx.radius * (1 - t * 0.5));
          ctx.stroke();
        } else if (fx.kind === 'slash') {
          ctx.beginPath();
          ctx.moveTo(fx.x - fx.radius * 0.6, fx.y - fx.radius * 0.6);
          ctx.lineTo(fx.x + fx.radius * 0.6, fx.y + fx.radius * 0.6);
          ctx.moveTo(fx.x + fx.radius * 0.6, fx.y - fx.radius * 0.6);
          ctx.lineTo(fx.x - fx.radius * 0.6, fx.y + fx.radius * 0.6);
          ctx.strokeStyle = fx.color;
          ctx.lineWidth = 4;
          ctx.stroke();
        } else if (fx.kind === 'meteor' || fx.kind === 'frost') {
          const curR = fx.radius * (0.35 + t * 0.65);
          const g = ctx.createRadialGradient(fx.x, fx.y, 2, fx.x, fx.y, curR);
          g.addColorStop(0, fx.color);
          g.addColorStop(1, 'transparent');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(fx.x, fx.y, curR, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = fx.color;
          ctx.lineWidth = 2;
          ctx.stroke();
        } else if (fx.kind === 'cone' && fx.toX !== undefined && fx.toY !== undefined) {
          const aimAngle = Math.atan2(fx.toY - fx.y, fx.toX - fx.x);
          const halfAngle = (44 * Math.PI) / 180;
          const curLen = fx.radius * (0.28 + t * 0.72);
          const coneGrad = ctx.createRadialGradient(fx.x, fx.y, 4, fx.x, fx.y, curLen);
          coneGrad.addColorStop(0, 'rgba(254, 249, 195, 0.78)');
          coneGrad.addColorStop(0.55, 'rgba(251, 191, 36, 0.45)');
          coneGrad.addColorStop(1, 'rgba(245, 158, 11, 0.04)');
          ctx.fillStyle = coneGrad;
          ctx.beginPath();
          ctx.moveTo(fx.x, fx.y);
          ctx.arc(fx.x, fx.y, curLen, aimAngle - halfAngle, aimAngle + halfAngle);
          ctx.closePath();
          ctx.fill();

          // Leading radiant divine shockwave arc
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.arc(fx.x, fx.y, curLen, aimAngle - halfAngle, aimAngle + halfAngle);
          ctx.stroke();

          // Secondary inner wave arc
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.7)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(fx.x, fx.y, curLen * 0.65, aimAngle - halfAngle, aimAngle + halfAngle);
          ctx.stroke();
        } else if (fx.kind === 'tsunami' && fx.toY !== undefined) {
          const curY = fx.y + (fx.toY - fx.y) * t;
          const dir = fx.toY < fx.y ? -1 : 1; // -1 sweeps upward (player), +1 sweeps downward (enemy)
          const waveBand = Math.max(90, hexRadius * 3.2);
          const trailY = curY - dir * waveBand;

          // Sweeping ocean wave gradient band
          const waveGrad = ctx.createLinearGradient(0, curY, 0, trailY);
          waveGrad.addColorStop(0, 'rgba(224, 242, 254, 0.85)');
          waveGrad.addColorStop(0.22, 'rgba(56, 189, 248, 0.62)');
          waveGrad.addColorStop(0.65, 'rgba(2, 132, 199, 0.34)');
          waveGrad.addColorStop(1, 'rgba(3, 105, 161, 0)');
          ctx.fillStyle = waveGrad;
          ctx.fillRect(0, Math.min(curY, trailY), width, waveBand);

          // Undulating whitecap crest curve across full arena width
          ctx.beginPath();
          const segments = 24;
          for (let i = 0; i <= segments; i++) {
            const wx = (width / segments) * i;
            const wy = curY + Math.sin(i * 0.9 + t * 14) * 7 * dir;
            if (i === 0) ctx.moveTo(wx, wy);
            else ctx.lineTo(wx, wy);
          }
          ctx.strokeStyle = '#E0F2FE';
          ctx.lineWidth = 4.5;
          ctx.stroke();

          // Secondary cyan surf ribbon behind the crest
          ctx.beginPath();
          for (let i = 0; i <= segments; i++) {
            const wx = (width / segments) * i;
            const wy = curY - dir * 18 + Math.cos(i * 0.85 + t * 12) * 5;
            if (i === 0) ctx.moveTo(wx, wy);
            else ctx.lineTo(wx, wy);
          }
          ctx.strokeStyle = 'rgba(125, 211, 252, 0.8)';
          ctx.lineWidth = 2.4;
          ctx.stroke();
        } else if (fx.kind === 'fire_tornado') {
          const fadeIn = Math.min(1, t / 0.12);
          const fadeOut = Math.min(1, (1 - t) / 0.15);
          const envAlpha = Math.max(0, Math.min(fadeIn, fadeOut));
          ctx.globalAlpha = envAlpha * 0.9;

          const spin = fx.age * 7.5;
          const swayX = fx.x + Math.sin(fx.age * 2.4) * (fx.radius * 0.32);
          const swayY = fx.y + Math.cos(fx.age * 1.9) * (fx.radius * 0.12);

          // Scorching ground heat glow
          const heatGrad = ctx.createRadialGradient(swayX, swayY, 6, swayX, swayY, fx.radius * 1.15);
          heatGrad.addColorStop(0, 'rgba(254, 215, 170, 0.55)');
          heatGrad.addColorStop(0.45, 'rgba(249, 115, 22, 0.36)');
          heatGrad.addColorStop(0.8, 'rgba(220, 38, 38, 0.16)');
          heatGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
          ctx.fillStyle = heatGrad;
          ctx.beginPath();
          ctx.ellipse(swayX, swayY, fx.radius * 1.15, fx.radius * 0.62, 0, 0, Math.PI * 2);
          ctx.fill();

          // Rising swirling tornado funnel rings
          const rings = 9;
          for (let i = 0; i < rings; i++) {
            const p = i / (rings - 1);
            const ringR = fx.radius * (0.24 + p * 0.68);
            const ringY = swayY + 26 - p * 115;
            const ringX = swayX + Math.sin(spin + p * 4.5) * (10 + p * 18);
            ctx.beginPath();
            ctx.ellipse(ringX, ringY, ringR, ringR * 0.34, 0, 0, Math.PI * 2);
            ctx.strokeStyle =
              i % 2 === 0 ? 'rgba(251, 146, 60, 0.82)' : 'rgba(254, 240, 138, 0.72)';
            ctx.lineWidth = 3.6 - p * 1.4;
            ctx.stroke();
          }

          // Orbiting flame embers
          for (let e = 0; e < 14; e++) {
            const ang = spin * 1.3 + (e / 14) * Math.PI * 2;
            const p = ((e * 0.17 + fx.age * 0.55) % 1);
            const r = fx.radius * (0.28 + p * 0.72);
            const ex = swayX + Math.cos(ang) * r;
            const ey = swayY + 20 - p * 115 + Math.sin(ang) * r * 0.3;
            ctx.beginPath();
            ctx.arc(ex, ey, 3.2 - p * 1.4, 0, Math.PI * 2);
            ctx.fillStyle = e % 2 === 0 ? '#FEF08A' : '#FB923C';
            ctx.fill();
          }
        } else {
          ctx.beginPath();
          ctx.arc(fx.x, fx.y, fx.radius * (0.4 + t * 0.65), 0, Math.PI * 2);
          ctx.strokeStyle = fx.color;
          ctx.lineWidth = fx.kind === 'heal' ? 3 : 2.5;
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw combat units sorted by Y for natural overlap
      const sortedUnits = [...combatSnapshot.units].sort((a, b) => a.y - b.y);
      for (const u of sortedUnits) {
        if (!u.alive && u.revivingTimer <= 0) continue;
        const arcOffset =
          u.leapArc > 0 && u.moveProgress < 1
            ? Math.sin(u.moveProgress * Math.PI) * u.leapArc
            : 0;
        const lungeOffset = u.lungeTimer > 0 ? Math.sin(u.lungeTimer * Math.PI) * 8 : 0;
        const drawX = u.x + u.lungeDirX * lungeOffset;
        const drawY = u.y + u.lungeDirY * lungeOffset - arcOffset;

        drawUnitToken({
          uid: u.uid,
          champId: u.champId,
          star: u.star,
          team: u.team,
          x: drawX,
          y: drawY,
          hp: u.hp,
          maxHp: u.maxHp,
          shield: u.shield,
          magicShield: u.magicShield,
          mana: u.mana,
          maxMana: u.maxMana,
          items: u.items,
          stunned: u.stunTimer > 0,
          slowed: u.slowTimer > 0,
          reviving: !u.alive && u.revivingTimer > 0,
          hitFlash: u.hitFlash,
          waterBuffed: u.onWaterSpot,
          intangible: u.shadowStealthTimer > 0,
          dimmed: !u.alive && u.revivingTimer > 0,
        });

        // Render Kamui's Divine Drain Aura (1-hex pulsing golden field)
        if (u.alive && u.kamuiAuraActive) {
          const auraPulse = 0.88 + Math.sin(combatSnapshot.elapsed * 7) * 0.12;
          const auraR = hexRadius * 1.95 * auraPulse;
          ctx.save();
          const auraGrad = ctx.createRadialGradient(drawX, drawY, hexRadius * 0.3, drawX, drawY, auraR);
          auraGrad.addColorStop(0, 'rgba(254, 240, 138, 0.24)');
          auraGrad.addColorStop(0.7, 'rgba(251, 191, 36, 0.16)');
          auraGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
          ctx.fillStyle = auraGrad;
          ctx.beginPath();
          ctx.ellipse(drawX, drawY, auraR, auraR * perspectiveY, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.72)';
          ctx.lineWidth = 1.8;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.ellipse(drawX, drawY, auraR * 0.92, auraR * 0.92 * perspectiveY, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }

        // Render Xeno's flanking Divine Drones (1 or 2 hovering solar constructs)
        if (u.alive && u.xenoDrones > 0) {
          for (let d = 0; d < u.xenoDrones; d++) {
            const side = d === 0 ? -1 : 1;
            const hoverY = Math.sin(combatSnapshot.elapsed * 6 + d * Math.PI) * 3;
            const dx = drawX + side * hexRadius * 0.85;
            const dy = drawY - hexRadius * 0.22 + hoverY;
            const dr = Math.max(5.5, hexRadius * 0.2);

            ctx.save();
            // Outer golden halo
            const dg = ctx.createRadialGradient(dx, dy, 1, dx, dy, dr * 2.1);
            dg.addColorStop(0, 'rgba(254, 249, 195, 0.95)');
            dg.addColorStop(0.5, 'rgba(251, 191, 36, 0.65)');
            dg.addColorStop(1, 'rgba(245, 158, 11, 0)');
            ctx.fillStyle = dg;
            ctx.beginPath();
            ctx.arc(dx, dy, dr * 2.1, 0, Math.PI * 2);
            ctx.fill();

            // Diamond drone chassis
            ctx.fillStyle = '#FEF9C3';
            ctx.strokeStyle = '#D97706';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(dx, dy - dr * 1.15);
            ctx.lineTo(dx + dr * 0.9, dy);
            ctx.lineTo(dx, dy + dr * 1.15);
            ctx.lineTo(dx - dr * 0.9, dy);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
        }

        // Render Hélio's charged Giant Solar Fire Sphere pulsing above him!
        if (u.alive && u.helioChargeCount > 0) {
          const sunR = hexRadius * (0.42 + Math.sin(combatSnapshot.elapsed * 8) * 0.06);
          const sunX = drawX;
          const sunY = drawY - hexRadius * 1.15;
          ctx.save();
          const sunGrad = ctx.createRadialGradient(sunX, sunY, 2, sunX, sunY, sunR * 1.4);
          sunGrad.addColorStop(0, '#FEF9C3');
          sunGrad.addColorStop(0.5, '#F97316');
          sunGrad.addColorStop(1, 'rgba(234, 88, 12, 0)');
          ctx.fillStyle = sunGrad;
          ctx.beginPath();
          ctx.arc(sunX, sunY, sunR * 1.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(sunX, sunY, sunR * 0.72, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        // Render Guadan's active Carapaça Abissal barrier (-30% DR, explodes on break)
        if (u.alive && u.guadanShieldActive && u.shield > 0) {
          const shieldR = hexRadius * (0.64 + Math.sin(combatSnapshot.elapsed * 7) * 0.03);
          ctx.save();
          const sg = ctx.createRadialGradient(drawX, drawY, shieldR * 0.25, drawX, drawY, shieldR);
          sg.addColorStop(0, 'rgba(56, 189, 248, 0.06)');
          sg.addColorStop(0.75, 'rgba(37, 99, 235, 0.22)');
          sg.addColorStop(1, 'rgba(147, 197, 253, 0.55)');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(drawX, drawY, shieldR, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#93C5FD';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(drawX, drawY, shieldR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Render Farren's escalating 6-second multi-beam Ocean Energy Laser (thickness & color shift every second)
      const farrenTiers = [
        { glow: 'rgba(14, 165, 233, 0.36)', mid: '#38BDF8', core: '#ECFEFF', halo: 'rgba(56, 189, 248, 0.55)' },
        { glow: 'rgba(6, 182, 212, 0.42)', mid: '#06B6D4', core: '#CFFAFE', halo: 'rgba(34, 211, 238, 0.62)' },
        { glow: 'rgba(59, 130, 246, 0.48)', mid: '#3B82F6', core: '#DBEAFE', halo: 'rgba(96, 165, 250, 0.68)' },
        { glow: 'rgba(168, 85, 247, 0.54)', mid: '#A855F7', core: '#F3E8FF', halo: 'rgba(192, 132, 252, 0.72)' },
        { glow: 'rgba(236, 72, 153, 0.62)', mid: '#EC4899', core: '#FCE7F3', halo: 'rgba(244, 114, 182, 0.78)' },
        { glow: 'rgba(250, 204, 21, 0.72)', mid: '#FACC15', core: '#FFFFFF', halo: 'rgba(253, 224, 71, 0.85)' },
      ];
      for (const u of combatSnapshot.units) {
        if (!u.alive || u.farrenLaserTimer <= 0) continue;
        const targetIds =
          u.farrenLaserTargetUids.length > 0
            ? u.farrenLaserTargetUids
            : u.farrenLaserTargetUid
              ? [u.farrenLaserTargetUid]
              : [];
        if (targetIds.length === 0) continue;

        const rampStage = Math.min(5, Math.floor(u.farrenLaserElapsed));
        const rampFrac = Math.min(1, u.farrenLaserElapsed / 6.0);
        const tier = farrenTiers[rampStage] ?? farrenTiers[0];
        const pulse = Math.sin(combatSnapshot.elapsed * (22 + rampStage * 4)) * (1.8 + rampFrac * 2.4);
        const outerWidth = 12 + rampFrac * 20 + pulse;
        const midWidth = 6 + rampFrac * 10 + pulse * 0.5;
        const coreWidth = 2.4 + rampFrac * 5.2;

        ctx.save();
        ctx.lineCap = 'round';

        // Charging source aura at Farren
        const srcR = hexRadius * (0.32 + rampFrac * 0.28);
        const srcGrad = ctx.createRadialGradient(u.x, u.y - 4, 2, u.x, u.y - 4, srcR);
        srcGrad.addColorStop(0, tier.core);
        srcGrad.addColorStop(0.55, tier.halo);
        srcGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = srcGrad;
        ctx.beginPath();
        ctx.arc(u.x, u.y - 4, srcR, 0, Math.PI * 2);
        ctx.fill();

        for (const tid of targetIds) {
          const target = combatSnapshot.units.find((t) => t.uid === tid && t.alive);
          if (!target) continue;

          // Outer glow beam
          ctx.strokeStyle = tier.glow;
          ctx.lineWidth = outerWidth;
          ctx.beginPath();
          ctx.moveTo(u.x, u.y - 4);
          ctx.lineTo(target.x, target.y - 4);
          ctx.stroke();

          // Mid plasma stream
          ctx.strokeStyle = tier.mid;
          ctx.lineWidth = midWidth;
          ctx.beginPath();
          ctx.moveTo(u.x, u.y - 4);
          ctx.lineTo(target.x, target.y - 4);
          ctx.stroke();

          // Overcharged luminous core
          ctx.strokeStyle = tier.core;
          ctx.lineWidth = coreWidth;
          ctx.beginPath();
          ctx.moveTo(u.x, u.y - 4);
          ctx.lineTo(target.x, target.y - 4);
          ctx.stroke();

          // Energy surge rings traveling along the beam at higher ramp stages
          if (rampStage >= 1) {
            const pulseCount = Math.min(3, rampStage);
            for (let k = 0; k < pulseCount; k++) {
              const tFrac = (combatSnapshot.elapsed * (2.4 + rampFrac * 1.4) + k / pulseCount) % 1;
              const sx = u.x + (target.x - u.x) * tFrac;
              const sy = u.y - 4 + (target.y - u.y) * tFrac;
              ctx.fillStyle = tier.core;
              ctx.beginPath();
              ctx.arc(sx, sy, 2.5 + rampFrac * 3.2, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Impact splash halo
          const impactR =
            hexRadius * (0.42 + rampFrac * 0.42 + Math.sin(combatSnapshot.elapsed * 20) * 0.07);
          const impactGrad = ctx.createRadialGradient(
            target.x,
            target.y - 4,
            2,
            target.x,
            target.y - 4,
            impactR
          );
          impactGrad.addColorStop(0, tier.core);
          impactGrad.addColorStop(0.5, tier.halo);
          impactGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');
          ctx.fillStyle = impactGrad;
          ctx.beginPath();
          ctx.arc(target.x, target.y - 4, impactR, 0, Math.PI * 2);
          ctx.fill();
        }

        // Ramp intensity multiplier readout above Farren
        if (rampStage >= 1) {
          const multText = `LASER ${(1 + rampStage * 0.5).toFixed(1)}×`;
          ctx.font = '700 11px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#0B0F1A';
          ctx.fillText(multText, u.x + 1, u.y - hexRadius * 0.98 + 1);
          ctx.fillStyle = tier.mid;
          ctx.fillText(multText, u.x, u.y - hexRadius * 0.98);
        }

        ctx.restore();
      }

      // Render Barelio's active Shadow Prison & Vitality Drain tether
      for (const u of combatSnapshot.units) {
        if (!u.alive || u.barelioDrainTimer <= 0 || !u.barelioDrainTargetUid) continue;
        const target = combatSnapshot.units.find(
          (t) => t.uid === u.barelioDrainTargetUid && t.alive
        );
        if (!target) continue;
        const pulse = Math.sin(combatSnapshot.elapsed * 18) * 1.8;
        ctx.save();
        ctx.lineCap = 'round';
        // Outer shadow aura tether
        ctx.strokeStyle = 'rgba(147, 51, 234, 0.42)';
        ctx.lineWidth = 12 + pulse;
        ctx.beginPath();
        ctx.moveTo(target.x, target.y - 4);
        ctx.lineTo(u.x, u.y - 4);
        ctx.stroke();
        // Inner magenta vitality siphon line
        ctx.strokeStyle = '#E879F9';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(target.x, target.y - 4);
        ctx.lineTo(u.x, u.y - 4);
        ctx.stroke();
        // Animated life-drain orbs flowing from victim back to Barelio
        for (let i = 0; i < 3; i++) {
          const tFrac = ((combatSnapshot.elapsed * 1.8 + i * 0.33) % 1);
          const ox = target.x + (u.x - target.x) * tFrac;
          const oy = target.y - 4 + (u.y - target.y) * tFrac;
          ctx.fillStyle = '#34D399';
          ctx.beginPath();
          ctx.arc(ox, oy, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        // Dark violet snare cage ring around the bound target
        ctx.strokeStyle = '#C084FC';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(target.x, target.y, hexRadius * 0.68, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Render Gohr's giant 2-second charging Water Orb in the center of the arena
      for (const orb of combatSnapshot.delayedOrbs) {
        const progress = Math.min(1, orb.elapsed / Math.max(0.01, orb.duration));
        const pulse = Math.sin(combatSnapshot.elapsed * (10 + progress * 16)) * 0.08;
        const maxScale = orb.isAscended ? 1.85 : 1.35;
        const orbR = hexRadius * (0.55 + progress * maxScale + pulse);
        const dangerR = hexRadius * (1.2 + progress * (orb.isAscended ? 2.4 : 1.8));
        ctx.save();
        // Outer expanding danger ring
        ctx.strokeStyle = orb.isAscended
          ? `rgba(125, 211, 252, ${0.45 + progress * 0.45})`
          : `rgba(56, 189, 248, ${0.35 + progress * 0.4})`;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(orb.x, orb.y, dangerR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        // Glowing water sphere body
        const orbGrad = ctx.createRadialGradient(
          orb.x - orbR * 0.22,
          orb.y - orbR * 0.22,
          orbR * 0.08,
          orb.x,
          orb.y,
          orbR
        );
        orbGrad.addColorStop(0, '#F0F9FF');
        orbGrad.addColorStop(0.38, '#38BDF8');
        orbGrad.addColorStop(0.78, 'rgba(2, 132, 199, 0.82)');
        orbGrad.addColorStop(1, 'rgba(3, 105, 161, 0)');
        ctx.fillStyle = orbGrad;
        ctx.beginPath();
        ctx.arc(orb.x, orb.y, orbR, 0, Math.PI * 2);
        ctx.fill();
        // Circular 2-second detonation progress arc
        ctx.strokeStyle = '#E0F2FE';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(
          orb.x,
          orb.y,
          orbR * 0.72,
          -Math.PI / 2,
          -Math.PI / 2 + progress * Math.PI * 2
        );
        ctx.stroke();
        // Remaining countdown label
        const remainingSec = Math.max(0, orb.duration - orb.elapsed).toFixed(1);
        ctx.font = '700 12px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#0B0F1A';
        ctx.fillText(`${remainingSec}s`, orb.x + 1, orb.y + 1);
        ctx.fillStyle = '#F0F9FF';
        ctx.fillText(`${remainingSec}s`, orb.x, orb.y);
        ctx.restore();
      }

      // Draw projectiles
      for (const p of combatSnapshot.projectiles) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 1.7, 0, Math.PI * 2);
        ctx.fillStyle = `${p.color}44`;
        ctx.fill();
        ctx.restore();
      }

      // Draw floating damage/heal text
      for (const ft of combatSnapshot.floatingTexts) {
        const alpha = Math.max(0, 1 - ft.age / ft.duration);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = `${ft.large ? '700 14px' : '600 12px'} "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#0B0F1A';
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }
    } else {
      // PREP PHASE (or scouting)
      // Draw enemy preview on rows 0..3
      enemyPreview.forEach((eu, idx) => {
        const def = CHAMPION_MAP[eu.champId];
        if (!def) return;
        const pos = hexToPixel(eu.col, eu.row, layout);
        const mult = eu.star === 3 ? 3.1 : eu.star === 2 ? 1.8 : 1;
        const eUid = eu.uid ?? `preview_${idx}`;
        drawUnitToken({
          uid: eUid,
          champId: eu.champId,
          star: eu.star,
          team: 'enemy',
          x: pos.x,
          y: pos.y,
          hp: Math.round(def.maxHp * mult),
          maxHp: Math.round(def.maxHp * mult),
          shield: 0,
          mana: def.startMana,
          maxMana: def.maxMana,
          items: eu.items,
          selected: sandboxMode && selectedUnitUid === eUid,
          equipHighlight: sandboxMode && Boolean(equippingItem) && eu.items.length < 3,
          waterBuffed: activeWaterSpots.some(
            (ws) => ws.team === 'enemy' && ws.col === eu.col && ws.row === eu.row
          ),
          dimmed: sandboxMode && draggingUnitUid === eUid,
        });
      });

      // Draw player units on rows 4..7 (unless scouting another board only)
      if (!scoutingName) {
        for (const u of playerBoard) {
          if (u.location !== 'board' || u.col === undefined || u.row === undefined) continue;
          const def = CHAMPION_MAP[u.champId];
          if (!def) continue;
          const isBeingDragged = draggingUnitUid === u.uid;
          const pos = hexToPixel(u.col, u.row, layout);
          const mult = u.star === 3 ? 3.1 : u.star === 2 ? 1.8 : 1;

          drawUnitToken({
            uid: u.uid,
            champId: u.champId,
            star: u.star,
            team: 'player',
            x: pos.x,
            y: pos.y,
            hp: Math.round(def.maxHp * mult),
            maxHp: Math.round(def.maxHp * mult),
            shield: 0,
            mana: def.startMana,
            maxMana: def.maxMana,
            items: u.items,
            selected: selectedUnitUid === u.uid,
            equipHighlight: Boolean(equippingItem) && u.items.length < 3,
            removeHighlight: Boolean(isRemovingItems) && u.items.length > 0,
            waterBuffed: activeWaterSpots.some(
              (ws) => ws.team === 'player' && ws.col === u.col && ws.row === u.row
            ),
            dimmed: isBeingDragged,
          });
        }
      }

      // Draw dragged unit ghost following pointer
      if (draggedUnit && pointerPos) {
        const def = CHAMPION_MAP[draggedUnit.champId];
        if (def) {
          drawUnitToken({
            uid: draggedUnit.uid,
            champId: draggedUnit.champId,
            star: draggedUnit.star,
            team: 'player',
            x: pointerPos.x,
            y: pointerPos.y,
            hp: def.maxHp,
            maxHp: def.maxHp,
            shield: 0,
            mana: def.startMana,
            maxMana: def.maxMana,
            items: draggedUnit.items,
            selected: true,
          });
        }
      }
      // Hover tooltip when pointing at an active Water buff spot during PREP
      if (hoveredHex && !draggedUnit) {
        const hoveredWaterSpot = activeWaterSpots.find(
          (ws) => ws.col === hoveredHex.col && ws.row === hoveredHex.row
        );
        if (hoveredWaterSpot) {
          const pos = hexToPixel(hoveredWaterSpot.col, hoveredWaterSpot.row, layout);
          const tipText =
            'Casa Água (início da rodada): Geral +15% Vel.Atk/+20% Cura/+20% PdH · Água +25% Vel.Atk/+35% Cura/+40% PdH';
          ctx.save();
          ctx.font = '600 11px "Inter", sans-serif';
          const tw = ctx.measureText(tipText).width;
          const padX = 10;
          const boxW = tw + padX * 2;
          const boxH = 24;
          const bx = Math.max(8, Math.min(width - boxW - 8, pos.x - boxW / 2));
          const by = Math.max(8, pos.y - hexRadius - boxH - 8);

          ctx.fillStyle = 'rgba(7, 16, 31, 0.94)';
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.roundRect(bx, by, boxW, boxH, 6);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#BAE6FD';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(tipText, bx + boxW / 2, by + boxH / 2);
          ctx.restore();
        }
      }
    }

    // 6. Board unit capacity counter bottom-center subtle badge (unboxed text)
    if (phase === 'PREP' && !scoutingName && !sandboxMode) {
      const onBoard = playerBoard.filter((u) => u.location === 'board');
      const counted = onBoard.filter(
        (u) => !CHAMPION_MAP[u.champId]?.doesNotCountTowardBoardCap
      ).length;
      const extra = onBoard.length - counted;
      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = counted < maxBoardUnits ? '#F5C451' : '#94A3B8';
      ctx.fillText(
        `CAMPO: ${counted} / ${maxBoardUnits}${extra > 0 ? ` (+${extra} extra)` : ''}`,
        width / 2,
        height - 10
      );
    }

    ctx.restore();
  }, [
    phase,
    playerBoard,
    enemyPreview,
    combatSnapshot,
    waterSpots,
    selectedUnitUid,
    draggingUnitUid,
    draggedUnit,
    equippingItem,
    isRemovingItems,
    isDraggingItem,
    gold,
    maxBoardUnits,
    scoutingName,
    sandboxMode,
    hoveredHex,
    pointerPos,
    mergeFlashCoords,
    imgLoadTick,
  ]);

  const getLocalCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getLocalCoords(e);
    setPointerPos(pt);

    // Direct hover detection on equipped item squares rendered on unit tokens
    if (!draggingUnitUid && !isDraggingItem && canvasRef.current) {
      const hitItem = renderedItemBoxesRef.current.find(
        (b) =>
          pt.x >= b.x - 2 &&
          pt.x <= b.x + b.size + 2 &&
          pt.y >= b.y - 2 &&
          pt.y <= b.y + b.size + 2
      );
      if (hitItem) {
        const cRect = canvasRef.current.getBoundingClientRect();
        setHoveredBoardItem({
          itemId: hitItem.itemId,
          rect: {
            left: cRect.left + hitItem.x,
            right: cRect.left + hitItem.x + hitItem.size,
            top: cRect.top + hitItem.y,
            bottom: cRect.top + hitItem.y + hitItem.size,
          },
        });
      } else {
        setHoveredBoardItem(null);
      }
    } else if (hoveredBoardItem) {
      setHoveredBoardItem(null);
    }

    const hex = pixelToHex(pt.x, pt.y, layoutRef.current);
    setHoveredHex(hex);

    if (!hex) {
      onHoverUnit(null);
      return;
    }

    if (phase !== 'PREP' && combatSnapshot) {
      const cu: CombatUnit | undefined = combatSnapshot.units.find(
        (u) => u.alive && u.col === hex.col && u.row === hex.row
      );
      if (cu) {
        onHoverUnit({
          uid: cu.uid,
          champId: cu.champId,
          star: cu.star,
          items: cu.items,
          team: cu.team,
        });
      } else {
        onHoverUnit(null);
      }
      return;
    }

    if (hex.row >= 4 && !scoutingName) {
      const pu = playerBoard.find(
        (u) => u.location === 'board' && u.col === hex.col && u.row === hex.row
      );
      if (pu) {
        onHoverUnit({
          uid: pu.uid,
          champId: pu.champId,
          star: pu.star,
          items: pu.items,
          team: 'player',
        });
        return;
      }
    } else if (hex.row < 4) {
      const eu = enemyPreview.find((u) => u.col === hex.col && u.row === hex.row);
      if (eu) {
        onHoverUnit({
          uid: `enemy_${eu.col}_${eu.row}`,
          champId: eu.champId,
          star: eu.star,
          items: eu.items,
          team: 'enemy',
        });
        return;
      }
    }
    onHoverUnit(null);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    const pt = getLocalCoords(e);
    const hex = pixelToHex(pt.x, pt.y, layoutRef.current);
    if (!hex) {
      onUnitSelect(null);
      return;
    }

    if (phase !== 'PREP' || scoutingName) {
      if (phase !== 'PREP' && !scoutingName && combatSnapshot) {
        const cu = combatSnapshot.units.find(
          (u) => (u.alive || u.revivingTimer > 0) && u.col === hex.col && u.row === hex.row
        );
        onUnitSelect(cu ? cu.uid : null);
      }
      return;
    }

    if (equippingItem || isRemovingItems) {
      onHexClick(hex);
      return;
    }

    if (hex.row >= 4) {
      const pu = playerBoard.find(
        (u) => u.location === 'board' && u.col === hex.col && u.row === hex.row
      );
      if (pu) {
        onUnitSelect(pu.uid);
        onStartBoardDrag(pu.uid);
        return;
      }
    } else if (sandboxMode) {
      const eu = enemyPreview.find((u) => u.col === hex.col && u.row === hex.row);
      if (eu && eu.uid) {
        onUnitSelect(eu.uid);
        onStartBoardDrag(eu.uid);
        return;
      }
    }

    onHexClick(hex);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getLocalCoords(e);
    const hex = pixelToHex(pt.x, pt.y, layoutRef.current);
    if (isDraggingItem && onDropItemOnHex) {
      if (hex && (hex.row >= 4 || sandboxMode) && !scoutingName) {
        onDropItemOnHex(hex);
      }
      return;
    }
    if (!draggingUnitUid) return;
    if (hex && (hex.row >= 4 || sandboxMode) && phase === 'PREP' && !scoutingName) {
      onDropOnHex(hex);
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full min-h-[340px] select-none overflow-hidden rounded-lg border border-slate-800/80 bg-[#0B0F1A]"
    >
      <canvas
        ref={canvasRef}
        onPointerMove={handlePointerMove}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          setHoveredHex(null);
          setPointerPos(null);
          setHoveredBoardItem(null);
          onHoverUnit(null);
        }}
        className={`block w-full h-full ${
          isDraggingItem
            ? 'cursor-grabbing'
            : equippingItem || isRemovingItems
              ? 'cursor-crosshair'
              : draggingUnitUid
                ? 'cursor-grabbing'
                : hoveredHex && hoveredHex.row >= 4 && phase === 'PREP'
                  ? 'cursor-pointer'
                  : 'cursor-default'
        }`}
      />
      {scoutingName && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 bg-[#131B2E]/95 border border-amber-500/40 px-4 py-1.5 rounded-md text-xs text-amber-200 font-medium shadow-lg">
          Espionando tabuleiro de {scoutingName}
        </div>
      )}
      {hoveredBoardItem && !draggingUnitUid && !isDraggingItem && (
        <ItemTooltipPortal
          itemId={hoveredBoardItem.itemId}
          anchorRect={hoveredBoardItem.rect}
        />
      )}
    </div>
  );
};
