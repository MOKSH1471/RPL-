import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Loader2, RefreshCw, ShieldCheck, Users, Wallet, X } from 'lucide-react';
import { fetchPublicSquads, PublicSquadPlayer, PublicSquadTeam } from '@/lib/api';
import { getDriveDirectImageUrl } from '@/lib/exportUtils';

interface AuctionSquadPageProps {
  onBackToHome: () => void;
}

const getInitials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || 'P';

const getRoleIcon = (role: string) => {
  const r = role.toLowerCase();
  if (r.includes('all')) return '⚡';
  if (r.includes('bowl')) return '⚾';
  if (r.includes('keep') || r.includes('wk')) return '🧤';
  return '🏏';
};

export const AuctionSquadPage: React.FC<AuctionSquadPageProps> = ({ onBackToHome }) => {
  const [teams, setTeams] = useState<PublicSquadTeam[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [isPurseModalOpen, setIsPurseModalOpen] = useState(false);
  const activePillRef = useRef<HTMLButtonElement | null>(null);

  const loadTeams = async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    try {
      const res = await fetchPublicSquads();
      const all = Array.isArray(res) ? res : [];
      const mainCricket = all.filter(
        (t) =>
          (t.sportId || 'cricket').toLowerCase() === 'cricket' &&
          (t.league || 'main').toLowerCase() === 'main'
      );
      const list = mainCricket.length > 0 ? mainCricket : all;
      setTeams([...list].sort((a, b) => a.name.localeCompare(b.name)));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    activePillRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
      inline: 'center',
    });
  }, [selectedIdx]);

  useEffect(() => {
    loadTeams();
    const timer = setInterval(() => loadTeams(false), 5000);
    return () => clearInterval(timer);
  }, []);

  const currentTeam = teams[selectedIdx] || null;

  const { captain, viceCaptain, others } = useMemo(() => {
    if (!currentTeam) return { captain: null, viceCaptain: null, others: [] as PublicSquadPlayer[] };
    const players = currentTeam.players || [];
    const cap = players.find((p) => p.isCaptain || /^c(aptain)?$/i.test(p.role || '')) || null;
    const vc =
      players.find(
        (p) => p !== cap && (p.isViceCaptain || /^(vc|vice[\s-]*captain)$/i.test(p.role || ''))
      ) || null;
    const rest = players.filter((p) => p !== cap && p !== vc);
    return { captain: cap, viceCaptain: vc, others: rest };
  }, [currentTeam]);

  const handlePrev = () => {
    if (teams.length === 0) return;
    setSelectedIdx((i) => (i - 1 + teams.length) % teams.length);
  };

  const handleNext = () => {
    if (teams.length === 0) return;
    setSelectedIdx((i) => (i + 1) % teams.length);
  };

  return (
    <div className="min-h-screen bg-[#070A10] text-slate-100 flex flex-col relative overflow-x-hidden">
      {/* Stadium Floodlight Backdrop */}
      <div
        className="fixed inset-0 bg-cover bg-center bg-no-repeat opacity-25 pointer-events-none"
        style={{ backgroundImage: "url('/stadium-bg.jpg')" }}
      />
      <div className="fixed inset-0 bg-gradient-to-b from-[#070A10]/80 via-[#070A10]/65 to-[#070A10]/95 pointer-events-none" />

      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0B0F17]/90 backdrop-blur-md border-b border-amber-500/25 px-3 sm:px-6 py-2.5 sm:py-3">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center space-x-1.5 text-xs font-bold text-slate-300 hover:text-amber-400 cursor-pointer transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Back to Home</span>
          </button>

          <div className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 text-[10px] sm:text-[11px] font-black uppercase tracking-wider whitespace-nowrap sm:order-3">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Auction Squad Showcase</span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto sm:ml-auto sm:order-2">
            {teams.length > 0 && (
              <select
                value={selectedIdx}
                onChange={(e) => setSelectedIdx(Number(e.target.value))}
                aria-label="Select team"
                className="flex-1 sm:flex-none min-w-0 px-2.5 py-1.5 sm:py-1 rounded-full bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-bold cursor-pointer focus:outline-none focus:border-amber-400 truncate"
              >
                {teams.map((t, idx) => (
                  <option key={t.id} value={idx} className="bg-[#0B0F17] text-slate-100">
                    {t.name}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => setIsPurseModalOpen(true)}
              className="shrink-0 inline-flex items-center space-x-1 px-2.5 py-1.5 sm:py-1 rounded-full bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-300 text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap"
            >
              <Wallet className="w-3 h-3" />
              <span>Purse</span>
            </button>
            <button
              type="button"
              onClick={() => loadTeams(true)}
              disabled={refreshing}
              className="shrink-0 inline-flex items-center space-x-1 px-2.5 py-1.5 sm:py-1 rounded-full bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-bold cursor-pointer transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
        {loading ? (
          <div className="py-24 flex flex-col items-center justify-center text-slate-500 space-y-2">
            <Loader2 className="w-6 h-6 animate-spin text-amber-500" />
            <span className="text-xs font-semibold">Loading squads...</span>
          </div>
        ) : !currentTeam ? (
          <div className="py-24 text-center text-sm text-slate-500">No teams available.</div>
        ) : (
          <>
            {/* Team Switcher */}
            <div className="bg-[#0E1420]/90 backdrop-blur-md rounded-2xl border border-amber-500/25 p-3 shadow-lg space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handlePrev}
                  className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold cursor-pointer transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Prev</span>
                </button>
                <span className="text-xs font-bold text-amber-300/90">
                  Team {selectedIdx + 1} of {teams.length}
                </span>
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold cursor-pointer transition-colors"
                >
                  <span>Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                {teams.map((t, idx) => {
                  const isActive = idx === selectedIdx;
                  const logo = getDriveDirectImageUrl(t.logoUrl || '');
                  return (
                    <button
                      key={t.id}
                      ref={isActive ? activePillRef : null}
                      type="button"
                      onClick={() => setSelectedIdx(idx)}
                      className={`inline-flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition-all cursor-pointer shrink-0 ${
                        isActive
                          ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 border-amber-300 shadow-md font-black'
                          : 'bg-slate-900/80 text-slate-300 border-slate-700/80 hover:border-amber-500/40 hover:text-white'
                      }`}
                    >
                      {logo && (
                        <img
                          src={logo}
                          alt={t.name}
                          className="w-5 h-5 rounded-full object-cover bg-white"
                        />
                      )}
                      <span>{t.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Broadcast Poster Card */}
            <div className="relative bg-[#0B0F17]/85 backdrop-blur-md rounded-3xl border border-amber-500/30 shadow-2xl overflow-hidden">
              {/* Gold Corner Brackets */}
              <span className="pointer-events-none absolute top-3 left-3 w-4 h-4 border-t-2 border-l-2 border-amber-400/60 rounded-tl-sm z-10" />
              <span className="pointer-events-none absolute top-3 right-3 w-4 h-4 border-t-2 border-r-2 border-amber-400/60 rounded-tr-sm z-10" />
              <span className="pointer-events-none absolute bottom-3 left-3 w-4 h-4 border-b-2 border-l-2 border-amber-400/60 rounded-bl-sm z-10" />
              <span className="pointer-events-none absolute bottom-3 right-3 w-4 h-4 border-b-2 border-r-2 border-amber-400/60 rounded-br-sm z-10" />

              {/* Hero Header with Gold Broadcast Plate & Purse Bar */}
              <div
                className="relative p-5 sm:p-6 bg-gradient-to-r from-[#131B2A] via-[#0E1420] to-[#1A1610] space-y-4 overflow-hidden"
                style={{
                  borderTop: `4px solid ${currentTeam.colorCode || '#F59E0B'}`,
                }}
              >
                {/* Subtle Side Cricket-Bat Silhouettes (Desktop) */}
                <span className="pointer-events-none hidden md:block absolute left-3 top-1/2 -translate-y-1/2 text-3xl opacity-[0.07] -rotate-12 select-none">🏏</span>
                <span className="pointer-events-none hidden md:block absolute right-3 top-1/2 -translate-y-1/2 text-3xl opacity-[0.07] rotate-12 select-none">🏏</span>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center space-x-4">
                    {currentTeam.logoUrl ? (
                      <img
                        src={getDriveDirectImageUrl(currentTeam.logoUrl)}
                        alt={currentTeam.name}
                        className="w-16 h-16 rounded-2xl object-cover border-2 border-amber-400/60 shadow-[0_0_24px_rgba(245,158,11,0.35)] bg-white shrink-0"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-2xl bg-amber-500/20 border border-amber-400/50 shadow-[0_0_24px_rgba(245,158,11,0.3)] text-amber-300 flex items-center justify-center font-black text-xl shrink-0">
                        {getInitials(currentTeam.name)}
                      </div>
                    )}
                    <div>
                      <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                        {currentTeam.name}
                      </h1>
                      <p className="text-xs sm:text-sm text-slate-400 font-medium mt-0.5">
                        Owner:{' '}
                        <span className="font-bold text-amber-300">
                          {[(currentTeam as any).owner1Name, (currentTeam as any).owner2Name]
                            .filter(Boolean)
                            .join(' & ') || 'TBA'}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-300 text-xs font-bold self-start sm:self-center">
                    <Users className="w-3.5 h-3.5" />
                    <span>{(currentTeam.players || []).length} / 9 Slots Filled</span>
                  </div>
                </div>

                {/* Purse & Remaining Budget Bar */}
                {(() => {
                  const totalPurse = Number((currentTeam as any).totalPurse || 900000);
                  const spent = (currentTeam.players || []).reduce(
                    (sum, p) => sum + Number((p as any).soldPrice || 0),
                    0
                  );
                  const left = Math.max(0, totalPurse - spent);
                  const pct = totalPurse > 0 ? Math.min(100, Math.round((spent / totalPurse) * 100)) : 0;
                  return (
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-400">
                        <span>Purse: {totalPurse.toLocaleString('en-IN')}</span>
                        <span>Spent: {spent.toLocaleString('en-IN')} ({pct}%)</span>
                        <span className="text-emerald-400">Left: {left.toLocaleString('en-IN')}</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Gold Stage Divider */}
              <div className="relative flex items-center justify-center px-6">
                <div className="h-px w-full bg-gradient-to-r from-transparent via-amber-400/60 to-transparent" />
                <span className="absolute px-2 bg-[#0B0F17] text-amber-400 text-[10px] leading-none">◆</span>
              </div>

              <div className="p-5 sm:p-6">
                {(() => {
                  const orderedPlayers = [
                    ...(captain ? [{ player: captain, badge: 'C', label: 'Captain', cls: 'bg-amber-400 text-slate-950', ring: 'border-amber-400/70 ring-2 ring-amber-400/20' }] : []),
                    ...(viceCaptain ? [{ player: viceCaptain, badge: 'VC', label: 'Vice-Captain', cls: 'bg-indigo-500 text-white', ring: 'border-indigo-400/70 ring-2 ring-indigo-400/20' }] : []),
                    ...others.map((p) => ({ player: p, badge: '', label: '', cls: '', ring: 'border-amber-500/25 hover:border-amber-400/60' })),
                  ];
                  return (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                      {orderedPlayers.map(({ player: p, badge, label, cls, ring }) => {
                        const photo = getDriveDirectImageUrl(p.avatarUrl || '');
                        const soldPrice = Number((p as any).soldPrice || 0);
                        const centre = (p as any).center || (p as any).centre || '';
                        return (
                          <div
                            key={p.id}
                            className={`rounded-2xl border bg-[#121826] overflow-hidden transition-colors shadow-lg flex flex-col ${ring}`}
                          >
                            <div className="relative aspect-square w-full bg-slate-900 overflow-hidden">
                              {photo ? (
                                <img
                                  src={photo}
                                  alt={p.name}
                                  className="w-full h-full object-cover object-top"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center bg-slate-900 text-amber-300/70 font-black text-2xl">
                                  {getInitials(p.name)}
                                </div>
                              )}
                              {badge && (
                                <span
                                  className={`absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-lg text-[11px] font-black uppercase shadow-md ${cls}`}
                                >
                                  {badge} · {label}
                                </span>
                              )}
                            </div>
                            <div className="p-3 bg-[#0E1420] border-t border-amber-500/20 space-y-1.5">
                              <div className="font-bold text-xs sm:text-sm text-white truncate">
                                {p.name}
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <div className="text-[11px] text-slate-400 truncate">
                                  {getRoleIcon((p as any).playingRole || p.role || 'Player')}{' '}
                                  {[(p as any).playingRole || p.role || 'Player', centre].filter(Boolean).join(' · ')}
                                </div>
                                {soldPrice > 0 && (
                                  <span className="shrink-0 inline-flex items-center px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/40 text-[10px] font-black text-amber-300">
                                    🔨 {soldPrice.toLocaleString('en-IN')}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                      {Array.from({ length: Math.max(0, 9 - orderedPlayers.length) }).map((_, i) => (
                        <div
                          key={`open-slot-${i}`}
                          className="rounded-2xl border-2 border-dashed border-amber-500/20 bg-[#0E1420]/60 flex flex-col items-center justify-center aspect-square p-4 text-center"
                        >
                          <span className="text-2xl opacity-40">🏏</span>
                          <span className="text-[11px] font-bold text-slate-500 mt-1.5">
                            Open Auction Slot
                          </span>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
            </div>
          </>
        )}
      </main>

      {/* Purse Summary Modal */}
      {isPurseModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={() => setIsPurseModalOpen(false)}
        >
          <div
            className="w-full max-w-4xl max-h-[85vh] bg-[#0B0F17] border border-amber-500/35 rounded-3xl shadow-2xl overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-amber-500/20 bg-[#0E1420] flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Wallet className="w-4 h-4 text-amber-400" />
                <h2 className="text-sm sm:text-base font-black text-white tracking-tight">
                  Team Purse &amp; Slots Summary
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsPurseModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer transition-colors"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-auto flex-1">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-[#121826] text-[10px] uppercase tracking-wider text-amber-300/90 border-b border-amber-500/20">
                  <tr>
                    <th className="py-3 px-4 font-black">Team</th>
                    <th className="py-3 px-3 font-black">Captain</th>
                    <th className="py-3 px-3 font-black text-right">Total Purse</th>
                    <th className="py-3 px-3 font-black text-right">Spent</th>
                    <th className="py-3 px-3 font-black text-right">Remaining</th>
                    <th className="py-3 px-4 font-black text-right">Players Left</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {teams.map((t, idx) => {
                    const players = t.players || [];
                    const cap = players.find((p) => p.isCaptain || /^c(aptain)?$/i.test(p.role || ''));
                    const totalPurse = Number((t as any).totalPurse || 900000);
                    const spent = players.reduce((sum, p) => sum + Number((p as any).soldPrice || 0), 0);
                    const rem = Math.max(0, totalPurse - spent);
                    const playersLeft = Math.max(0, 9 - players.length);
                    const logo = getDriveDirectImageUrl(t.logoUrl || '');
                    return (
                      <tr
                        key={t.id}
                        className={`hover:bg-amber-500/10 transition-colors ${
                          idx === selectedIdx ? 'bg-amber-500/10' : ''
                        }`}
                      >
                        <td className="py-2.5 px-4">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedIdx(idx);
                              setIsPurseModalOpen(false);
                            }}
                            className="inline-flex items-center space-x-2 text-left font-bold text-white hover:text-amber-300 cursor-pointer"
                          >
                            {logo && (
                              <img
                                src={logo}
                                alt={t.name}
                                className="w-5 h-5 rounded-full object-cover bg-white shrink-0"
                              />
                            )}
                            <span className="underline decoration-amber-500/40 underline-offset-2">
                              {t.name}
                            </span>
                          </button>
                        </td>
                        <td className="py-2.5 px-3 text-slate-300 font-medium">
                          {cap?.name || '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-300">
                          {totalPurse.toLocaleString('en-IN')}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-amber-300 font-bold">
                          {spent.toLocaleString('en-IN')}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-emerald-400 font-bold">
                          {rem.toLocaleString('en-IN')}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-200">
                          {playersLeft}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
