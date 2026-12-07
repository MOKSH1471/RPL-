import React, { useState, useEffect, useMemo } from 'react';
import {
  Users,
  Shield,
  Trophy,
  Plus,
  Trash2,
  Search,
  Filter,
  Shuffle,
  Download,
  Check,
  Crown,
  X,
  UserPlus,
  RefreshCw,
  Palette,
  ChevronDown,
  Sparkles,
  Phone,
  MapPin,
  Save,
  CheckCircle2,
  AlertCircle,
  Settings,
  Shirt,
  Pencil,
  Zap,
  Upload,
  Eye,
  EyeOff,
} from 'lucide-react';
import { computeTeamJerseyReport, JERSEY_SIZES } from '@/lib/teamJerseyUtils';
import { exportTableToCSV, getDriveDirectImageUrl } from '@/lib/exportUtils';
import {
  CricketTeam,
  CricketPlayer,
  CricketLeague,
  TeamRulesMap,
  TeamCompositionRule,
  CustomCompositionRule,
  CustomRuleCriterion,
} from '@/types/cricket';
import {
  fetchCricketTeamsFromDb,
  saveCricketTeamToDb,
  deleteCricketTeamFromDb,
  DEFAULT_TEAM_RULES,
  fetchTeamRulesFromDb,
  saveTeamRulesToDb,
  fetchAuctionSpotlightState,
  saveAuctionSpotlight,
  saveSquadPriceVisibility,
  saveSquadPublished,
  saveRulesPublished,
  saveRulesContent,
  saveLastSold,
  AuctionSpotlightPlayer,
} from '@/lib/cricketApi';
import { useEscapeKey } from '@/lib/useEscapeKey';
import { normalizeCentreName } from '@/lib/centreUtils';
import { getHistoricalCricketStats } from '@/lib/cricketStatsUtils';

interface AdminTeamMakerTabProps {
  registrations: any[];
  loading?: boolean;
  onRefresh?: () => void;
  isSuperAdmin?: boolean;
}

const COLOR_PRESETS = [
  { name: 'Amber Gold', hex: '#D97706', bg: 'bg-amber-600', text: 'text-amber-500' },
  { name: 'Cyan Blue', hex: '#0891B2', bg: 'bg-cyan-600', text: 'text-cyan-500' },
  { name: 'Emerald Green', hex: '#059669', bg: 'bg-emerald-600', text: 'text-emerald-500' },
  { name: 'Purple Royal', hex: '#7C3AED', bg: 'bg-purple-600', text: 'text-purple-500' },
  { name: 'Rose Red', hex: '#E11D48', bg: 'bg-rose-600', text: 'text-rose-500' },
  { name: 'Indigo Deep', hex: '#4F46E5', bg: 'bg-indigo-600', text: 'text-indigo-500' },
  { name: 'Orange Flame', hex: '#EA580C', bg: 'bg-orange-600', text: 'text-orange-500' },
  { name: 'Slate Dark', hex: '#334155', bg: 'bg-slate-700', text: 'text-slate-400' },
];

const AVAILABLE_SPORTS = [
  { id: 'cricket', name: 'Cricket', icon: '🏏' },
  { id: 'football', name: 'Football', icon: '⚽' },
  { id: 'table_tennis', name: 'Table Tennis', icon: '🏓' },
  { id: 'carrom', name: 'Carrom', icon: '🎯' },
];

const CRICKET_LEAGUES: { id: CricketLeague; name: string; subtitle: string }[] = [
  { id: 'main', name: 'Main Cricket', subtitle: "Main + Women's & Kaccha-Pakka eligible" },
  { id: 'womens', name: "Women's Cricket", subtitle: "Women's League (Cricket)" },
  { id: 'kaccha-pakka', name: 'Kaccha-Pakka', subtitle: 'Kaccha-Pakka League' },
];

type PoolPlayer = CricketPlayer & {
  sourceLeagueTag?: 'womens' | 'kaccha-pakka';
};

