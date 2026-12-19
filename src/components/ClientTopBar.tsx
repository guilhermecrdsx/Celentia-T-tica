import React from 'react';
import { LogOut, User as UserIcon } from 'lucide-react';
import { ClientNavScreen } from '../game/types';
import { useAuth } from '../firebase/AuthContext';
import { RankBadge } from './RankBadge';

interface ClientTopBarProps {
  activeScreen: ClientNavScreen;
  onNavigate: (screen: ClientNavScreen) => void;
  onOpenSandbox: () => void;
}

const NAV_ITEMS: Array<{ id: ClientNavScreen; label: string }> = [
  { id: 'TITLE', label: 'Início' },
  { id: 'ONLINE_HUB', label: 'PvP Online' },
  { id: 'GALLERY', label: 'Galeria' },
  { id: 'HOW_TO_PLAY', label: 'Como Jogar' },
  { id: 'HISTORY', label: 'Histórico' },
];

export const ClientTopBar: React.FC<ClientTopBarProps> = ({
  activeScreen,
  onNavigate,
  onOpenSandbox,
}) => {
  const { profile, signOut } = useAuth();
  const isProfileActive = activeScreen === 'PROFILE';

  return (
    <header className="shrink-0 z-40 w-full h-14 bg-[#0C1220]/98 border-b border-slate-800/90 backdrop-blur-md">
      <div className="max-w-7xl w-full h-full mx-auto px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('TITLE')}
          className="font-display text-lg font-bold tracking-wide text-amber-200 hover:text-amber-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Runa Tática
        </button>

        {/* Zone 2: Primary Screen Navigation */}
        <nav
          aria-label="Navegação principal"
          className="flex items-center gap-4 lg:gap-6 h-full overflow-x-auto no-scrollbar"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative h-full flex items-center text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'text-amber-200 font-semibold'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-amber-400 rounded-t-full"
                  />
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={onOpenSandbox}
            className="h-full flex items-center text-xs sm:text-sm font-medium text-slate-400 hover:text-amber-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Arena de Testes
          </button>
        </nav>

        {/* Zone 3: Separate Profile Trigger, Sign Out & Primary Play Action */}
        <div className="flex items-center gap-2 shrink-0">
          {profile && (
            <button
              type="button"
              onClick={() => onNavigate('PROFILE')}
              aria-current={isProfileActive ? 'page' : undefined}
              title="Abrir tela de Perfil"
              className={`px-2.5 py-1.5 rounded-md border text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isProfileActive
                  ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                  : 'border-slate-700/90 bg-[#131C30] hover:border-amber-400/60 text-slate-100'
              }`}
            >
              {profile.photoUrl ? (
                <img
                  src={profile.photoUrl}
                  alt={profile.nickname}
                  referrerPolicy="no-referrer"
                  className="w-5 h-5 rounded-full object-cover border border-amber-400/50 shrink-0"
                />
              ) : (
                <span className="w-5 h-5 rounded-full bg-amber-500/20 text-[10px] font-bold text-amber-200 flex items-center justify-center shrink-0">
                  {profile.nickname ? (
                    profile.nickname.slice(0, 1).toUpperCase()
                  ) : (
                    <UserIcon className="w-3 h-3" />
                  )}
                </span>
              )}
              <span className="max-w-[96px] truncate">{profile.nickname}</span>
              <span className="hidden xl:inline-flex">
                <RankBadge points={profile.elo} compact />
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void signOut()}
            title="Sair da conta"
            aria-label="Sair da conta"
            className="p-2 rounded-md border border-slate-700/90 bg-[#131C30] hover:border-rose-400/50 text-slate-400 hover:text-rose-200 transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('ONLINE_HUB')}
            className="px-4 py-2 rounded-md bg-[#D4A853] hover:bg-[#E2B967] text-slate-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Jogar
          </button>
        </div>
      </div>
    </header>
  );
};
