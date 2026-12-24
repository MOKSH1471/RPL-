import React, { useState } from 'react';
import { normalizeNostalgiaGameName } from '@/lib/exportUtils';
import {
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Clock,
  Eye,
  EyeOff,
  MessageCircle,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  User,
  ShieldCheck,
  Building2,
  Calendar,
  Printer,
  FileText,
  Archive,
  Download,
  Ticket,
  Sliders,
  ArrowUpCircle,
  X,
  Loader2,
  Check,
  Send,
  Tag,
  Plus,
  MessageSquare,
} from 'lucide-react';
import {
  updatePaymentStatus,
  toggleArchiveRegistration,
  promoteFromWaitlist,
  fetchRegistrationSettings,
  updateRegistrationSettings,
  updateRegistrationTags,
  RegistrationSettings,
} from '@/lib/api';
import { getDriveDirectImageUrl, exportMasterRegistrations } from '@/lib/exportUtils';
import { ReceiptPrinterModal } from '@/components/ui/ReceiptPrinterModal';
import { useEscapeKey } from '@/lib/useEscapeKey';
import { normalizeCentreName } from '@/lib/centreUtils';
import { getPlayerTags, getTagBadgeClass, getAllKnownTags } from '@/lib/tagUtils';
import { calculateAge } from '@/lib/dateUtils';


export interface MasterFilterPreset {
  search?: string;
  status?: string;
  sport?: string;
  acc?: string;
  regType?: 'all' | 'player' | 'spectator';
  jersey?: string;
}

interface AdminRegistrationsTabProps {
  registrations: any[];
  loading: boolean;
  initialFilterPreset?: MasterFilterPreset | null;
  onConsumeFilterPreset?: () => void;
  onSelectPlayer: (player: any) => void;
  onRefresh: () => void;
}

interface MultiSelectOption {
  value: string;
  label: string;
}

