import React from 'react';
import { getChampionArtUrl } from '../game/championArt';
import { ASSET_PATHS, CHAMPION_MAP } from '../game/data';
import { ArchetypeVisual } from '../game/types';

interface ChampionArtBackdropProps {
  champId: string;
  className?: string;
  imageClassName?: string;
  objectPosition?: string;
}

function FallbackSilhouette({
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
            fillOpacity="0.45"
            stroke={accent}
            strokeWidth="2"
          />
          <path d="M32 16 V52 M20 28 H44" stroke={accent} strokeWidth="2" strokeLinecap="round" />
        </g>
      );
    case 'archer':
      return (
        <g>
          <path d="M22 14 C40 18 46 32 40 50" fill="none" stroke={accent} strokeWidth="2.5" strokeLinecap="round" />
          <line x1="15" y1="44" x2="48" y2="18" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
          <polygon points="51,15 41,17 47,24" fill={accent} />
        </g>
      );
    case 'assassin':
      return (
        <g>
          <path d="M16 48 L48 16 L43 27 L27 43 Z" fill={primary} fillOpacity="0.55" stroke={accent} strokeWidth="1.8" />
          <path d="M48 48 L16 16 L21 27 L37 43 Z" fill={primary} fillOpacity="0.55" stroke={accent} strokeWidth="1.8" />
        </g>
      );
    case 'mage':
      return (
        <g>
          <circle cx="32" cy="26" r="12" fill={primary} fillOpacity="0.5" stroke={accent} strokeWidth="2" />
          <polygon points="32,12 36,24 48,26 36,29 32,40 28,29 16,26 28,24" fill={accent} opacity="0.85" />
          <line x1="32" y1="38" x2="32" y2="56" stroke={accent} strokeWidth="2.6" strokeLinecap="round" />
        </g>
      );
    case 'hammer':
      return (
        <g>
          <rect x="16" y="15" width="32" height="16" rx="3" fill={primary} fillOpacity="0.55" stroke={accent} strokeWidth="2" />
          <line x1="32" y1="31" x2="32" y2="54" stroke={accent} strokeWidth="3.2" strokeLinecap="round" />
        </g>
      );
    case 'cleric':
      return (
        <g>
          <circle cx="32" cy="32" r="16" fill={primary} fillOpacity="0.35" stroke={accent} strokeWidth="2" />
          <path d="M32 14 V50 M18 32 H46" stroke={accent} strokeWidth="3.5" strokeLinecap="round" />
        </g>
      );
    case 'spear':
      return (
        <g>
          <line x1="15" y1="51" x2="45" y2="21" stroke={accent} strokeWidth="2.6" strokeLinecap="round" />
          <polygon points="52,14 36,19 45,28" fill={primary} fillOpacity="0.6" stroke={accent} strokeWidth="1.8" />
        </g>
      );
    case 'cannon':
      return (
        <g>
          <rect x="14" y="23" width="34" height="14" rx="5" fill={primary} fillOpacity="0.55" stroke={accent} strokeWidth="2" />
          <circle cx="26" cy="43" r="8" fill="#0B0F1A" stroke={accent} strokeWidth="2" />
        </g>
      );
    case 'titan':
      return (
        <g>
          <polygon
            points="32,8 52,22 46,48 32,56 18,48 12,22"
            fill={primary}
            fillOpacity="0.45"
            stroke={accent}
            strokeWidth="2"
          />
          <polygon points="32,16 37,29 50,32 37,35 32,48 27,35 14,32 27,29" fill={accent} />
        </g>
      );
    default:
      return <circle cx="32" cy="32" r="16" fill={primary} fillOpacity="0.5" stroke={accent} strokeWidth="2" />;
  }
}

export const ChampionArtBackdrop: React.FC<ChampionArtBackdropProps> = ({
  champId,
  className = '',
  imageClassName = '',
  objectPosition = '50% 28%',
}) => {
  const def = CHAMPION_MAP[champId];
  const artUrl = def?.isNeutral ? ASSET_PATHS.pveGuardian : getChampionArtUrl(champId);
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    setFailed(false);
  }, [champId, artUrl]);

  if (!def) return null;

  return (
    <div
      className={`absolute inset-0 overflow-hidden select-none pointer-events-none ${className}`}
      style={{
        background: `radial-gradient(circle at 60% 35%, ${def.primaryColor}55, #0B1120 82%)`,
      }}
    >
      {artUrl && !failed ? (
        <img
          src={artUrl}
          alt={def.name}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          style={{ objectPosition }}
          className={`w-full h-full object-cover transition-transform duration-200 ease-out ${imageClassName}`}
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center relative">
          <div
            className="absolute inset-0 opacity-30"
            style={{
              background: `linear-gradient(135deg, ${def.primaryColor}44 0%, transparent 55%, ${def.accentColor}22 100%)`,
            }}
          />
          <svg
            viewBox="0 0 64 64"
            className="w-20 h-20 opacity-70 drop-shadow-lg"
            aria-hidden="true"
          >
            <polygon
              points="32,3 57,17 57,47 32,61 7,47 7,17"
              fill="none"
              stroke={def.accentColor}
              strokeOpacity="0.28"
              strokeWidth="1.5"
            />
            <FallbackSilhouette
              visual={def.visual}
              primary={def.primaryColor}
              accent={def.accentColor}
            />
          </svg>
        </div>
      )}
    </div>
  );
};
