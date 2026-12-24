import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Users,
  Search,
  MapPin,
  ShieldCheck,
  Loader2,
  X,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  Zap,
  Calendar,
  Clock,
} from 'lucide-react';
import { Footer } from '@/components/layout/Footer';
import { fetchPublicSquads, fetchAuctionSpotlight, fetchPublicMatches, AuctionSpotlightPlayer, LastSoldInfo, PublicSquadPlayer, PublicSquadTeam, PublicScheduledMatch } from '@/lib/api';
import { getDriveDirectImageUrl } from '@/lib/exportUtils';
import { getHistoricalCricketStats } from '@/lib/cricketStatsUtils';

interface SquadsPageProps {
  onBackToHome: () => void;
  onRegisterClick?: () => void;
  onCheckPassClick?: () => void;
}

const SPORT_TABS = [
  { id: 'cricket', label: 'Cricket', emoji: '🏏' },
  { id: 'football', label: 'Football', emoji: '⚽' },
  { id: 'table-tennis', label: 'Table Tennis', emoji: '🏓' },
  { id: 'carrom', label: 'Carrom', emoji: '🎯' },
] as const;

const CRICKET_LEAGUES = [
  { id: 'main', label: 'Main' },
  { id: 'womens', label: "Women's" },
  { id: 'kaccha-pakka', label: 'Kaccha-Pakka' },
] as const;

