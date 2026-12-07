import { CricketMatch, CricketTeam, TeamRulesMap } from '@/types/cricket';
import { getAuthHeaders } from './api';

const isLocalhost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
const rawBase = isLocalhost
  ? 'http://localhost:5005/api'
  : (import.meta.env.VITE_API_URL || 'https://rpl-api-w3x1.onrender.com/api');
const cleanBase = String(rawBase).trim().replace(/\/+$/, '');
const API_BASE_URL = cleanBase.endsWith('/api') ? cleanBase : `${cleanBase}/api`;

/**
 * Fetch all cricket teams and rosters directly from MySQL Database
 */
export async function fetchCricketTeamsFromDb(): Promise<CricketTeam[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/cricket/teams`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (err) {
    console.warn('⚠️ [CRICKET API] Backend teams API unreachable, falling back to local cache:', err);
    return [];
  }
}

/**
 * Save or create a cricket team directly in MySQL Database
 */
export async function saveCricketTeamToDb(team: CricketTeam): Promise<CricketTeam | null> {
  const res = await fetch(`${API_BASE_URL}/cricket/teams`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    body: JSON.stringify(team),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.error || data?.message || `HTTP ${res.status}`);
  }
  return await res.json();
}

/**
 * Delete a cricket team from MySQL Database
 */
export async function deleteCricketTeamFromDb(teamId: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(`${API_BASE_URL}/cricket/teams/${teamId}`, {
      method: 'DELETE',
      headers: { ...getAuthHeaders() },
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      return { ok: false, error: data.error || `HTTP ${res.status}` };
    }
    return { ok: true };
  } catch (err: any) {
    console.error('⚠️ [CRICKET API] Error deleting team from database:', err);
    return { ok: false, error: err?.message || 'Network error' };
  }
}

/**
 * Fetch all matches directly from MySQL Database
 */
export async function fetchCricketMatchesFromDb(): Promise<CricketMatch[] | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/cricket/matches`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (err) {
    console.warn('⚠️ [CRICKET API] Backend matches API unreachable, falling back to local cache:', err);
    return null;
  }
}

/**
 * Save or update match state (live ball delivery, status, scores) into MySQL
 */
export async function syncMatchToDb(match: CricketMatch): Promise<CricketMatch | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/cricket/matches/${match.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify(match),
    });

    if (res.ok) {
      const data = await res.json();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('rpl_sync_success'));
      }
      if (data) return data;
    }

    if (res.status === 401 || res.status === 403) {
      const errJson = await res.json().catch(() => null);
      if (errJson?.code === 'MATCH_COMPLETED_LOCKED') {
        // Concluded match is locked against writes; skip dispatching session auth error
        return null;
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('rpl_sync_auth_error', {
            detail: {
              status: res.status,
              message: 'Scorer session expired or unauthorized. Scores are preserved locally, but cloud sync is paused until you re-authenticate.',
            },
          })
        );
      }
      return null;
    }

    // Create if PUT did not find/update record
    const createRes = await fetch(`${API_BASE_URL}/cricket/matches`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify(match),
    });
    if (createRes.ok) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('rpl_sync_success'));
      }
      return await createRes.json();
    }

    if (createRes.status === 401 || createRes.status === 403) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('rpl_sync_auth_error', {
            detail: {
              status: createRes.status,
              message: 'Scorer session expired or unauthorized. Scores are preserved locally, but cloud sync is paused until you re-authenticate.',
            },
          })
        );
      }
    }
    return null;
  } catch (err) {
    // Non-blocking catch to ensure offline scoring continues smoothly
    console.warn('⚠️ [CRICKET API] Match background sync skipped:', err);
    return null;
  }
}

/**
 * Delete a match directly from MySQL Database
 */
export async function deleteMatchFromDb(matchId: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/cricket/matches/${matchId}`, {
      method: 'DELETE',
      headers: { ...getAuthHeaders() },
    });
    return res.ok;
  } catch (err) {
    console.warn('⚠️ [CRICKET API] Failed to delete match from DB:', err);
    return false;
  }
}

export const DEFAULT_TEAM_RULES: TeamRulesMap = {
  'cricket:main': {
    isConfigured: false,
    targetTeams: 15,
    maxPlayers: 9,
    enforcement: 'warn',
    customRules: [
      { id: 'default-main-female', criterion: 'gender', value: 'female', min: 1, max: 1, enforcement: 'warn' },
    ],
  },
  'cricket:womens': { isConfigured: false, targetTeams: 6, maxPlayers: null, enforcement: 'warn', customRules: [] },
  'cricket:kaccha-pakka': { isConfigured: false, targetTeams: 2, maxPlayers: null, enforcement: 'warn', customRules: [] },
  football: { isConfigured: false, targetTeams: 4, maxPlayers: null, enforcement: 'warn', customRules: [] },
  table_tennis: { isConfigured: false, targetTeams: null, maxPlayers: null, enforcement: 'warn', customRules: [] },
  carrom: { isConfigured: false, targetTeams: null, maxPlayers: null, enforcement: 'warn', customRules: [] },
};

/**
 * Fetch admin-configurable team composition rules
 */
export async function fetchTeamRulesFromDb(): Promise<TeamRulesMap> {
  try {
    const res = await fetch(`${API_BASE_URL}/cricket/team-rules`, {
      headers: { ...getAuthHeaders() },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return { ...DEFAULT_TEAM_RULES, ...(data || {}) };
  } catch (err) {
    console.warn('⚠️ [CRICKET API] Failed to fetch team rules, using defaults:', err);
    return { ...DEFAULT_TEAM_RULES };
  }
}

/**
 * Save admin-configurable team composition rules
 */
export async function saveTeamRulesToDb(rules: TeamRulesMap): Promise<TeamRulesMap | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/cricket/team-rules`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify(rules),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('⚠️ [CRICKET API] Error saving team rules:', err);
    return null;
  }
}

