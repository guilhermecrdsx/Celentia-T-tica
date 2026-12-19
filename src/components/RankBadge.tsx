import React from 'react';
import { Award, Crown, Shield } from 'lucide-react';
import { getRankInfo } from '../game/ranking';

interface RankBadgeProps {
  points: number;
  compact?: boolean;
  showProgress?: boolean;
}

export const RankBadge: React.FC<RankBadgeProps> = ({
  points,
  compact = false,
  showProgress = false,
}) => {
  const info = getRankInfo(points);

  const Icon =
    info.tierId === 'ouro' ? Crown : info.tierId === 'prata' ? Award : Shield;

  if (compact) {
    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-semibold whitespace-nowrap ${info.bgClass} ${info.borderClass} ${info.textClass}`}
        title={`${info.label} · ${info.pointsInDivision}/100 pts${info.isMaxRank ? ' (Elo Máximo)' : ''}`}
      >
        <Icon className="w-3 h-3 shrink-0" />
        <span>{info.label}</span>
        <span className="font-mono-tabular opacity-90">{info.pointsInDivision} pts</span>
      </span>
    );
  }

  return (
    <div
      className={`rounded-lg border px-3 py-2 space-y-1.5 ${info.bgClass} ${info.borderClass}`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className={`flex items-center gap-1.5 text-xs font-bold ${info.textClass}`}>
          <Icon className="w-4 h-4 shrink-0" />
          <span>{info.label}</span>
        </div>
        <span className="font-mono-tabular text-xs font-bold text-slate-100">
          {info.isMaxRank ? 'MÁX · 100 pts' : `${info.pointsInDivision}/100 pts`}
        </span>
      </div>
      {showProgress && (
        <div className="w-full h-1.5 rounded-full bg-slate-900/90 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${Math.min(100, info.pointsInDivision)}%`,
              backgroundColor: info.color,
            }}
          />
        </div>
      )}
    </div>
  );
};