function getInitials(name: string): string {
  return String(name || 'P')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

function sortPlayersLeadershipFirst(players: PublicSquadPlayer[]): PublicSquadPlayer[] {
  return [...players].sort((a, b) => {
    if (a.isCaptain && !b.isCaptain) return -1;
    if (!a.isCaptain && b.isCaptain) return 1;
    if (a.isViceCaptain && !b.isViceCaptain) return -1;
    if (!a.isViceCaptain && b.isViceCaptain) return 1;
    return 0;
  });
}

const DUMMY_PREVIEW_TEAMS: PublicSquadTeam[] = [
  {
    id: 'preview-main-1',
    name: 'Aashray Strikers (Sample)',
    shortName: 'AST',
    colorCode: '#D97706',
    sportId: 'cricket',
    league: 'main',
    groupName: 'Group A',
    totalPurse: 100000,
    players: [
      { id: '00170351-6349-49ba-8c00-23834c4ed8d5', name: 'Deep Chheda', role: 'All-Rounder', battingStyle: 'Right-hand bat', bowlingStyle: 'Off Spin (Off break)', centre: 'Borivali', isCaptain: true, soldPrice: 25000, avatarUrl: 'https://drive.google.com/file/d/1NLYleL7uXSmngBsw4zg2hMhyRnz0zQbJ/view?usp=drivesdk' },
      { id: '0687f472-af73-4411-83be-9af88412bf6f', name: 'Viral K. Sheth', role: 'Batter', battingStyle: 'Right-hand bat', centre: 'Kolkata', isViceCaptain: true, soldPrice: 18000, avatarUrl: 'https://aashray-pfp.s3.ap-south-1.amazonaws.com/1750158627608-86082999.jpg' },
      { id: '087e34b9-dc09-42ce-b95a-f5e9120cd599', name: 'Ankit Kirit Shah', role: 'Bowler • Off Spin', battingStyle: 'Right-hand bat', bowlingStyle: 'Off Spin (Off break)', centre: 'Andheri', soldPrice: 12000, avatarUrl: 'https://aashray-pfp.s3.ap-south-1.amazonaws.com/1749971265916-437335035.jpg' },
      { id: '087fa2f7-c717-453f-85ba-2c01685fee9b', name: 'Jiten Harshad mehta', role: 'All-Rounder', battingStyle: 'Right-hand bat', bowlingStyle: 'Off Spin (Off break)', centre: 'Ghatkopar', soldPrice: 10000, avatarUrl: 'https://aashray-pfp.s3.ap-south-1.amazonaws.com/1750497442538-393386574.jpg' },
      { id: '0f06cc59-cc87-4dde-b1bf-a073d76ae1c2', name: 'Pranav Kothari', role: 'Wicketkeeper', battingStyle: 'Right-hand bat', centre: 'Rajkot', soldPrice: 8000, avatarUrl: 'https://aashray-pfp.s3.ap-south-1.amazonaws.com/1764739822383-180550038.jpg' },
    ],
  },
  {
    id: 'preview-main-2',
    name: 'Shrimad Royals (Sample)',
    shortName: 'SRL',
    colorCode: '#0891B2',
    sportId: 'cricket',
    league: 'main',
    groupName: 'Group A',
    totalPurse: 100000,
    players: [
      { id: '0108300c-23ad-4467-a4a3-c536781154cf', name: 'Dhiren Amrutlal Haria', role: 'Batter', centre: 'Borivali', isCaptain: true, soldPrice: 28000, avatarUrl: 'https://drive.google.com/file/d/1McCQ1_CqXBm72nM5t57HZjw54D4_ZUjt/view?usp=drivesdk' },
      { id: '08cf2eb6-6a27-48a8-8957-af8b63e3d582', name: 'Tejas Ashok Sanghvi', role: 'All-Rounder', centre: 'Mulund', isViceCaptain: true, soldPrice: 20000, avatarUrl: 'https://aashray-pfp.s3.ap-south-1.amazonaws.com/1754379169172-913804160.jpg' },
      { id: '09de694c-1cc1-4bde-9951-5a674d4efd85', name: 'Kaveet Desai', role: 'Bowler • Leg Spin', centre: 'Chembur', soldPrice: 14000, avatarUrl: 'https://drive.google.com/file/d/16ZpbqiABoLFLmeokWBfs5-IpQs90zrnN/view?usp=drivesdk' },
      { id: '1473efc1-58ad-401b-8137-e7b452174aa7', name: 'Vinit Amrutlal Hariya', role: 'Batter', centre: 'Borivali', soldPrice: 9000, avatarUrl: 'https://drive.google.com/file/d/1muQx1UhekqpyveybYDs50KEETzUiZ2lf/view?usp=drivesdk' },
      { id: '16618820-4541-4cc7-8c53-4eca3a3ebdd3', name: 'Naitik Bipin Bavishi', role: 'All-Rounder', centre: 'Mulund', soldPrice: 7000, avatarUrl: 'https://aashray-pfp.s3.ap-south-1.amazonaws.com/1750955628593-408135161.jpg' },
    ],
  },
  {
    id: 'preview-main-3',
    name: 'Mewar Mavericks (Sample)',
    shortName: 'MMV',
    colorCode: '#059669',
    sportId: 'cricket',
    league: 'main',
    groupName: 'Group B',
    totalPurse: 100000,
    players: [
      { id: '193e57d8-a408-4ef1-a106-f4927cf6746d', name: 'Hanuman Thombare', role: 'All-Rounder', centre: 'Raj Nagar', isCaptain: true, soldPrice: 24000, avatarUrl: 'https://drive.google.com/file/d/1a8SJ1T__xa6n7sn3gluDrVLs-lOHTcj0/view?usp=drivesdk' },
      { id: '19bc3fa9-27e4-4783-ac1a-6d86fa14cc1d', name: 'Nishith Nalinbhai Patel', role: 'Batter', centre: 'Bangalore', isViceCaptain: true, soldPrice: 17000, avatarUrl: 'https://aashray-pfp.s3.ap-south-1.amazonaws.com/1750590838395-154964063.jpg' },
      { id: '1d8bbbdf-6801-492a-842e-bd846e99a4a3', name: 'Vatsal', role: 'Bowler • Off Spin', centre: 'Dombivali', soldPrice: 13000, avatarUrl: 'https://drive.google.com/file/d/1LYa-C5uZMpJfw3QMWXzDcTYR-mQll5y/view?usp=drivesdk' },
      { id: '2468aa44-ab4d-460e-82f5-3b320200cc44', name: 'Mitul Manoj Parakh', role: 'Batter', centre: 'Dhule', soldPrice: 11000, avatarUrl: 'https://drive.google.com/file/d/1BBvnCIbAW0m-zNpLpHFXUvg7eXPy8sow/view?usp=drivesdk' },
      { id: '27900e1b-e2d4-412b-b9c7-e398f0310dd8', name: 'atiksh borundia', role: 'Wicketkeeper', centre: 'Hyderabad', soldPrice: 9000, avatarUrl: 'https://aashray-pfp.s3.ap-south-1.amazonaws.com/1751898714238-378376385.jpg' },
    ],
  },
  {
    id: 'preview-main-4',
    name: 'Surat Smashers (Sample)',
    shortName: 'SSM',
    colorCode: '#7C3AED',
    sportId: 'cricket',
    league: 'main',
    groupName: 'Group B',
    totalPurse: 100000,
    players: [
      { id: '2b5fc0e0-8e20-4c5f-b7b1-7d6581825508', name: 'Virag Mahendra Shah', role: 'All-Rounder', centre: 'Raj Nagar', isCaptain: true, soldPrice: 26000, avatarUrl: 'https://aashray-pfp.s3.ap-south-1.amazonaws.com/1750080301497-876679336.jpg' },
      { id: '37c68e4f-04ff-4961-8663-1815aa2e1554', name: 'Hiren Ashok Sanghvi', role: 'Batter', centre: 'Mulund', isViceCaptain: true, soldPrice: 19000, avatarUrl: 'https://aashray-pfp.s3.ap-south-1.amazonaws.com/1750141303359-886337985.jpg' },
      { id: '2dbb00b1-0f08-4b61-9685-26db048ef9b7', name: 'Niranjan Dungarshi Lapashiya', role: 'Bowler • Leg Spin', centre: 'Raj Nagar', soldPrice: 12000, avatarUrl: 'https://aashray-pfp.s3.ap-south-1.amazonaws.com/1749976741076-910994621.jpg' },
      { id: '347029f9-58ed-42f2-87a7-f9f5bd964be5', name: 'Prashant Harkishandas Vora', role: 'All-Rounder', centre: 'Vile Parla', soldPrice: 10000, avatarUrl: 'https://aashray-pfp.s3.ap-south-1.amazonaws.com/1750089588990-595170689.jpg' },
      { id: '380a922a-39ad-4e49-a5b3-9267690b8d78', name: 'Bhairav Kishore Poptani', role: 'Batter', centre: 'Pune', soldPrice: 8000, avatarUrl: 'https://aashray-pfp.s3.ap-south-1.amazonaws.com/1750162741600-128518992.jpg' },
    ],
  },
  {
    id: 'preview-fb-1',
    name: 'Aashray United FC (Sample)',
    shortName: 'AUF',
    colorCode: '#2563EB',
    sportId: 'football',
    league: null,
    groupName: 'Group A',
    players: [
      { id: 'fb-p1', name: 'Rohan Mehta', role: 'Forward', centre: 'Borivali', isCaptain: true },
      { id: 'fb-p2', name: 'Karan Shah', role: 'Midfielder', centre: 'Mulund', isViceCaptain: true },
      { id: 'fb-p3', name: 'Siddharth Jain', role: 'Defender', centre: 'Pune' },
      { id: 'fb-p4', name: 'Nikhil Vora', role: 'Goalkeeper', centre: 'Vile Parla' },
    ],
  },
  {
    id: 'preview-fb-2',
    name: 'Shrimad Warriors FC (Sample)',
    shortName: 'SWF',
    colorCode: '#059669',
    sportId: 'football',
    league: null,
    groupName: 'Group B',
    players: [
      { id: 'fb-p5', name: 'Aarav Gandhi', role: 'Midfielder', centre: 'Kolkata', isCaptain: true },
      { id: 'fb-p6', name: 'Devansh Parekh', role: 'Forward', centre: 'Surat', isViceCaptain: true },
      { id: 'fb-p7', name: 'Yash Sanghvi', role: 'Defender', centre: 'Mumbai' },
      { id: 'fb-p8', name: 'Manav Doshi', role: 'Goalkeeper', centre: 'Hyderabad' },
    ],
  },
  {
    id: 'preview-tt-1',
    name: 'Mewar Spinners (Sample)',
    shortName: 'MSP',
    colorCode: '#DB2777',
    sportId: 'table-tennis',
    league: null,
    groupName: 'Group A',
    players: [
      { id: 'tt-p1', name: 'Chirag Kothari', role: 'Singles & Doubles', centre: 'Borivali', isCaptain: true },
      { id: 'tt-p2', name: 'Harshil Sheth', role: 'Singles', centre: 'Pune', isViceCaptain: true },
      { id: 'tt-p3', name: 'Pratik Mehta', role: 'Doubles', centre: 'Surat' },
    ],
  },
  {
    id: 'preview-tt-2',
    name: 'Surat Smash TT (Sample)',
    shortName: 'STT',
    colorCode: '#7C3AED',
    sportId: 'table-tennis',
    league: null,
    groupName: 'Group B',
    players: [
      { id: 'tt-p4', name: 'Kunal Shah', role: 'Singles & Doubles', centre: 'Mulund', isCaptain: true },
      { id: 'tt-p5', name: 'Vivek Parekh', role: 'Singles', centre: 'Kolkata', isViceCaptain: true },
      { id: 'tt-p6', name: 'Darshan Vora', role: 'Doubles', centre: 'Raj Nagar' },
    ],
  },
  {
    id: 'preview-carrom-1',
    name: 'Aashray Strikers Carrom (Sample)',
    shortName: 'ASC',
    colorCode: '#D97706',
    sportId: 'carrom',
    league: null,
    groupName: 'Group A',
    players: [
      { id: 'cr-p1', name: 'Nilesh Gandhi', role: 'Singles & Doubles', centre: 'Vile Parla', isCaptain: true },
      { id: 'cr-p2', name: 'Jigar Doshi', role: 'Doubles', centre: 'Borivali', isViceCaptain: true },
    ],
  },
  {
    id: 'preview-carrom-2',
    name: 'Shrimad Queens Carrom (Sample)',
    shortName: 'SQC',
    colorCode: '#0D9488',
    sportId: 'carrom',
    league: null,
    groupName: 'Group B',
    players: [
      { id: 'cr-p3', name: 'Sagar Sanghvi', role: 'Singles & Doubles', centre: 'Mumbai', isCaptain: true },
      { id: 'cr-p4', name: 'ankit Mehta', role: 'Doubles', centre: 'Pune', isViceCaptain: true },
    ],
  },
];

const formatCompactPlayerName = (name?: string) => {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 3) return `${parts[0]} ${parts[parts.length - 1]}`;
  return name || '';
};