function MultiSelectDropdown({
  label,
  options,
  selected,
  onChange,
}: {
  label: string;
  options: MultiSelectOption[];
  selected: string[];
  onChange: (next: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  const toggle = (val: string) => {
    if (selected.includes(val)) {
      onChange(selected.filter((v) => v !== val));
    } else {
      onChange([...selected, val]);
    }
  };

  const displayText =
    selected.length === 0
      ? label
      : selected.length === 1
        ? options.find((o) => o.value === selected[0])?.label || selected[0]
        : `${label} (${selected.length})`;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`px-2.5 py-2 border rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-all ${
          selected.length > 0
            ? 'bg-amber-50 border-amber-400 text-amber-950'
            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
        }`}
      >
        <span className="max-w-[130px] truncate">{displayText}</span>
        <span className="text-[10px] text-slate-400">▾</span>
      </button>

      {open && (
        <div className="absolute left-0 sm:right-0 sm:left-auto mt-1.5 w-52 bg-white border border-slate-200 rounded-xl shadow-xl z-40 py-1.5 max-h-64 overflow-y-auto">
          <div className="flex items-center justify-between px-3 py-1 border-b border-slate-100 mb-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">{label}</span>
            {selected.length > 0 && (
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-[10px] font-bold text-amber-600 hover:text-amber-800 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
          {options.map((opt) => {
            const checked = selected.includes(opt.value);
            return (
              <label
                key={opt.value}
                className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-amber-50/60 cursor-pointer select-none"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggle(opt.value)}
                  className="rounded border-slate-300 text-amber-500 focus:ring-amber-400 cursor-pointer"
                />
                <span className={checked ? 'font-bold text-slate-900' : ''}>{opt.label}</span>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function AdminRegistrationsTab({
  registrations,
  loading,
  initialFilterPreset,
  onConsumeFilterPreset,
  onSelectPlayer,
  onRefresh,
}: AdminRegistrationsTabProps) {
  const [searchTerm, setSearchTerm] = useState(initialFilterPreset?.search || '');
  const [debouncedSearch, setDebouncedSearch] = useState(initialFilterPreset?.search || '');
  const [jerseyFilter, setJerseyFilter] = useState<string[]>(
    initialFilterPreset?.jersey && initialFilterPreset.jersey !== 'all' ? [initialFilterPreset.jersey] : []
  );
  const [statusFilter, setStatusFilter] = useState<string[]>(
    initialFilterPreset?.status && initialFilterPreset.status !== 'all' ? [initialFilterPreset.status] : []
  );
  const [sportFilter, setSportFilter] = useState<string[]>(
    initialFilterPreset?.sport && initialFilterPreset.sport !== 'all' ? [initialFilterPreset.sport] : []
  );
  const [accFilter, setAccFilter] = useState<string[]>(
    initialFilterPreset?.acc && initialFilterPreset.acc !== 'all' ? [initialFilterPreset.acc] : []
  );
  const [regTypeFilter, setRegTypeFilter] = useState<string[]>(
    initialFilterPreset?.regType && initialFilterPreset.regType !== 'all' ? [initialFilterPreset.regType] : []
  );
  const [tagFilter, setTagFilter] = useState<string[]>([]);
  const [consentFilter, setConsentFilter] = useState<'all' | 'signed' | 'pending'>('all');
  const [activeTagPopoverId, setActiveTagPopoverId] = useState<string | null>(null);
  const [customTagInput, setCustomTagInput] = useState('');
  const [savingTagId, setSavingTagId] = useState<string | null>(null);
  const [showNotesModal, setShowNotesModal] = useState(false);
  const [notesSearch, setNotesSearch] = useState('');
  useEscapeKey(showNotesModal, () => setShowNotesModal(false));

  React.useEffect(() => {
    if (initialFilterPreset) {
      setSearchTerm(initialFilterPreset.search || '');
      setDebouncedSearch(initialFilterPreset.search || '');
      setStatusFilter(initialFilterPreset.status && initialFilterPreset.status !== 'all' ? [initialFilterPreset.status] : []);
      setSportFilter(initialFilterPreset.sport && initialFilterPreset.sport !== 'all' ? [initialFilterPreset.sport] : []);
      setAccFilter(initialFilterPreset.acc && initialFilterPreset.acc !== 'all' ? [initialFilterPreset.acc] : []);
      setRegTypeFilter(initialFilterPreset.regType && initialFilterPreset.regType !== 'all' ? [initialFilterPreset.regType] : []);
      setJerseyFilter(initialFilterPreset.jersey && initialFilterPreset.jersey !== 'all' ? [initialFilterPreset.jersey] : []);
      setCurrentPage(1);
      onConsumeFilterPreset?.();
    }
  }, [initialFilterPreset]);
  const [currentPage, setCurrentPage] = useState(1);
  const [receiptModalPlayer, setReceiptModalPlayer] = useState<any | null>(null);
  const [showModeModal, setShowModeModal] = useState(false);
  const [regSettings, setRegSettings] = useState<RegistrationSettings>({
    player_registration_mode: 'open',
    waitlist_banner_message: '',
    closed_message: '',
    spectator_registration_mode: 'open',
    spectator_waitlist_banner_message: '',
    spectator_closed_message: '',
    allow_form_edits: true,
    edit_cutoff_at: null,
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [modeToast, setModeToast] = useState<string | null>(null);
  const rowsPerPage = 15;

  const loadRegSettings = async () => {
    try {
      const res = await fetchRegistrationSettings();
      if (res && res.settings) {
        setRegSettings(res.settings);
      }
    } catch (err) {
      console.warn('Failed to load registration settings:', err);
    }
  };

  React.useEffect(() => {
    loadRegSettings();
  }, []);

  useEscapeKey(showModeModal, () => setShowModeModal(false));

  const waitlistCount = React.useMemo(() => {
    return registrations.filter((r) => {
      const gen = r.general_details || {};
      const isArchived = Boolean(r.is_archived || gen.isArchived);
      return !isArchived && String(r.payment_status || '').toLowerCase() === 'waitlist';
    }).length;
  }, [registrations]);

  // Debounce search input by 200ms to maintain smooth 60fps scrolling
  React.useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setCurrentPage(1);
    }, 200);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  // Filter registrations
  const filtered = registrations.filter((r) => {
    const gen = r.general_details || {};
    const sports = gen.selectedSports || [];
    const isArchived = Boolean(r.is_archived || gen.isArchived);

    // Search filter
    if (debouncedSearch) {
      const term = debouncedSearch.toLowerCase();
      const matchName = r.full_name?.toLowerCase().includes(term);
      const matchPhone = r.mobile?.includes(term);
      const matchEmail = r.email?.toLowerCase().includes(term);
      const matchUtr = r.payment_utr?.toLowerCase().includes(term);
      const normalizedCentre = normalizeCentreName(gen.centre, 'Mumbai').toLowerCase();
      const matchCentre = gen.centre?.toLowerCase().includes(term) || normalizedCentre.includes(term);
      const matchJerseyName = gen.customJerseyName?.toLowerCase().includes(term);
      const nostalgiaRaw = gen.nostalgiaSport || gen.nostalgia_sport || r.sport_answers?.['90s-nostalgia']?.sport;
      const nostalgiaItems = Array.isArray(nostalgiaRaw)
        ? nostalgiaRaw.map((s: any) => String(s).trim()).filter(Boolean)
        : nostalgiaRaw && nostalgiaRaw !== 'None'
          ? String(nostalgiaRaw).split(',').map((s) => s.trim()).filter(Boolean)
          : [];
      const nostalgiaNormalized = nostalgiaItems.map(normalizeNostalgiaGameName);
      const matchNostalgia =
        nostalgiaItems.join(', ').toLowerCase().includes(term) ||
        nostalgiaNormalized.join(', ').toLowerCase().includes(term);
      const matchTag = getPlayerTags(r).some((t) => t.toLowerCase().includes(term));
      if (!matchName && !matchPhone && !matchEmail && !matchUtr && !matchCentre && !matchJerseyName && !matchNostalgia && !matchTag) {
        return false;
      }
    }

    // Status / Archive filter
    if (statusFilter.length === 0) {
      if (isArchived) return false; // Exclude archived from active roster views by default
    } else {
      const wantsArchived = statusFilter.includes('archived');
      const otherStatuses = statusFilter.filter((s) => s !== 'archived');
      const pStatus = (r.payment_status || 'pending').toLowerCase();
      const matchesArchived = wantsArchived && isArchived;
      const matchesActive = !isArchived && otherStatuses.includes(pStatus);
      if (!matchesArchived && !matchesActive) return false;
    }

    // Sport filter
    if (sportFilter.length > 0) {
      const matchesAnySport = sportFilter.some((sf) => {
        if (sf === '90s-nostalgia') {
          return (
            (Array.isArray(sports) && sports.includes('90s-nostalgia')) ||
            Boolean(gen.nostalgiaSport && gen.nostalgiaSport !== 'None') ||
            Boolean(gen.nostalgia_sport && gen.nostalgia_sport !== 'None') ||
            Boolean(r.sport_answers?.['90s-nostalgia'])
          );
        }
        return Array.isArray(sports) && sports.includes(sf);
      });
      if (!matchesAnySport) return false;
    }

    // Participant Type filter (Player vs Spectator)
    const isSpectator = gen.registrationType === 'spectator' || (Array.isArray(sports) && sports.includes('spectator')) || r.sport_id === 'spectator';
    if (regTypeFilter.length > 0) {
      const matchesType = regTypeFilter.includes(isSpectator ? 'spectator' : 'player');
      if (!matchesType) return false;
    }

    // Accommodation filter
    if (accFilter.length > 0) {
      const acc = gen.accommodationRequired || 'No';
      if (!accFilter.includes(acc)) return false;
    }

    // Jersey Size filter
    if (jerseyFilter.length > 0) {
      const spectatorHasTshirt = gen.spectatorTshirt === 'Yes' || gen.extraTshirt === 'Yes';
      if (isSpectator && !spectatorHasTshirt) return false;
      let rawSize = (gen.tshirtSize || '').trim().toUpperCase();
      if (rawSize === 'XXL') rawSize = '2XL';
      if (rawSize === 'XXXL') rawSize = '3XL';
      if (!jerseyFilter.some((jf) => rawSize === jf || rawSize.startsWith(jf))) return false;
    }

    // Admin Tag filter
    if (tagFilter.length > 0) {
      const playerTags = getPlayerTags(r);
      const matchesTag = tagFilter.some((tf) => {
        if (tf === 'untagged') return playerTags.length === 0;
        return playerTags.some((t) => t.toLowerCase() === tf.toLowerCase());
      });
      if (!matchesTag) return false;
    }

    // Consent filter (players only — exclude spectators)
    if (consentFilter !== 'all') {
      const isSpectator = Boolean(r.general_details?.isSpectator || r.general_details?.participantType === 'spectator' || r.general_details?.registrationType === 'spectator');
      if (isSpectator) return false;
      const signed = Boolean(r.general_details?.consentAccepted);
      if (consentFilter === 'signed' && !signed) return false;
      if (consentFilter === 'pending' && signed) return false;
    }

    return true;
  });

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
  const paginatedRows = filtered.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);

  const handleQuickApprove = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await updatePaymentStatus(id, 'approved');
      onRefresh();
    } catch (err: any) {
      alert('Failed to approve: ' + err.message);
    }
  };

  const handleQuickReject = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await updatePaymentStatus(id, 'rejected');
      onRefresh();
    } catch (err: any) {
      alert('Failed to reject: ' + err.message);
    }
  };

  const handlePromotePlayer = async (player: any, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm(`Promote "${player.full_name}" from Waitlist?\n\n• Status will change to Pending\n• Razorpay payment will unlock for them\n• You can then send them their payment link on WhatsApp.`)) {
      return;
    }
    try {
      await promoteFromWaitlist(player.id);
      setModeToast(`${player.full_name} promoted! Click the amber Send Link icon to WhatsApp them.`);
      setTimeout(() => setModeToast(null), 5000);
      onRefresh();
    } catch (err: any) {
      alert('Failed to promote player: ' + err.message);
    }
  };

  const handleSaveRegSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await updateRegistrationSettings(regSettings);
      if (res && res.settings) {
        setRegSettings(res.settings);
      }
      setShowModeModal(false);
      const editsAllowedNow =
        res?.settings?.effective_allow_form_edits ??
        (regSettings.allow_form_edits !== false &&
          (!regSettings.edit_cutoff_at || Date.now() < Date.parse(regSettings.edit_cutoff_at)));
      setModeToast(
        `Saved! Players: ${regSettings.player_registration_mode.toUpperCase()} | Spectators: ${regSettings.spectator_registration_mode.toUpperCase()} | Form Edits: ${editsAllowedNow ? 'ALLOWED' : 'LOCKED'}`
      );
      setTimeout(() => setModeToast(null), 4000);
    } catch (err: any) {
      alert(err.message || 'Failed to update registration mode');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleToggleArchive = async (player: any, e: React.MouseEvent) => {
    e.stopPropagation();
    const isCurrentlyArchived = Boolean(player.is_archived || player.general_details?.isArchived);

    const confirmMsg = isCurrentlyArchived
      ? `Restore "${player.full_name}" to active status?\n\n• Player will return to active tournament roster\n• Accommodation reservation will be re-processed.`
      : `Archive registration for "${player.full_name}"?\n\n• Player record and payment details will be safely preserved\n• Room bookings and jersey allocations will be released.`;

    if (!window.confirm(confirmMsg)) return;

    try {
      await toggleArchiveRegistration(player.id, !isCurrentlyArchived);
      onRefresh();
    } catch (err: any) {
      alert('Failed to update archive status: ' + err.message);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300 relative">

      {modeToast && (
        <div className="fixed top-5 right-5 z-50 px-4 py-3 rounded-2xl bg-slate-900 text-white shadow-2xl border border-slate-700/60 flex items-center gap-2.5 text-xs font-bold animate-in fade-in slide-in-from-top-3 duration-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{modeToast}</span>
        </div>
      )}

      {/* Registration Mode & Waitlist Control Header */}
      <div className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-black uppercase tracking-wider text-slate-500">
            Live Status:
          </span>
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider border ${
              regSettings.player_registration_mode === 'waitlist'
                ? 'bg-orange-100 text-orange-900 border-orange-300'
                : regSettings.player_registration_mode === 'closed'
                ? 'bg-rose-100 text-rose-800 border-rose-300'
                : 'bg-emerald-100 text-emerald-800 border-emerald-300'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                regSettings.player_registration_mode === 'waitlist'
                  ? 'bg-orange-500'
                  : regSettings.player_registration_mode === 'closed'
                  ? 'bg-rose-500'
                  : 'bg-emerald-500'
              }`}
            />
            🏃 Players:{' '}
            {regSettings.player_registration_mode === 'waitlist'
              ? 'Waitlist'
              : regSettings.player_registration_mode === 'closed'
              ? 'Closed'
              : 'Open'}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider border ${
              regSettings.spectator_registration_mode === 'waitlist'
                ? 'bg-orange-100 text-orange-900 border-orange-300'
                : regSettings.spectator_registration_mode === 'closed'
                ? 'bg-rose-100 text-rose-800 border-rose-300'
                : 'bg-emerald-100 text-emerald-800 border-emerald-300'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                regSettings.spectator_registration_mode === 'waitlist'
                  ? 'bg-orange-500'
                  : regSettings.spectator_registration_mode === 'closed'
                  ? 'bg-rose-500'
                  : 'bg-emerald-500'
              }`}
            />
            🎟️ Spectators:{' '}
            {regSettings.spectator_registration_mode === 'waitlist'
              ? 'Waitlist'
              : regSettings.spectator_registration_mode === 'closed'
              ? 'Closed'
              : 'Open'}
          </span>
          {(() => {
            const cutoffMs = regSettings.edit_cutoff_at ? Date.parse(regSettings.edit_cutoff_at) : NaN;
            const editsLocked =
              regSettings.allow_form_edits === false || (!Number.isNaN(cutoffMs) && Date.now() >= cutoffMs);
            return (
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider border ${
                  editsLocked
                    ? 'bg-rose-100 text-rose-800 border-rose-300'
                    : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${editsLocked ? 'bg-rose-500' : 'bg-emerald-500'}`} />
                {editsLocked ? '🔒 Form Edits: Locked' : '✏️ Form Edits: Allowed'}
              </span>
            );
          })()}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setStatusFilter(statusFilter.length === 1 && statusFilter[0] === 'waitlist' ? [] : ['waitlist']);
              setCurrentPage(1);
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer border ${
              statusFilter.includes('waitlist')
                ? 'bg-orange-600 text-white border-orange-600 shadow-xs'
                : 'bg-orange-50 text-orange-900 border-orange-200 hover:bg-orange-100'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Waitlist ({waitlistCount})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              loadRegSettings();
              setShowModeModal(true);
            }}
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-95"
          >
            <Sliders className="w-3.5 h-3.5 text-amber-400" />
            <span>Registration Mode</span>
          </button>
        </div>
      </div>

      {/* Search & Multi-Filter Controls */}
      <div className="p-5 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">

          {/* Search Input */}
          <div className="relative w-full lg:w-44 xl:w-52 shrink-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by name, phone, email, UTR, centre..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400 focus:bg-white transition-all shadow-inner"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            )}
          </div>

          {/* Filter Dropdowns */}
          <div className="flex flex-wrap lg:flex-nowrap items-center gap-1.5 w-full lg:w-auto">
            <MultiSelectDropdown
              label="All Participants"
              selected={regTypeFilter}
              onChange={(next) => {
                setRegTypeFilter(next);
                setCurrentPage(1);
              }}
              options={[
                { value: 'player', label: '🏃 Players Only' },
                { value: 'spectator', label: '🎟️ Spectators Only' },
              ]}
            />

            <MultiSelectDropdown
              label="All Payments"
              selected={statusFilter}
              onChange={(next) => {
                setStatusFilter(next);
                setCurrentPage(1);
              }}
              options={[
                { value: 'pending', label: 'Pending Review' },
                { value: 'waitlist', label: '⏳ Waitlist' },
                { value: 'approved', label: 'Approved / Verified' },
                { value: 'rejected', label: 'Rejected' },
                { value: 'archived', label: '📦 Archived Records' },
              ]}
            />

            <MultiSelectDropdown
              label="All Sports"
              selected={sportFilter}
              onChange={(next) => {
                setSportFilter(next);
                setCurrentPage(1);
              }}
              options={[
                { value: 'cricket', label: 'Underarm Turf Cricket' },
                { value: 'football', label: 'Turf Football' },
                { value: 'table-tennis', label: 'Table Tennis' },
                { value: 'carrom', label: 'Carrom League' },
                { value: 'womens-sports', label: "Women's League" },
                { value: 'kaccha-pakka', label: 'Kaccha Pakka Cricket League' },
                { value: 'spectator', label: 'Spectator Pass' },
                { value: '90s-nostalgia', label: "90's Nostalgia Games" },
              ]}
            />

            <MultiSelectDropdown
              label="All Stays"
              selected={accFilter}
              onChange={(next) => {
                setAccFilter(next);
                setCurrentPage(1);
              }}
              options={[
                { value: 'Yes', label: 'Stay Needed (Ashram)' },
                { value: 'No', label: 'Self-Arranged' },
              ]}
            />

            <MultiSelectDropdown
              label="All Jerseys"
              selected={jerseyFilter}
              onChange={(next) => {
                setJerseyFilter(next);
                setCurrentPage(1);
              }}
              options={['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'].map((sz) => ({
                value: sz,
                label: `Size: ${sz}`,
              }))}
            />

            <MultiSelectDropdown
              label="All Tags"
              selected={tagFilter}
              onChange={(next) => {
                setTagFilter(next);
                setCurrentPage(1);
              }}
              options={[
                { value: 'untagged', label: 'Untagged' },
                ...getAllKnownTags(registrations).map((tag) => ({
                  value: tag,
                  label: `Tag: ${tag}`,
                })),
              ]}
            />
            <select
              value={consentFilter}
              onChange={(e) => {
                setConsentFilter(e.target.value as 'all' | 'signed' | 'pending');
                setCurrentPage(1);
              }}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:border-amber-400 cursor-pointer"
            >
              <option value="all">Consent: All</option>
              <option value="signed">Consent: Signed</option>
              <option value="pending">Consent: Pending</option>
            </select>
          </div>

        </div>

        {/* Counter Badge & Quick Export */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              Showing <strong className="text-slate-900 font-bold">{filtered.length}</strong> matching participants
            </span>
            {(() => {
              const activePlayers = registrations.filter((r) => {
                if (r.is_archived) return false;
                const rt = String(r.general_details?.registrationType || '').toLowerCase();
                if (rt === 'spectator') return false;
                const sports = Array.isArray(r.general_details?.selectedSports)
                  ? r.general_details.selectedSports.map((s: any) => String(s).toLowerCase())
                  : [];
                if (sports.length > 0 && sports.every((s: string) => s === 'spectator')) return false;
                return true;
              });
              const signedCount = activePlayers.filter((r) => Boolean(r.general_details?.consentAccepted)).length;
              const pendingCount = activePlayers.length - signedCount;
              return (
                <span className="px-2 py-0.5 rounded-lg bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-600">
                  Consent (Players): <strong className="text-emerald-700">{signedCount} signed</strong> · <strong className="text-amber-700">{pendingCount} pending</strong>
                </span>
              );
            })()}
            {(searchTerm || statusFilter.length > 0 || sportFilter.length > 0 || accFilter.length > 0 || regTypeFilter.length > 0 || jerseyFilter.length > 0 || tagFilter.length > 0 || consentFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setStatusFilter([]);
                  setSportFilter([]);
                  setAccFilter([]);
                  setRegTypeFilter([]);
                  setJerseyFilter([]);
                  setTagFilter([]);
                  setConsentFilter('all');
                }}
                className="text-amber-600 font-bold hover:underline cursor-pointer"
              >
                Clear all filters
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setNotesSearch('');
                setShowNotesModal(true);
              }}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold transition-all shadow-xs cursor-pointer"
              title="View all notes written by registrants"
            >
              <MessageSquare className="w-3.5 h-3.5 text-amber-600" />
              <span>
                Notes ({registrations.filter((r) => {
                  const gen = r.general_details || {};
                  const isArch = Boolean(r.is_archived || gen.isArchived);
                  const note = String(gen.comments || gen.additionalNotes || gen.additional_notes || '').trim();
                  return !isArch && note.length > 0;
                }).length})
              </span>
            </button>

            <button
              type="button"
              onClick={() => exportMasterRegistrations(filtered)}
              disabled={filtered.length === 0}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 text-xs font-bold transition-all shadow-xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              title="Download visible filtered registrations as CSV"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Quick Export CSV ({filtered.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* Registrations Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-black uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4">Player / ID</th>
                <th className="py-3.5 px-4">Contact</th>
                <th className="py-3.5 px-4">Centre & Info</th>
                <th className="py-3.5 px-4">Age</th>
                <th className="py-3.5 px-4">Selected Sports</th>
                <th className="py-3.5 px-4">Jersey Size</th>
                <th className="py-3.5 px-4">Payment & UTR</th>
                <th className="py-3.5 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center py-16 text-slate-400 font-bold">
                    Loading registrations...
                  </td>
                </tr>
              ) : paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-16 text-slate-400">
                    No registrations match your search criteria.
                  </td>
                </tr>
              ) : (
                paginatedRows.map((player) => {
                  const gen = player.general_details || {};
                  const sports = gen.selectedSports || [];
                  const cleanPhone = (player.mobile || '').replace(/\D/g, '');
                  const waPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
                  const waUrl = `https://wa.me/${waPhone}`;

                  const rawReceipts = player.payment_receipt_url || gen.payment_receipt_url || gen.payment_receipt || '';
                  const receiptList: string[] = Array.isArray(gen.paymentReceipts) && gen.paymentReceipts.length > 0
                    ? gen.paymentReceipts
                    : String(rawReceipts).split(',').map((s) => s.trim()).filter(Boolean);

                  const rawUtrs = player.payment_utr || gen.payment_utr || '';
                  const utrList: string[] = Array.isArray(gen.paymentUtrs) && gen.paymentUtrs.length > 0
                    ? gen.paymentUtrs
                    : String(rawUtrs).split(',').map((s) => s.trim()).filter(Boolean);

                  const isArchived = Boolean(player.is_archived || gen.isArchived);
                  const isSpectator = gen.registrationType === 'spectator' || (Array.isArray(sports) && sports.includes('spectator')) || player.sport_id === 'spectator';

                  return (
                    <tr
                      key={player.id}
                      onClick={() => onSelectPlayer(player)}
                      className={`${isArchived
                        ? 'bg-purple-50/30 opacity-75 hover:opacity-100 hover:bg-purple-50/50'
                        : 'hover:bg-amber-50/40'
                        } transition-colors cursor-pointer group`}
                    >

                      {/* 1. Player Info & Photo */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center space-x-3">
                          {player.player_photo_url ? (
                            <img
                              src={getDriveDirectImageUrl(player.player_photo_url)}
                              alt={player.full_name}
                              referrerPolicy="no-referrer"
                              className="w-10 h-10 rounded-xl object-cover border border-slate-200 shrink-0 bg-slate-100"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                            />
                          ) : isSpectator ? (
                            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200 flex items-center justify-center font-bold shrink-0" title="90’s Nostalgia Pass (Photo Not Required)">
                              <Ticket className="w-5 h-5" />
                            </div>
                          ) : (
                            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center font-bold shrink-0">
                              <User className="w-5 h-5" />
                            </div>
                          )}
                          <div>
                            <span className="font-extrabold text-slate-900 flex items-center gap-1.5 group-hover:text-amber-600 transition-colors">
                              {player.full_name}
                              {isSpectator && (
                                <span className="px-1.5 py-0.2 rounded text-[9px] font-extrabold uppercase bg-indigo-100 text-indigo-800 border border-indigo-300">
                                  Spectator
                                </span>
                              )}
                              {isArchived && (
                                <span className="px-1.5 py-0.2 rounded text-[9px] font-extrabold uppercase bg-purple-100 text-purple-800 border border-purple-300">
                                  Archived
                                </span>
                              )}
                              {gen.cardNo && (
                                <span className="text-[10px] font-mono px-1 py-0.2 rounded bg-slate-100 text-slate-700">
                                  #{gen.cardNo}
                                </span>
                              )}
                              {(gen.comments || gen.additionalNotes || gen.additional_notes) && (
                                <span
                                  title={`Comment: ${gen.comments || gen.additionalNotes || gen.additional_notes}`}
                                  className="px-1.5 py-0.2 rounded text-[9px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300 inline-flex items-center gap-0.5"
                                >
                                  💬 Note
                                </span>
                              )}
                            </span>

                            <span className="text-[10px] text-slate-400 font-mono">
                              {player.id.slice(0, 8)}...
                            </span>

                            {/* Admin Tags & 1-Click Inline Tag Popover */}
                            <div
                              className="relative flex flex-wrap items-center gap-1 mt-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {getPlayerTags(player).map((tag) => (
                                <span
                                  key={tag}
                                  className={`px-1.5 py-0.2 rounded text-[9px] font-extrabold border ${getTagBadgeClass(tag)}`}
                                >
                                  {tag}
                                </span>
                              ))}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setCustomTagInput('');
                                  setActiveTagPopoverId(activeTagPopoverId === player.id ? null : player.id);
                                }}
                                title="Add or edit admin tags"
                                className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-slate-100 hover:bg-amber-100 text-slate-600 hover:text-amber-900 border border-slate-200 inline-flex items-center gap-0.5 cursor-pointer transition-colors"
                              >
                                <Tag className="w-2.5 h-2.5" />
                                <span>Tag</span>
                              </button>

                              {activeTagPopoverId === player.id && (
                                <div
                                  className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
                                  onClick={() => setActiveTagPopoverId(null)}
                                >
                                  <div
                                    className="w-full max-w-xs bg-white rounded-2xl border border-slate-200 shadow-2xl p-4 space-y-3"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                  <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                                      Manage Tags
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => setActiveTagPopoverId(null)}
                                      className="text-slate-400 hover:text-slate-700 cursor-pointer"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>

                                  <div className="flex flex-wrap gap-1.5">
                                    {getAllKnownTags(registrations).map((tag) => {
                                      const currentTags = getPlayerTags(player);
                                      const active = currentTags.some((t) => t.toLowerCase() === tag.toLowerCase());
                                      return (
                                        <button
                                          key={tag}
                                          type="button"
                                          disabled={savingTagId === player.id}
                                          onClick={async () => {
                                            const nextTags = active
                                              ? currentTags.filter((t) => t.toLowerCase() !== tag.toLowerCase())
                                              : [...currentTags, tag];
                                            try {
                                              setSavingTagId(player.id);
                                              await updateRegistrationTags(player.id, nextTags);
                                              onRefresh();
                                            } catch (err: any) {
                                              alert(err.message || 'Failed to update tags');
                                            } finally {
                                              setSavingTagId(null);
                                            }
                                          }}
                                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border transition-all cursor-pointer disabled:opacity-50 ${
                                            active
                                              ? `${getTagBadgeClass(tag)} ring-1 ring-amber-400`
                                              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                          }`}
                                        >
                                          {active ? '✓ ' : '+ '}
                                          {tag}
                                        </button>
                                      );
                                    })}
                                  </div>

                                  <form
                                    className="flex items-center gap-1.5 pt-1 border-t border-slate-100"
                                    onSubmit={async (e) => {
                                      e.preventDefault();
                                      const clean = customTagInput.trim();
                                      if (!clean) return;
                                      const currentTags = getPlayerTags(player);
                                      if (currentTags.some((t) => t.toLowerCase() === clean.toLowerCase())) {
                                        setCustomTagInput('');
                                        return;
                                      }
                                      try {
                                        setSavingTagId(player.id);
                                        await updateRegistrationTags(player.id, [...currentTags, clean]);
                                        setCustomTagInput('');
                                        onRefresh();
                                      } catch (err: any) {
                                        alert(err.message || 'Failed to add tag');
                                      } finally {
                                        setSavingTagId(null);
                                      }
                                    }}
                                  >
                                    <input
                                      type="text"
                                      placeholder="Custom tag..."
                                      value={customTagInput}
                                      onChange={(e) => setCustomTagInput(e.target.value)}
                                      className="flex-1 min-w-0 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-400"
                                    />
                                    <button
                                      type="submit"
                                      disabled={savingTagId === player.id || !customTagInput.trim()}
                                      className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-bold inline-flex items-center gap-0.5 cursor-pointer disabled:opacity-40"
                                    >
                                      <Plus className="w-3 h-3" />
                                      <span>Add</span>
                                    </button>
                                  </form>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* 2. Contact */}
                      <td className="py-3.5 px-4 font-mono">
                        <span className="font-bold text-slate-800 block">{player.mobile}</span>
                        <span className="text-[11px] text-slate-400 font-sans truncate block max-w-[140px]">
                          {player.email}
                        </span>
                      </td>

                      {/* 3. Centre & Gender */}
                      <td className="py-3.5 px-4">
                        <span className="font-bold text-slate-800 block">{normalizeCentreName(gen.centre, 'Mumbai')}</span>
                        <span className="text-[11px] text-slate-400">{gen.gender || 'Male'}</span>
                      </td>

                      {/* 3b. Age */}
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-700 whitespace-nowrap">
                        {calculateAge(gen.dateOfBirth) ?? '-'}
                      </td>

                      {/* 4. Selected Sports */}
                      <td className="py-3.5 px-4">
                        {isSpectator ? (
                          <div className="flex flex-col gap-1 max-w-[160px]">
                            <span className="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-900 border border-indigo-200 font-black text-[10px] uppercase tracking-wider inline-flex items-center gap-1">
                              <Ticket className="w-3 h-3 text-indigo-600" />
                              <span>90’s Nostalgia Pass</span>
                            </span>
                            {(() => {
                              const specDates = Array.isArray(gen.spectatorDates) && gen.spectatorDates.length > 0
                                ? gen.spectatorDates
                                : Array.isArray(gen.spectatorDays) && gen.spectatorDays.length > 0
                                  ? gen.spectatorDays
                                  : [];
                              const dayCount = specDates.length > 0 ? specDates.length : 1;
                              const isAll3Days = gen.spectatorOption === 'with-stay' || gen.accommodationRequired === 'Yes' || dayCount >= 3;
                              return (
                                <>
                                  <span className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200 font-bold text-[10px]">
                                    {gen.spectatorOption === 'with-stay' || gen.accommodationRequired === 'Yes'
                                      ? '🏨 Stay (₹3,000)'
                                      : gen.spectatorOption === 'single-day'
                                        ? '☀️ Day Pass (₹1,100)'
                                        : `☀️ Day Pass (${dayCount > 1 ? `${dayCount} Days • ` : ''}₹${dayCount * 720})`}
                                  </span>
                                  {isAll3Days && (gen.nostalgiaSport || gen.nostalgia_sport) && (
                                    <span
                                      className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300 font-bold text-[10px] flex items-center space-x-1"
                                      title={`90’s Nostalgia Pass: ${Array.isArray(gen.nostalgiaSport || gen.nostalgia_sport) ? (gen.nostalgiaSport || gen.nostalgia_sport).join(', ') : (gen.nostalgiaSport || gen.nostalgia_sport)}`}
                                    >
                                      <span>🕹️</span>
                                      <span className="truncate max-w-[90px]">{Array.isArray(gen.nostalgiaSport || gen.nostalgia_sport) ? (gen.nostalgiaSport || gen.nostalgia_sport).join(', ') : (gen.nostalgiaSport || gen.nostalgia_sport)}</span>
                                    </span>
                                  )}
                                </>
                              );
                            })()}
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-1 max-w-[160px]">
                            {sports.map((s: string) => (
                              <span
                                key={s}
                                className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-black text-[10px] uppercase tracking-wider"
                              >
                                {s}
                              </span>
                            ))}
                            {(gen.nostalgiaSport || gen.nostalgia_sport) && (
                              <span
                                className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300 font-bold text-[10px] flex items-center space-x-1"
                                title={`90s Nostalgia: ${Array.isArray(gen.nostalgiaSport || gen.nostalgia_sport) ? (gen.nostalgiaSport || gen.nostalgia_sport).join(', ') : (gen.nostalgiaSport || gen.nostalgia_sport)}`}
                              >
                                <span>🕹️</span>
                                <span className="truncate max-w-[90px]">{Array.isArray(gen.nostalgiaSport || gen.nostalgia_sport) ? (gen.nostalgiaSport || gen.nostalgia_sport).join(', ') : (gen.nostalgiaSport || gen.nostalgia_sport)}</span>
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      {/* 5. Jersey Specs */}
                      <td className="py-3.5 px-4">
                        {isSpectator ? (
                          gen.spectatorTshirt === 'Yes' || gen.extraTshirt === 'Yes' ? (
                            <div className="flex items-center space-x-1.5 flex-wrap gap-1">
                              <span className="font-mono font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded text-[11px]">
                                {gen.tshirtSize || 'L'}
                              </span>
                              <span className="font-black text-[9px] bg-indigo-100 text-indigo-900 border border-indigo-300 px-1.5 py-0.5 rounded-full">
                                +₹500 T-Shirt
                              </span>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400 font-medium italic">No T-Shirt</span>
                          )
                        ) : (
                          <div className="flex items-center space-x-1.5 flex-wrap gap-1">
                            <span className="font-mono font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded text-[11px]">
                              {gen.tshirtSize || 'L'}
                            </span>
                            {(gen.extraTshirt === 'Yes' || gen.extra_tshirt === 'Yes') && (
                              <span className="font-black text-[9px] bg-orange-100 text-orange-900 border border-orange-300 px-1.5 py-0.5 rounded-full">
                                +1 Extra
                              </span>
                            )}
                            {gen.customJerseyName && (
                              <span className="text-slate-800 font-bold truncate max-w-[100px]">
                                {gen.customJerseyName}
                              </span>
                            )}
                            {gen.preferredJerseyNumber && (
                              <span className="text-slate-400 font-mono">#{gen.preferredJerseyNumber}</span>
                            )}
                          </div>
                        )}
                      </td>

                      {/* 6. Payment Status & Proof */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <div className="flex items-center space-x-1.5">
                            {isArchived ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-purple-100 text-purple-800 border border-purple-300">
                                Archived
                              </span>
                            ) : (
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${player.payment_status === 'approved'
                                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                  : player.payment_status === 'rejected'
                                    ? 'bg-rose-100 text-rose-800 border border-rose-300'
                                    : player.payment_status === 'waitlist'
                                      ? 'bg-orange-100 text-orange-900 border border-orange-300'
                                      : 'bg-amber-100 text-amber-800 border border-amber-300'
                                  }`}
                              >
                                {player.payment_status || 'pending'}
                              </span>
                            )}
                            {(() => {
                              const regSports = Array.isArray(gen.selectedSports) ? gen.selectedSports : [];
                              const isRegSpectator = gen.registrationType === 'spectator' || regSports.includes('spectator');
                              const hasRegCricket = regSports.some((s: string) => s === 'cricket' || s === 'womens-sports' || s === 'kaccha-pakka');
        const isRegFootballMulti = !isRegSpectator && regSports.includes('football') && hasRegCricket;
                              const hasRegTshirt = gen.extraTshirt === 'Yes' || gen.spectatorTshirt === 'Yes';
                              const isReturningFamily = gen.existingRplFamily === 'Yes';
                              const playerBaseFee = isReturningFamily ? 3600 : 3900;
                              const fallbackFee = isRegSpectator
                                ? ((gen.spectatorOption === 'with-stay' || gen.accommodationRequired === 'Yes') ? 3000 : gen.spectatorOption === 'single-day' ? 1100 : ((gen.spectatorDates?.length || 1) * 720)) + (hasRegTshirt ? 500 : 0)
                                : (playerBaseFee + (isRegFootballMulti ? 500 : 0) + (hasRegTshirt ? 500 : 0));
                              return (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-amber-50 text-amber-900 font-mono font-bold text-[10px] border border-amber-200">
                                  ₹{(gen.totalAmount || fallbackFee).toLocaleString('en-IN')}
                                </span>
                              );
                            })()}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            {utrList.map((utr, uIdx) => {
                              const isRzp = String(utr).startsWith('pay_');
                              return (
                                <span
                                  key={uIdx}
                                  className={`font-mono text-[10px] px-1.5 py-0.5 rounded border inline-flex items-center space-x-1 ${isRzp
                                    ? 'bg-blue-50 text-blue-800 border-blue-200 font-bold'
                                    : 'bg-slate-100 text-slate-700 border-slate-200'
                                    }`}
                                  title={utr}
                                >
                                  {isRzp && <span className="text-amber-500">⚡</span>}
                                  <span>{isRzp ? 'Razorpay: ' : 'UTR: '}{utr.length > 14 ? `${utr.slice(0, 14)}...` : utr}</span>
                                </span>
                              );
                            })}
                            {receiptList.map((url, rIdx) => (
                              <a
                                key={rIdx}
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center space-x-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 hover:bg-emerald-100 transition-colors"
                                title={`Open Payment Receipt #${rIdx + 1} in Google Drive`}
                              >
                                <span>🧾 {receiptList.length > 1 ? `Receipt ${rIdx + 1}` : 'Receipt'}</span>
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            ))}
                          </div>

                        </div>
                      </td>

                      {/* 7. Quick Actions */}
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center space-x-1">

                          {/* WhatsApp Button */}
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 transition-colors"
                            title="Chat on WhatsApp"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </a>

                          {/* Promote from Waitlist Button */}
                          {!isArchived && player.payment_status === 'waitlist' && (
                            <button
                              type="button"
                              onClick={(e) => handlePromotePlayer(player, e)}
                              className="p-1.5 rounded-lg text-orange-600 hover:bg-orange-50 transition-colors"
                              title="Promote from Waitlist (Unlock Payment)"
                            >
                              <ArrowUpCircle className="w-4 h-4" />
                            </button>
                          )}

                          {/* Send WhatsApp Payment Link (for Pending / Promoted players) */}
                          {!isArchived && (!player.payment_status || player.payment_status === 'pending') && (
                            <a
                              href={`https://wa.me/${waPhone}?text=${encodeURIComponent(
                                `Jai Sadgurudev Vandan! 🙏\n\nHi ${player.full_name}, your slot for RPL Season 9 is open! Please click the link below to complete your payment and confirm your pass:\nhttps://www.rpl.events/#/register?mobile=${String(player.mobile || '').replace(/\D/g, '').slice(-10)}`
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 transition-colors"
                              title="Send Payment Link via WhatsApp"
                            >
                              <Send className="w-4 h-4" />
                            </a>
                          )}

                          {/* Quick Approve / Reject (Only for active players) */}
                          {!isArchived && player.payment_status !== 'approved' && (
                            <button
                              type="button"
                              onClick={(e) => handleQuickApprove(player.id, e)}
                              className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 transition-colors"
                              title="Approve Payment"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                          )}

                          {!isArchived && player.payment_status !== 'rejected' && (
                            <button
                              type="button"
                              onClick={(e) => handleQuickReject(player.id, e)}
                              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors"
                              title="Reject Payment"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          )}

                          {/* Print Receipt Button */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setReceiptModalPlayer(player);
                            }}
                            className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 transition-colors"
                            title="Print RPL Receipt"
                          >
                            <Printer className="w-4 h-4" />
                          </button>

                          {/* Print / Download Signed Consent Form (Annexure B) */}
                          {Boolean(player.general_details?.consentAccepted) && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                const gen: any = player.general_details || {};
                                const cd: any = gen.consentDetails || {};
                                const name = String(player.full_name || '').trim();
                                const age = cd.age || gen.age || '____';
                                const addr = cd.residingAt || gen.address || '________________';
                                const team = cd.teamName || gen.teamName || '________________';
                                const ec = cd.emergencyContact || '________________';
                                const dt = gen.consentAcceptedAt
                                  ? new Date(gen.consentAcceptedAt).toLocaleDateString('en-IN')
                                  : new Date().toLocaleDateString('en-IN');
                                const gName = cd.guardianName || '';
                                const gMob = cd.guardianMobile || '';
                                const esc = (s: any) =>
                                  String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
                                const win = window.open('', '_blank', 'width=820,height=900');
                                if (!win) return;
                                win.document.write(`<!doctype html><html><head><title>Consent Form - ${esc(name)}</title>
<style>
  body { font-family: Arial, sans-serif; color: #111; max-width: 720px; margin: 32px auto; padding: 0 24px; line-height: 1.55; font-size: 13px; }
  h1 { text-align: center; font-size: 15px; margin: 0 0 4px; letter-spacing: 0.04em; }
  h2 { text-align: center; font-size: 15px; margin: 0 0 6px; }
  .sub { text-align: center; font-style: italic; font-size: 12px; color: #444; margin: 0 0 18px; }
  ol { padding-left: 20px; }
  li { margin-bottom: 8px; }
  .meta { margin-top: 20px; padding-top: 12px; border-top: 1px solid #ddd; }
  .guardian { margin-top: 18px; padding-top: 12px; border-top: 1px solid #ddd; }
  .accepted { margin-top: 18px; padding: 10px 12px; background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 6px; font-weight: bold; color: #065f46; font-size: 12px; }
</style></head><body>
  <h1>ANNEXURE B</h1>
  <h2>Participant Declaration, Assumption of Risk, Waiver and Release</h2>
  <p class="sub">(To be signed by every Participant before taking part, and by a parent / guardian if the Participant is below 18 years)</p>
  <p>I, <strong>${esc(name)}</strong>, aged <strong>${esc(age)}</strong> years, residing at <strong>${esc(addr)}</strong>, a member of the team <strong>${esc(team)}</strong>, wish to take part in the tournament <strong>RPL Season 9</strong> (the &ldquo;Tournament&rdquo;) organised by <strong>RPL Events</strong> (the &ldquo;Organiser&rdquo;) at the premises of <strong>SHRIMAD RAJCHANDRA AATMA TATVA RESEARCH CENTRE</strong> (the &ldquo;Venue Provider&rdquo;).</p>
  <p><strong>I declare and agree as follows:</strong></p>
  <ol>
    <li>I understand that the Tournament is organised solely by the Organiser, and that the Venue Provider has only provided its premises on a licence basis and is not an organiser, sponsor or partner of the Tournament.</li>
    <li>I am physically and medically fit to play cricket. I have no medical condition that makes it unsafe for me to participate, and I have disclosed any relevant condition to the Organiser.</li>
    <li>I understand that cricket involves risks, including injury from the ball, bat, collisions, falls, heat and weather, and I voluntarily accept these risks.</li>
    <li>I shall follow the rules of the Tournament and of the Venue Provider, use appropriate protective equipment, and behave in a disciplined manner.</li>
    <li>I release and discharge the Venue Provider, its trustees, office bearers and staff from all claims for any injury, illness, death, or loss of or damage to my belongings arising from my participation or presence at the premises. Any claim I may have in connection with the Tournament shall be made only against the Organiser.</li>
    <li>I consent to receiving first aid or emergency medical treatment if required, at my own cost or under the Organiser's insurance, as applicable.</li>
    <li>I shall be responsible for any damage caused by me to the premises of the Venue Provider.</li>
  </ol>
  <div class="meta">
    <p><strong>Participant:</strong> ${esc(name)} &nbsp;&nbsp;&nbsp; <strong>Date:</strong> ${esc(dt)}</p>
    <p><strong>Emergency contact (name &amp; mobile):</strong> ${esc(ec)}</p>
  </div>
  ${gName || gMob ? `<div class="guardian"><p><strong>Parent / Guardian Consent (for Participants below 18 years)</strong></p><p>I, <strong>${esc(gName)}</strong>, being the parent / guardian of the above Participant, have read this declaration, consent to his / her participation and agree to its terms on his / her behalf and on my own behalf.</p><p><strong>Parent / Guardian Mobile:</strong> ${esc(gMob)} &nbsp;&nbsp;&nbsp; <strong>Date:</strong> ${esc(dt)}</p></div>` : ''}
  <div class="accepted">&#10003; Electronically accepted &amp; recorded on ${esc(gen.consentAcceptedAt ? new Date(gen.consentAcceptedAt).toLocaleString('en-IN') : dt)}</div>
</body></html>`);
                                win.document.close();
                                win.focus();
                                setTimeout(() => win.print(), 250);
                              }}
                              className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 transition-colors"
                              title="Download / Print Signed Consent Form (Annexure B)"
                            >
                              <FileText className="w-4 h-4" />
                            </button>
                          )}

                          {/* Archive / Unarchive Toggle Button (Eye Icon) */}
                          <button
                            type="button"
                            onClick={(e) => handleToggleArchive(player, e)}
                            className={`p-1.5 rounded-lg transition-colors ${isArchived
                              ? 'text-purple-700 bg-purple-100 hover:bg-purple-200'
                              : 'text-slate-500 hover:text-purple-600 hover:bg-purple-50'
                              }`}
                            title={
                              isArchived
                                ? 'Unarchive / Restore Player (Bring back to Active & Re-allocate)'
                                : 'Archive Player (Release Room & Kit Allocations)'
                            }
                          >
                            {isArchived ? (
                              <EyeOff className="w-4 h-4 text-purple-700" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </td>

                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="p-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600 bg-slate-50/50">
          <span>
            Page <strong className="text-slate-900">{currentPage}</strong> of <strong className="text-slate-900">{totalPages}</strong>
          </span>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 3D Thermal Receipt Modal */}
      {receiptModalPlayer && (
        <ReceiptPrinterModal
          isOpen={Boolean(receiptModalPlayer)}
          onClose={() => setReceiptModalPlayer(null)}
          registrationId={receiptModalPlayer.registration_id || `RPL9-${receiptModalPlayer.id}`}
          data={{
            ...(receiptModalPlayer.general_details || {}),
            fullName: receiptModalPlayer.full_name,
            mobileNumber: receiptModalPlayer.mobile,
            email: receiptModalPlayer.email,
            centre: receiptModalPlayer.general_details?.centre,
            tshirtSize: receiptModalPlayer.general_details?.tshirtSize,
            spectatorTshirt: receiptModalPlayer.general_details?.spectatorTshirt,
            spectatorOption: receiptModalPlayer.general_details?.spectatorOption,
            spectatorDates: receiptModalPlayer.general_details?.spectatorDates,
            spectatorDays: receiptModalPlayer.general_details?.spectatorDays,
            registrationType: receiptModalPlayer.general_details?.registrationType || (receiptModalPlayer.sport_id === 'spectator' ? 'spectator' : 'player'),
            selectedSports: receiptModalPlayer.general_details?.selectedSports || [receiptModalPlayer.sport_id],
            customJerseyName: receiptModalPlayer.general_details?.customJerseyName,
            preferredJerseyNumber: receiptModalPlayer.general_details?.preferredJerseyNumber,
            foodPreference: receiptModalPlayer.general_details?.foodPreference,
            accommodationRequired: receiptModalPlayer.general_details?.accommodationRequired,
            stayingRoomNumber: receiptModalPlayer.general_details?.stayingRoomNumber,
            checkInDate: receiptModalPlayer.check_in_date || receiptModalPlayer.general_details?.checkInDate,
            checkOutDate: receiptModalPlayer.check_out_date || receiptModalPlayer.general_details?.checkOutDate,
            payment_utr: receiptModalPlayer.payment_utr,
            cardNo: receiptModalPlayer.general_details?.cardNo,
          }}
        />
      )}

      {/* Registration Mode Settings Modal */}
      {showModeModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
          onClick={() => setShowModeModal(false)}
        >
          <div
            className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-2xl w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-amber-100 border border-amber-200 text-amber-700 flex items-center justify-center">
                  <Sliders className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-black text-base text-slate-900">Registration Mode Controls</h3>
                  <p className="text-xs text-slate-500">Independently manage Player and Spectator (90&apos;s Nostalgia Pass) forms</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowModeModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRegSettings} className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
              {/* Section 1: Player Registration */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-slate-800">
                    🏃 Player Registration
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['open', 'waitlist', 'closed'] as const).map((m) => (
                    <button
                      key={`player-${m}`}
                      type="button"
                      onClick={() => setRegSettings({ ...regSettings, player_registration_mode: m })}
                      className={`py-2 px-3 rounded-xl border text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer ${
                        regSettings.player_registration_mode === m
                          ? m === 'waitlist'
                            ? 'bg-orange-600 text-white border-orange-600 shadow-sm'
                            : m === 'closed'
                            ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                            : 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {m === 'waitlist' ? '⏳ Waitlist' : m === 'closed' ? '🔒 Closed' : '🟢 Open'}
                    </button>
                  ))}
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-600 block">
                    Player Waitlist Banner Message:
                  </label>
                  <textarea
                    rows={4}
                    value={regSettings.waitlist_banner_message}
                    onChange={(e) => setRegSettings({ ...regSettings, waitlist_banner_message: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 focus:outline-hidden focus:border-amber-500 leading-relaxed resize-y"
                  />
                </div>
              </div>

              {/* Section 2: Spectator Registration */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-slate-800">
                    🎟️ Spectator (90&apos;s Nostalgia Pass)
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['open', 'waitlist', 'closed'] as const).map((m) => (
                    <button
                      key={`spec-${m}`}
                      type="button"
                      onClick={() => setRegSettings({ ...regSettings, spectator_registration_mode: m })}
                      className={`py-2 px-3 rounded-xl border text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer ${
                        regSettings.spectator_registration_mode === m
                          ? m === 'waitlist'
                            ? 'bg-orange-600 text-white border-orange-600 shadow-sm'
                            : m === 'closed'
                            ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                            : 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {m === 'waitlist' ? '⏳ Waitlist' : m === 'closed' ? '🔒 Closed' : '🟢 Open'}
                    </button>
                  ))}
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-600 block">
                    Spectator Waitlist Banner Message:
                  </label>
                  <textarea
                    rows={4}
                    value={regSettings.spectator_waitlist_banner_message}
                    onChange={(e) => setRegSettings({ ...regSettings, spectator_waitlist_banner_message: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 focus:outline-hidden focus:border-amber-500 leading-relaxed resize-y"
                  />
                </div>
              </div>

              {/* Section 3: Registration Form Editing Lock */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-slate-800">
                    ✏️ Returning User Form Edits
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRegSettings({ ...regSettings, allow_form_edits: true })}
                    className={`py-2 px-3 rounded-xl border text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer ${
                      regSettings.allow_form_edits !== false
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    ✏️ Allow Edits
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegSettings({ ...regSettings, allow_form_edits: false })}
                    className={`py-2 px-3 rounded-xl border text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer ${
                      regSettings.allow_form_edits === false
                        ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    🔒 Lock Edits
                  </button>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-slate-600 block">
                      Auto-lock edits after (optional date &amp; time):
                    </label>
                    {regSettings.edit_cutoff_at && (
                      <button
                        type="button"
                        onClick={() => setRegSettings({ ...regSettings, edit_cutoff_at: null })}
                        className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <input
                    type="datetime-local"
                    value={(() => {
                      if (!regSettings.edit_cutoff_at) return '';
                      const d = new Date(regSettings.edit_cutoff_at);
                      if (Number.isNaN(d.getTime())) return '';
                      const pad = (n: number) => String(n).padStart(2, '0');
                      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
                    })()}
                    onChange={(e) => {
                      const val = e.target.value;
                      setRegSettings({
                        ...regSettings,
                        edit_cutoff_at: val ? new Date(val).toISOString() : null,
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 focus:outline-hidden focus:border-amber-500"
                  />
                  <p className="text-[11px] text-slate-500">
                    When locked (manually or past this cutoff), returning users cannot edit or resubmit their registration.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowModeModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {savingSettings ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5 text-emerald-400" />}
                  <span>Apply Mode Live</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* All Registrant Notes Modal */}
      {showNotesModal && (() => {
        const notesList = registrations
          .filter((r) => {
            const gen = r.general_details || {};
            const isArch = Boolean(r.is_archived || gen.isArchived);
            const note = String(gen.comments || gen.additionalNotes || gen.additional_notes || '').trim();
            if (isArch || !note) return false;
            if (!notesSearch.trim()) return true;
            const term = notesSearch.toLowerCase();
            return (
              r.full_name?.toLowerCase().includes(term) ||
              r.mobile?.includes(term) ||
              normalizeCentreName(gen.centre, '').toLowerCase().includes(term) ||
              note.toLowerCase().includes(term)
            );
          })
          .map((r) => {
            const gen = r.general_details || {};
            return {
              player: r,
              note: String(gen.comments || gen.additionalNotes || gen.additional_notes || '').trim(),
              centre: normalizeCentreName(gen.centre, 'Mumbai'),
            };
          });

        return (
          <div
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setShowNotesModal(false)}
          >
            <div
              className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-amber-50/60 shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                    <MessageSquare className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">
                      Registrant Notes ({notesList.length})
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      All comments and special requests submitted by participants
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNotesModal(false)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="px-6 py-3 border-b border-slate-100 shrink-0">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search notes by name, phone, centre, or note text..."
                    value={notesSearch}
                    onChange={(e) => setNotesSearch(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-3">
                {notesList.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-400 font-medium">
                    No registrant notes found.
                  </div>
                ) : (
                  notesList.map(({ player, note, centre }) => (
                    <div
                      key={player.id}
                      onClick={() => {
                        setShowNotesModal(false);
                        onSelectPlayer(player);
                      }}
                      className="p-4 rounded-2xl border border-slate-200/90 hover:border-amber-300 hover:bg-amber-50/30 transition-all cursor-pointer space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-sm text-slate-900">{player.full_name}</span>
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
                            {centre}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                              player.payment_status === 'approved'
                                ? 'bg-emerald-100 text-emerald-800'
                                : player.payment_status === 'rejected'
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {player.payment_status || 'pending'}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono text-slate-500">{player.mobile}</span>
                      </div>
                      <p className="text-xs text-slate-700 bg-amber-50/70 border border-amber-200/70 rounded-xl px-3 py-2 leading-relaxed whitespace-pre-wrap">
                        {note}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        );
      })()}

    </div>
  );
}