export function AdminTeamMakerTab({ registrations, loading = false, onRefresh, isSuperAdmin = false }: AdminTeamMakerTabProps) {
  const [selectedSport, setSelectedSport] = useState<string>('cricket');
  const [selectedLeague, setSelectedLeague] = useState<CricketLeague>('main');
  const [teams, setTeams] = useState<CricketTeam[]>([]);
  const [isLoadingTeams, setIsLoadingTeams] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [saveErrorMsg, setSaveErrorMsg] = useState<string | null>(null);

  // Team Composition Rules (admin-configurable)
  const [teamRules, setTeamRules] = useState<TeamRulesMap>(DEFAULT_TEAM_RULES);
  const [isRulesModalOpen, setIsRulesModalOpen] = useState(false);
  const [draftRules, setDraftRules] = useState<TeamRulesMap>(DEFAULT_TEAM_RULES);
  const [isSavingRules, setIsSavingRules] = useState(false);
  useEscapeKey(isRulesModalOpen, () => setIsRulesModalOpen(false));

  // Search & Filter in Player Pool
  const [searchTerm, setSearchTerm] = useState('');
  const [poolFilter, setPoolFilter] = useState<'all' | 'unassigned' | 'assigned'>('all');

  // Modal State for New / Edit Team
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingTeamId, setEditingTeamId] = useState<string | null>(null);

  useEscapeKey(isCreateModalOpen, () => {
    setIsCreateModalOpen(false);
    setEditingTeamId(null);
  });
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamShortName, setNewTeamShortName] = useState('');
  const [newTeamLogoUrl, setNewTeamLogoUrl] = useState('');
  const [newTeamTotalPurse, setNewTeamTotalPurse] = useState('');
  const [newTeamGroupName, setNewTeamGroupName] = useState('');
  const [newTeamOwner1, setNewTeamOwner1] = useState('');
  const [newTeamOwner2, setNewTeamOwner2] = useState('');
  const [activeOwnerField, setActiveOwnerField] = useState<1 | 2 | null>(null);

  const openCreateTeamModal = () => {
    setEditingTeamId(null);
    setNewTeamName('');
    setNewTeamShortName('');
    setNewTeamLogoUrl('');
    setNewTeamTotalPurse('');
    setNewTeamGroupName('');
    setNewTeamOwner1('');
    setNewTeamOwner2('');
    setIsCreateModalOpen(true);
  };

  const openEditTeamModal = (team: CricketTeam) => {
    setEditingTeamId(team.id);
    setNewTeamName(team.name || '');
    setNewTeamShortName(team.shortName || '');
    setNewTeamLogoUrl(team.logoUrl || '');
    setNewTeamTotalPurse(team.totalPurse !== undefined && team.totalPurse !== null ? String(team.totalPurse) : '');
    setNewTeamGroupName(team.groupName || '');
    setNewTeamOwner1(team.owner1Name || '');
    setNewTeamOwner2(team.owner2Name || '');
    setIsCreateModalOpen(true);
  };

  // Target team selector for quick-assign popup
  const [activeAssignPlayerId, setActiveAssignPlayerId] = useState<string | null>(null);
  const [teamDropdownSearch, setTeamDropdownSearch] = useState('');
  const [draftSoldPrice, setDraftSoldPrice] = useState('');
  const [editingPriceKey, setEditingPriceKey] = useState<string | null>(null);
  const [editingPriceVal, setEditingPriceVal] = useState('');
  const [auctionSpotlight, setAuctionSpotlight] = useState<AuctionSpotlightPlayer | null>(null);
  const [lastSoldBanner, setLastSoldBanner] = useState<any | null>(null);
  const [showPricesOnSquad, setShowPricesOnSquad] = useState<boolean>(true);
  const [squadPublished, setSquadPublished] = useState<boolean>(true);
  const [rulesPublished, setRulesPublished] = useState<boolean>(true);
  const [isPageRulesModalOpen, setIsPageRulesModalOpen] = useState(false);
  const [rulesText, setRulesText] = useState('');
  const [savingRules, setSavingRules] = useState(false);
  const importCsvInputRef = React.useRef<HTMLInputElement | null>(null);

  // 1. Fetch existing teams from DB
  const loadTeams = async () => {
    setIsLoadingTeams(true);
    try {
      const dbTeams = await fetchCricketTeamsFromDb();
      setTeams(Array.isArray(dbTeams) ? dbTeams : []);
    } catch (err) {
      console.warn('Failed to fetch teams:', err);
      setTeams([]);
    } finally {
      setIsLoadingTeams(false);
    }
  };

  useEffect(() => {
    loadTeams();
    fetchTeamRulesFromDb().then((rules) => {
      setTeamRules(rules);
      setDraftRules(rules);
    });
    const syncSpotlight = () => {
      fetchAuctionSpotlightState().then((st) => {
        if (st.player) setAuctionSpotlight(st.player);
        setLastSoldBanner((st as any).lastSold || null);
        setShowPricesOnSquad(st.showPrices);
        setSquadPublished(st.squadPublished);
        setRulesPublished(st.rulesPublished);
        if (st.rulesContent) {
          setRulesText(JSON.stringify(st.rulesContent, null, 2));
        }
      });
    };
    syncSpotlight();
    const spotlightTimer = setInterval(syncSpotlight, 5000);
    return () => clearInterval(spotlightTimer);
  }, []);

  const handleToggleShowPrices = async () => {
    const next = !showPricesOnSquad;
    setShowPricesOnSquad(next);
    const saved = await saveSquadPriceVisibility(next);
    setShowPricesOnSquad(saved);
  };

  const handleToggleSquadPublished = async () => {
    const next = !squadPublished;
    setSquadPublished(next);
    const saved = await saveSquadPublished(next);
    setSquadPublished(saved);
  };

  const handleToggleRulesPublished = async () => {
    const next = !rulesPublished;
    setRulesPublished(next);
    const saved = await saveRulesPublished(next);
    setRulesPublished(saved);
  };

  const handleToggleAuctionSpotlight = async (player: PoolPlayer | null) => {
    if (!player) {
      setAuctionSpotlight(null);
      await saveAuctionSpotlight(null);
      return;
    }
    const isAlready =
      auctionSpotlight &&
      (auctionSpotlight.id === player.id ||
        (player.registrationId && auctionSpotlight.registrationId === player.registrationId));
    if (isAlready) {
      setAuctionSpotlight(null);
      await saveAuctionSpotlight(null);
      return;
    }
    const nextPayload: AuctionSpotlightPlayer = {
      id: player.id,
      registrationId: player.registrationId || player.id,
      name: player.name,
      role: player.role,
      battingStyle: player.battingStyle,
      bowlingStyle: player.bowlingStyle,
      centre: player.centre,
      avatarUrl: player.avatarUrl,
      sportId: selectedSport,
      league: selectedSport === 'cricket' ? selectedLeague : null,
    };
    setAuctionSpotlight(nextPayload);
    await saveAuctionSpotlight(nextPayload);
  };

  const activeRuleKey = selectedSport === 'cricket' ? `cricket:${selectedLeague}` : selectedSport;
  const activeRule: TeamCompositionRule = teamRules[activeRuleKey] || DEFAULT_TEAM_RULES[activeRuleKey] || {
    isConfigured: false,
    targetTeams: null,
    maxPlayers: null,
    enforcement: 'warn',
    customRules: [],
  };
  const hasRulesSet = Boolean(
    activeRule.isConfigured &&
      (activeRule.targetTeams !== null ||
        activeRule.maxPlayers !== null ||
        (activeRule.customRules && activeRule.customRules.length > 0))
  );

  // Lookup gender, tags, and live registration status for any player
  const { playerGenderMap, playerTagsMap, availablePlayerTags, regStatusMap } = useMemo(() => {
    const gMap = new Map<string, string>();
    const tMap = new Map<string, string[]>();
    const sMap = new Map<string, { paymentStatus: string; isArchived: boolean }>();
    const tagSet = new Set<string>();
    (registrations || []).forEach((r) => {
      const g = r.general_details?.gender;
      if (r.id && g) gMap.set(r.id, String(g));
      const rawTags = Array.isArray(r.tags) ? r.tags : Array.isArray(r.general_details?.tags) ? r.general_details.tags : [];
      const cleanTags = rawTags.map((t: any) => String(t || '').trim()).filter(Boolean);
      if (r.id && cleanTags.length > 0) tMap.set(r.id, cleanTags);
      cleanTags.forEach((t: string) => tagSet.add(t));
      if (r.id) {
        sMap.set(r.id, {
          paymentStatus: String(r.payment_status || 'pending').toLowerCase(),
          isArchived: Boolean(r.is_archived || r.general_details?.isArchived),
        });
      }
    });
    return {
      playerGenderMap: gMap,
      playerTagsMap: tMap,
      availablePlayerTags: Array.from(tagSet).sort((a, b) => a.localeCompare(b)),
      regStatusMap: sMap,
    };
  }, [registrations]);

  const isFemalePlayer = (p: Pick<PoolPlayer, 'id' | 'registrationId' | 'gender' | 'sourceLeagueTag'>) => {
    const g = (p.gender || playerGenderMap.get(p.id) || (p.registrationId ? playerGenderMap.get(p.registrationId) : '') || '').toLowerCase();
    return g === 'female' || p.sourceLeagueTag === 'womens';
  };

  const getPlayerTags = (p: Pick<PoolPlayer, 'id' | 'registrationId' | 'tags'>): string[] => {
    if (Array.isArray(p.tags) && p.tags.length > 0) return p.tags;
    return playerTagsMap.get(p.id) || (p.registrationId ? playerTagsMap.get(p.registrationId) : undefined) || [];
  };

  const matchesCustomRule = (p: PoolPlayer, rule: CustomCompositionRule): boolean => {
    const val = (rule.value || '').trim().toLowerCase();
    if (!val) return false;
    if (rule.criterion === 'experience') {
      const hasStats = Boolean(getHistoricalCricketStats(p.registrationId, p.name));
      return val === 'new' ? !hasStats : hasStats;
    }
    if (rule.criterion === 'tag') {
      return getPlayerTags(p).some((t) => t.toLowerCase() === val);
    }
    if (rule.criterion === 'gender') {
      const fem = isFemalePlayer(p);
      return val === 'female' ? fem : !fem;
    }
    if (rule.criterion === 'role') {
      return (p.role || '').toLowerCase().includes(val);
    }
    if (rule.criterion === 'league_origin') {
      return (p.sourceLeagueTag || '') === val;
    }
    return false;
  };

  const getCustomRuleShortLabel = (rule: CustomCompositionRule): string => {
    if (rule.label && rule.label.trim()) return rule.label.trim();
    if (rule.criterion === 'experience') return rule.value === 'new' ? 'New' : 'Returning';
    if (rule.criterion === 'tag') return rule.value || 'Tag';
    if (rule.criterion === 'gender') return rule.value === 'female' ? 'Female' : 'Male';
    if (rule.criterion === 'role') return rule.value || 'Role';
    if (rule.criterion === 'league_origin') return rule.value === 'womens' ? "Women's" : 'KP';
    return 'Rule';
  };

  const getTeamComplianceIssues = (team: CricketTeam, rule: TeamCompositionRule): string[] => {
    const issues: string[] = [];
    if (rule.maxPlayers !== null && team.players.length > rule.maxPlayers) {
      issues.push(`${team.players.length}/${rule.maxPlayers} players (over max)`);
    }
    for (const cRule of rule.customRules || []) {
      const cnt = team.players.filter((p) => matchesCustomRule(p as PoolPlayer, cRule)).length;
      const lbl = getCustomRuleShortLabel(cRule);
      if (cRule.max !== null && cnt > cRule.max) {
        issues.push(`${lbl}: ${cnt}/${cRule.max} (over max)`);
      } else if (cRule.min > 0 && cnt < cRule.min && team.players.length > 0) {
        issues.push(`${lbl}: ${cnt}/${cRule.min} needed`);
      }
    }
    const invalidPlayers = team.players.filter((p) => {
      const st = regStatusMap.get(p.registrationId || p.id);
      return st && (st.isArchived || st.paymentStatus !== 'approved');
    });
    if (invalidPlayers.length > 0) {
      issues.push(`${invalidPlayers.length} unapproved/archived player(s)`);
    }
    return issues;
  };

  // Teams filtered to the active Sport (+ League for Cricket)
  const activeTeams = useMemo(() => {
    return teams.filter((t) => {
      const tSport = t.sportId || 'cricket';
      if (tSport !== selectedSport) return false;
      if (selectedSport === 'cricket') {
        return (t.league || 'main') === selectedLeague;
      }
      return true;
    });
  }, [teams, selectedSport, selectedLeague]);

  // Helper to check if a registration is eligible for a given sport & cricket league
  const getPlayerEligibility = (r: any, sportId: string, league: CricketLeague) => {
    const gen = r.general_details || {};
    const regType = String(r.registrationType || gen.registrationType || '').toLowerCase();
    const rawSports: string[] =
      Array.isArray(gen.selectedSports) && gen.selectedSports.length > 0
        ? gen.selectedSports
        : r.sport_id
        ? [r.sport_id]
        : [];
    const normSports = rawSports.map((s) => String(s || '').toLowerCase().trim()).filter(Boolean);

    if (regType === 'spectator' || normSports.includes('spectator')) {
      return { eligible: false as const };
    }

    const womensCat = String(r.sport_answers?.['womens-sports']?.category || '').toLowerCase();
    const isWomensCricket = normSports.includes('womens-sports') && womensCat.includes('cricket');
    const isKacchaPakka = normSports.includes('kaccha-pakka') || normSports.includes('kacchapakka');
    const isMainCricket = normSports.includes('cricket');

    if (sportId === 'cricket') {
      if (league === 'womens') {
        return { eligible: isWomensCricket, sourceLeagueTag: undefined };
      }
      if (league === 'kaccha-pakka') {
        return { eligible: isKacchaPakka, sourceLeagueTag: undefined };
      }
      // Main Cricket: Main + Women's Cricket + Kaccha-Pakka
      const eligible = isMainCricket || isKacchaPakka || isWomensCricket;
      let sourceLeagueTag: 'womens' | 'kaccha-pakka' | undefined;
      if (!isMainCricket) {
        if (isWomensCricket) sourceLeagueTag = 'womens';
        else if (isKacchaPakka) sourceLeagueTag = 'kaccha-pakka';
      }
      return { eligible, sourceLeagueTag };
    }

    if (sportId === 'football') {
      return { eligible: normSports.includes('football'), sourceLeagueTag: undefined };
    }
    if (sportId === 'table_tennis') {
      return {
        eligible: normSports.some((s) => s === 'table-tennis' || s === 'table_tennis' || s === 'tabletennis'),
        sourceLeagueTag: undefined,
      };
    }
    if (sportId === 'carrom') {
      return { eligible: normSports.includes('carrom'), sourceLeagueTag: undefined };
    }
    return { eligible: false as const };
  };

  // 2. Parse Registered Players for the Selected Sport (+ League)
  const registeredPlayers: PoolPlayer[] = useMemo(() => {
    const fromRegs = registrations
      .filter((r) => {
        const isTestEmail = Boolean(r.email && (r.email.endsWith('@example.com') || r.email.endsWith('@test.com')));
        const isArchived = Boolean(r.is_archived || r.general_details?.isArchived || isTestEmail);
        if (isArchived) return false;

        return getPlayerEligibility(r, selectedSport, selectedLeague).eligible;
      })
      .map((r) => {
        const gen = r.general_details || {};
        const answers = r.sport_answers || r.answers || {};
        const cricketAns = answers.cricket || answers['womens-sports'] || answers['kaccha-pakka'] || {};
        const sportSpecificAns = answers[selectedSport] || answers[selectedSport.replace('_', '-')] || {};
        const { sourceLeagueTag } = getPlayerEligibility(r, selectedSport, selectedLeague);

        const role =
          cricketAns.role ||
          cricketAns.playing_role ||
          sportSpecificAns.role ||
          sportSpecificAns.playing_role ||
          answers.cricket_role ||
          answers.role ||
          answers.playing_role ||
          gen.playingRole ||
          'Player';

        return {
          id: r.id,
          registrationId: r.id,
          name: r.full_name || 'Anonymous Player',
          mobile: r.mobile || '',
          centre: normalizeCentreName(gen.centre || gen.city, 'General'),
          role,
          battingStyle: cricketAns.batting_style || cricketAns.battingStyle || answers.batting_style || answers.battingStyle || 'Right Hand Bat',
          bowlingStyle: cricketAns.bowling_style || cricketAns.bowlingStyle || answers.bowling_style || answers.bowlingStyle || 'Right Arm Medium',
          avatarUrl: r.player_photo_url || null,
          paymentStatus: (r.payment_status || 'pending').toLowerCase(),
          gender: gen.gender || '',
          tags: Array.isArray(r.tags) ? r.tags : Array.isArray(gen.tags) ? gen.tags : [],
          sourceLeagueTag,
        } as PoolPlayer;
      });

    return fromRegs;
  }, [registrations, selectedSport, selectedLeague]);

  // 3. Map of Player ID -> Assigned Team ID (scoped to active Sport + League)
  const playerAssignmentMap = useMemo(() => {
    const map = new Map<string, { teamId: string; teamName: string }>();
    activeTeams.forEach((t) => {
      (t.players || []).forEach((p) => {
        map.set(p.id, { teamId: t.id, teamName: t.name });
        if (p.registrationId) {
          map.set(p.registrationId, { teamId: t.id, teamName: t.name });
        }
      });
    });
    return map;
  }, [activeTeams]);

  // Cross-league map for Main Cricket: shows if a player is already drafted in Women's or Kaccha-Pakka
  const otherCricketLeagueMap = useMemo(() => {
    const map = new Map<string, string[]>();
    if (selectedSport !== 'cricket' || selectedLeague !== 'main') return map;

    teams
      .filter((t) => (t.sportId || 'cricket') === 'cricket' && (t.league === 'womens' || t.league === 'kaccha-pakka'))
      .forEach((team) => {
        const label = team.league === 'womens' ? `${team.name} (Women's)` : `${team.name} (KP)`;
        (team.players || []).forEach((p) => {
          [p.id, p.registrationId].filter(Boolean).forEach((k) => {
            const key = String(k);
            const existing = map.get(key) || [];
            if (!existing.includes(label)) map.set(key, [...existing, label]);
          });
        });
      });
    return map;
  }, [teams, selectedSport, selectedLeague]);

  const teamJerseyMap = useMemo(() => {
    const report = computeTeamJerseyReport(teams, registrations);
    return new Map(report.teamBreakdowns.map((b) => [b.team.id, b]));
  }, [teams, registrations]);

  // 4. Filtered Player Pool based on search & assignment status
  const filteredPlayerPool = useMemo(() => {
    return registeredPlayers.filter((p) => {
      const isAssigned = playerAssignmentMap.has(p.id) || (p.registrationId && playerAssignmentMap.has(p.registrationId));

      if (poolFilter === 'unassigned' && isAssigned) return false;
      if (poolFilter === 'assigned' && !isAssigned) return false;

      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const matchName = p.name.toLowerCase().includes(term);
        const matchMobile = p.mobile?.includes(term);
        const matchCentre = p.centre?.toLowerCase().includes(term);
        const matchRole = p.role?.toLowerCase().includes(term);
        return matchName || matchMobile || matchCentre || matchRole;
      }

      return true;
    });
  }, [registeredPlayers, playerAssignmentMap, poolFilter, searchTerm]);

  // Auto-save helper for modified teams
  const persistTeams = async (teamsToSave: CricketTeam[]) => {
    if (teamsToSave.length === 0) return;
    setIsSaving(true);
    setSaveErrorMsg(null);
    try {
      const results = await Promise.all(teamsToSave.map((t) => saveCricketTeamToDb(t)));
      if (results.some((r) => !r)) {
        throw new Error('Could not save changes to database.');
      }
      setSaveSuccessMsg('Auto-saved');
      setTimeout(() => setSaveSuccessMsg((prev) => (prev === 'Auto-saved' ? null : prev)), 2200);
    } catch (err: any) {
      setSaveErrorMsg(err?.message || 'Auto-save failed.');
    } finally {
      setIsSaving(false);
    }
  };

  // Handle Team Creation or Edit
  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTeamId && !hasRulesSet) {
      alert('Please configure and save Team Rules for this category before creating a team.');
      return;
    }
    if (!newTeamName.trim()) return;

    const cleanName = newTeamName.trim();
    const shortName =
      newTeamShortName.trim().toUpperCase() ||
      cleanName
        .split(' ')
        .map((w) => w[0])
        .join('')
        .substring(0, 3)
        .toUpperCase() ||
      'TEAM';

    const dupName = activeTeams.find(
      (t) => t.id !== editingTeamId && t.name.trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (dupName) {
      alert(`A team named "${dupName.name}" already exists in this category.`);
      return;
    }

    const parsedPurse = newTeamTotalPurse.trim() !== '' && !Number.isNaN(Number(newTeamTotalPurse))
      ? Math.max(0, Number(newTeamTotalPurse))
      : null;

    if (editingTeamId) {
      const existingTeam = teams.find((t) => t.id === editingTeamId);
      if (!existingTeam) return;
      const updatedTeam: CricketTeam = {
        ...existingTeam,
        name: cleanName,
        shortName,
        logoUrl: newTeamLogoUrl.trim() || undefined,
        groupName: newTeamGroupName.trim() || undefined,
        owner1Name: newTeamOwner1.trim() || undefined,
        owner2Name: newTeamOwner2.trim() || undefined,
        totalPurse: parsedPurse,
      };
      setTeams((prev) => prev.map((t) => (t.id === editingTeamId ? updatedTeam : t)));
      setIsCreateModalOpen(false);
      setEditingTeamId(null);
      setNewTeamName('');
      setNewTeamShortName('');
      setNewTeamLogoUrl('');
      setNewTeamTotalPurse('');
      setNewTeamGroupName('');
      setNewTeamOwner1('');
      setNewTeamOwner2('');
      await persistTeams([updatedTeam]);
      return;
    }

    if (activeRule.targetTeams !== null && activeTeams.length >= activeRule.targetTeams) {
      const msg = `This category already has ${activeTeams.length}/${activeRule.targetTeams} target teams.`;
      if (activeRule.enforcement === 'strict') {
        alert(`Cannot create team: ${msg}`);
        return;
      }
      if (!window.confirm(`⚠️ Team Limit Warning:\n\n${msg}\n\nAre you sure you want to create another team?`)) {
        return;
      }
    }

    const autoColor = COLOR_PRESETS[activeTeams.length % COLOR_PRESETS.length].hex;
    const newTeam: CricketTeam = {
      id: `team-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      name: newTeamName.trim(),
      shortName: shortName,
      colorCode: autoColor,
      logoUrl: newTeamLogoUrl.trim() || undefined,
      sportId: selectedSport,
      league: selectedSport === 'cricket' ? selectedLeague : null,
      groupName: newTeamGroupName.trim() || undefined,
      owner1Name: newTeamOwner1.trim() || undefined,
      owner2Name: newTeamOwner2.trim() || undefined,
      totalPurse: parsedPurse,
      players: [],
    };

    setTeams((prev) => [...prev, newTeam]);
    setIsCreateModalOpen(false);
    setNewTeamName('');
    setNewTeamShortName('');
    setNewTeamLogoUrl('');
    setNewTeamTotalPurse('');
    setNewTeamGroupName('');
    setNewTeamOwner1('');
    setNewTeamOwner2('');

    await persistTeams([newTeam]);
  };

  // Delete Team (guards against teams referenced in scheduled/live matches)
  const handleDeleteTeam = async (teamId: string, teamName: string) => {
    if (!window.confirm(`Are you sure you want to delete team "${teamName}"? All assigned players will return to the unassigned pool.`)) {
      return;
    }
    setIsSaving(true);
    setSaveErrorMsg(null);
    try {
      const res = await deleteCricketTeamFromDb(teamId);
      if (!res.ok) {
        alert(res.error || 'Failed to delete team.');
        setSaveErrorMsg(res.error || 'Failed to delete team.');
        return;
      }
      setTeams((prev) => prev.filter((t) => t.id !== teamId));
      setSaveSuccessMsg('Team deleted');
      setTimeout(() => setSaveSuccessMsg((prev) => (prev === 'Team deleted' ? null : prev)), 2200);
    } catch (err: any) {
      setSaveErrorMsg(err?.message || 'Failed to delete team.');
    } finally {
      setIsSaving(false);
    }
  };

  // Assign Player to Team (scoped to active sport + league, checked against activeRule, auto-saved)
  const handleAssignPlayer = (player: PoolPlayer, teamId: string) => {
    if (!hasRulesSet) {
      alert('Please configure and save Team Rules for this category before assigning players.');
      return;
    }
    if (player.paymentStatus && player.paymentStatus !== 'approved') {
      const proceed = window.confirm(
        `⚠️ ${player.name}'s payment status is "${player.paymentStatus}".\n\nDo you still want to add them to this team?`
      );
      if (!proceed) return;
    }

    const targetTeam = activeTeams.find((t) => t.id === teamId);
    if (targetTeam) {
      const alreadyInTarget = targetTeam.players.some((p) => p.id === player.id || p.registrationId === player.id);
      if (!alreadyInTarget) {
        const currentCount = targetTeam.players.length;
        const strictIssues: string[] = [];
        const warnIssues: string[] = [];

        const pushIssue = (msg: string, mode = activeRule.enforcement) => {
          if (mode === 'strict') strictIssues.push(msg);
          else warnIssues.push(msg);
        };

        if (activeRule.maxPlayers !== null && currentCount + 1 > activeRule.maxPlayers) {
          pushIssue(`"${targetTeam.name}" already has ${currentCount}/${activeRule.maxPlayers} players.`);
        }

        const parsedDraftPrice =
          draftSoldPrice.trim() !== '' && !Number.isNaN(Number(draftSoldPrice))
            ? Math.max(0, Number(draftSoldPrice))
            : 0;
        if (targetTeam.totalPurse !== undefined && targetTeam.totalPurse !== null && targetTeam.totalPurse > 0 && parsedDraftPrice > 0) {
          const spent = targetTeam.players.reduce((sum, p) => sum + (Number(p.soldPrice) || 0), 0);
          const remaining = targetTeam.totalPurse - spent;
          if (parsedDraftPrice > remaining) {
            pushIssue(
              `Sold price (${parsedDraftPrice.toLocaleString('en-IN')}) exceeds "${targetTeam.name}" remaining purse (${remaining.toLocaleString('en-IN')}).`,
              'warn'
            );
          }
        }

        // Check dynamic custom rules (Gender, Experience, Tag, Role, League Origin)
        for (const rule of activeRule.customRules || []) {
          const ruleMode = rule.enforcement || activeRule.enforcement;
          const ruleName = getCustomRuleShortLabel(rule);
          const matchCount = targetTeam.players.filter((p) => matchesCustomRule(p as PoolPlayer, rule)).length;
          const addingMatch = matchesCustomRule(player, rule);

          if (addingMatch && rule.max !== null && matchCount + 1 > rule.max) {
            pushIssue(`"${targetTeam.name}" already has ${matchCount}/${rule.max} "${ruleName}" player(s).`, ruleMode);
          }
          if (!addingMatch && activeRule.maxPlayers !== null && rule.min > 0) {
            const needed = Math.max(0, rule.min - matchCount);
            const remainingAfter = activeRule.maxPlayers - (currentCount + 1);
            if (remainingAfter < needed) {
              pushIssue(
                `"${targetTeam.name}" still needs ${needed} "${ruleName}" player(s) (min ${rule.min}) within its ${activeRule.maxPlayers}-player limit.`,
                ruleMode
              );
            }
          }
        }

        if (strictIssues.length > 0) {
          alert(`Cannot add ${player.name}:\n\n${strictIssues.join('\n')}`);
          return;
        }
        if (warnIssues.length > 0) {
          const confirmed = window.confirm(
            `⚠️ Team Composition Warning:\n\n${warnIssues.join('\n')}\n\nAre you sure you want to do this?`
          );
          if (!confirmed) return;
        }

        // Also check if moving this player away from another team in activeTeams leaves that source team below a compulsory min
        const sourceTeam = activeTeams.find(
          (t) => t.id !== teamId && t.players.some((p) => p.id === player.id || p.registrationId === player.id)
        );
        if (sourceTeam && !checkCanLeaveSourceTeam(sourceTeam, player)) {
          return;
        }
      }
    }

    const activeTeamIds = new Set(activeTeams.map((t) => t.id));
    const changedTeams: CricketTeam[] = [];
    const { sourceLeagueTag: _ignoredTag, ...cleanPlayer } = player;

    const nextTeams = teams.map((team) => {
      if (!activeTeamIds.has(team.id)) return team;

      if (team.id === teamId) {
        const exists = team.players.some((p) => p.id === player.id || p.registrationId === player.id);
        if (exists) return team;
        const parsedSoldPrice =
          draftSoldPrice.trim() !== '' && !Number.isNaN(Number(draftSoldPrice))
            ? Math.max(0, Number(draftSoldPrice))
            : null;
        const updated = {
          ...team,
          players: [
            ...team.players,
            { ...cleanPlayer, isCaptain: false, isViceCaptain: false, soldPrice: parsedSoldPrice },
          ],
        };
        changedTeams.push(updated);
        return updated;
      }

      const hadPlayer = team.players.some((p) => p.id === player.id || p.registrationId === player.id);
      if (!hadPlayer) return team;
      const updated = {
        ...team,
        players: team.players.filter((p) => p.id !== player.id && p.registrationId !== player.id),
      };
      changedTeams.push(updated);
      return updated;
    });

    setTeams(nextTeams);
    setActiveAssignPlayerId(null);
    setTeamDropdownSearch('');
    setDraftSoldPrice('');
    void persistTeams(changedTeams);

    const assignedTeam = changedTeams.find((t) => t.id === teamId);
    if (assignedTeam) {
      const assignedPlayer = assignedTeam.players[assignedTeam.players.length - 1];
      const lastSoldPayload = {
        playerName: player.name,
        playerId: player.registrationId || player.id,
        avatarUrl: player.avatarUrl,
        role: player.role,
        centre: player.centre,
        teamName: assignedTeam.name,
        teamColor: assignedTeam.colorCode,
        soldPrice: assignedPlayer?.soldPrice ?? null,
        soldAt: new Date().toISOString(),
      };
      setLastSoldBanner(lastSoldPayload);
      void saveLastSold(lastSoldPayload);
    }

    if (
      auctionSpotlight &&
      (auctionSpotlight.id === player.id ||
        (player.registrationId && auctionSpotlight.registrationId === player.registrationId))
    ) {
      setAuctionSpotlight(null);
      void saveAuctionSpotlight(null);
    }
  };

  // Inline update player's sold price on a team card
  const handleUpdatePlayerPrice = (teamId: string, playerId: string, rawVal: string) => {
    const parsedPrice =
      rawVal.trim() !== '' && !Number.isNaN(Number(rawVal)) ? Math.max(0, Number(rawVal)) : null;
    const changedTeams: CricketTeam[] = [];
    const nextTeams = teams.map((team) => {
      if (team.id !== teamId) return team;
      const updated = {
        ...team,
        players: team.players.map((p) =>
          p.id === playerId || p.registrationId === playerId ? { ...p, soldPrice: parsedPrice } : p
        ),
      };
      changedTeams.push(updated);
      return updated;
    });
    setTeams(nextTeams);
    setEditingPriceKey(null);
    setEditingPriceVal('');
    void persistTeams(changedTeams);
  };

  // Helper to warn/block if removing a player drops a team below a compulsory min rule
  const checkCanLeaveSourceTeam = (sourceTeam: CricketTeam, leavingPlayer: PoolPlayer): boolean => {
    const strictMsgs: string[] = [];
    const warnMsgs: string[] = [];
    for (const rule of activeRule.customRules || []) {
      if (rule.min <= 0) continue;
      if (!matchesCustomRule(leavingPlayer, rule)) continue;
      const remainingMatch = sourceTeam.players.filter(
        (p) => p.id !== leavingPlayer.id && p.registrationId !== leavingPlayer.id && matchesCustomRule(p as PoolPlayer, rule)
      ).length;
      if (remainingMatch < rule.min) {
        const msg = `Removing "${leavingPlayer.name}" leaves "${sourceTeam.name}" with ${remainingMatch}/${rule.min} "${getCustomRuleShortLabel(rule)}" player(s).`;
        if ((rule.enforcement || activeRule.enforcement) === 'strict') strictMsgs.push(msg);
        else warnMsgs.push(msg);
      }
    }
    if (strictMsgs.length > 0) {
      alert(`Cannot remove player:\n\n${strictMsgs.join('\n')}`);
      return false;
    }
    if (warnMsgs.length > 0) {
      return window.confirm(`⚠️ Team Composition Warning:\n\n${warnMsgs.join('\n')}\n\nAre you sure you want to do this?`);
    }
    return true;
  };

  // Remove Player from Team (auto-saved)
  const handleRemovePlayerFromTeam = (teamId: string, playerId: string) => {
    const sourceTeam = teams.find((t) => t.id === teamId);
    const leaving = sourceTeam?.players.find((p) => p.id === playerId || p.registrationId === playerId);
    if (sourceTeam && leaving && !checkCanLeaveSourceTeam(sourceTeam, leaving as PoolPlayer)) {
      return;
    }

    const changedTeams: CricketTeam[] = [];
    const nextTeams = teams.map((team) => {
      if (team.id !== teamId) return team;
      const updated = {
        ...team,
        players: team.players.filter((p) => p.id !== playerId && p.registrationId !== playerId),
      };
      changedTeams.push(updated);
      return updated;
    });
    setTeams(nextTeams);
    void persistTeams(changedTeams);
  };

  // Toggle Captain Status (auto-saved)
  const handleToggleCaptain = (teamId: string, playerId: string) => {
    const changedTeams: CricketTeam[] = [];
    const nextTeams = teams.map((team) => {
      if (team.id !== teamId) return team;
      const updated = {
        ...team,
        players: team.players.map((p) => {
          if (p.id === playerId || p.registrationId === playerId) {
            const willBeCaptain = !p.isCaptain;
            return {
              ...p,
              isCaptain: willBeCaptain,
              isViceCaptain: willBeCaptain ? false : p.isViceCaptain,
            };
          }
          return {
            ...p,
            isCaptain: false,
          };
        }),
      };
      changedTeams.push(updated);
      return updated;
    });
    setTeams(nextTeams);
    void persistTeams(changedTeams);
  };

  // Toggle Vice Captain Status (auto-saved)
  const handleToggleViceCaptain = (teamId: string, playerId: string) => {
    const changedTeams: CricketTeam[] = [];
    const nextTeams = teams.map((team) => {
      if (team.id !== teamId) return team;
      const updated = {
        ...team,
        players: team.players.map((p) => {
          if (p.id === playerId || p.registrationId === playerId) {
            const willBeVc = !p.isViceCaptain;
            return {
              ...p,
              isViceCaptain: willBeVc,
              isCaptain: willBeVc ? false : p.isCaptain,
            };
          }
          return {
            ...p,
            isViceCaptain: false,
          };
        }),
      };
      changedTeams.push(updated);
      return updated;
    });
    setTeams(nextTeams);
    void persistTeams(changedTeams);
  };

  // Auto-Draft / Balance Unassigned Players (respects activeRule limits, scoped to activeTeams, auto-saved)
  const handleAutoDraft = () => {
    if (!hasRulesSet) {
      alert('Please configure and save Team Rules for this category before running Auto-Draft.');
      return;
    }
    if (activeTeams.length === 0) {
      alert('Please create at least one team before running Auto-Draft!');
      return;
    }

    const unassigned = registeredPlayers.filter(
      (p) =>
        p.paymentStatus === 'approved' &&
        !playerAssignmentMap.has(p.id) &&
        (!p.registrationId || !playerAssignmentMap.has(p.registrationId))
    );

    if (unassigned.length === 0) {
      alert('All eligible approved players are already assigned to teams!');
      return;
    }

    const updatedActive = activeTeams.map((t) => ({ ...t, players: [...t.players] }));
    const pool = [...unassigned].sort(() => Math.random() - 0.5);
    const assignedIds = new Set<string>();

    const canAddToTeam = (team: CricketTeam, player: PoolPlayer) => {
      if (activeRule.maxPlayers !== null && team.players.length >= activeRule.maxPlayers) return false;

      for (const rule of activeRule.customRules || []) {
        const matchCount = team.players.filter((p) => matchesCustomRule(p as PoolPlayer, rule)).length;
        const isMatch = matchesCustomRule(player, rule);
        if (isMatch && rule.max !== null && matchCount >= rule.max) return false;
        if (!isMatch && activeRule.maxPlayers !== null && rule.min > 0) {
          const needed = Math.max(0, rule.min - matchCount);
          const remainingAfter = activeRule.maxPlayers - (team.players.length + 1);
          if (remainingAfter < needed) return false;
        }
      }
      return true;
    };

    const pushPlayer = (team: CricketTeam, player: PoolPlayer) => {
      const { sourceLeagueTag: _ignoredTag, ...cleanPlayer } = player;
      team.players.push({ ...cleanPlayer, isCaptain: false, isViceCaptain: false });
      assignedIds.add(player.id);
    };

    let addedCount = 0;

    // 1. Satisfy customRules with min > 0
    for (const rule of activeRule.customRules || []) {
      if (rule.min <= 0) continue;
      for (const team of updatedActive) {
        while (team.players.filter((p) => matchesCustomRule(p as PoolPlayer, rule)).length < rule.min) {
          const candidate = pool.find(
            (p) => !assignedIds.has(p.id) && matchesCustomRule(p, rule) && canAddToTeam(team, p)
          );
          if (!candidate) break;
          pushPlayer(team, candidate);
          addedCount++;
        }
      }
    }

    // 3. Distribute remaining eligible players evenly by smallest squad size
    for (const player of pool) {
      if (assignedIds.has(player.id)) continue;
      const candidates = updatedActive
        .filter((t) => canAddToTeam(t, player))
        .sort((a, b) => a.players.length - b.players.length);
      if (candidates.length === 0) continue;
      pushPlayer(candidates[0], player);
      addedCount++;
    }

    if (addedCount === 0) {
      alert('No players could be auto-drafted without exceeding current team composition rules.');
      return;
    }

    const activeById = new Map(updatedActive.map((t) => [t.id, t]));
    setTeams((prev) => prev.map((t) => activeById.get(t.id) || t));
    void persistTeams(updatedActive);
  };

  // Export Active Teams to CSV
  const handleExportTeams = () => {
    if (activeTeams.length === 0) {
      alert('No teams available to export in this category.');
      return;
    }

    const headers = [
      'Sr No',
      'Team Name',
      'Team Short Code',
      'Sport',
      'League',
      'Player Name',
      'Role',
      'Captaincy',
      'Mobile',
      'Centre',
      'Jersey Size',
      'Custom Jersey Name',
      'Preferred Jersey #',
      'Personal Extra T-Shirt',
      'Cross-Team (+Kit)',
      'Sold Price',
      'Team Total Purse',
      'Team Remaining Purse',
    ];
    const rows: string[][] = [];
    let srNo = 0;

    activeTeams.forEach((team) => {
      const sportLabel = team.sportId || selectedSport;
      const leagueLabel = team.league || (sportLabel === 'cricket' ? 'main' : '-');
      const jerseyInfo = teamJerseyMap.get(team.id);
      const detailMap = new Map(
        (jerseyInfo?.players || []).map((d) => [d.player.registrationId || d.player.id, d])
      );
      const teamPurseStr =
        team.totalPurse !== undefined && team.totalPurse !== null ? String(team.totalPurse) : '-';
      const teamSpent = team.players.reduce((sum, p) => sum + (Number(p.soldPrice) || 0), 0);
      const teamRemainingStr =
        team.totalPurse !== undefined && team.totalPurse !== null ? String(team.totalPurse - teamSpent) : '-';

      if (team.players.length === 0) {
        rows.push([
          '-',
          team.name,
          team.shortName,
          sportLabel,
          leagueLabel,
          '(No Players Assigned)',
          '-',
          '-',
          '-',
          '-',
          '-',
          '-',
          '-',
          '-',
          '-',
          '-',
          teamPurseStr,
          teamRemainingStr,
        ]);
      } else {
        team.players.forEach((player) => {
          srNo += 1;
          let cap = 'Player';
          if (player.isCaptain) cap = 'Captain (C)';
          else if (player.isViceCaptain) cap = 'Vice-Captain (VC)';
          const jd = detailMap.get(player.registrationId || player.id);

          rows.push([
            String(srNo),
            team.name,
            team.shortName,
            sportLabel,
            leagueLabel,
            player.name,
            player.role || 'Player',
            cap,
            player.mobile || '-',
            player.centre || '-',
            jd?.size || 'L',
            jd?.customJerseyName || player.name.toUpperCase(),
            jd?.preferredJerseyNumber || '-',
            jd?.hasExtraTshirt ? 'YES (+1 Personal)' : 'NO',
            jd && jd.otherTeams.length > 0 ? `YES (Also in: ${jd.otherTeams.join(', ')})` : 'NO',
            player.soldPrice !== undefined && player.soldPrice !== null ? String(player.soldPrice) : '-',
            teamPurseStr,
            teamRemainingStr,
          ]);
        });
      }
    });

    const fileSuffix = selectedSport === 'cricket' ? `${selectedSport}_${selectedLeague}` : selectedSport;
    exportTableToCSV(headers, rows, `RPL_Season9_${fileSuffix.toUpperCase()}_Teams.csv`, {
      includeSrNo: false,
    });
  };

  // Import Auction Results CSV (Team Name, Player Name / Mobile, Sold Price, optional Team Purse)
  const handleImportAuctionCSV = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const text = await file.text();
    const parseCsvLine = (line: string): string[] => {
      const out: string[] = [];
      let cur = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') {
            cur += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (ch === ',' && !inQuotes) {
          out.push(cur.trim());
          cur = '';
        } else {
          cur += ch;
        }
      }
      out.push(cur.trim());
      return out;
    };

    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      alert('CSV file must include a header row and at least one data row.');
      return;
    }

    const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase().trim());
    const findCol = (candidates: string[]) =>
      headers.findIndex((h) => candidates.some((c) => h === c || h.includes(c)));

    const teamCol = findCol(['team name', 'team', 'squad']);
    const playerCol = findCol(['player name', 'player', 'full name', 'name']);
    const mobileCol = findCol(['mobile', 'phone', 'contact']);
    const priceCol = findCol(['sold price', 'price', 'bid', 'amount']);
    const purseCol = findCol(['total purse', 'purse', 'budget']);

    if (teamCol === -1 || (playerCol === -1 && mobileCol === -1)) {
      alert('CSV must contain "Team Name" and "Player Name" (or "Mobile") columns.');
      return;
    }

    const cleanPhone10 = (v?: string) => String(v || '').replace(/\D/g, '').slice(-10);
    const normStr = (v?: string) => String(v || '').trim().toLowerCase().replace(/\s+/g, ' ');

    const byMobile = new Map<string, PoolPlayer>();
    const byName = new Map<string, PoolPlayer>();
    registeredPlayers.forEach((p) => {
      const m10 = cleanPhone10(p.mobile);
      if (m10.length === 10) byMobile.set(m10, p);
      if (p.name) byName.set(normStr(p.name), p);
    });

    const workingTeams = teams.map((t) => ({ ...t, players: [...t.players] }));
    const activeIds = new Set(activeTeams.map((t) => t.id));
    const changedTeamIds = new Set<string>();

    let importedCount = 0;
    let createdTeamsCount = 0;
    const unmatched: string[] = [];

    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i]);
      const rawTeam = cols[teamCol]?.trim();
      const rawPlayer = playerCol >= 0 ? cols[playerCol]?.trim() : '';
      const rawMobile = mobileCol >= 0 ? cleanPhone10(cols[mobileCol]) : '';
      const rawPrice = priceCol >= 0 ? cols[priceCol]?.replace(/[^\d.]/g, '') : '';
      const rawPurse = purseCol >= 0 ? cols[purseCol]?.replace(/[^\d.]/g, '') : '';

      if (!rawTeam || (!rawPlayer && !rawMobile)) continue;

      const matchedPlayer =
        (rawMobile.length === 10 ? byMobile.get(rawMobile) : undefined) ||
        (rawPlayer ? byName.get(normStr(rawPlayer)) : undefined);
      if (!matchedPlayer) {
        unmatched.push(rawPlayer || rawMobile);
        continue;
      }

      let targetTeam = workingTeams.find(
        (t) => activeIds.has(t.id) && normStr(t.name) === normStr(rawTeam)
      );
      if (!targetTeam) {
        const shortName =
          rawTeam
            .split(' ')
            .map((w) => w[0])
            .join('')
            .substring(0, 3)
            .toUpperCase() || 'TEAM';
        const autoColor = COLOR_PRESETS[workingTeams.filter((t) => activeIds.has(t.id)).length % COLOR_PRESETS.length].hex;
        targetTeam = {
          id: `team-${Date.now()}-${Math.random().toString(36).substring(2, 6)}-${i}`,
          name: rawTeam,
          shortName,
          colorCode: autoColor,
          sportId: selectedSport,
          league: selectedSport === 'cricket' ? selectedLeague : null,
          totalPurse: rawPurse ? Number(rawPurse) : null,
          players: [],
        };
        workingTeams.push(targetTeam);
        activeIds.add(targetTeam.id);
        createdTeamsCount++;
      } else if (rawPurse && (targetTeam.totalPurse === undefined || targetTeam.totalPurse === null)) {
        targetTeam.totalPurse = Number(rawPurse);
      }

      // Remove from any other team in active category first
      workingTeams.forEach((t) => {
        if (!activeIds.has(t.id) || t.id === targetTeam!.id) return;
        const before = t.players.length;
        t.players = t.players.filter(
          (p) => p.id !== matchedPlayer.id && p.registrationId !== matchedPlayer.id
        );
        if (t.players.length !== before) changedTeamIds.add(t.id);
      });

      const soldPrice = rawPrice !== '' && !Number.isNaN(Number(rawPrice)) ? Math.max(0, Number(rawPrice)) : null;
      const existingIdx = targetTeam.players.findIndex(
        (p) => p.id === matchedPlayer.id || p.registrationId === matchedPlayer.id
      );
      if (existingIdx >= 0) {
        targetTeam.players[existingIdx] = {
          ...targetTeam.players[existingIdx],
          soldPrice: soldPrice ?? targetTeam.players[existingIdx].soldPrice ?? null,
        };
      } else {
        const { sourceLeagueTag: _ignoredTag, ...cleanP } = matchedPlayer;
        targetTeam.players.push({
          ...cleanP,
          isCaptain: false,
          isViceCaptain: false,
          soldPrice,
        });
      }
      changedTeamIds.add(targetTeam.id);
      importedCount++;
    }

    if (changedTeamIds.size > 0) {
      setTeams(workingTeams);
      await persistTeams(workingTeams.filter((t) => changedTeamIds.has(t.id)));
    }

    const unmatchedNote =
      unmatched.length > 0
        ? `\n\nUnmatched (${unmatched.length}): ${unmatched.slice(0, 8).join(', ')}${unmatched.length > 8 ? '...' : ''}`
        : '';
    alert(
      `Auction CSV Import Complete!\n• Players assigned: ${importedCount}\n• New teams created: ${createdTeamsCount}${unmatchedNote}`
    );
  };

  const activeSportMeta = AVAILABLE_SPORTS.find((s) => s.id === selectedSport);
  const activeLeagueMeta = CRICKET_LEAGUES.find((l) => l.id === selectedLeague);

  return (
    <div className="space-y-6 pb-20">
      {/* Top Banner & Sport Selector Ribbon */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-sm space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center space-x-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-white shadow-md shadow-amber-500/20 shrink-0">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">RPL Team Maker</h2>
                <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-extrabold text-[10px] uppercase tracking-wider border border-amber-300">
                  {activeTeams.length}
                  {activeRule.targetTeams ? ` / ${activeRule.targetTeams}` : ''} Teams
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 font-bold text-[10px] border border-slate-200 flex items-center space-x-1">
                  {isSaving ? (
                    <>
                      <RefreshCw className="w-3 h-3 animate-spin text-amber-500" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      <span>Auto-Save On</span>
                    </>
                  )}
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                Draft and assign registered tournament players into official teams. Changes save automatically to MySQL.
              </p>
            </div>
          </div>

          {/* Global Actions */}
          <div className="flex flex-wrap lg:flex-nowrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                void loadTeams();
                onRefresh?.();
              }}
              disabled={isLoadingTeams}
              className="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold transition-all flex items-center space-x-1 shadow-xs cursor-pointer active:scale-95 disabled:opacity-50 whitespace-nowrap"
              title="Sync latest teams & registrations"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-slate-600 ${isLoadingTeams ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setDraftRules(teamRules);
                setIsRulesModalOpen(true);
              }}
              className="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold transition-all flex items-center space-x-1 shadow-xs cursor-pointer active:scale-95 whitespace-nowrap"
              title="Configure team size & female player rules"
            >
              <Settings className="w-3.5 h-3.5 text-slate-600" />
              <span>Team Rules</span>
            </button>

            <button
              type="button"
              onClick={handleToggleShowPrices}
              className={`px-2.5 py-2 rounded-xl text-[11px] font-bold transition-all flex items-center space-x-1 shadow-xs cursor-pointer border whitespace-nowrap ${
                showPricesOnSquad
                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-600 border-slate-200'
              }`}
              title="Toggle whether auction sold prices & purses are visible on public /squad page"
            >
              {showPricesOnSquad ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>/squad Prices: {showPricesOnSquad ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleSquadPublished}
              className={`px-2.5 py-2 rounded-xl text-[11px] font-bold transition-all flex items-center space-x-1 shadow-xs cursor-pointer border whitespace-nowrap ${
                squadPublished
                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                  : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
              }`}
              title="Publish or hide squads on public /squad page (shows coming-soon notice when OFF)"
            >
              {squadPublished ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>/squad: {squadPublished ? 'LIVE' : 'HIDDEN'}</span>
            </button>

            <input
              ref={importCsvInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleImportAuctionCSV}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => importCsvInputRef.current?.click()}
              className="px-2.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-[11px] font-bold transition-all flex items-center space-x-1 shadow-xs cursor-pointer active:scale-95 whitespace-nowrap"
              title="Import Auction CSV (Team Name, Player Name / Mobile, Sold Price)"
            >
              <Upload className="w-3.5 h-3.5 text-indigo-600" />
              <span>Import CSV</span>
            </button>

            <button
              type="button"
              onClick={handleExportTeams}
              className="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold transition-all flex items-center space-x-1 shadow-xs cursor-pointer active:scale-95 whitespace-nowrap"
              title="Download Team Sheets as CSV"
            >
              <Download className="w-3.5 h-3.5 text-slate-600" />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              disabled={!hasRulesSet}
              onClick={openCreateTeamModal}
              title={!hasRulesSet ? 'Configure & save Team Rules for this category first' : 'Create a new team'}
              className={`px-3 py-2 rounded-xl text-[11px] font-extrabold transition-all flex items-center space-x-1 whitespace-nowrap ${
                hasRulesSet
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shadow-md shadow-amber-500/20 cursor-pointer active:scale-95'
                  : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Team</span>
            </button>
          </div>
        </div>

        {/* Rules Required Banner */}
        {!hasRulesSet && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold">
            <div className="flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Team rules are not set for <strong>{selectedSport === 'cricket' ? activeLeagueMeta?.name : activeSportMeta?.name}</strong> yet. Set &amp; save rules before creating teams or assigning players.
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setDraftRules(teamRules);
                setIsRulesModalOpen(true);
              }}
              className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-extrabold text-[11px] shrink-0 cursor-pointer"
            >
              Set Rules Now
            </button>
          </div>
        )}

        {/* Save Notification / Error alerts */}
        {saveSuccessMsg && (
          <div className="flex items-center space-x-2 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold animate-fadeIn">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{saveSuccessMsg}</span>
          </div>
        )}
        {saveErrorMsg && (
          <div className="flex items-center space-x-2 p-3 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs font-bold">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{saveErrorMsg}</span>
          </div>
        )}

        {/* Sport Navigation Tabs */}
        <div className="space-y-3 border-t border-slate-100 pt-3">
          <div className="flex items-center space-x-2 overflow-x-auto pb-1 mobile-hide-scrollbar">
            {AVAILABLE_SPORTS.map((sport) => {
              const isSelected = selectedSport === sport.id;
              const sportTeamCount = teams.filter((t) => (t.sportId || 'cricket') === sport.id).length;
              return (
                <button
                  key={sport.id}
                  type="button"
                  onClick={() => {
                    setSelectedSport(sport.id);
                    setActiveAssignPlayerId(null);
                    setPoolFilter('all');
                  }}
                  className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all flex items-center space-x-2 shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-slate-900 text-amber-300 shadow-sm'
                      : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200/60'
                  }`}
                >
                  <span>{sport.icon}</span>
                  <span>{sport.name}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                      isSelected ? 'bg-amber-400/20 text-amber-200' : 'bg-slate-200/70 text-slate-600'
                    }`}
                  >
                    {sportTeamCount}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Cricket League Sub-Tabs */}
          {selectedSport === 'cricket' && (
            <div className="flex flex-wrap items-center gap-2 bg-slate-50/80 p-2 rounded-2xl border border-slate-200/70">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 px-2">
                League:
              </span>
              {CRICKET_LEAGUES.map((league) => {
                const isSelected = selectedLeague === league.id;
                const leagueTeamCount = teams.filter(
                  (t) => (t.sportId || 'cricket') === 'cricket' && (t.league || 'main') === league.id
                ).length;
                return (
                  <button
                    key={league.id}
                    type="button"
                    onClick={() => {
                      setSelectedLeague(league.id);
                      setActiveAssignPlayerId(null);
                      setPoolFilter('all');
                    }}
                    title={league.subtitle}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 cursor-pointer ${
                      isSelected
                        ? 'bg-amber-500 text-slate-950 shadow-xs'
                        : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200/80'
                    }`}
                  >
                    <span>{league.name}</span>
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                        isSelected ? 'bg-slate-950/15 text-slate-950' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {leagueTeamCount}
                    </span>
                  </button>
                );
              })}
              {selectedLeague === 'main' && (
                <span className="text-[11px] font-medium text-slate-500 ml-auto px-2 hidden sm:inline">
                  Women&apos;s &amp; Kaccha-Pakka players can also be drafted into Main teams
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Live "Up Next in Auction" Banner */}
      {auctionSpotlight && (
        <div className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/15 border border-amber-300 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="px-2.5 py-1 rounded-full bg-amber-500 text-white text-[10px] font-black uppercase tracking-wider flex items-center gap-1 shrink-0">
              <Zap className="w-3 h-3 fill-white" />
              Up Next on /squad
            </span>
            <span className="text-xs font-extrabold text-slate-900 truncate">
              {auctionSpotlight.name}
            </span>
            {auctionSpotlight.role && (
              <span className="text-[11px] font-semibold text-slate-600">
                ({auctionSpotlight.role}{auctionSpotlight.centre ? ` • ${auctionSpotlight.centre}` : ''})
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => handleToggleAuctionSpotlight(null)}
            className="px-3 py-1 rounded-xl bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-300 text-xs font-bold text-slate-700 hover:text-rose-700 cursor-pointer transition-colors"
          >
            Clear Spotlight
          </button>
        </div>
      )}

      {lastSoldBanner && (
        <div className={`px-4 py-2.5 rounded-2xl border flex items-center justify-between gap-3 shadow-2xs ${
          lastSoldBanner.teamName === 'UNSOLD'
            ? 'bg-rose-50 border-rose-200'
            : 'bg-emerald-50 border-emerald-200'
        }`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <span className={`px-2 py-0.5 rounded-full text-white text-[10px] font-black uppercase tracking-wider shrink-0 ${
              lastSoldBanner.teamName === 'UNSOLD' ? 'bg-rose-600' : 'bg-emerald-600'
            }`}>
              {lastSoldBanner.teamName === 'UNSOLD' ? '🔨 Unsold on /squad' : '🔨 Last Sold on /squad'}
            </span>
            <span className="text-xs font-extrabold text-slate-900 truncate">
              {lastSoldBanner.playerName}
            </span>
            {lastSoldBanner.teamName !== 'UNSOLD' && (
              <span className="text-xs font-bold text-emerald-800 truncate">
                → {lastSoldBanner.teamName}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setLastSoldBanner(null);
              void saveLastSold(null);
            }}
            className={`px-3 py-1 rounded-xl bg-white border text-xs font-bold cursor-pointer shrink-0 transition-colors ${
              lastSoldBanner.teamName === 'UNSOLD'
                ? 'hover:bg-rose-100 border-rose-300 text-rose-900'
                : 'hover:bg-emerald-100 border-emerald-300 text-emerald-900'
            }`}
          >
            Clear Banner
          </button>
        </div>
      )}

      {/* Main Two-Column Layout: Player Pool (Left) + Teams Cards (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Registered Players Pool (5 Cols on LG) */}
        <div className="lg:col-span-5 bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Shield className="w-4 h-4 text-amber-600" />
              <h3 className="font-extrabold text-sm text-slate-900">
                Registered Players ({registeredPlayers.length})
              </h3>
            </div>
            <span className="text-[11px] font-semibold text-slate-400">
              {filteredPlayerPool.length} displayed
            </span>
          </div>

          {/* Search & Filter Bar */}
          <div className="space-y-2">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search player by name, phone, city..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all"
              />
            </div>

            {/* Quick Status Filter Pills */}
            <div className="flex items-center space-x-1.5">
              <button
                type="button"
                onClick={() => setPoolFilter('all')}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                  poolFilter === 'all'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                All ({registeredPlayers.length})
              </button>
              <button
                type="button"
                onClick={() => setPoolFilter('unassigned')}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                  poolFilter === 'unassigned'
                    ? 'bg-amber-500 text-slate-950 font-black'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Unassigned (
                {
                  registeredPlayers.filter(
                    (p) => !playerAssignmentMap.has(p.id) && (!p.registrationId || !playerAssignmentMap.has(p.registrationId))
                  ).length
                }
                )
              </button>
              <button
                type="button"
                onClick={() => setPoolFilter('assigned')}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                  poolFilter === 'assigned'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Assigned (
                {
                  registeredPlayers.filter(
                    (p) => playerAssignmentMap.has(p.id) || (p.registrationId && playerAssignmentMap.has(p.registrationId))
                  ).length
                }
                )
              </button>
            </div>
          </div>

          {/* Players List Container */}
          <div className="space-y-2 max-h-[620px] overflow-y-auto pr-1">
            {filteredPlayerPool.length === 0 ? (
              <div className="text-center py-12 px-4 border-2 border-dashed border-slate-200 rounded-2xl">
                <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-xs font-bold text-slate-600">No players found</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {searchTerm
                    ? 'Try adjusting your search criteria'
                    : `No registrations found for ${selectedSport === 'cricket' ? activeLeagueMeta?.name : activeSportMeta?.name}`}
                </p>
              </div>
            ) : (
              filteredPlayerPool.map((player) => {
                const assigned = playerAssignmentMap.get(player.id) || (player.registrationId ? playerAssignmentMap.get(player.registrationId) : null);
                const otherLeagueTeams =
                  otherCricketLeagueMap.get(player.id) ||
                  (player.registrationId ? otherCricketLeagueMap.get(player.registrationId) : undefined);
                const isDropdownOpen = activeAssignPlayerId === player.id;
                const isWaitlist = String(player.paymentStatus || '').toLowerCase() === 'waitlist';
                const isPaymentPending = !isWaitlist && player.paymentStatus !== 'approved';
                const isBlockedByStatus = (isWaitlist || isPaymentPending) && !isSuperAdmin;

                return (
                  <div
                    key={player.id}
                    className={`p-3 rounded-2xl border transition-all flex flex-wrap items-center justify-between gap-3 ${
                      assigned
                        ? 'bg-slate-50/70 border-slate-200/60'
                        : isBlockedByStatus
                        ? 'bg-slate-50/40 border-slate-200/80 shadow-2xs'
                        : 'bg-white border-slate-200 hover:border-amber-400 shadow-2xs hover:shadow-xs'
                    }`}
                  >
                    {/* Player Info */}
                    <div className="flex items-center space-x-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-slate-100 to-slate-200 border border-slate-200 flex items-center justify-center font-extrabold text-xs text-slate-700 shrink-0 overflow-hidden relative">
                        <span>
                          {player.name
                            .split(' ')
                            .map((n) => n[0])
                            .slice(0, 2)
                            .join('')
                            .toUpperCase()}
                        </span>
                        {player.avatarUrl && (
                          <img
                            src={getDriveDirectImageUrl(player.avatarUrl)}
                            alt={player.name}
                            referrerPolicy="no-referrer"
                            className="absolute inset-0 w-full h-full object-cover"
                            onError={(e) => {
                              (e.target as HTMLElement).style.display = 'none';
                            }}
                          />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center space-x-1.5 flex-wrap gap-y-1">
                          <h4 className="text-xs font-bold text-slate-900 truncate">{player.name}</h4>
                          <span className="px-1.5 py-0.2 rounded-md bg-slate-100 text-slate-600 font-mono text-[9px] shrink-0">
                            {player.role || 'Player'}
                          </span>
                          {player.sourceLeagueTag === 'womens' && (
                            <span className="px-1.5 py-0.2 rounded-md bg-pink-50 text-pink-700 border border-pink-200 font-bold text-[9px] shrink-0">
                              Women&apos;s
                            </span>
                          )}
                          {player.sourceLeagueTag === 'kaccha-pakka' && (
                            <span className="px-1.5 py-0.2 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold text-[9px] shrink-0">
                              Kaccha-Pakka
                            </span>
                          )}
                          {otherLeagueTeams && otherLeagueTeams.length > 0 && (
                            <span
                              className="px-1.5 py-0.2 rounded-md bg-violet-50 text-violet-700 border border-violet-200 font-bold text-[9px] shrink-0"
                              title={`Already drafted in: ${otherLeagueTeams.join(', ')}`}
                            >
                              Also in: {otherLeagueTeams.join(', ')}
                            </span>
                          )}
                          {isWaitlist && (
                            <span className="px-1.5 py-0.2 rounded-md bg-orange-50 text-orange-800 border border-orange-200 font-bold text-[9px] shrink-0">
                              Waitlist
                            </span>
                          )}
                          {isPaymentPending && (
                            <span className="px-1.5 py-0.2 rounded-md bg-amber-50 text-amber-700 border border-amber-200 font-bold text-[9px] shrink-0">
                              Payment Pending
                            </span>
                          )}
                        </div>
                        <div className="flex items-center space-x-2 text-[10px] text-slate-400 font-medium mt-0.5">
                          {player.centre && (
                            <span className="flex items-center space-x-0.5 truncate">
                              <MapPin className="w-2.5 h-2.5 text-slate-400" />
                              <span className="truncate">{player.centre}</span>
                            </span>
                          )}
                          {player.mobile && (
                            <span className="flex items-center space-x-0.5">
                              <Phone className="w-2.5 h-2.5 text-slate-400" />
                              <span>{player.mobile}</span>
                            </span>
                          )}
                        </div>
                        {(() => {
                          const hist = getHistoricalCricketStats(player.registrationId, player.name);
                          if (!hist) return null;
                          const parts: string[] = [];
                          if (hist.batting) parts.push(`${hist.batting.matches}M • ${hist.batting.runs}R (${hist.batting.sr} SR)`);
                          if (hist.bowling) parts.push(`${hist.bowling.wickets}W (${hist.bowling.eco} Eco)`);
                          if (hist.fielding && hist.fielding.catches > 0) parts.push(`${hist.fielding.catches}C`);
                          if (parts.length === 0) return null;
                          return (
                            <div className="mt-1 inline-flex items-center px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200/80 text-[9px] font-mono font-bold text-amber-900">
                              S6–S8: {parts.join(' | ')}
                            </div>
                          );
                        })()}
                      </div>
                    </div>

                    {/* Action / Assignment Pill */}
                    <div className="relative shrink-0 flex items-center gap-1.5 w-full justify-end pt-1.5 border-t border-slate-100">
                      {!assigned && (() => {
                        const isUpNext =
                          Boolean(auctionSpotlight) &&
                          (auctionSpotlight?.id === player.id ||
                            (Boolean(player.registrationId) &&
                              auctionSpotlight?.registrationId === player.registrationId));
                        return (
                          <button
                            type="button"
                            onClick={() => handleToggleAuctionSpotlight(player)}
                            title={isUpNext ? 'Remove from Up Next in Auction' : 'Highlight as Up Next in Auction on /squad'}
                            className={`px-2 py-1 rounded-xl text-[10px] font-bold border transition-all flex items-center gap-1 cursor-pointer ${
                              isUpNext
                                ? 'bg-orange-500 text-white border-orange-500 shadow-xs'
                                : 'bg-white hover:bg-orange-50 text-slate-600 hover:text-orange-700 border-slate-200 hover:border-orange-300'
                            }`}
                          >
                            <Zap className={`w-3 h-3 ${isUpNext ? 'fill-white text-white' : 'text-orange-500'}`} />
                            <span className="hidden sm:inline">{isUpNext ? 'Up Next' : 'Next'}</span>
                          </button>
                        );
                      })()}
                      {assigned ? (
                        <div className="flex items-center space-x-1">
                          <span className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-[10px] whitespace-nowrap">
                            {assigned.teamName}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemovePlayerFromTeam(assigned.teamId, player.id)}
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Remove from team"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : !hasRulesSet ? (
                        <div title="Configure & save Team Rules for this league before assigning players">
                          <button
                            type="button"
                            disabled
                            className="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-400 border border-slate-200 font-bold text-[10px] flex items-center space-x-1 cursor-not-allowed select-none opacity-60"
                          >
                            <UserPlus className="w-3 h-3 text-slate-400" />
                            <span>Set Rules First</span>
                          </button>
                        </div>
                      ) : isBlockedByStatus ? (
                        <div title={isWaitlist ? 'Waitlisted player — only Super Admin can draft waitlisted players' : 'Payment pending verification — only Super Admin can draft until payment is approved'}>
                          <button
                            type="button"
                            disabled
                            className="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-400 border border-slate-200 font-bold text-[10px] flex items-center space-x-1 cursor-not-allowed select-none opacity-60"
                          >
                            <UserPlus className="w-3 h-3 text-slate-400" />
                            <span>Add to Team</span>
                            <ChevronDown className="w-2.5 h-2.5 ml-0.5 opacity-30" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          {auctionSpotlight?.id === player.id && (
                            <button
                              type="button"
                              onClick={() => {
                                const unsoldPayload = {
                                  playerName: player.name,
                                  playerId: player.registrationId || player.id,
                                  avatarUrl: player.avatarUrl,
                                  role: player.role,
                                  centre: player.centre,
                                  teamName: 'UNSOLD',
                                  teamColor: '#E11D48',
                                  soldPrice: null,
                                  soldAt: new Date().toISOString(),
                                };
                                setLastSoldBanner(unsoldPayload);
                                void saveLastSold(unsoldPayload);
                                void handleToggleAuctionSpotlight(null);
                              }}
                              className="px-2 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200/80 font-bold text-[10px] transition-all cursor-pointer active:scale-95"
                              title="Mark as Unsold in Auction Spotlight (stays in pool for next round)"
                            >
                              Unsold
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setDraftSoldPrice('');
                              setTeamDropdownSearch('');
                              setActiveAssignPlayerId(isDropdownOpen ? null : player.id);
                            }}
                            className="px-2.5 py-1 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200/80 font-bold text-[10px] transition-all flex items-center space-x-1 cursor-pointer active:scale-95 shadow-2xs"
                          >
                            <UserPlus className="w-3 h-3 text-amber-600" />
                            <span>Add to Team</span>
                            <ChevronDown className="w-2.5 h-2.5 ml-0.5 opacity-60" />
                          </button>

                          {/* Quick Team Selection Modal */}
                          {isDropdownOpen && (
                            <div
                              className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
                              onClick={() => setActiveAssignPlayerId(null)}
                            >
                              <div
                                className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg p-5 space-y-4 animate-fadeIn"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                                  <div className="min-w-0">
                                    <p className="text-[10px] font-black uppercase tracking-wider text-amber-600">
                                      Assign Player to Team
                                    </p>
                                    <h3 className="text-base font-extrabold text-slate-900 truncate">
                                      {player.name}
                                    </h3>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => setActiveAssignPlayerId(null)}
                                    className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                                    aria-label="Close"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                  <div>
                                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                                      Search Team ({activeTeams.length})
                                    </label>
                                    <input
                                      type="text"
                                      autoFocus
                                      placeholder="Type team name..."
                                      value={teamDropdownSearch}
                                      onChange={(e) => setTeamDropdownSearch(e.target.value)}
                                      className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-900 focus:outline-none focus:border-amber-500"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                                      Sold Price (Optional)
                                    </label>
                                    <input
                                      type="number"
                                      min={0}
                                      placeholder="e.g. 5000"
                                      value={draftSoldPrice}
                                      onChange={(e) => setDraftSoldPrice(e.target.value)}
                                      className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-900 focus:outline-none focus:border-amber-500"
                                    />
                                  </div>
                                </div>

                                {activeTeams.length === 0 ? (
                                  <p className="py-4 text-center text-xs text-slate-400">Create a team first</p>
                                ) : (
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
                                    {activeTeams
                                      .filter((t) => {
                                        const q = teamDropdownSearch.trim().toLowerCase();
                                        if (!q) return true;
                                        return (
                                          t.name.toLowerCase().includes(q) ||
                                          (t.shortName && t.shortName.toLowerCase().includes(q))
                                        );
                                      })
                                      .map((t) => (
                                        <button
                                          key={t.id}
                                          type="button"
                                          onClick={() => handleAssignPlayer(player, t.id)}
                                          className="w-full text-left px-3 py-2 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-amber-50 hover:border-amber-300 text-xs font-bold text-slate-800 transition-colors flex items-center justify-between cursor-pointer"
                                        >
                                          <div className="flex items-center space-x-2 truncate">
                                            <span
                                              className="w-3 h-3 rounded-full shrink-0"
                                              style={{ backgroundColor: t.colorCode }}
                                            />
                                            <span className="truncate">{t.name}</span>
                                          </div>
                                          <span className="text-[10px] text-slate-500 font-mono shrink-0 ml-2">
                                            {t.players.length}
                                          </span>
                                        </button>
                                      ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Teams Board (7 Cols on LG) */}
        <div className="lg:col-span-7 space-y-5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h3 className="font-extrabold text-base text-slate-900 tracking-tight">
                {selectedSport === 'cricket' ? activeLeagueMeta?.name : activeSportMeta?.name} Teams &amp; Squads ({activeTeams.length})
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                Click Captain or Vice-Captain toggles on assigned players to set leadership.
              </p>
            </div>

            <div className="flex items-center space-x-2">
              {activeTeams.length > 0 && (
                <button
                  type="button"
                  disabled={!hasRulesSet}
                  onClick={handleAutoDraft}
                  className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all flex items-center space-x-1.5 ${
                    hasRulesSet
                      ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer active:scale-95'
                      : 'bg-slate-100 text-slate-400 cursor-not-allowed opacity-60'
                  }`}
                  title={!hasRulesSet ? 'Set Team Rules first' : 'Randomly distribute unassigned approved players across teams in this view'}
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>Auto-Draft</span>
                </button>
              )}
              <button
                type="button"
                disabled={!hasRulesSet}
                onClick={openCreateTeamModal}
                className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all flex items-center space-x-1.5 ${
                  hasRulesSet
                    ? 'bg-amber-500 hover:bg-amber-600 text-slate-950 shadow-xs cursor-pointer active:scale-95'
                    : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                }`}
                title={!hasRulesSet ? 'Set Team Rules first' : 'Add a new team'}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Team</span>
              </button>
            </div>
          </div>

          {/* Teams Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeTeams.length === 0 ? (
              <div className="col-span-full bg-white rounded-3xl p-8 border border-slate-200 text-center space-y-3">
                <Trophy className="w-10 h-10 text-amber-500 mx-auto" />
                <h4 className="font-extrabold text-sm text-slate-800">
                  No {selectedSport === 'cricket' ? activeLeagueMeta?.name : activeSportMeta?.name} Teams Yet
                </h4>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  {hasRulesSet
                    ? 'Click "+ New Team" above to create your first team in this category and start drafting players.'
                    : 'Set and save Team Rules for this category first, then create your teams.'}
                </p>
                {hasRulesSet ? (
                  <button
                    type="button"
                    onClick={openCreateTeamModal}
                    className="px-4 py-2 rounded-xl bg-slate-900 text-amber-300 font-bold text-xs cursor-pointer hover:bg-slate-800"
                  >
                    Create Team Now
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftRules(teamRules);
                      setIsRulesModalOpen(true);
                    }}
                    className="px-4 py-2 rounded-xl bg-slate-900 text-amber-300 font-bold text-xs cursor-pointer hover:bg-slate-800"
                  >
                    Set Rules Now
                  </button>
                )}
              </div>
            ) : (
              activeTeams.map((team) => {
                const playersOver = activeRule.maxPlayers !== null && team.players.length > activeRule.maxPlayers;

                return (
                <div
                  key={team.id}
                  className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden flex flex-col hover:border-slate-300 transition-all"
                >
                  {/* Team Card Header Banner */}
                  <div
                    className="p-4 flex items-center justify-between text-white"
                    style={{ backgroundColor: team.colorCode || '#D97706' }}
                  >
                    <div className="flex items-center space-x-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-black/20 backdrop-blur-xs flex items-center justify-center font-extrabold text-xs text-white border border-white/20 shrink-0 overflow-hidden relative">
                        <span>{team.shortName || team.name.substring(0, 2).toUpperCase()}</span>
                        {team.logoUrl && (
                          <img
                            src={getDriveDirectImageUrl(team.logoUrl)}
                            alt={team.name}
                            referrerPolicy="no-referrer"
                            className="absolute inset-0 w-full h-full object-cover bg-white"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                          />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-extrabold text-sm text-white tracking-tight truncate drop-shadow-xs">
                          {team.name}
                        </h4>
                        <div className="flex items-center space-x-1.5 flex-wrap gap-y-0.5 mt-0.5">
                          <span
                            className={`text-[10px] font-semibold uppercase tracking-wider ${
                              playersOver ? 'text-rose-200 font-extrabold' : 'text-white/85'
                            }`}
                          >
                            {team.players.length}
                            {activeRule.maxPlayers ? `/${activeRule.maxPlayers}` : ''} Players
                          </span>
                          {team.groupName && (
                            <span className="px-1.5 py-0.2 rounded bg-white/20 text-white text-[9px] font-black uppercase tracking-wider">
                              {team.groupName}
                            </span>
                          )}
                          {(activeRule.customRules || []).map((cRule) => {
                            const cnt = team.players.filter((p) => matchesCustomRule(p as PoolPlayer, cRule)).length;
                            const missing = cnt < cRule.min;
                            const over = cRule.max !== null && cnt > cRule.max;
                            return (
                              <span
                                key={cRule.id}
                                className={`px-1.5 py-0.2 rounded text-[9px] font-extrabold ${
                                  over
                                    ? 'bg-rose-500/90 text-white'
                                    : missing
                                    ? 'bg-black/30 text-amber-200'
                                    : 'bg-emerald-500/90 text-white'
                                }`}
                              >
                                {getCustomRuleShortLabel(cRule)}: {cnt}
                                {cRule.max !== null ? `/${cRule.max}` : cRule.min > 0 ? `/${cRule.min}` : ''}
                                {missing ? ' (Req)' : ''}
                              </span>
                            );
                          })}
                          {team.players.length > 0 && !team.players.some((p) => p.isCaptain) && (
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-extrabold bg-black/30 text-amber-200">
                              No C
                            </span>
                          )}
                          {team.players.length > 0 && !team.players.some((p) => p.isViceCaptain) && (
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-extrabold bg-black/25 text-white/80">
                              No VC
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center space-x-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditTeamModal(team)}
                        className="p-1.5 rounded-xl bg-black/20 hover:bg-black/40 text-white/85 hover:text-white transition-all cursor-pointer"
                        title="Edit team details"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTeam(team.id, team.name)}
                        className="p-1.5 rounded-xl bg-black/20 hover:bg-black/40 text-white/80 hover:text-white transition-all cursor-pointer"
                        title="Delete team"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Team Purse Summary Strip */}
                  {team.totalPurse !== undefined && team.totalPurse !== null && team.totalPurse > 0 && (() => {
                    const spent = team.players.reduce((sum, p) => sum + (Number(p.soldPrice) || 0), 0);
                    const remaining = team.totalPurse - spent;
                    return (
                      <div className="px-3.5 py-2 bg-amber-50/70 border-b border-amber-200/70 flex items-center justify-between gap-2 text-[10px] font-bold flex-wrap">
                        <span className="text-slate-700">
                          Purse: <span className="font-mono text-slate-900">{team.totalPurse.toLocaleString('en-IN')}</span>
                        </span>
                        <span className="text-slate-600">
                          Spent: <span className="font-mono text-amber-800">{spent.toLocaleString('en-IN')}</span>
                        </span>
                        <span className={remaining < 0 ? 'text-rose-700' : 'text-emerald-700'}>
                          Left: <span className="font-mono font-extrabold">{remaining.toLocaleString('en-IN')}</span>
                        </span>
                      </div>
                    );
                  })()}

                  {/* Team Jersey Summary Strip */}
                  {(() => {
                    const jInfo = teamJerseyMap.get(team.id);
                    if (!jInfo || jInfo.totalKits === 0) return null;
                    const sizeParts = JERSEY_SIZES.filter((s) => (jInfo.sizeCounts[s] || 0) > 0).map(
                      (s) => `${s}:${jInfo.sizeCounts[s]}`
                    );
                    return (
                      <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200/80 flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center space-x-1.5 text-[10px] font-bold text-slate-700">
                          <Shirt className="w-3 h-3 text-amber-600 shrink-0" />
                          <span>{jInfo.totalKits} Team Kits</span>
                          <span className="text-slate-400 font-mono text-[9px]">
                            ({sizeParts.join(' • ')})
                          </span>
                        </div>
                        {jInfo.crossTeamCount > 0 && (
                          <span
                            className="px-1.5 py-0.5 rounded-md bg-violet-50 text-violet-700 border border-violet-200 font-extrabold text-[9px]"
                            title="Players in this team who are also in another team (require 1 kit per team)"
                          >
                            +{jInfo.crossTeamCount} Cross-Team
                          </span>
                        )}
                      </div>
                    );
                  })()}

                  {/* Team Squad List */}
                  <div className="p-3.5 flex-1 space-y-1.5 max-h-[300px] overflow-y-auto">
                    {team.players.length === 0 ? (
                      <div className="text-center py-8 text-slate-400">
                        <UserPlus className="w-6 h-6 mx-auto mb-1 opacity-40" />
                        <p className="text-xs font-semibold">No players drafted yet</p>
                        <p className="text-[10px] opacity-75">Add players from the left pool</p>
                      </div>
                    ) : (
                      team.players.map((player) => {
                        const jInfo = teamJerseyMap.get(team.id);
                        const jDetail = jInfo?.players.find(
                          (d) => (d.player.registrationId || d.player.id) === (player.registrationId || player.id)
                        );
                        return (
                        <div
                          key={player.id}
                          className="p-2 rounded-xl bg-slate-50 border border-slate-200/60 flex items-center justify-between gap-2 hover:bg-slate-100/60 transition-colors"
                        >
                          <div className="flex items-center space-x-2 min-w-0">
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-400 shrink-0" />
                            <div className="min-w-0">
                              <div className="flex items-center space-x-1.5 min-w-0">
                                <span className="font-bold text-xs text-slate-800 truncate">{player.name}</span>
                                {player.isCaptain && (
                                  <span className="px-1.5 py-0.2 rounded-md bg-amber-400 text-slate-950 font-black text-[9px] tracking-wider uppercase shrink-0">
                                    C
                                  </span>
                                )}
                                {player.isViceCaptain && (
                                  <span className="px-1.5 py-0.2 rounded-md bg-cyan-600 text-white font-black text-[9px] tracking-wider uppercase shrink-0">
                                    VC
                                  </span>
                                )}
                                {jDetail && jDetail.otherTeams.length > 0 && (
                                  <span
                                    className="px-1.5 py-0.2 rounded-md bg-violet-50 border border-violet-200 text-violet-700 font-bold text-[9px] shrink-0"
                                    title={`Also in: ${jDetail.otherTeams.join(', ')}`}
                                  >
                                    Cross-Team
                                  </span>
                                )}
                                {(() => {
                                  const st = regStatusMap.get(player.registrationId || player.id);
                                  if (!st) return null;
                                  if (st.isArchived) {
                                    return (
                                      <span className="px-1.5 py-0.2 rounded-md bg-rose-100 border border-rose-300 text-rose-800 font-extrabold text-[9px] shrink-0">
                                        Archived
                                      </span>
                                    );
                                  }
                                  if (st.paymentStatus !== 'approved') {
                                    return (
                                      <span className="px-1.5 py-0.2 rounded-md bg-amber-100 border border-amber-300 text-amber-800 font-extrabold text-[9px] shrink-0">
                                        {st.paymentStatus === 'waitlist'
                                          ? 'Waitlist'
                                          : st.paymentStatus === 'rejected'
                                          ? 'Rejected'
                                          : 'Payment Pending'}
                                      </span>
                                    );
                                  }
                                  return null;
                                })()}
                              </div>
                              <span className="text-[10px] text-slate-400 font-medium block truncate">
                                {player.role || 'Player'} {player.centre ? `• ${player.centre}` : ''}
                              </span>
                            </div>
                          </div>

                          {/* Quick Sold Price + Captaincy Controls */}
                          <div className="flex items-center space-x-1 shrink-0">
                            {editingPriceKey === `${team.id}:${player.id}` ? (
                              <div className="flex items-center space-x-1">
                                <input
                                  type="number"
                                  min={0}
                                  autoFocus
                                  value={editingPriceVal}
                                  onChange={(e) => setEditingPriceVal(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      handleUpdatePlayerPrice(team.id, player.id, editingPriceVal);
                                    } else if (e.key === 'Escape') {
                                      setEditingPriceKey(null);
                                      setEditingPriceVal('');
                                    }
                                  }}
                                  placeholder="Price"
                                  className="w-16 px-1.5 py-0.5 rounded border border-amber-400 bg-white text-[10px] font-mono font-bold text-slate-900 focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleUpdatePlayerPrice(team.id, player.id, editingPriceVal)}
                                  className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-bold cursor-pointer"
                                >
                                  Save
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingPriceKey(`${team.id}:${player.id}`);
                                  setEditingPriceVal(player.soldPrice != null ? String(player.soldPrice) : '');
                                }}
                                title="Click to set/edit sold price"
                                className={`px-1.5 py-0.5 rounded-md text-[9px] font-mono font-bold border transition-colors cursor-pointer ${
                                  player.soldPrice != null
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                    : 'bg-white text-slate-400 border-slate-200 hover:text-slate-700 hover:border-slate-300'
                                }`}
                              >
                                {player.soldPrice != null ? Number(player.soldPrice).toLocaleString('en-IN') : '+ Price'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleToggleCaptain(team.id, player.id)}
                              className={`px-1.5 py-0.5 rounded-md text-[9px] font-black transition-all cursor-pointer ${
                                player.isCaptain
                                  ? 'bg-amber-400 text-slate-950 font-black shadow-2xs'
                                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-amber-50'
                              }`}
                              title="Set as Captain"
                            >
                              C
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleViceCaptain(team.id, player.id)}
                              className={`px-1.5 py-0.5 rounded-md text-[9px] font-black transition-all cursor-pointer ${
                                player.isViceCaptain
                                  ? 'bg-cyan-600 text-white font-black shadow-2xs'
                                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-cyan-50'
                              }`}
                              title="Set as Vice-Captain"
                            >
                              VC
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemovePlayerFromTeam(team.id, player.id)}
                              className="p-1 rounded-md text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                              title="Remove player"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        );
                      })
                    )}
                  </div>
                </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* CREATE NEW TEAM MODAL */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-5 animate-scaleUp">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
                  <Plus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-slate-900">
                    {editingTeamId ? 'Edit Team Details' : 'Create New Team'}
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Add a new squad for {selectedSport === 'cricket' ? activeLeagueMeta?.name : activeSportMeta?.name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateTeam} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Team Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Mewar Strikers, Surat Smashers"
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Team Short Code (2-3 letters)
                </label>
                <input
                  type="text"
                  maxLength={4}
                  placeholder="e.g. MS, SS, RT (auto-filled if empty)"
                  value={newTeamShortName}
                  onChange={(e) => setNewTeamShortName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 uppercase"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Group (Optional)
                </label>
                <input
                  type="text"
                  list="rpl-team-group-suggestions"
                  placeholder="e.g. Group A, Group B, Pool 1"
                  value={newTeamGroupName}
                  onChange={(e) => setNewTeamGroupName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                />
                <datalist id="rpl-team-group-suggestions">
                  <option value="Group A" />
                  <option value="Group B" />
                  <option value="Group C" />
                  <option value="Group D" />
                </datalist>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {([1, 2] as const).map((slot) => {
                  const val = slot === 1 ? newTeamOwner1 : newTeamOwner2;
                  const setVal = slot === 1 ? setNewTeamOwner1 : setNewTeamOwner2;
                  const ownerCandidates = (registrations || [])
                    .filter((r) => {
                      const raw = r.tags ?? r.general_details?.tags;
                      let tagsList: any[] = [];
                      if (Array.isArray(raw)) tagsList = raw;
                      else if (typeof raw === 'string') {
                        try {
                          const parsed = JSON.parse(raw);
                          if (Array.isArray(parsed)) tagsList = parsed;
                        } catch {
                          tagsList = raw.split(',').map((s: string) => s.trim());
                        }
                      }
                      return tagsList.some((t: any) => String(t).trim().toLowerCase() === 'owner');
                    })
                    .map((r) => ({
                      id: r.id || r.fullName || r.full_name || r.name,
                      name: r.fullName || r.full_name || r.name || '',
                      type: r.registrationType || r.registration_type || '',
                    }))
                    .filter((o) => o.name && (!val.trim() || o.name.toLowerCase().includes(val.trim().toLowerCase())));

                  return (
                    <div key={slot} className="relative">
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Owner {slot} (Optional)
                      </label>
                      <input
                        type="text"
                        placeholder="Search owner or type name"
                        value={val}
                        onFocus={() => setActiveOwnerField(slot)}
                        onBlur={() => setTimeout(() => setActiveOwnerField((prev) => (prev === slot ? null : prev)), 150)}
                        onChange={(e) => {
                          setVal(e.target.value);
                          setActiveOwnerField(slot);
                        }}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                      />
                      {activeOwnerField === slot && ownerCandidates.length > 0 && (
                        <div className="absolute left-0 right-0 top-full mt-1 bg-white rounded-xl border border-slate-200 shadow-lg max-h-40 overflow-y-auto z-50 p-1 space-y-0.5">
                          {ownerCandidates.map((o) => (
                            <button
                              key={o.id}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                setVal(o.name);
                                setActiveOwnerField(null);
                              }}
                              className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-800 hover:bg-amber-50 hover:text-amber-950 flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <span className="truncate">{o.name}</span>
                              {o.type && (
                                <span className="text-[9px] uppercase font-black px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 shrink-0">
                                  {o.type}
                                </span>
                              )}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Total Purse (Optional)
                </label>
                <input
                  type="number"
                  min={0}
                  placeholder="e.g. 100000 (leave blank if no purse limit)"
                  value={newTeamTotalPurse}
                  onChange={(e) => setNewTeamTotalPurse(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Team Logo URL (Optional)
                </label>
                <div className="flex items-center gap-2.5">
                  <input
                    type="url"
                    placeholder="https://... (Drive / Image link)"
                    value={newTeamLogoUrl}
                    onChange={(e) => setNewTeamLogoUrl(e.target.value)}
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  />
                  {newTeamLogoUrl.trim() && (
                    <div className="w-9 h-9 rounded-xl border border-slate-200 bg-white overflow-hidden shrink-0">
                      <img
                        src={getDriveDirectImageUrl(newTeamLogoUrl.trim())}
                        alt="Logo preview"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsCreateModalOpen(false);
                    setEditingTeamId(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-extrabold text-xs shadow-md shadow-amber-500/20 cursor-pointer active:scale-95"
                >
                  {editingTeamId ? 'Save Changes' : 'Create Team'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TEAM COMPOSITION RULES MODAL */}
      {isRulesModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-3xl w-full p-6 border border-slate-200 shadow-2xl space-y-5 animate-scaleUp max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 shrink-0">
              <div className="flex items-center space-x-2.5">
                <div className="w-9 h-9 rounded-xl bg-slate-900 text-amber-300 flex items-center justify-center font-bold">
                  <Settings className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-slate-900">Team Composition Rules</h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Customize squad limits, female player quotas, and warning/strict enforcement per sport &amp; league.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsRulesModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto pr-1 space-y-3 flex-1">
              {[
                { key: 'cricket:main', label: '🏏 Main Cricket' },
                { key: 'cricket:womens', label: "🏏 Women's Cricket" },
                { key: 'cricket:kaccha-pakka', label: '🏏 Kaccha-Pakka Cricket' },
                { key: 'football', label: '⚽ Football' },
                { key: 'table_tennis', label: '🏓 Table Tennis' },
                { key: 'carrom', label: '🎯 Carrom' },
              ]
                .filter(({ key }) => key === activeRuleKey)
                .map(({ key, label }) => {
                const rule = draftRules[key] || DEFAULT_TEAM_RULES[key];
                const updateField = (patch: Partial<TeamCompositionRule>) => {
                  setDraftRules((prev) => ({
                    ...prev,
                    [key]: { ...rule, ...patch },
                  }));
                };
                const parseNullableNum = (val: string) => {
                  if (val.trim() === '') return null;
                  const n = parseInt(val, 10);
                  return Number.isFinite(n) && n >= 0 ? n : null;
                };

                return (
                  <div
                    key={key}
                    className={`p-3.5 rounded-2xl border space-y-2.5 ${
                      key === activeRuleKey ? 'bg-amber-50/50 border-amber-300' : 'bg-slate-50/70 border-slate-200/80'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-extrabold text-slate-900">{label}</span>
                      <select
                        value={rule.enforcement}
                        onChange={(e) => updateField({ enforcement: e.target.value as 'warn' | 'strict' })}
                        className="px-2.5 py-1 rounded-xl border border-slate-200 bg-white text-[11px] font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                      >
                        <option value="warn">Warn &amp; Ask Confirmation (Default)</option>
                        <option value="strict">Strict Block (No Override)</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">Target Teams</label>
                        <input
                          type="number"
                          min={0}
                          placeholder="∞"
                          value={rule.targetTeams ?? ''}
                          onChange={(e) => updateField({ targetTeams: parseNullableNum(e.target.value) })}
                          className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-900 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">Max Players</label>
                        <input
                          type="number"
                          min={1}
                          placeholder="∞"
                          value={rule.maxPlayers ?? ''}
                          onChange={(e) => updateField({ maxPlayers: parseNullableNum(e.target.value) })}
                          className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-900 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        />
                      </div>
                    </div>

                    {/* Dynamic Custom Rules for this category */}
                    <div className="pt-2 border-t border-slate-200/70 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                          Custom Rules ({(rule.customRules || []).length})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const newRule: CustomCompositionRule = {
                              id: `rule-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
                              criterion: 'experience',
                              value: 'new',
                              min: 1,
                              max: null,
                              enforcement: rule.enforcement,
                            };
                            updateField({ customRules: [...(rule.customRules || []), newRule] });
                          }}
                          className="px-2 py-1 rounded-lg bg-white hover:bg-amber-50 border border-slate-200 text-[10px] font-bold text-slate-700 flex items-center space-x-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3 text-amber-600" />
                          <span>Add Rule</span>
                        </button>
                      </div>

                      {(rule.customRules || []).map((cRule, idx) => {
                        const updateCustomRule = (patch: Partial<CustomCompositionRule>) => {
                          const next = [...(rule.customRules || [])];
                          next[idx] = { ...cRule, ...patch };
                          updateField({ customRules: next });
                        };
                        const removeCustomRule = () => {
                          const next = (rule.customRules || []).filter((_, i) => i !== idx);
                          updateField({ customRules: next });
                        };
                        const defaultValueForCriterion = (c: CustomRuleCriterion) => {
                          if (c === 'experience') return 'new';
                          if (c === 'gender') return 'female';
                          if (c === 'role') return 'Batter';
                          if (c === 'league_origin') return 'womens';
                          return availablePlayerTags[0] || '';
                        };

                        return (
                          <div
                            key={cRule.id}
                            className="p-2.5 rounded-xl bg-white border border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-2 items-end"
                          >
                            <div className="sm:col-span-3">
                              <label className="block text-[9px] font-bold text-slate-400 mb-0.5">Match By</label>
                              <select
                                value={cRule.criterion}
                                onChange={(e) => {
                                  const nextCrit = e.target.value as CustomRuleCriterion;
                                  updateCustomRule({
                                    criterion: nextCrit,
                                    value: defaultValueForCriterion(nextCrit),
                                  });
                                }}
                                className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-800"
                              >
                                <option value="experience">RPL Experience</option>
                                <option value="tag">Player Tag</option>
                                <option value="gender">Gender</option>
                                <option value="role">Playing Role</option>
                                <option value="league_origin">League Origin</option>
                              </select>
                            </div>

                            <div className="sm:col-span-3">
                              <label className="block text-[9px] font-bold text-slate-400 mb-0.5">Value</label>
                              {cRule.criterion === 'experience' ? (
                                <select
                                  value={cRule.value}
                                  onChange={(e) => updateCustomRule({ value: e.target.value })}
                                  className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-800"
                                >
                                  <option value="new">New (No S6–S8 Stats)</option>
                                  <option value="returning">Returning (Played S6–S8)</option>
                                </select>
                              ) : cRule.criterion === 'gender' ? (
                                <select
                                  value={cRule.value}
                                  onChange={(e) => updateCustomRule({ value: e.target.value })}
                                  className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-800"
                                >
                                  <option value="female">Female</option>
                                  <option value="male">Male</option>
                                </select>
                              ) : cRule.criterion === 'role' ? (
                                <select
                                  value={cRule.value}
                                  onChange={(e) => updateCustomRule({ value: e.target.value })}
                                  className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-800"
                                >
                                  <option value="Batter">Batter</option>
                                  <option value="Bowler">Bowler</option>
                                  <option value="All-rounder">All-rounder</option>
                                  <option value="Wicketkeeper">Wicketkeeper</option>
                                </select>
                              ) : cRule.criterion === 'league_origin' ? (
                                <select
                                  value={cRule.value}
                                  onChange={(e) => updateCustomRule({ value: e.target.value })}
                                  className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-800"
                                >
                                  <option value="womens">Women&apos;s League</option>
                                  <option value="kaccha-pakka">Kaccha-Pakka</option>
                                </select>
                              ) : (
                                <>
                                  <input
                                    type="text"
                                    list="rpl-player-tags-list"
                                    placeholder="e.g. Senior"
                                    value={cRule.value}
                                    onChange={(e) => updateCustomRule({ value: e.target.value })}
                                    className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-800"
                                  />
                                  <datalist id="rpl-player-tags-list">
                                    {availablePlayerTags.map((tag) => (
                                      <option key={tag} value={tag} />
                                    ))}
                                  </datalist>
                                </>
                              )}
                            </div>

                            <div className="sm:col-span-2">
                              <label className="block text-[9px] font-bold text-slate-400 mb-0.5">Min</label>
                              <input
                                type="number"
                                min={0}
                                value={cRule.min ?? 0}
                                onChange={(e) => updateCustomRule({ min: parseNullableNum(e.target.value) ?? 0 })}
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                              />
                            </div>

                            <div className="sm:col-span-2">
                              <label className="block text-[9px] font-bold text-slate-400 mb-0.5">Max</label>
                              <input
                                type="number"
                                min={0}
                                placeholder="∞"
                                value={cRule.max ?? ''}
                                onChange={(e) => updateCustomRule({ max: parseNullableNum(e.target.value) })}
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                              />
                            </div>

                            <div className="sm:col-span-2 flex items-end gap-1">
                              <div className="flex-1 min-w-0">
                                <label className="block text-[9px] font-bold text-slate-400 mb-0.5">Mode</label>
                                <select
                                  value={cRule.enforcement || rule.enforcement}
                                  onChange={(e) => updateCustomRule({ enforcement: e.target.value as 'warn' | 'strict' })}
                                  className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-800"
                                >
                                  <option value="warn">Warn</option>
                                  <option value="strict">Strict</option>
                                </select>
                              </div>
                              <button
                                type="button"
                                onClick={removeCustomRule}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                                title="Remove rule"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="sm:col-span-12 text-[10px] font-semibold">
                              {(() => {
                                const matchCnt = registeredPlayers.filter((p) => matchesCustomRule(p, cRule)).length;
                                return (
                                  <span className={matchCnt === 0 ? 'text-rose-600 font-bold' : 'text-slate-500'}>
                                    {matchCnt} eligible player{matchCnt === 1 ? '' : 's'} in this pool match this rule
                                    {matchCnt === 0 && cRule.criterion === 'tag' ? ' — check tag spelling!' : ''}
                                  </span>
                                );
                              })()}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-end space-x-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsRulesModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSavingRules}
                onClick={async () => {
                  const currentDraft = draftRules[activeRuleKey] || DEFAULT_TEAM_RULES[activeRuleKey];
                  const hasBlankCustomRule = (currentDraft.customRules || []).some((r) => !String(r.value || '').trim());
                  if (hasBlankCustomRule) {
                    alert('Please enter a value (e.g. a tag name) for every custom rule, or remove blank rules.');
                    return;
                  }

                  for (const r of currentDraft.customRules || []) {
                    const rLabel = getCustomRuleShortLabel(r);
                    if (r.max !== null && r.min > r.max) {
                      alert(`Invalid rule for "${rLabel}": Min (${r.min}) cannot be greater than Max (${r.max}).`);
                      return;
                    }
                    if (currentDraft.maxPlayers !== null && r.min > currentDraft.maxPlayers) {
                      alert(`Invalid rule for "${rLabel}": Min (${r.min}) cannot exceed Max Players (${currentDraft.maxPlayers}).`);
                      return;
                    }
                  }

                  const configured =
                    currentDraft.targetTeams !== null ||
                    currentDraft.maxPlayers !== null ||
                    (currentDraft.customRules?.length ?? 0) > 0;

                  if (!configured && activeTeams.length > 0) {
                    const ok = window.confirm(
                      `⚠️ You already have ${activeTeams.length} team(s) in this category. Clearing all rules will lock creating new teams or assigning players until rules are set again.\n\nSave anyway?`
                    );
                    if (!ok) return;
                  }

                  if (configured && activeTeams.length > 0) {
                    const violating = activeTeams
                      .map((t) => ({ name: t.name, issues: getTeamComplianceIssues(t, currentDraft) }))
                      .filter((x) => x.issues.length > 0);
                    if (violating.length > 0) {
                      const summary = violating.map((v) => `• ${v.name}: ${v.issues.join(', ')}`).join('\n');
                      const ok = window.confirm(
                        `⚠️ ${violating.length} existing team(s) do not meet the new rules (existing players won't be removed):\n\n${summary}\n\nSave these rules anyway?`
                      );
                      if (!ok) return;
                    }
                  }

                  setIsSavingRules(true);
                  const prepared: TeamRulesMap = {
                    ...teamRules,
                    [activeRuleKey]: { ...currentDraft, isConfigured: configured },
                  };
                  const saved = await saveTeamRulesToDb(prepared);
                  setIsSavingRules(false);
                  if (saved) {
                    setTeamRules(saved);
                    setIsRulesModalOpen(false);
                    setSaveSuccessMsg('Team composition rules saved');
                    setTimeout(() => setSaveSuccessMsg((prev) => (prev === 'Team composition rules saved' ? null : prev)), 2500);
                  } else {
                    alert('Failed to save team rules. Please check your connection or permissions.');
                  }
                }}
                className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-extrabold text-xs shadow-md cursor-pointer disabled:opacity-50"
              >
                {isSavingRules ? 'Saving...' : 'Save Rules'}
              </button>
            </div>
          </div>
        </div>
      )}
      {isPageRulesModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIsPageRulesModalOpen(false)}
        >
          <div
            className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Edit /rules Content</h3>
                <p className="text-[11px] text-slate-500">
                  Edit the JSON below to customize sections &amp; bullets, or leave blank / Reset to use Season 9 PDF defaults.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsPageRulesModalOpen(false)}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <textarea
              rows={14}
              value={rulesText}
              onChange={(e) => setRulesText(e.target.value)}
              placeholder='Leave empty to use Season 9 PDF default rules, or paste/edit JSON: { "summaryStats": [...], "sections": [...] }'
              className="w-full p-3 rounded-2xl border border-slate-200 bg-slate-50 font-mono text-xs text-slate-900 focus:outline-none focus:border-amber-500"
            />

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={async () => {
                  setSavingRules(true);
                  try {
                    await saveRulesContent(null);
                    setRulesText('');
                    setIsPageRulesModalOpen(false);
                  } catch (err: any) {
                    alert(err?.message || 'Failed to reset rules');
                  } finally {
                    setSavingRules(false);
                  }
                }}
                disabled={savingRules}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
              >
                Reset to Season 9 Default
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPageRulesModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={savingRules}
                  onClick={async () => {
                    setSavingRules(true);
                    try {
                      const parsed = rulesText.trim() ? JSON.parse(rulesText) : null;
                      await saveRulesContent(parsed);
                      setIsPageRulesModalOpen(false);
                    } catch (err: any) {
                      alert(err?.message || 'Invalid JSON');
                    } finally {
                      setSavingRules(false);
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-xs cursor-pointer"
                >
                  {savingRules ? 'Saving...' : 'Save Rules'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