export const SquadsPage: React.FC<SquadsPageProps> = ({
  onBackToHome,
  onRegisterClick,
  onCheckPassClick,
}) => {
  const [teams, setTeams] = useState<PublicSquadTeam[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedSport, setSelectedSport] = useState<string>('cricket');
  const [selectedLeague, setSelectedLeague] = useState<string>('main');
  const [selectedGroup, setSelectedGroup] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'default' | 'most-left' | 'most-spent' | 'most-players' | 'fewest-players'>('default');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedTeamId, setCopiedTeamId] = useState<string | null>(null);
  const [expandedTeamIds, setExpandedTeamIds] = useState<Record<string, boolean>>({});
  const [auctionSpotlight, setAuctionSpotlight] = useState<AuctionSpotlightPlayer | null>(null);
  const [lastSold, setLastSold] = useState<LastSoldInfo | null>(null);
  const [showPrices, setShowPrices] = useState<boolean>(true);
  const [squadPublished, setSquadPublished] = useState<boolean>(true);
  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>(() => {
    try {
      const hashQuery = window.location.hash.split('?')[1] || '';
      const params = new URLSearchParams(hashQuery || window.location.search);
      const teamParam = params.get('team');
      return teamParam ? [teamParam] : [];
    } catch {
      return [];
    }
  });
  const [isTeamDropdownOpen, setIsTeamDropdownOpen] = useState<boolean>(false);
  const teamDropdownRef = useRef<HTMLDivElement | null>(null);
  const prevTeamsRef = useRef<PublicSquadTeam[] | null>(null);
  const [justSoldBanner, setJustSoldBanner] = useState<{
    playerName: string;
    teamName: string;
    soldPrice?: number | null;
    colorCode?: string;
  } | null>(null);
  const [selectedPlayerModal, setSelectedPlayerModal] = useState<{
    player: PublicSquadPlayer;
    team: PublicSquadTeam;
  } | null>(null);
  const [scheduleModalTeam, setScheduleModalTeam] = useState<PublicSquadTeam | null>(null);
  const [teamScheduleMatches, setTeamScheduleMatches] = useState<PublicScheduledMatch[]>([]);
  const [loadingTeamSchedule, setLoadingTeamSchedule] = useState(false);

  const handleOpenTeamSchedule = async (team: PublicSquadTeam) => {
    setScheduleModalTeam(team);
    setLoadingTeamSchedule(true);
    try {
      const all = await fetchPublicMatches();
      const tName = team.name.trim().toLowerCase();
      const filtered = all.filter(
        (m) =>
          m.teamA?.id === team.id ||
          m.teamB?.id === team.id ||
          (m.teamA?.name || '').trim().toLowerCase() === tName ||
          (m.teamB?.name || '').trim().toLowerCase() === tName
      );
      if (filtered.length === 0 && isPreviewMode) {
        setTeamScheduleMatches([
          {
            id: `preview-sched-${team.id}-1`,
            matchNumber: 1,
            stage: `League Match${team.groupName ? ` • ${team.groupName}` : ''}`,
            scheduledAt: '2026-12-10T18:00:00',
            oversPerSide: (team.sportId || 'cricket') === 'cricket' ? 8 : undefined,
            status: 'upcoming',
            teamA: { id: team.id, name: team.name, shortName: team.name },
            teamB: { id: 'opp-1', name: 'RPL Challengers (Sample)', shortName: 'RCH' },
          },
          {
            id: `preview-sched-${team.id}-2`,
            matchNumber: 4,
            stage: `League Match${team.groupName ? ` • ${team.groupName}` : ''}`,
            scheduledAt: '2026-12-11T20:00:00',
            oversPerSide: (team.sportId || 'cricket') === 'cricket' ? 8 : undefined,
            status: 'upcoming',
            teamA: { id: 'opp-2', name: 'RPL Titans (Sample)', shortName: 'RTT' },
            teamB: { id: team.id, name: team.name, shortName: team.name },
          },
        ]);
      } else {
        setTeamScheduleMatches(filtered);
      }
    } finally {
      setLoadingTeamSchedule(false);
    }
  };

  useEffect(() => {
    if (!selectedPlayerModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedPlayerModal(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedPlayerModal]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    const syncAll = (isInitial = false) => {
      fetchPublicSquads()
        .then((list) => {
          if (!active) return;
          if (!isInitial && prevTeamsRef.current) {
            const prevByTeam = new Map(
              prevTeamsRef.current.map((t) => [
                t.id,
                new Set((t.players || []).map((p) => p.registrationId || p.id)),
              ])
            );
            for (const team of list) {
              const prevSet = prevByTeam.get(team.id) || new Set<string>();
              const newlyAdded = (team.players || []).find(
                (p) => !prevSet.has(p.registrationId || p.id)
              );
              if (newlyAdded) {
                setJustSoldBanner({
                  playerName: newlyAdded.name,
                  teamName: team.name,
                  soldPrice: newlyAdded.soldPrice,
                  colorCode: team.colorCode,
                });
                break;
              }
            }
          }
          prevTeamsRef.current = list;
          setTeams(list);
          setError(null);
        })
        .catch((err: any) => {
          if (!active || !isInitial) return;
          setError(err?.message || 'Unable to load squads right now.');
        })
        .finally(() => {
          if (active && isInitial) setLoading(false);
        });

      fetchAuctionSpotlight().then((res) => {
        if (!active) return;
        setAuctionSpotlight(res.player);
        setLastSold(res.lastSold);
        setShowPrices(res.showPrices);
        setSquadPublished(res.squadPublished);
      });
    };

    syncAll(true);
    const timer = setInterval(() => syncAll(false), 5000);
    const onFocus = () => syncAll(false);
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        syncAll(false);
      }
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, []);

  useEffect(() => {
    if (!justSoldBanner) return;
    const t = setTimeout(() => setJustSoldBanner(null), 10000);
    return () => clearTimeout(t);
  }, [justSoldBanner]);

  useEffect(() => {
    if (!isTeamDropdownOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (teamDropdownRef.current && !teamDropdownRef.current.contains(e.target as Node)) {
        setIsTeamDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isTeamDropdownOpen]);

  const isPreviewMode = !loading && !error && teams.length === 0;
  const effectiveTeams = isPreviewMode ? DUMMY_PREVIEW_TEAMS : teams;

  const sportCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    effectiveTeams.forEach((t) => {
      const s = (t.sportId || 'cricket').toLowerCase();
      counts[s] = (counts[s] || 0) + 1;
    });
    return counts;
  }, [effectiveTeams]);

  const cricketLeagueCounts = useMemo(() => {
    const counts: Record<string, number> = { main: 0, womens: 0, 'kaccha-pakka': 0 };
    effectiveTeams
      .filter((t) => (t.sportId || 'cricket').toLowerCase() === 'cricket')
      .forEach((t) => {
        const lg = (t.league || 'main').toLowerCase();
        counts[lg] = (counts[lg] || 0) + 1;
      });
    return counts;
  }, [effectiveTeams]);

  const teamsInCategory = useMemo(() => {
    return effectiveTeams.filter((t) => {
      const tSport = (t.sportId || 'cricket').toLowerCase();
      if (tSport !== selectedSport) return false;
      if (selectedSport === 'cricket') {
        const tLeague = (t.league || 'main').toLowerCase();
        if (tLeague !== selectedLeague) return false;
      }
      return true;
    });
  }, [effectiveTeams, selectedSport, selectedLeague]);

  const availableGroups = useMemo(() => {
    const set = new Set<string>();
    teamsInCategory.forEach((t) => {
      const g = (t.groupName || '').trim();
      if (g) set.add(g);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [teamsInCategory]);

  const filteredTeams = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    const list = teamsInCategory
      .filter((t) => {
        if (selectedGroup !== 'all' && (t.groupName || '').trim() !== selectedGroup) {
          return false;
        }
        if (selectedTeamIds.length > 0 && !selectedTeamIds.includes(t.id)) {
          return false;
        }
        if (!term) return true;
        const teamMatch =
          t.name?.toLowerCase().includes(term) ||
          t.name?.toLowerCase().includes(term) ||
          (t as any).owner1Name?.toLowerCase().includes(term) ||
          (t as any).owner2Name?.toLowerCase().includes(term);
        const playerMatch = (t.players || []).some(
          (p) =>
            p.name?.toLowerCase().includes(term) ||
            p.centre?.toLowerCase().includes(term)
        );
        return teamMatch || playerMatch;
      })
      .map((t) => {
        const sorted = sortPlayersLeadershipFirst(t.players || []);
        if (!term) return { ...t, players: sorted, matchedCount: sorted.length };
        const teamMatch =
          t.name?.toLowerCase().includes(term) ||
          t.name?.toLowerCase().includes(term) ||
          (t as any).owner1Name?.toLowerCase().includes(term) ||
          (t as any).owner2Name?.toLowerCase().includes(term);
        if (teamMatch) return { ...t, players: sorted, matchedCount: sorted.length };
        const matchedPlayers = sorted.filter(
          (p) =>
            p.name?.toLowerCase().includes(term) ||
            p.centre?.toLowerCase().includes(term)
        );
        return { ...t, players: matchedPlayers, matchedCount: matchedPlayers.length };
      });
    list.sort((a, b) => {
      if (sortBy === 'most-players') return b.players.length - a.players.length;
      if (sortBy === 'fewest-players') return a.players.length - b.players.length;
      if (sortBy === 'most-spent') {
        const spentA = a.players.reduce((s, p) => s + (Number(p.soldPrice) || 0), 0);
        const spentB = b.players.reduce((s, p) => s + (Number(p.soldPrice) || 0), 0);
        return spentB - spentA;
      }
      if (sortBy === 'most-left') {
        const spentA = a.players.reduce((s, p) => s + (Number(p.soldPrice) || 0), 0);
        const spentB = b.players.reduce((s, p) => s + (Number(p.soldPrice) || 0), 0);
        const leftA = (a.totalPurse || 0) - spentA;
        const leftB = (b.totalPurse || 0) - spentB;
        return leftB - leftA;
      }
      if (selectedGroup === 'all' && availableGroups.length > 0) {
        const ga = (a.groupName || '').trim() || '\uffff';
        const gb = (b.groupName || '').trim() || '\uffff';
        return ga.localeCompare(gb) || a.name.localeCompare(b.name);
      }
      return a.name.localeCompare(b.name);
    });
    return list;
  }, [teamsInCategory, selectedGroup, availableGroups.length, selectedTeamIds, searchQuery, sortBy]);

  const totalPlayersInView = useMemo(
    () => filteredTeams.reduce((acc, t) => acc + (t.players?.length || 0), 0),
    [filteredTeams]
  );

  const handleCopyTeamSquad = (team: PublicSquadTeam) => {
    const teamUrl = `${window.location.origin}/#/squad?team=${encodeURIComponent(team.id)}`;
    navigator.clipboard.writeText(teamUrl).catch(() => { });
    setCopiedTeamId(team.id);
    setTimeout(() => setCopiedTeamId((prev) => (prev === team.id ? null : prev)), 2000);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 selection:bg-amber-400 selection:text-slate-950 font-sans flex flex-col">
      {/* ── 1. Sticky Navigation Header (Matching Schedule & Rules Pages) ── */}
      <header className="bg-white/95 backdrop-blur-md border-b border-slate-200 sticky top-0 z-40 transition-shadow duration-200 shadow-2xs">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-3">
          {/* Left: Back button */}
          <button
            type="button"
            onClick={onBackToHome}
            className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-700 hover:text-amber-600 transition-colors cursor-pointer group"
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
            <span>Back to Home</span>
          </button>

          {/* Right: Brand + Quick Switch */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => {
                window.location.href = '/schedule';
              }}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 text-[11px] sm:text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap"
            >
              Full Schedule →
            </button>
            <button
              type="button"
              onClick={() => {
                window.location.href = '/scorecard';
              }}
              className="px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-[11px] sm:text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap"
            >
              Live Scorecard →
            </button>
            <div className="flex items-center gap-2">
              <img
                src="/rpl-logo.png"
                alt="RPL Logo"
                className="h-6 w-auto object-contain drop-shadow-2xs"
              />
              <span className="hidden sm:inline text-xs font-black uppercase tracking-wider text-slate-900 font-display">
                Teams &amp; Squads
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* ── 2. Hero Section ── */}
      <section className="relative bg-white border-b border-slate-200 py-10 sm:py-14 px-4 overflow-hidden">
        <div className="absolute top-0 right-1/4 w-96 h-96 rounded-full bg-amber-400/10 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/4 w-96 h-96 rounded-full bg-orange-400/10 blur-3xl pointer-events-none" />

        <div className="max-w-4xl mx-auto text-center relative z-10">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-50 border border-amber-200/80 text-amber-900 text-xs font-bold uppercase tracking-widest mb-3 shadow-2xs">
            <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
            <span>Official Tournament Rosters</span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-slate-900 tracking-tight leading-tight mb-3">
            Official Teams &amp; <span className="text-gradient-vibrant">Squads</span>
          </h1>
          <p className="text-slate-600 text-sm sm:text-base font-medium max-w-2xl mx-auto leading-relaxed">
            Browse drafted squads across all RPL Season 9 sports and leagues, or search your name to find your team.
          </p>
        </div>
      </section>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">

        {/* Sport Tabs + League Sub-Pills + Search */}
        <div className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            {/* Sport Pills */}
            <div className="flex flex-wrap lg:flex-nowrap items-center gap-1.5">
              {SPORT_TABS.map((sport) => {
                const count = sportCounts[sport.id] || 0;
                const isActive = selectedSport === sport.id;
                return (
                  <button
                    key={sport.id}
                    type="button"
                    onClick={() => {
                      setSelectedSport(sport.id);
                      setSelectedTeamIds([]);
                      setSelectedGroup('all');
                    }}
                    className={`px-3 py-1.5 rounded-2xl text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer border whitespace-nowrap ${isActive
                        ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                  >
                    <span>{sport.emoji}</span>
                    <span>{sport.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${isActive ? 'bg-white/20 text-white' : 'bg-slate-200/80 text-slate-600'
                        }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Multi-Select Team Dropdown + Search Input */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full lg:w-auto shrink-0">
              {/* Multi-Select Team Filter Dropdown */}
              <div className="relative" ref={teamDropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsTeamDropdownOpen((o) => !o)}
                  className={`w-full sm:w-40 px-3 py-1.5 rounded-2xl border text-xs font-bold flex items-center justify-between gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                    selectedTeamIds.length > 0
                      ? 'bg-amber-50 border-amber-300 text-amber-900'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="truncate">
                    {selectedTeamIds.length === 0
                      ? `All Teams (${teamsInCategory.length})`
                      : `${selectedTeamIds.length} ${selectedTeamIds.length === 1 ? 'Team' : 'Teams'} Selected`}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-70" />
                </button>

                {isTeamDropdownOpen && (
                  <div className="absolute left-0 sm:right-0 sm:left-auto top-full mt-1.5 w-64 bg-white rounded-2xl shadow-xl border border-slate-200 p-2 z-50 space-y-1">
                    <div className="flex items-center justify-between px-2 py-1 border-b border-slate-100">
                      <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                        Filter Teams
                      </span>
                      {selectedTeamIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedTeamIds([])}
                          className="text-[11px] font-bold text-amber-700 hover:underline cursor-pointer"
                        >
                          Show All
                        </button>
                      )}
                    </div>
                    <div className="max-h-60 overflow-y-auto space-y-0.5 py-1">
                      {teamsInCategory.length === 0 ? (
                        <p className="px-2 py-2 text-xs text-slate-400">No teams in this category</p>
                      ) : (
                        teamsInCategory.map((t) => {
                          const checked = selectedTeamIds.includes(t.id);
                          return (
                            <label
                              key={`filter-${t.id}`}
                              className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                                checked ? 'bg-amber-50 text-amber-950' : 'text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => {
                                    setSelectedTeamIds((prev) =>
                                      prev.includes(t.id)
                                        ? prev.filter((id) => id !== t.id)
                                        : [...prev, t.id]
                                    );
                                  }}
                                  className="rounded border-slate-300 text-amber-600 focus:ring-amber-500 cursor-pointer"
                                />
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: t.colorCode || '#D97706' }}
                                />
                                <span className="truncate">{t.name}</span>
                              </div>
                              <span className="text-[10px] font-mono text-slate-400 shrink-0">
                                {(t.players || []).length}
                              </span>
                            </label>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Search Input */}
              <div className="relative w-full sm:w-52">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search player or team..."
                  className="w-full pl-8 pr-8 py-1.5 rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white text-xs font-semibold text-slate-800 focus:outline-hidden focus:border-amber-500 transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Cricket League Sub-Pills */}
          {selectedSport === 'cricket' && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
              <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-0.5">
                <span className="hidden sm:inline text-[11px] font-black uppercase tracking-wider text-slate-400 mr-1 shrink-0">
                  League:
                </span>
                {CRICKET_LEAGUES.map((lg) => {
                  const isActive = selectedLeague === lg.id;
                  const count = cricketLeagueCounts[lg.id] || 0;
                  return (
                    <button
                      key={lg.id}
                      type="button"
                      onClick={() => {
                        setSelectedLeague(lg.id);
                        setSelectedTeamIds([]);
                        setSelectedGroup('all');
                      }}
                      className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all cursor-pointer border flex items-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0 ${isActive
                          ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-amber-50'
                        }`}
                    >
                      <span>{lg.label}</span>
                      <span
                        className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${isActive ? 'bg-white/25 text-white' : 'bg-slate-100 text-slate-500'
                          }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {!loading && (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-500">
                    {filteredTeams.length} {filteredTeams.length === 1 ? 'Team' : 'Teams'} • {totalPlayersInView}{' '}
                    {totalPlayersInView === 1 ? 'Player' : 'Players'}
                  </span>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as any)}
                    aria-label="Sort teams"
                    className="px-2.5 py-1 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 focus:outline-none focus:border-amber-500 cursor-pointer"
                  >
                    <option value="default">Sort: A–Z</option>
                    <option value="most-left">Highest Purse Left</option>
                    <option value="most-spent">Most Spent</option>
                    <option value="most-players">Most Players</option>
                    <option value="fewest-players">Fewest Players</option>
                  </select>
                </div>
              )}
            </div>
          )}

          {/* Group Filter Pills (shown when at least one team has a group assigned) */}
          {availableGroups.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 mr-1">
                Group:
              </span>
              <button
                type="button"
                onClick={() => setSelectedGroup('all')}
                className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                  selectedGroup === 'all'
                    ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                All Groups
              </button>
              {availableGroups.map((grp) => {
                const isActive = selectedGroup === grp;
                return (
                  <button
                    key={grp}
                    type="button"
                    onClick={() => setSelectedGroup(grp)}
                    className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                      isActive
                        ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-amber-50'
                    }`}
                  >
                    {grp}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Persistent "Last Sold / Unsold in Auction" Spotlight Card */}
        {squadPublished && lastSold && (() => {
          const isUnsold = lastSold.teamName === 'UNSOLD';
          return (
          <div className={`rounded-3xl border-2 shadow-sm p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            isUnsold
              ? 'bg-gradient-to-r from-rose-50 via-amber-50/70 to-rose-50 border-rose-300'
              : 'bg-gradient-to-r from-emerald-50 via-teal-50/70 to-emerald-50 border-emerald-300'
          }`}>
            <div className="flex items-center gap-3.5 min-w-0">
              <div className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white border-2 flex items-center justify-center text-sm font-black shrink-0 overflow-hidden relative shadow-xs ${
                isUnsold ? 'border-rose-300 text-rose-800' : 'border-emerald-300 text-emerald-800'
              }`}>
                <span>{getInitials(lastSold.playerName)}</span>
                {lastSold.avatarUrl && (
                  <img
                    src={getDriveDirectImageUrl(lastSold.avatarUrl)}
                    alt={lastSold.playerName}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                )}
              </div>
              <div className="min-w-0 space-y-1">
                <div className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-white text-[10px] font-black uppercase tracking-wider shadow-2xs ${
                  isUnsold ? 'bg-gradient-to-r from-rose-600 to-amber-600' : 'bg-gradient-to-r from-emerald-600 to-teal-600'
                }`}>
                  <span>{isUnsold ? '🔨 Unsold in Auction' : '🔨 Last Sold in Auction'}</span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base sm:text-lg font-black text-slate-900">
                    {lastSold.playerName}
                  </h3>
                  {!isUnsold && (
                    <>
                      <span className="hidden sm:inline text-xs font-extrabold text-slate-500">→</span>
                      <span
                        className="px-2.5 py-0.5 rounded-full text-xs font-black text-white shadow-2xs"
                        style={{ backgroundColor: lastSold.teamColor || '#059669' }}
                      >
                        {lastSold.teamName}
                      </span>
                    </>
                  )}
                </div>
                {(lastSold.role || lastSold.centre) && (
                  <p className="text-xs text-slate-600 font-semibold">
                    {[lastSold.role, lastSold.centre].filter(Boolean).join(' • ')}
                  </p>
                )}
              </div>
            </div>
            {!isUnsold && showPrices && lastSold.soldPrice !== undefined && lastSold.soldPrice !== null && (
              <div className="w-full sm:w-auto text-center sm:text-right px-3.5 py-1.5 sm:py-2 rounded-2xl bg-white/90 border border-emerald-200 text-emerald-800 font-mono font-black text-xs sm:text-sm shadow-2xs shrink-0">
                {typeof lastSold.soldPrice === 'string'
                  ? lastSold.soldPrice
                  : `Sold: ${Number(lastSold.soldPrice).toLocaleString('en-IN')}`}
              </div>
            )}
          </div>
          );
        })()}

        {/* Live "Up Next in Auction" Spotlight Card */}
        {auctionSpotlight && (() => {
          const hist = getHistoricalCricketStats(
            auctionSpotlight.registrationId || auctionSpotlight.id,
            auctionSpotlight.name
          );
          const statParts: string[] = [];
          if (hist?.batting) {
            statParts.push(`${hist.batting.matches}M • ${hist.batting.runs}R (${hist.batting.sr} SR)`);
          }
          if (hist?.bowling && hist.bowling.wickets > 0) {
            statParts.push(`${hist.bowling.wickets}W (${hist.bowling.eco} Eco)`);
          }
          if (hist?.fielding && hist.fielding.catches > 0) {
            statParts.push(`${hist.fielding.catches}C`);
          }
          const styleParts = [
            auctionSpotlight.role,
            auctionSpotlight.battingStyle,
            auctionSpotlight.bowlingStyle,
          ].filter(Boolean);

          return (
            <div className="rounded-3xl bg-gradient-to-r from-amber-50 via-orange-50/80 to-amber-50 border-2 border-amber-300 shadow-sm p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white border-2 border-amber-300 flex items-center justify-center text-sm font-black text-amber-800 shrink-0 overflow-hidden relative shadow-xs">
                  <span>{getInitials(auctionSpotlight.name)}</span>
                  {auctionSpotlight.avatarUrl && (
                    <img
                      src={getDriveDirectImageUrl(auctionSpotlight.avatarUrl)}
                      alt={auctionSpotlight.name}
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  )}
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[10px] font-black uppercase tracking-wider shadow-2xs">
                    <Zap className="w-3 h-3 fill-white" />
                    <span>Up Next in Auction</span>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base sm:text-lg font-black text-slate-900">
                      {auctionSpotlight.name}
                    </h3>
                    {auctionSpotlight.centre && (
                      <span className="inline-flex items-center gap-0.5 text-xs text-slate-500 font-semibold">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        {auctionSpotlight.centre}
                      </span>
                    )}
                  </div>
                  {styleParts.length > 0 && (
                    <p className="text-xs text-slate-700 font-semibold">
                      {styleParts.join(' • ')}
                    </p>
                  )}
                  {statParts.length > 0 && (
                    <div className="inline-flex items-center px-2 py-0.5 rounded-md bg-white border border-amber-200 text-[10px] font-mono font-bold text-amber-900">
                      S6–S8: {statParts.join(' | ')}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

        {/* Real-Time "Just Sold" Banner */}
        {justSoldBanner && squadPublished && (
          <div className="px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs font-bold flex items-center justify-between gap-3 shadow-xs animate-in fade-in slide-in-from-top-2 duration-200">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: justSoldBanner.colorCode || '#10B981' }}
              />
              <span className="truncate">
                🎉 <strong>Just Sold:</strong> {justSoldBanner.playerName} →{' '}
                <strong>{justSoldBanner.teamName}</strong>
                {showPrices &&
                justSoldBanner.soldPrice !== undefined &&
                justSoldBanner.soldPrice !== null
                  ? ` (${Number(justSoldBanner.soldPrice).toLocaleString('en-IN')})`
                  : ''}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setJustSoldBanner(null)}
              className="text-emerald-700 hover:text-emerald-950 p-1 rounded-lg cursor-pointer shrink-0"
              aria-label="Dismiss just sold banner"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Squads Grid */}
        {isPreviewMode && squadPublished && (
          <div className="px-4 py-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-center justify-between gap-2">
            <span>
              👀 <strong>Layout Preview:</strong> Showing sample teams only (no database data). Official squads will appear automatically once created in Admin.
            </span>
          </div>
        )}
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500">
            <Loader2 className="w-7 h-7 animate-spin text-amber-500" />
            <p className="text-sm font-semibold">Loading official squads...</p>
          </div>
        ) : error ? (
          <div className="p-8 rounded-3xl bg-rose-50 border border-rose-200 text-center space-y-2">
            <p className="text-sm font-bold text-rose-800">{error}</p>
          </div>
        ) : !squadPublished ? (
          <div className="p-12 rounded-3xl bg-white border border-slate-200 shadow-sm text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
              <Users className="w-6 h-6" />
            </div>
            <h3 className="text-base font-extrabold text-slate-900">
              Official squads will be announced soon
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Squads are currently being finalized by the Organizing Committee. Check back soon!
            </p>
          </div>
        ) : filteredTeams.length === 0 ? (
          <div className="p-12 rounded-3xl bg-white border border-slate-200 shadow-sm text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
              <Users className="w-6 h-6" />
            </div>
            <h3 className="text-base font-extrabold text-slate-900">
              {searchQuery.trim()
                ? 'No matching teams or players found'
                : 'Official squads will be announced soon'}
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {searchQuery.trim()
                ? 'Try clearing your search or switching to another sport/league tab.'
                : 'Teams for this category are not published yet. Check back after the auction!'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4">
              {filteredTeams.map((team, tIdx) => {
                const accent = team.colorCode || '#D97706';
                const players = team.players || [];
                const isTeamCopied = copiedTeamId === team.id;
                const currentGroupLabel = (team.groupName || '').trim() || 'Other Teams';
                const prevGroupLabel =
                  tIdx > 0 ? (filteredTeams[tIdx - 1].groupName || '').trim() || 'Other Teams' : null;
                const showGroupHeading =
                  selectedGroup === 'all' &&
                  availableGroups.length > 0 &&
                  currentGroupLabel !== prevGroupLabel;
                return (
                  <React.Fragment key={team.id}>
                    {showGroupHeading && (
                      <div className="flex items-center gap-3 pt-2">
                        <span className="text-xs font-black uppercase tracking-widest text-amber-800 bg-amber-100/80 border border-amber-200 px-3 py-1 rounded-full">
                          {currentGroupLabel}
                        </span>
                        <div className="h-px flex-1 bg-slate-200" />
                      </div>
                    )}
                  <div
                    id={`squad-team-${team.id}`}
                    className="rounded-3xl bg-white border border-slate-200 shadow-sm overflow-hidden flex flex-col scroll-mt-20"
                  >
                    {/* Color Accent Bar */}
                    <div className="h-2 w-full bg-gradient-to-r from-[#3B0099] via-[#A016A8] to-[#FF8A65]" />

                    {/* Team Header */}
                    <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between gap-2 sm:gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-11 h-11 rounded-2xl flex items-center justify-center text-white font-black text-xs tracking-wider shrink-0 shadow-xs overflow-hidden relative"
                          style={{ backgroundColor: accent }}
                        >
                          <span>{team.name || getInitials(team.name)}</span>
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
                          <h2 className="text-base sm:text-lg font-black text-slate-900 truncate">
                            {team.name}
                          </h2>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {team.groupName && (
                              <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-200 text-[10px] font-black uppercase tracking-wider">
                                {team.groupName}
                              </span>
                            )}
                          </div>
                          {((team as any).owner1Name || (team as any).owner2Name) && (
                            <p className="text-[11px] font-semibold text-slate-600 mt-0.5 truncate">
                              Owners:{' '}
                              <span className="font-bold text-slate-800">
                                {[(team as any).owner1Name, (team as any).owner2Name]
                                  .filter(Boolean)
                                  .map((n: string) => formatCompactPlayerName(n))
                                  .join(' & ')}
                              </span>
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="px-2 py-1 sm:px-2.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-xs font-extrabold inline-flex items-center gap-1">
                          <span>{players.length}</span>
                          <span className="hidden sm:inline">{players.length === 1 ? 'Player' : 'Players'}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleOpenTeamSchedule(team)}
                          className="p-1.5 sm:px-2.5 sm:py-1 rounded-full bg-slate-100 hover:bg-amber-50 border border-slate-200 hover:border-amber-300 text-slate-700 hover:text-amber-900 text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                          title="View this team's match schedule"
                        >
                          <Calendar className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Schedule</span>
                        </button>
                        {/* 4. Copy Squad Button */}
                        <button
                          type="button"
                          onClick={() => handleCopyTeamSquad(team)}
                          className="p-1.5 sm:px-2.5 sm:py-1 rounded-full bg-slate-100 hover:bg-amber-50 border border-slate-200 hover:border-amber-300 text-slate-700 hover:text-amber-900 text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                          title="Copy team squad link"
                        >
                          {isTeamCopied ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                              <span className="hidden sm:inline text-emerald-700">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Team Purse Summary Strip (when totalPurse is configured and showPrices is enabled) */}
                    {showPrices && team.totalPurse !== undefined && team.totalPurse !== null && team.totalPurse > 0 && (() => {
                      const spent = players.reduce((sum, p) => sum + (Number(p.soldPrice) || 0), 0);
                      const remaining = team.totalPurse - spent;
                      const pct = Math.min(100, Math.max(0, Math.round((spent / team.totalPurse) * 100)));
                      return (
                        <div className="px-4 sm:px-5 py-2 bg-amber-50/70 border-b border-amber-200/70 space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-[11px] font-bold flex-wrap">
                            <span className="text-slate-600">
                              Purse: <span className="font-mono text-slate-900">{team.totalPurse.toLocaleString('en-IN')}</span>
                            </span>
                            <span className="text-slate-600">
                              Spent: <span className="font-mono text-amber-800">{spent.toLocaleString('en-IN')} ({pct}%)</span>
                            </span>
                            <span className={remaining < 0 ? 'text-rose-700' : 'text-emerald-700'}>
                              Left: <span className="font-mono font-extrabold">{remaining.toLocaleString('en-IN')}</span>
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-amber-200/60 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${remaining < 0 ? 'bg-rose-500' : 'bg-gradient-to-r from-[#3B0099] via-[#A016A8] to-[#FF8A65]'}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })()}

                    {/* Player Roster (C & VC by default + Expand All for whole team) */}
                    {(() => {
                      const leadershipPlayers = players.filter((p) => p.isCaptain || p.isViceCaptain);
                      const collapsedPlayers = leadershipPlayers.length > 0 ? leadershipPlayers : players.slice(0, 2);
                      const isExpanded = Boolean(searchQuery.trim()) || Boolean(expandedTeamIds[team.id]);
                      const visiblePlayers = isExpanded ? players : collapsedPlayers;
                      const hiddenCount = players.length - visiblePlayers.length;

                      return (
                        <>
                          <div className="p-3 sm:p-4 divide-y divide-slate-100">
                            {players.length === 0 ? (
                              <p className="py-6 text-center text-xs text-slate-400 font-medium">
                                No players drafted in this team yet.
                              </p>
                            ) : (
                              visiblePlayers.map((p, idx) => {
                                const isCricketTeam = (team.sportId || 'cricket').toLowerCase() === 'cricket';
                                const hist = isCricketTeam ? getHistoricalCricketStats(p.registrationId || p.id, p.name) : null;
                                const statParts: string[] = [];
                                if (hist?.batting) {
                                  statParts.push(`${hist.batting.matches}M • ${hist.batting.runs}R (${hist.batting.sr} SR)`);
                                }
                                if (hist?.bowling && hist.bowling.wickets > 0) {
                                  statParts.push(`${hist.bowling.wickets}W (${hist.bowling.eco} Eco)`);
                                }
                                if (hist?.fielding && hist.fielding.catches > 0) {
                                  statParts.push(`${hist.fielding.catches}C`);
                                }
                                const styleParts = [p.role, p.battingStyle, p.bowlingStyle].filter(Boolean);

                                return (
                                  <button
                                    key={p.id || `${team.id}-${idx}`}
                                    type="button"
                                    onClick={() => setSelectedPlayerModal({ player: p, team })}
                                    className={`w-full text-left py-3 px-2.5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-colors cursor-pointer ${
                                      p.isCaptain
                                        ? 'bg-amber-50/70 hover:bg-amber-100/70'
                                        : p.isViceCaptain
                                        ? 'bg-indigo-50/60 hover:bg-indigo-100/60'
                                        : 'hover:bg-slate-50'
                                    }`}
                                  >
                                    <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                                      <span className="text-[11px] font-mono font-bold text-slate-400 w-5 text-right shrink-0 mt-2 sm:mt-0">
                                        {idx + 1}.
                                      </span>
                                      <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-[11px] font-extrabold text-slate-700 shrink-0 overflow-hidden relative">
                                        <span>{getInitials(p.name)}</span>
                                        {p.avatarUrl && (
                                          <img
                                            src={getDriveDirectImageUrl(p.avatarUrl)}
                                            alt={p.name}
                                            referrerPolicy="no-referrer"
                                            className="absolute inset-0 w-full h-full object-cover"
                                            onError={(e) => {
                                              e.currentTarget.style.display = 'none';
                                            }}
                                          />
                                        )}
                                      </div>
                                      <div className="min-w-0 space-y-0.5 flex-1">
                                        <div className="flex items-center gap-1.5 min-w-0">
                                          <span className="text-sm font-bold text-slate-900 truncate" title={p.name}>
                                            {formatCompactPlayerName(p.name)}
                                          </span>
                                          {p.isCaptain && (
                                            <span className="px-1.5 py-0.2 rounded bg-gradient-to-r from-[#3B0099] to-[#A016A8] text-white text-[10px] font-black shrink-0 shadow-2xs">
                                              C
                                            </span>
                                          )}
                                          {p.isViceCaptain && (
                                            <span className="px-1.5 py-0.2 rounded bg-gradient-to-r from-[#A016A8] to-[#FF8A65] text-white text-[10px] font-black shrink-0 shadow-2xs">
                                              VC
                                            </span>
                                          )}
                                          {p.centre && (
                                            <span className="inline-flex items-center gap-0.5 text-[11px] text-slate-400 font-medium truncate">
                                              <MapPin className="w-2.5 h-2.5 shrink-0" />
                                              <span className="truncate">{p.centre}</span>
                                            </span>
                                          )}
                                        </div>
                                        {styleParts.length > 0 && (
                                          <p className="text-[11px] sm:text-xs text-slate-600 font-medium truncate">
                                            {styleParts.join(' • ')}
                                          </p>
                                        )}
                                      </div>
                                    </div>

                                    {showPrices && p.soldPrice !== undefined && p.soldPrice !== null && (
                                      <span className="w-full sm:w-auto text-center sm:text-right px-2.5 py-1 rounded-lg bg-emerald-50/80 text-emerald-800 font-mono font-extrabold text-[11px] sm:text-xs shrink-0">
                                        Sold: {Number(p.soldPrice).toLocaleString('en-IN')}
                                      </span>
                                    )}
                                  </button>
                                );
                              })
                            )}
                          </div>

                          {!searchQuery.trim() && players.length > collapsedPlayers.length && (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedTeamIds((prev) => ({ ...prev, [team.id]: !prev[team.id] }))
                              }
                              className="w-full py-2.5 px-4 border-t border-slate-100 bg-slate-50/70 hover:bg-amber-50/70 text-xs font-extrabold text-slate-700 hover:text-amber-900 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              {isExpanded ? (
                                <>
                                  <span>Show Less</span>
                                  <ChevronUp className="w-3.5 h-3.5" />
                                </>
                              ) : (
                                <>
                                  <span>Expand Full Squad (+{hiddenCount} more)</span>
                                  <ChevronDown className="w-3.5 h-3.5" />
                                </>
                              )}
                            </button>
                          )}
                        </>
                      );
                    })()}
                  </div>
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        )}
      </main>

      <Footer
        onRegisterClick={onRegisterClick}
        onCheckPassClick={onCheckPassClick}
      />

      {/* Team Schedule Modal */}
      {scheduleModalTeam && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setScheduleModalTeam(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-lg w-full border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-2 w-full" style={{ backgroundColor: scheduleModalTeam.colorCode || '#D97706' }} />
            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-700">
                    Team Schedule
                  </span>
                  <h3 className="text-lg font-black text-slate-900">{scheduleModalTeam.name}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setScheduleModalTeam(null)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                  aria-label="Close schedule modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {loadingTeamSchedule ? (
                <div className="py-10 flex flex-col items-center gap-2 text-slate-500">
                  <Loader2 className="w-6 h-6 animate-spin text-amber-500" />
                  <span className="text-xs font-semibold">Loading fixtures...</span>
                </div>
              ) : teamScheduleMatches.length === 0 ? (
                <div className="py-10 text-center space-y-1.5 bg-slate-50 rounded-2xl border border-slate-200/80">
                  <Calendar className="w-7 h-7 text-amber-500 mx-auto" />
                  <p className="text-sm font-extrabold text-slate-800">No matches scheduled yet</p>
                  <p className="text-xs text-slate-500">Fixtures for this team will appear here once scheduled.</p>
                </div>
              ) : (
                <div className="max-h-80 overflow-y-auto space-y-2.5 pr-1">
                  {teamScheduleMatches.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setScheduleModalTeam(null);
                        window.location.hash = `/scorecard?match=${encodeURIComponent(m.id)}`;
                      }}
                      className="w-full text-left p-3.5 rounded-2xl bg-slate-50 hover:bg-amber-50/70 border border-slate-200 hover:border-amber-300 transition-colors space-y-2 cursor-pointer"
                    >
                      <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-slate-500">
                        <span>Match #{m.matchNumber || '-'} • {m.stage || 'League Match'}</span>
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                          {m.status || 'upcoming'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-slate-900">
                        <span className="truncate">{m.teamA?.name || 'Team A'}</span>
                        <span className="text-amber-600 shrink-0">VS</span>
                        <span className="truncate text-right">{m.teamB?.name || 'Team B'}</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 font-semibold">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3 text-slate-400" />
                          {m.scheduledAt ? new Date(m.scheduledAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : 'Time TBA'}
                        </span>
                        <span className="text-amber-700 font-bold">
                          {m.oversPerSide ? `${m.oversPerSide} Overs • ` : ''}View Scorecard →
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Player Profile Modal */}
      {selectedPlayerModal && (() => {
        const { player: mp, team: mt } = selectedPlayerModal;
        const accent = mt.colorCode || '#D97706';
        const isCricket = (mt.sportId || 'cricket').toLowerCase() === 'cricket';
        const hist = isCricket ? getHistoricalCricketStats(mp.registrationId || mp.id, mp.name) : null;
        return (
          <div
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setSelectedPlayerModal(null)}
          >
            <div
              className="bg-white rounded-3xl max-w-md w-full border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="h-2 w-full" style={{ backgroundColor: accent }} />

              <div className="p-5 sm:p-6 space-y-5">
                {/* Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center text-lg font-black text-slate-700 shrink-0 overflow-hidden relative shadow-xs">
                      <span>{getInitials(mp.name)}</span>
                      {mp.avatarUrl && (
                        <img
                          src={getDriveDirectImageUrl(mp.avatarUrl)}
                          alt={mp.name}
                          referrerPolicy="no-referrer"
                          className="absolute inset-0 w-full h-full object-cover"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      )}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <h3 className="text-lg sm:text-xl font-black text-slate-900 leading-tight">
                        {mp.name}
                      </h3>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-black text-white"
                          style={{ backgroundColor: accent }}
                        >
                          {mt.name}
                        </span>
                        {mp.isCaptain && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-black uppercase">
                            Captain
                          </span>
                        )}
                        {mp.isViceCaptain && (
                          <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-900 border border-indigo-300 text-[10px] font-black uppercase">
                            Vice-Captain
                          </span>
                        )}
                      </div>
                      {mp.centre && (
                        <p className="text-xs text-slate-500 font-semibold flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-slate-400" />
                          <span>{mp.centre}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedPlayerModal(null)}
                    className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
                    aria-label="Close player details"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Auction & Playing Profile */}
                <div className="grid grid-cols-2 gap-2.5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Playing Role
                    </span>
                    <span className="font-extrabold text-slate-800">{mp.role || 'Player'}</span>
                  </div>
                  {showPrices && (
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                        Auction Sold Price
                      </span>
                      <span className="font-mono font-black text-emerald-700">
                        {mp.soldPrice !== undefined && mp.soldPrice !== null
                          ? Number(mp.soldPrice).toLocaleString('en-IN')
                          : '—'}
                      </span>
                    </div>
                  )}
                  {mp.battingStyle && (
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                        Batting Style
                      </span>
                      <span className="font-bold text-slate-700">{mp.battingStyle}</span>
                    </div>
                  )}
                  {mp.bowlingStyle && (
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                        Bowling Style
                      </span>
                      <span className="font-bold text-slate-700">{mp.bowlingStyle}</span>
                    </div>
                  )}
                </div>

                {/* Past RPL Career Stats (Seasons 6-8) */}
                {hist && (hist.batting || hist.bowling || hist.fielding) && (
                  <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/80 space-y-2.5">
                    <div className="text-[10px] font-black uppercase tracking-wider text-amber-900">
                      Past RPL Career Stats (Seasons 6–8)
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="p-2 rounded-xl bg-white border border-amber-200/60">
                        <span className="text-[10px] font-bold text-slate-400 block">Matches</span>
                        <span className="font-mono font-black text-sm text-slate-900">
                          {hist.batting?.matches ?? '-'}
                        </span>
                      </div>
                      <div className="p-2 rounded-xl bg-white border border-amber-200/60">
                        <span className="text-[10px] font-bold text-slate-400 block">Runs</span>
                        <span className="font-mono font-black text-sm text-slate-900">
                          {hist.batting?.runs ?? '-'}
                        </span>
                      </div>
                      <div className="p-2 rounded-xl bg-white border border-amber-200/60">
                        <span className="text-[10px] font-bold text-slate-400 block">Wickets</span>
                        <span className="font-mono font-black text-sm text-slate-900">
                          {hist.bowling?.wickets ?? '-'}
                        </span>
                      </div>
                      <div className="p-2 rounded-xl bg-white border border-amber-200/60">
                        <span className="text-[10px] font-bold text-slate-400 block">Bat Avg / SR</span>
                        <span className="font-mono font-bold text-xs text-slate-800">
                          {hist.batting?.avg ?? '-'} / {hist.batting?.sr ?? '-'}
                        </span>
                      </div>
                      <div className="p-2 rounded-xl bg-white border border-amber-200/60">
                        <span className="text-[10px] font-bold text-slate-400 block">Bowl Eco</span>
                        <span className="font-mono font-bold text-xs text-slate-800">
                          {hist.bowling?.eco ?? '-'}
                        </span>
                      </div>
                      <div className="p-2 rounded-xl bg-white border border-amber-200/60">
                        <span className="text-[10px] font-bold text-slate-400 block">Catches</span>
                        <span className="font-mono font-bold text-xs text-slate-800">
                          {hist.fielding?.catches ?? '-'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
