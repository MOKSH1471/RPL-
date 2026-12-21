import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowUp, ArrowDown, ArrowUpDown, BedDouble, Search, MapPin, Calendar, Users, RefreshCw, Share2, Check, Info, ChevronDown, ChevronUp } from 'lucide-react';
import { API_BASE_URL } from '@/lib/api';

interface StayEntry {
  id: string;
  name: string;
  centre: string;
  gender: string;
  roomNo: string;
  checkin: string;
  checkout: string;
  status: string;
}

interface StayPageProps {
  onBackToHome: () => void;
}

export const StayPage: React.FC<StayPageProps> = ({ onBackToHome }) => {
  const [entries, setEntries] = useState<StayEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [exactRoom, setExactRoom] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('room') || '';
  });
  const [searchQuery, setSearchQuery] = useState(() => {
    if (typeof window === 'undefined') return '';
    const params = new URLSearchParams(window.location.search);
    return params.get('room') || params.get('q') || '';
  });
  const [viewMode, setViewMode] = useState<'rooms' | 'list'>('rooms');
  const [genderFilter, setGenderFilter] = useState<'all' | 'Male' | 'Female'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'rooms' | 'flats' | 'pending'>('all');
  const [copiedRoom, setCopiedRoom] = useState<string | null>(null);
  const [showCheckinInfo, setShowCheckinInfo] = useState(false);
  const [expandedRooms, setExpandedRooms] = useState<Record<string, boolean>>({});
  const [sortKey, setSortKey] = useState<'name' | 'centre' | 'gender' | 'checkin' | 'roomNo'>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const handleCopyRoomLink = async (roomKey: string) => {
    const url = `${window.location.origin}/stay?room=${encodeURIComponent(roomKey)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedRoom(roomKey);
      setTimeout(() => setCopiedRoom((prev) => (prev === roomKey ? null : prev)), 2000);
    } catch {
      window.prompt('Copy room link:', url);
    }
  };

  const handleSort = (key: 'name' | 'centre' | 'gender' | 'checkin' | 'roomNo') => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const renderSortIcon = (key: 'name' | 'centre' | 'gender' | 'checkin' | 'roomNo') => {
    if (sortKey !== key) return <ArrowUpDown className="w-3 h-3 text-slate-300" />;
    return sortDir === 'asc'
      ? <ArrowUp className="w-3 h-3 text-amber-600" />
      : <ArrowDown className="w-3 h-3 text-amber-600" />;
  };

  const fetchStay = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      else setIsRefreshing(true);
      try {
        const apiRes = await fetch(`${API_BASE_URL}/stay`, { cache: 'no-cache' });
        const json = await apiRes.json();
        if (json?.success && Array.isArray(json.data) && json.data.length > 0) {
          setEntries(json.data);
          return;
        }
      } catch (apiErr) {
        console.warn('Live /api/stay unavailable, falling back to static JSON:', apiErr);
      }
      const res = await fetch('/stay-allocations.json', { cache: 'no-cache' });
      const data = await res.json();
      if (Array.isArray(data)) {
        setEntries(data);
      }
    } catch (err) {
      console.error('Failed to fetch stay list:', err);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchStay();
  }, []);

  const formatRoomLabel = (roomNo: string) => {
    const trimmed = roomNo.trim();
    if (/^flat\b/i.test(trimmed)) {
      return trimmed.replace(/^flat\b/i, 'Flat');
    }
    return trimmed;
  };

  const filtered = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    return entries.filter((e) => {
      if (genderFilter !== 'all' && e.gender.toLowerCase() !== genderFilter.toLowerCase()) {
        return false;
      }
      if (typeFilter !== 'all') {
        const rm = String(e.roomNo || '').trim();
        const isPending = !rm || rm.toUpperCase() === 'NA';
        const isFlat = /^flat\b/i.test(rm);
        if (typeFilter === 'pending' && !isPending) return false;
        if (typeFilter === 'flats' && !isFlat) return false;
        if (typeFilter === 'rooms' && (isPending || isFlat)) return false;
      }
      if (exactRoom) {
        return formatRoomLabel(String(e.roomNo || '')).toLowerCase() === exactRoom.trim().toLowerCase();
      }
      if (!term) return true;
      return (
        e.name.toLowerCase().includes(term) ||
        e.centre.toLowerCase().includes(term) ||
        String(e.roomNo || '').toLowerCase().includes(term)
      );
    });
  }, [entries, searchQuery, exactRoom, genderFilter, typeFilter]);

  const sortedList = useMemo(() => {
    const dir = sortDir === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      if (sortKey === 'roomNo') {
        const aPending = !a.roomNo || a.roomNo.toUpperCase() === 'NA';
        const bPending = !b.roomNo || b.roomNo.toUpperCase() === 'NA';
        if (aPending && bPending) return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
        if (aPending) return 1;
        if (bPending) return -1;
        return a.roomNo.localeCompare(b.roomNo, undefined, { numeric: true, sensitivity: 'base' }) * dir;
      }
      return String(a[sortKey] || '').localeCompare(String(b[sortKey] || ''), undefined, { numeric: true, sensitivity: 'base' }) * dir;
    });
  }, [filtered, sortKey, sortDir]);

  const allByRoom = useMemo(() => {
    const map = new Map<string, StayEntry[]>();
    for (const e of entries) {
      const key = e.roomNo && e.roomNo.toUpperCase() !== 'NA' ? formatRoomLabel(e.roomNo) : 'Unassigned';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(e);
    }
    return map;
  }, [entries]);

  const groupedRooms = useMemo(() => {
    const map = new Map<string, StayEntry[]>();
    for (const e of filtered) {
      const key = e.roomNo && e.roomNo.toUpperCase() !== 'NA' ? formatRoomLabel(e.roomNo) : 'Unassigned';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(e);
    }
    return Array.from(map.entries()).sort(([a], [b]) => {
      if (a === 'Unassigned') return 1;
      if (b === 'Unassigned') return -1;
      return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
    });
  }, [filtered]);

  const assignedCount = entries.filter((e) => e.roomNo && e.roomNo.toUpperCase() !== 'NA').length;
  const formatDate = (d: string) => {
    if (!d) return '-';
    const dt = new Date(d);
    if (isNaN(dt.getTime())) return d;
    return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  };

  return (
    <div className="min-h-screen bg-[#FAFBFD] text-slate-900 pb-12">
      {/* Top Bar */}
      <div className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToHome}
            className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-700 hover:text-amber-600 transition-colors cursor-pointer group"
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
            <span>Back to Home</span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleCopyRoomLink('')}
              className="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer"
            >
              {copiedRoom === '' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>{copiedRoom === '' ? 'Copied' : 'Share'}</span>
            </button>
            <button
              type="button"
              onClick={() => fetchStay(true)}
              title="Refresh room data"
              className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 transition-all cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-slate-900">
              <BedDouble className="w-4 h-4 text-amber-600" />
              Stay &amp; Rooms
            </span>
          </div>
        </div>
      </div>

      {/* Hero Header (matching Rules page) */}
      <div className="bg-gradient-to-r from-emerald-50/70 via-white to-amber-50/70 border-b border-slate-200/70 py-10 sm:py-12 px-4">
        <div className="max-w-3xl mx-auto text-center space-y-3">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-extrabold text-[11px] uppercase tracking-wider">
            <BedDouble className="w-3.5 h-3.5" />
            <span>RPL Season 9 | Accommodation</span>
          </span>
          <h1 className="text-3xl sm:text-5xl font-black text-slate-900 tracking-tight">
            Stay &amp; <span className="text-amber-500">Rooms</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-medium">
            Clear. Simple. Find your room number and roommates (25–27 Dec 2026).
          </p>
        </div>
      </div>

      <main className="max-w-5xl mx-auto px-4 pt-8 space-y-6">
        {/* Summary Stats */}
        <div className="grid grid-cols-3 gap-3 max-w-xl mx-auto">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 text-center shadow-2xs">
            <div className="text-2xl sm:text-3xl font-black text-amber-500 font-mono">{entries.length}</div>
            <div className="text-[11px] font-bold text-slate-600 mt-1">total guests</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4 text-center shadow-2xs">
            <div className="text-2xl sm:text-3xl font-black text-amber-500 font-mono">{assignedCount}</div>
            <div className="text-[11px] font-bold text-slate-600 mt-1">assigned</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4 text-center shadow-2xs">
            <div className="text-2xl sm:text-3xl font-black text-amber-500 font-mono">
              {entries.length - assignedCount}
            </div>
            <div className="text-[11px] font-bold text-slate-600 mt-1">pending</div>
          </div>
        </div>

        {/* Collapsible Check-in Info Banner */}
        <div className="bg-amber-50/70 border border-amber-200 rounded-2xl overflow-hidden">
          <button
            type="button"
            onClick={() => setShowCheckinInfo((v) => !v)}
            className="w-full px-4 py-2.5 flex items-center justify-between text-left cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 text-xs font-extrabold text-amber-900">
              <Info className="w-4 h-4 text-amber-600 shrink-0" />
              Check-in &amp; Accommodation Info (25–27 Dec 2026)
            </span>
            {showCheckinInfo ? (
              <ChevronUp className="w-4 h-4 text-amber-700 shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-amber-700 shrink-0" />
            )}
          </button>
          {showCheckinInfo && (
            <div className="px-4 pb-3 pt-1.5 text-xs text-amber-900/85 border-t border-amber-200/70 space-y-1.5 leading-relaxed">
              <p>
                <span className="font-bold">Dates:</span> Check-in 25th Dec morning • Check-out 27th Dec night
              </p>
              <p>
                <span className="font-bold">Additional Stay:</span> Only allowed if your waitlisted booking is approved by the Research Centre office and you have received communication from them about it. For details, please contact{' '}
                <a href="tel:+917875432613" className="font-bold underline hover:text-amber-950">+91 78754 32613</a>{' '}
                anytime between 10 AM and 5 PM.
              </p>
              <p>
                <span className="font-bold">Pending / Changes:</span> Please contact Miss Jesal Ben Shah —{' '}
                <a href="tel:+919920326469" className="font-bold underline hover:text-amber-950">+91 99203 26469</a>.
              </p>
            </div>
          )}
        </div>

        {/* Controls: Search + Filters + View Toggle */}
        <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-2xs flex flex-col gap-2.5">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by name, room no., or centre..."
                value={searchQuery}
                onChange={(e) => {
                  setExactRoom('');
                  setSearchQuery(e.target.value);
                }}
                className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400 focus:bg-white"
              />
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={genderFilter}
                onChange={(e) => setGenderFilter(e.target.value as 'all' | 'Male' | 'Female')}
                className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-400 cursor-pointer"
              >
                <option value="all">All Genders</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'all' | 'rooms' | 'flats' | 'pending')}
                className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-400 cursor-pointer"
              >
                <option value="all">All Types</option>
                <option value="rooms">Rooms</option>
                <option value="flats">Flats</option>
                <option value="pending">Pending</option>
              </select>

              <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200 ml-auto">
                <button
                  type="button"
                  onClick={() => setViewMode('rooms')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                    viewMode === 'rooms' ? 'bg-amber-500 text-slate-950 shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  By Room
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                    viewMode === 'list' ? 'bg-amber-500 text-slate-950 shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  List
                </button>
              </div>
            </div>
          </div>

          {(exactRoom || searchQuery.trim() || genderFilter !== 'all' || typeFilter !== 'all') && (
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <span className="text-[11px] font-bold text-slate-500">
                Showing {filtered.length} of {entries.length}
              </span>
              <button
                type="button"
                onClick={() => {
                  setExactRoom('');
                  setSearchQuery('');
                  setGenderFilter('all');
                  setTypeFilter('all');
                  if (window.location.search) {
                    window.history.replaceState({}, '', window.location.pathname);
                  }
                }}
                className="text-[11px] font-bold text-amber-700 hover:text-amber-900 underline cursor-pointer"
              >
                Clear filters
              </button>
            </div>
          )}
        </div>

        {/* Content */}
        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-sm font-bold text-slate-400">
            Loading stay allocations...
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-sm text-slate-400">
            No matching stay records found.
          </div>
        ) : viewMode === 'rooms' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {groupedRooms.map(([roomKey, guests]) => (
              <div
                key={roomKey}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs hover:shadow-md transition-shadow"
              >
                <div
                  className={`px-4 py-3 border-b flex items-center justify-between ${
                    roomKey === 'Unassigned'
                      ? 'bg-amber-500 border-amber-500 text-slate-950'
                      : 'bg-slate-900 border-slate-900 text-white'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <BedDouble
                      className={`w-4 h-4 ${
                        roomKey === 'Unassigned' ? 'text-slate-950' : 'text-amber-400'
                      }`}
                    />
                    <span className="font-black text-xs uppercase tracking-wider">
                      {roomKey === 'Unassigned'
                        ? 'Pending Allocation'
                        : /^(flat|prem\s+kutir|seva\s+kutir|kutir|nirvana|staff)\b/i.test(roomKey)
                          ? roomKey
                          : `Room ${roomKey}`}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {roomKey !== 'Unassigned' && (
                      <button
                        type="button"
                        onClick={() => handleCopyRoomLink(roomKey)}
                        title="Copy shareable link for this room"
                        className="p-1 rounded-lg bg-white/10 border border-white/20 text-white/80 hover:text-amber-300 hover:border-amber-300/50 transition-colors cursor-pointer"
                      >
                        {copiedRoom === roomKey ? (
                          <Check className="w-3 h-3 text-emerald-300" />
                        ) : (
                          <Share2 className="w-3 h-3" />
                        )}
                      </button>
                    )}
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${
                        roomKey === 'Unassigned'
                          ? 'bg-slate-950/15 text-slate-950'
                          : 'bg-white/10 border border-white/20 text-white'
                      }`}
                    >
                      <Users className="w-3 h-3" />
                      {guests.length}
                    </span>
                  </div>
                </div>
                <ul className="divide-y divide-slate-100">
                  {guests.map((g) => (
                    <li key={g.id} className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 truncate">{g.name}</div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3 shrink-0 text-slate-400" />
                          <span className="truncate">{g.centre}</span>
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                          g.gender.toLowerCase() === 'female'
                            ? 'bg-pink-50 text-pink-700 border border-pink-200'
                            : 'bg-sky-50 text-sky-700 border border-sky-200'
                        }`}
                      >
                        {g.gender === 'Female' ? 'F' : 'M'}
                      </span>
                    </li>
                  ))}
                </ul>
                {(() => {
                  if (roomKey === 'Unassigned') return null;
                  const shownIds = new Set(guests.map((g) => g.id));
                  const others = (allByRoom.get(roomKey) || []).filter((g) => !shownIds.has(g.id));
                  if (others.length === 0) return null;
                  const isExpanded = Boolean(expandedRooms[roomKey]);
                  return (
                    <div className="border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedRooms((prev) => ({ ...prev, [roomKey]: !prev[roomKey] }))
                        }
                        className="w-full px-4 py-2 bg-slate-50/80 hover:bg-amber-50/70 text-[11px] font-bold text-slate-600 hover:text-amber-800 flex items-center justify-between transition-colors cursor-pointer"
                      >
                        <span>
                          {isExpanded
                            ? 'Hide roommates'
                            : `Show ${others.length} other${others.length > 1 ? 's' : ''} in this room`}
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                        )}
                      </button>
                      {isExpanded && (
                        <ul className="divide-y divide-slate-100 bg-slate-50/40">
                          {others.map((g) => (
                            <li key={g.id} className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-700 truncate">{g.name}</div>
                                <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                                  <MapPin className="w-3 h-3 shrink-0 text-slate-300" />
                                  <span className="truncate">{g.centre}</span>
                                </div>
                              </div>
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                                  g.gender.toLowerCase() === 'female'
                                    ? 'bg-pink-50 text-pink-700 border border-pink-200'
                                    : 'bg-sky-50 text-sky-700 border border-sky-200'
                                }`}
                              >
                                {g.gender === 'Female' ? 'F' : 'M'}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })()}
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
            <div className="overflow-x-auto max-h-[70vh] overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 z-10">
                  <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-500">
                    <th className="py-3 pl-3 pr-1 sm:px-4 w-10 text-center">Sr No.</th>
                    <th className="py-3 px-3 sm:px-4">
                      <button type="button" onClick={() => handleSort('name')} className="inline-flex items-center gap-1 hover:text-slate-900 transition-colors">
                        Guest Name {renderSortIcon('name')}
                      </button>
                    </th>
                    <th className="py-3 px-3 sm:px-4 hidden sm:table-cell">
                      <button type="button" onClick={() => handleSort('centre')} className="inline-flex items-center gap-1 hover:text-slate-900 transition-colors">
                        Centre {renderSortIcon('centre')}
                      </button>
                    </th>
                    <th className="py-3 px-3 sm:px-4 hidden sm:table-cell">
                      <button type="button" onClick={() => handleSort('gender')} className="inline-flex items-center gap-1 hover:text-slate-900 transition-colors">
                        Gender {renderSortIcon('gender')}
                      </button>
                    </th>
                    <th className="py-3 px-3 sm:px-4 hidden sm:table-cell">
                      <button type="button" onClick={() => handleSort('checkin')} className="inline-flex items-center gap-1 hover:text-slate-900 transition-colors">
                        Dates {renderSortIcon('checkin')}
                      </button>
                    </th>
                    <th className="py-3 px-3 sm:px-4 text-right whitespace-nowrap">
                      <button type="button" onClick={() => handleSort('roomNo')} className="inline-flex items-center gap-1 hover:text-slate-900 transition-colors ml-auto">
                        Room No. {renderSortIcon('roomNo')}
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedList.map((e, idx) => {
                    const hasRoom = e.roomNo && e.roomNo.toUpperCase() !== 'NA';
                    return (
                      <tr key={e.id} className="hover:bg-amber-50/30">
                        <td className="py-2.5 sm:py-3 pl-3 pr-1 sm:px-4 text-center font-mono text-[11px] font-semibold text-slate-400 align-top sm:align-middle">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 sm:py-3 px-3 sm:px-4">
                          <div className="font-bold text-slate-900 break-words">{e.name}</div>
                          <div className="sm:hidden text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                            <span>{e.centre}</span>
                            <span>•</span>
                            <span>{e.gender === 'Female' ? 'F' : 'M'}</span>
                            <span>•</span>
                            <span>{formatDate(e.checkin)} – {formatDate(e.checkout)}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-600 hidden sm:table-cell">{e.centre}</td>
                        <td className="py-3 px-4 text-slate-600 hidden sm:table-cell">{e.gender}</td>
                        <td className="py-3 px-4 text-slate-500 whitespace-nowrap hidden sm:table-cell">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-slate-400" />
                            {formatDate(e.checkin)} – {formatDate(e.checkout)}
                          </span>
                        </td>
                        <td className="py-2.5 sm:py-3 px-3 sm:px-4 text-right whitespace-nowrap align-top sm:align-middle">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-lg font-mono font-black text-[11px] border ${
                              hasRoom
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {hasRoom ? formatRoomLabel(e.roomNo) : 'Pending'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
