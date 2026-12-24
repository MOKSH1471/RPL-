import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { CricketMatch, CricketPlayer, CricketTeam } from '@/types';
import { X } from 'lucide-react';

const RAW_API_BASE =
  (import.meta as any).env?.VITE_API_URL ||
  (typeof window !== 'undefined' && window.location.hostname === 'localhost'
    ? 'http://localhost:5005'
    : 'https://rpl-api-w3x1.onrender.com');
const API_BASE = RAW_API_BASE.replace(/\/+$/, '').replace(/\/api$/, '');

const TEAM_LOGO_ALIASES: Record<string, string> = {
  "bachchan's blasters": "Bachan's Blasters.png",
  "cute chotta chetans": "Cute Chotta Cehtans.png",
  "fabulous falgunis": "Faboulous Falgunis.png",
  "fabulous falguni's": "Faboulous Falgunis.png",
  "bindaas briganza's": "Bindaas Briganzas.png",
  "beautiful barbie's": "Beautiful Barbies.png",
  "yamraj ke yoddha": "Yamraj Ke Yodha.png",
};

const getLocalLogoByName = (name?: string): string | null => {
  if (!name) return null;
  const trimmed = name.trim();
  if (!trimmed) return null;
  const file = TEAM_LOGO_ALIASES[trimmed.toLowerCase()] || `${trimmed}.png`;
  return `${API_BASE}/team-logos/${encodeURIComponent(file)}`;
};

