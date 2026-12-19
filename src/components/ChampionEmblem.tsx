import React from 'react';
import { getChampionArtUrl } from '../game/championArt';
import { ASSET_PATHS, CHAMPION_MAP } from '../game/data';
import { ArchetypeVisual } from '../game/types';

interface ChampionEmblemProps {
  champId: string;
  size?: number;
  className?: string;
}

function ArchetypeGlyph({
  visual,
  primary,
  accent,
}: {
  visual: ArchetypeVisual;
  primary: string;
  accent: string;
}) {
  switch (visual) {
    case 'knight':
      return (
        <g>
          <path
            d="M32 10 L50 18 V35 C50 47 41 55 32 58 C23 55 14 47 14 35 V18 Z"
            fill={primary}
            stroke={accent}
            strokeWidth="2.5"
          />
          <path d="M32 16 V52 M20 28 H44" stroke={accent} strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="32" cy="28" r="4" fill="#0B0F1A" stroke={accent} strokeWidth="2" />
        </g>
      );
    case 'archer':
      return (
        <g>
          <path
            d="M22 14 C40 18 46 32 40 50"
            fill="none"
            stroke={accent}
            strokeWidth="3"
            strokeLinecap="round"
          />
          <line x1="22" y1="14" x2="40" y2="50" stroke={primary} strokeWidth="1.8" />
          <line x1="15" y1="44" x2="48" y2="18" stroke={accent} strokeWidth="2.8" strokeLinecap="round" />
          <polygon points="51,15 41,17 47,24" fill={accent} />
        </g>
      );
    case 'assassin':
      return (
        <g>
          <path d="M16 48 L48 16 L43 27 L27 43 Z" fill={primary} stroke={accent} strokeWidth="2" />
          <path d="M48 48 L16 16 L21 27 L37 43 Z" fill={primary} stroke={accent} strokeWidth="2" />
          <circle cx="32" cy="32" r="5" fill="#0B0F1A" stroke={accent} strokeWidth="2" />
        </g>
      );
    case 'mage':
      return (
        <g>
          <circle cx="32" cy="26" r="12" fill={primary} stroke={accent} strokeWidth="2.4" />
          <polygon points="32,12 36,24 48,26 36,29 32,40 28,29 16,26 28,24" fill={accent} opacity="0.9" />
          <line x1="32" y1="38" x2="32" y2="56" stroke={accent} strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    case 'hammer':
      return (
        <g>
          <rect x="16" y="15" width="32" height="16" rx="3" fill={primary} stroke={accent} strokeWidth="2.5" />
          <line x1="32" y1="31" x2="32" y2="54" stroke={accent} strokeWidth="4" strokeLinecap="round" />
          <line x1="22" y1="19" x2="22" y2="27" stroke={accent} strokeWidth="2" />
          <line x1="42" y1="19" x2="42" y2="27" stroke={accent} strokeWidth="2" />
        </g>
      );
    case 'cleric':
      return (
        <g>
          <circle cx="32" cy="32" r="16" fill={primary} fillOpacity="0.4" stroke={accent} strokeWidth="2.2" />
          <path
            d="M32 14 V50 M18 32 H46"
            stroke={accent}
            strokeWidth="4"
            strokeLinecap="round"
          />
          <circle cx="32" cy="32" r="5" fill={primary} stroke={accent} strokeWidth="2" />
        </g>
      );
    case 'spear':
      return (
        <g>
          <line x1="15" y1="51" x2="45" y2="21" stroke={accent} strokeWidth="3" strokeLinecap="round" />
          <polygon points="52,14 36,19 45,28" fill={primary} stroke={accent} strokeWidth="2" />
          <circle cx="24" cy="42" r="4" fill={primary} stroke={accent} strokeWidth="1.8" />
        </g>
      );
    case 'cannon':
      return (
        <g>
          <rect x="14" y="23" width="34" height="14" rx="5" fill={primary} stroke={accent} strokeWidth="2.4" />
          <circle cx="26" cy="43" r="8" fill="#0B0F1A" stroke={accent} strokeWidth="2.5" />
          <circle cx="51" cy="30" r="4" fill={accent} />
        </g>
      );
    case 'titan':
      return (
        <g>
          <polygon
            points="32,8 52,22 46,48 32,56 18,48 12,22"
            fill={primary}
            stroke={accent}
            strokeWidth="2.5"
          />
          <polygon points="32,16 37,29 50,32 37,35 32,48 27,35 14,32 27,29" fill={accent} />
        </g>
      );
    default:
      return (
        <circle cx="32" cy="32" r="16" fill={primary} stroke={accent} strokeWidth="2.5" />
      );
  }
}

export const ChampionEmblem: React.FC<ChampionEmblemProps> = ({
  champId,
  size = 44,
  className = '',
}) => {
  const def = CHAMPION_MAP[champId];
  const customArtUrl = getChampionArtUrl(champId);
  const [imgFailed, setImgFailed] = React.useState(false);

  React.useEffect(() => {
    setImgFailed(false);
  }, [champId, customArtUrl]);

  if (!def) return null;

  if (def.isNeutral) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`relative overflow-hidden rounded-md bg-slate-800 border border-amber-500/40 shrink-0 ${className}`}
      >
        <img
          src={ASSET_PATHS.pveGuardian}
          alt={def.name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle at 30% 25%, ${def.primaryColor}55, #0E1525 80%)`,
      }}
      className={`relative rounded-md overflow-hidden border border-slate-700/80 flex items-center justify-center shrink-0 ${className}`}
    >
      <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
        <polygon
          points="32,3 57,17 57,47 32,61 7,47 7,17"
          fill="none"
          stroke={def.accentColor}
          strokeOpacity="0.22"
          strokeWidth="1.5"
        />
        <ArchetypeGlyph
          visual={def.visual}
          primary={def.primaryColor}
          accent={def.accentColor}
        />
      </svg>

      {customArtUrl && !imgFailed && (
        <img
          src={customArtUrl}
          alt={def.name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover"
        />
      )}
    </div>
  );
};
