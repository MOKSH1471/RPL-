import { CricketPlayer, CricketTeam } from '@/types/cricket';

export const JERSEY_SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'] as const;

export function normalizeJerseySize(raw?: string | null): string {
  let s = String(raw || '').trim().toUpperCase();
  if (s === 'XXL') s = '2XL';
  if (s === 'XXXL') s = '3XL';
  if (!s) return 'L';
  const matched = JERSEY_SIZES.find((k) => s === k || s.startsWith(k));
  return matched || s;
}

export function formatTeamCategoryLabel(sportId?: string, league?: string | null): string {
  const sp = (sportId || 'cricket').toLowerCase();
  if (sp === 'cricket') {
    if (league === 'womens') return "Women's Cricket";
    if (league === 'kaccha-pakka') return 'Kaccha-Pakka';
    return 'Main Cricket';
  }
  if (sp === 'football') return 'Football';
  if (sp === 'table_tennis') return 'Table Tennis';
  if (sp === 'carrom') return 'Carrom';
  return sp.toUpperCase();
}

export interface TeamPlayerJerseyDetail {
  player: CricketPlayer;
  size: string;
  customJerseyName: string;
  preferredJerseyNumber: string;
  hasExtraTshirt: boolean;
  otherTeams: string[];
}

export interface TeamJerseyBreakdown {
  team: CricketTeam;
  categoryLabel: string;
  totalKits: number;
  crossTeamCount: number;
  sizeCounts: Record<string, number>;
  players: TeamPlayerJerseyDetail[];
}

export interface TeamJerseySummaryReport {
  teamBreakdowns: TeamJerseyBreakdown[];
  playerTeamsMap: Map<string, { teamId: string; teamName: string; categoryLabel: string }[]>;
  formJerseys: number;
  crossTeamExtraKits: number;
  personalExtras: number;
  unassignedPlayerJerseys: number;
  spectatorJerseys: number;
  pendingPaymentJerseys: number;
  totalJerseysToOrder: number;
}

/**
 * Computes live, synchronized team-wise jersey counts and cross-team additional kit requirements
 * by joining saved teams with tournament registrations.
 */
export function computeTeamJerseyReport(
  teams: CricketTeam[],
  registrations: any[]
): TeamJerseySummaryReport {
  const regById = new Map<string, any>();
  let formJerseys = 0;
  let personalExtras = 0;
  let spectatorJerseys = 0;
  let pendingPaymentJerseys = 0;
  const activePlayerIds = new Set<string>();

  (registrations || []).forEach((r) => {
    const gen =
      typeof r.general_details === 'string'
        ? JSON.parse(r.general_details || '{}')
        : r.general_details || {};
    const email = String(r.email || gen.email || '').toLowerCase();
    if (r.is_archived || gen.isArchived || email.includes('@example.com') || email.includes('@test.com')) {
      return;
    }
    if (String(r.payment_status || 'pending').toLowerCase() === 'waitlist') return;

    if (r.id) regById.set(r.id, { reg: r, gen });

    const sel = Array.isArray(gen.selectedSports) ? gen.selectedSports : [];
    const isSpectator =
      gen.registrationType === 'spectator' || sel.includes('spectator') || r.sport_id === 'spectator';
    const spectatorHasTshirt = gen.spectatorTshirt === 'Yes' || gen.extraTshirt === 'Yes';
    const playerHasExtra = !isSpectator && gen.extraTshirt === 'Yes';
    const qty = !isSpectator ? 1 + (playerHasExtra ? 1 : 0) : spectatorHasTshirt ? 1 : 0;

    if (qty > 0) {
      formJerseys += qty;
      if (String(r.payment_status || 'pending').toLowerCase() !== 'approved') {
        pendingPaymentJerseys += qty;
      }
      if (playerHasExtra) personalExtras += 1;
      if (isSpectator) spectatorJerseys += qty;
      else if (r.id) activePlayerIds.add(r.id);
    }
  });

  // Build global player -> teams map across ALL sports & leagues
  const playerTeamsMap = new Map<string, { teamId: string; teamName: string; categoryLabel: string }[]>();
  (teams || []).forEach((team) => {
    const categoryLabel = formatTeamCategoryLabel(team.sportId, team.league);
    (team.players || []).forEach((p) => {
      const key = p.registrationId || p.id;
      if (!key) return;
      const list = playerTeamsMap.get(key) || [];
      if (!list.some((item) => item.teamId === team.id)) {
        list.push({ teamId: team.id, teamName: team.name, categoryLabel });
        playerTeamsMap.set(key, list);
      }
    });
  });

  const draftedPlayerIds = new Set<string>();
  const teamBreakdowns: TeamJerseyBreakdown[] = (teams || []).map((team) => {
    const categoryLabel = formatTeamCategoryLabel(team.sportId, team.league);
    const sizeCounts: Record<string, number> = {};
    let crossTeamCount = 0;

    const players: TeamPlayerJerseyDetail[] = (team.players || []).map((p) => {
      const key = p.registrationId || p.id;
      if (key) draftedPlayerIds.add(key);
      const regEntry = key ? regById.get(key) : undefined;
      const gen = regEntry?.gen || {};

      const size = normalizeJerseySize(gen.tshirtSize);
      sizeCounts[size] = (sizeCounts[size] || 0) + 1;

      const allTeamsForPlayer = (key ? playerTeamsMap.get(key) : undefined) || [];
      const otherTeams = allTeamsForPlayer
        .filter((t) => t.teamId !== team.id)
        .map((t) => `${t.teamName} (${t.categoryLabel})`);
      if (otherTeams.length > 0) crossTeamCount += 1;

      return {
        player: p,
        size,
        customJerseyName: String(gen.customJerseyName || p.name || '').toUpperCase(),
        preferredJerseyNumber: String(gen.preferredJerseyNumber || p.jerseyNumber || '-'),
        hasExtraTshirt: gen.extraTshirt === 'Yes',
        otherTeams,
      };
    });

    return {
      team,
      categoryLabel,
      totalKits: players.length,
      crossTeamCount,
      sizeCounts,
      players,
    };
  });

  // Cross-team additional kits = sum(max(0, teamsCount - 1)) across drafted players
  let crossTeamExtraKits = 0;
  playerTeamsMap.forEach((list) => {
    if (list.length > 1) {
      crossTeamExtraKits += list.length - 1;
    }
  });

  let unassignedPlayerJerseys = 0;
  activePlayerIds.forEach((id) => {
    if (!draftedPlayerIds.has(id)) unassignedPlayerJerseys += 1;
  });

  return {
    teamBreakdowns,
    playerTeamsMap,
    formJerseys,
    crossTeamExtraKits,
    personalExtras,
    unassignedPlayerJerseys,
    spectatorJerseys,
    pendingPaymentJerseys,
    totalJerseysToOrder: formJerseys + crossTeamExtraKits,
  };
}