const resolveMediaUrl = (url?: string | null, teamName?: string): string | null => {
  if (!url) return teamName ? getLocalLogoByName(teamName) : null;
  const trimmed = String(url).trim();
  if (!trimmed || (teamName && trimmed.includes('drive.google.com'))) {
    return teamName ? getLocalLogoByName(teamName) : null;
  }
  const driveMatch = trimmed.match(/drive\.google\.com\/file\/d\/([^/?#]+)/i);
  if (driveMatch) {
    return `https://lh3.googleusercontent.com/d/${driveMatch[1]}=w400`;
  }
  if (/^(https?:|data:|blob:)/i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/')) return `${API_BASE}${trimmed}`;
  return trimmed;
};

interface PlayingSquadModalProps {
  match: CricketMatch | null;
  onClose: () => void;
}

const getInitials = (name: string) => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'P';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const getPlayerPhoto = (player: any): string | null => {
  return resolveMediaUrl(
    player?.avatarUrl ||
      player?.avatar_url ||
      player?.player_photo_url ||
      player?.photo ||
      player?.photoUrl ||
      player?.photo_url ||
      player?.image ||
      player?.avatar ||
      player?.profilePhoto ||
      null
  );
};

const getTeamLogo = (team: any): string | null => {
  return resolveMediaUrl(
    team?.logo || team?.logoUrl || team?.logo_url || team?.image || null,
    team?.name
  );
};

// 9 positions evenly placed around the center (angles in degrees, starting from top -90°)
const getRadialStyle = (index: number, total: number): React.CSSProperties => {
  const step = 360 / Math.max(total, 1);
  const angleDeg = -90 + index * step;
  const rad = (angleDeg * Math.PI) / 180;
  const radiusX = 41; // % of container width
  const radiusY = 39; // % of container height
  return {
    left: `${50 + radiusX * Math.cos(rad)}%`,
    top: `${50 + radiusY * Math.sin(rad)}%`,
    transform: 'translate(-50%, -50%)',
  };
};

const TeamLogoImg: React.FC<{ team: CricketTeam; className?: string }> = ({
  team,
  className = 'w-24 h-24 sm:w-28 sm:h-28',
}) => {
  const logo = getTeamLogo(team);
  const [failed, setFailed] = useState(false);

  if (logo && !failed) {
    return (
      <img
        src={logo}
        alt={team.name}
        onError={() => setFailed(true)}
        className={`${className} rounded-2xl object-cover bg-white shadow-2xl border-2 border-white/80 shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${className} rounded-2xl flex items-center justify-center text-white text-2xl font-black shadow-2xl border-2 border-white/50 shrink-0`}
      style={{ backgroundColor: team.colorCode || (team as any).color || '#D97706' }}
    >
      {(team.shortName || team.name || 'TM').slice(0, 2).toUpperCase()}
    </div>
  );
};

const PlayerNodeCard: React.FC<{ player: CricketPlayer; teamColor?: string }> = ({
  player,
  teamColor,
}) => {
  const photo = getPlayerPhoto(player);
  const [imgFailed, setImgFailed] = useState(false);
  const role = (player as any)?.role || '';
  const isCaptain = Boolean((player as any)?.isCaptain || (player as any)?.captain);

  return (
    <div className="relative bg-[#1b0c22]/85 backdrop-blur-md border border-white/15 rounded-2xl px-3 pt-3 pb-2.5 shadow-2xl flex flex-col items-center text-center w-[156px]">
      {isCaptain && (
        <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black uppercase tracking-wider shadow whitespace-nowrap">
          Captain
        </span>
      )}
      {photo && !imgFailed ? (
        <img
          src={photo}
          alt={player.name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-24 h-24 rounded-2xl object-contain border-2 border-white/40 bg-black/30 shadow-lg shrink-0"
        />
      ) : (
        <div
          className="w-24 h-24 rounded-2xl flex items-center justify-center text-white text-2xl font-black shrink-0 border-2 border-white/35 shadow-lg"
          style={{ backgroundColor: teamColor || '#7C3AED' }}
        >
          {getInitials(player.name)}
        </div>
      )}
      <div className="w-full mt-2 min-w-0">
        <p className="text-xs font-black text-white uppercase tracking-wide leading-tight line-clamp-2">
          {player.name}
        </p>
        {role && (
          <p className="text-[10px] font-medium text-white/75 truncate mt-0.5">{role}</p>
        )}
      </div>
    </div>
  );
};

export const PlayingSquadModal: React.FC<PlayingSquadModalProps> = ({ match, onClose }) => {
  const [activeTeam, setActiveTeam] = useState<'A' | 'B'>('A');

  if (!match) return null;

  const teamA = match.teamA;
  const teamB = match.teamB;
  const selectedTeam = activeTeam === 'A' ? teamA : teamB;
  const players: CricketPlayer[] = (selectedTeam?.players || []).slice(0, 11);
  const teamColor = selectedTeam?.colorCode || (selectedTeam as any)?.color;

  return createPortal(
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-5"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        className="w-[97vw] h-[94vh] rounded-3xl overflow-hidden shadow-2xl border border-white/20 flex flex-col"
        style={{
          background:
            'linear-gradient(135deg, #6d28d9 0%, #9d174d 45%, #c026d3 75%, #fb7185 100%)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar: Team Switcher (Team A vs Team B) + Close */}
        <div className="px-4 py-3 bg-[#1a0b21]/60 backdrop-blur-md border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setActiveTeam('A')}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer shrink-0 border ${
                activeTeam === 'A'
                  ? 'bg-white text-slate-900 border-amber-300 shadow-lg'
                  : 'bg-white/10 text-white/85 border-white/15 hover:bg-white/20'
              }`}
            >
              <TeamLogoImg team={teamA} className="w-5 h-5" />
              <span className="truncate max-w-[140px]">{teamA.name}</span>
            </button>

            <span className="text-[10px] font-black text-amber-300 px-1 shrink-0">VS</span>

            <button
              type="button"
              onClick={() => setActiveTeam('B')}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer shrink-0 border ${
                activeTeam === 'B'
                  ? 'bg-white text-slate-900 border-amber-300 shadow-lg'
                  : 'bg-white/10 text-white/85 border-white/15 hover:bg-white/20'
              }`}
            >
              <TeamLogoImg team={teamB} className="w-5 h-5" />
              <span className="truncate max-w-[140px]">{teamB.name}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 flex items-center justify-center text-white cursor-pointer shrink-0"
            aria-label="Close Playing 9"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Radial Showdown Stage (Desktop) */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="hidden md:block relative w-full h-full min-h-[680px]">
            {/* Subtle outer circle ring */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[68%] h-[74%] rounded-full border border-white/15 pointer-events-none" />

            {/* Center Team Emblem */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center text-center z-10 px-4">
              <TeamLogoImg team={selectedTeam} className="w-48 h-48" />
              <h2 className="mt-4 text-3xl font-black text-white drop-shadow-md leading-tight max-w-[320px]">
                {selectedTeam.name}
              </h2>
            </div>

            {/* Radial Player Cards */}
            {players.map((p, idx) => (
              <div
                key={p.id || idx}
                className="absolute z-20"
                style={getRadialStyle(idx, players.length)}
              >
                <PlayerNodeCard player={p} teamColor={teamColor} />
              </div>
            ))}
          </div>

          {/* Mobile Layout: Center logo + 2-column grid */}
          <div className="md:hidden flex flex-col items-center gap-4">
            <div className="flex flex-col items-center text-center">
              <TeamLogoImg team={selectedTeam} className="w-28 h-28" />
              <h2 className="mt-2 text-lg font-black text-white drop-shadow-md">
                {selectedTeam.name}
              </h2>
            </div>
            <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {players.map((p, idx) => (
                <PlayerNodeCard key={p.id || idx} player={p} teamColor={teamColor} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