export interface AuctionSpotlightPlayer {
  id: string;
  registrationId?: string;
  name: string;
  role?: string;
  battingStyle?: string;
  bowlingStyle?: string;
  centre?: string;
  avatarUrl?: string;
  sportId?: string;
  league?: string | null;
  updatedAt?: string;
}

export interface AuctionSpotlightState {
  player: AuctionSpotlightPlayer | null;
  showPrices: boolean;
  squadPublished: boolean;
  schedulePublished: boolean;
  scorecardPublished: boolean;
  rulesPublished: boolean;
  rulesContent?: any;
  lastSold?: any | null;
}

export async function fetchAuctionSpotlightState(): Promise<AuctionSpotlightState> {
  try {
    const res = await fetch(`${API_BASE_URL}/cricket/auction-spotlight`);
    if (!res.ok) return { player: null, showPrices: true, squadPublished: true, schedulePublished: false, scorecardPublished: false, rulesPublished: true, rulesContent: null };
    const data = await res.json();
    return {
      player: data?.player || null,
      showPrices: data?.showPrices !== false,
      squadPublished: data?.squadPublished !== false,
      schedulePublished: data?.schedulePublished === true,
      scorecardPublished: data?.scorecardPublished === true,
      rulesPublished: data?.rulesPublished !== false,
      rulesContent: data?.rulesContent || null,
      lastSold: data?.lastSold || null,
    };
  } catch {
    return { player: null, showPrices: true, squadPublished: true, schedulePublished: false, scorecardPublished: false, rulesPublished: true, rulesContent: null };
  }
}

export async function fetchAuctionSpotlight(): Promise<AuctionSpotlightPlayer | null> {
  const state = await fetchAuctionSpotlightState();
  return state.player;
}

export async function saveAuctionSpotlight(player: AuctionSpotlightPlayer | null): Promise<AuctionSpotlightPlayer | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/cricket/auction-spotlight`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify({ player }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return data?.player || null;
  } catch (err) {
    console.error('⚠️ [CRICKET API] Error saving auction spotlight:', err);
    return null;
  }
}

export async function saveSquadPriceVisibility(showPrices: boolean): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/cricket/auction-spotlight`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify({ showPrices }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return data?.showPrices !== false;
  } catch (err) {
    console.error('⚠️ [CRICKET API] Error saving price visibility:', err);
    return showPrices;
  }
}

export async function saveSquadPublished(squadPublished: boolean): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/cricket/auction-spotlight`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify({ squadPublished }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return data?.squadPublished !== false;
  } catch (err) {
    console.error('⚠️ [CRICKET API] Error saving squad publish state:', err);
    return squadPublished;
  }
}

export async function saveRulesPublished(rulesPublished: boolean): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/cricket/auction-spotlight`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify({ rulesPublished }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return data?.rulesPublished !== false;
  } catch (err) {
    console.error('⚠️ [CRICKET API] Error saving rules publish state:', err);
    return rulesPublished;
  }
}

export async function saveRulesContent(rulesContent: any): Promise<any> {
  const res = await fetch(`${API_BASE_URL}/cricket/auction-spotlight`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    body: JSON.stringify({ rulesContent }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  return data?.rulesContent || null;
}

export async function saveSchedulePublished(schedulePublished: boolean): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/cricket/auction-spotlight`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify({ schedulePublished }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return data?.schedulePublished === true;
  } catch (err) {
    console.error('⚠️ [CRICKET API] Error saving schedule publish state:', err);
    return schedulePublished;
  }
}

export async function saveScorecardPublished(scorecardPublished: boolean): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/cricket/auction-spotlight`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify({ scorecardPublished }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return data?.scorecardPublished === true;
  } catch (err) {
    console.error('⚠️ [CRICKET API] Error saving scorecard publish state:', err);
    return scorecardPublished;
  }
}

export interface LastSoldInfo {
  playerName: string;
  playerId?: string;
  avatarUrl?: string;
  role?: string;
  centre?: string;
  teamName: string;
  teamColor?: string;
  soldPrice?: number | null;
  soldAt?: string;
}

export async function saveLastSold(lastSold: LastSoldInfo | null): Promise<LastSoldInfo | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/cricket/auction-spotlight`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify({ lastSold }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return data?.lastSold || null;
  } catch (err) {
    console.error('⚠️ [CRICKET API] Error saving last sold info:', err);
    return lastSold;
  }
}
