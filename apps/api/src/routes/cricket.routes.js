import { Router } from 'express';
import db, { RPL_DB } from '../config/db.js';
import {
  getAllTeams,
  createTeam,
  updateTeam,
  deleteTeam,
  getAllMatches,
  getMatchById,
  createMatch,
  updateMatch,
  deleteMatch,
  getTeamCompositionRules,
  saveTeamCompositionRules,
  getAuctionSpotlight,
  saveAuctionSpotlight,
  getSquadPriceVisibility,
  saveSquadPriceVisibility,
  getSquadPublished,
  saveSquadPublished,
  getLastSold,
  saveLastSold,
  getSchedulePublished,
  saveSchedulePublished,
  getScorecardPublished,
  saveScorecardPublished,
  getRulesPublished,
  saveRulesPublished,
  getRulesContent,
  saveRulesContent,
  getFemaleAuctionPool,
  getFortuneWheelState,
  saveFortuneWheelState,
  assignWomanToTeamInDb,
} from '../services/cricket.service.js';
import { verifyAuth, requireAnyPermission, requireSuperAdmin } from '../middleware/auth.js';

const router = Router();

// GET all teams with squads (Public for match cards & standings)
router.get('/cricket/teams', async (req, res, next) => {
  try {
    const { sportId, league } = req.query;
    const teams = await getAllTeams({ sportId, league });
    res.set('Cache-Control', 'public, max-age=3600');
    res.json(teams);
  } catch (error) {
    next(error);
  }
});

// POST create or save a team (Protected)
router.post('/cricket/teams', verifyAuth, requireAnyPermission(['teams']), async (req, res, next) => {
  try {
    const team = await createTeam(req.body);
    res.status(201).json(team);
  } catch (error) {
    next(error);
  }
});

// PUT update a team (Protected)
router.put('/cricket/teams/:id', verifyAuth, requireAnyPermission(['teams']), async (req, res, next) => {
  try {
    const team = await updateTeam(req.params.id, req.body);
    res.json(team);
  } catch (error) {
    next(error);
  }
});

// DELETE a team (Protected)
router.delete('/cricket/teams/:id', verifyAuth, requireAnyPermission(['teams']), async (req, res, next) => {
  try {
    const force = req.query.force === 'true';
    const result = await deleteTeam(req.params.id, { force });
    res.json(result);
  } catch (error) {
    if (error.status === 409) {
      return res.status(409).json({ error: error.message, code: error.code });
    }
    next(error);
  }
});

// Short-lived in-memory cache + in-flight deduplication for public match list
// Prevents polling floods from exhausting Render/MySQL connections
let matchesCache = null;
let matchesCacheTs = 0;
let matchesInFlight = null;
const MATCHES_CACHE_TTL_MS = 3000;
const invalidateMatchesCache = () => {
  matchesCache = null;
  matchesCacheTs = 0;
};

// GET all cricket matches (Public for live scorecards)
router.get('/cricket/matches', async (req, res, next) => {
  try {
    res.set('Cache-Control', 'public, max-age=3');
    const now = Date.now();
    if (matchesCache && now - matchesCacheTs < MATCHES_CACHE_TTL_MS) {
      return res.json(matchesCache);
    }
    if (!matchesInFlight) {
      matchesInFlight = getAllMatches()
        .then((data) => {
          // Strip internal admin _actionLog to shrink public polling payload
          const slim = (data || []).map((m) => {
            if (!m) return m;
            const copy = { ...m };
            delete copy.actionLog;
            if (copy.innings1 && copy.innings1._actionLog) {
              const inn1 = { ...copy.innings1 };
              delete inn1._actionLog;
              copy.innings1 = inn1;
            }
            return copy;
          });
          matchesCache = slim;
          matchesCacheTs = Date.now();
          return slim;
        })
        .finally(() => {
          matchesInFlight = null;
        });
    }
    const matches = await matchesInFlight;
    res.json(matches);
  } catch (error) {
    next(error);
  }
});

// GET single cricket match by id (Public)
router.get('/cricket/matches/:id', async (req, res, next) => {
  try {
    const match = await getMatchById(req.params.id);
    if (!match) {
      return res.status(404).json({ error: 'Match not found' });
    }
    res.json(match);
  } catch (error) {
    next(error);
  }
});

// POST create a new match (Protected: teams permission or super admin only)
router.post('/cricket/matches', verifyAuth, requireAnyPermission(['teams']), async (req, res, next) => {
  try {
    const created = await createMatch(req.body);
    invalidateMatchesCache();
    res.status(201).json(created);
  } catch (error) {
    next(error);
  }
});

// PUT update match (scores, live balls, status) (Protected)
router.put('/cricket/matches/:id', verifyAuth, requireAnyPermission(['scorer', 'teams']), async (req, res, next) => {
  try {
    // Prevent scorecard admins from modifying concluded / completed matches
    const existing = await getMatchById(req.params.id);
    if (existing && existing.status === 'completed') {
      const isElevated = req.user?.role === 'SUPER_ADMIN' || (req.user?.permissions || []).includes('teams');
      if (!isElevated) {
        return res.status(403).json({
          code: 'MATCH_COMPLETED_LOCKED',
          error: 'This match is completed and locked. Scorecard Admins cannot modify completed matches.',
        });
      }
    }

    if (existing?.status !== 'live' && req.body?.status === 'live') {
      const [liveRows] = await db.query(
        `SELECT id, match_number FROM ${RPL_DB}.rpl_cricket_matches WHERE status = 'live' AND id != ? LIMIT 1`,
        [req.params.id]
      );
      if (liveRows.length > 0) {
        return res.status(409).json({
          code: 'ANOTHER_MATCH_LIVE',
          error: `Match #${liveRows[0].match_number} is already live. Please complete it before starting another live match.`,
        });
      }
    }

    let updated = await updateMatch(req.params.id, req.body);
    if (!updated) {
      const isElevated = req.user?.role === 'SUPER_ADMIN' || (req.user?.permissions || []).includes('teams');
      if (!isElevated) {
        return res.status(403).json({
          error: 'Match does not exist. Scorecard Admins cannot schedule new fixtures.',
        });
      }
      updated = await createMatch({ ...req.body, id: req.params.id });
    }
    invalidateMatchesCache();
    res.json(updated);
  } catch (error) {
    next(error);
  }
});

// DELETE a match (Super Admin only - prevents ground scorers from accidentally deleting tournament records)
router.delete('/cricket/matches/:id', verifyAuth, requireSuperAdmin, async (req, res, next) => {
  try {
    const result = await deleteMatch(req.params.id);
    invalidateMatchesCache();
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// GET team composition rules (Protected for admin team maker)
router.get('/cricket/team-rules', verifyAuth, requireAnyPermission(['teams']), async (req, res, next) => {
  try {
    const rules = await getTeamCompositionRules();
    res.json(rules);
  } catch (error) {
    next(error);
  }
});

// PUT update team composition rules (Anyone with teams permission)
router.put('/cricket/team-rules', verifyAuth, requireAnyPermission(['teams']), async (req, res, next) => {
  try {
    const rules = await saveTeamCompositionRules(req.body);
    res.json(rules);
  } catch (error) {
    next(error);
  }
});

// Short-lived in-memory cache for public flags (avoids 8 DB queries on every page load)
let spotlightCache = null;
let spotlightCacheTs = 0;
let spotlightInFlight = null;
const SPOTLIGHT_CACHE_TTL_MS = 20000;
const invalidateSpotlightCache = () => {
  spotlightCache = null;
  spotlightCacheTs = 0;
};

// GET public "Next in Auction" spotlight player, price visibility, squad/schedule/scorecard publish flags & last sold
router.get('/cricket/auction-spotlight', async (req, res, next) => {
  try {
    res.set('Cache-Control', 'public, max-age=3600');
    const now = Date.now();
    if (spotlightCache && now - spotlightCacheTs < SPOTLIGHT_CACHE_TTL_MS) {
      return res.json(spotlightCache);
    }
    if (!spotlightInFlight) {
      spotlightInFlight = Promise.all([
        getAuctionSpotlight(),
        getSquadPriceVisibility(),
        getSquadPublished(),
        getLastSold(),
        getSchedulePublished(),
        getScorecardPublished(),
        getRulesPublished(),
        getRulesContent(),
      ])
        .then(([player, showPrices, squadPublished, lastSold, schedulePublished, scorecardPublished, rulesPublished, rulesContent]) => {
          const payload = { success: true, player, showPrices, squadPublished, lastSold, schedulePublished, scorecardPublished, rulesPublished, rulesContent };
          spotlightCache = payload;
          spotlightCacheTs = Date.now();
          return payload;
        })
        .finally(() => {
          spotlightInFlight = null;
        });
    }
    const payload = await spotlightInFlight;
    res.json(payload);
  } catch (error) {
    next(error);
  }
});

// PUT set/clear "Next in Auction" spotlight, price visibility, squad/schedule/scorecard publish flags, or last sold
router.put('/cricket/auction-spotlight', verifyAuth, requireAnyPermission(['teams']), async (req, res, next) => {
  try {
    const hasPlayerField = req.body && Object.prototype.hasOwnProperty.call(req.body, 'player');
    const hasShowPricesField = req.body && typeof req.body.showPrices === 'boolean';
    const hasPublishedField = req.body && typeof req.body.squadPublished === 'boolean';
    const hasSchedulePublishedField = req.body && typeof req.body.schedulePublished === 'boolean';
    const hasScorecardPublishedField = req.body && typeof req.body.scorecardPublished === 'boolean';
    const hasRulesPublishedField = req.body && typeof req.body.rulesPublished === 'boolean';
    const hasRulesContentField = req.body && Object.prototype.hasOwnProperty.call(req.body, 'rulesContent');
    const hasLastSoldField = req.body && Object.prototype.hasOwnProperty.call(req.body, 'lastSold');
    const player = hasPlayerField ? await saveAuctionSpotlight(req.body.player ?? null) : await getAuctionSpotlight();
    const showPrices = hasShowPricesField
      ? await saveSquadPriceVisibility(req.body.showPrices)
      : await getSquadPriceVisibility();
    const squadPublished = hasPublishedField
      ? await saveSquadPublished(req.body.squadPublished)
      : await getSquadPublished();
    const schedulePublished = hasSchedulePublishedField
      ? await saveSchedulePublished(req.body.schedulePublished)
      : await getSchedulePublished();
    const scorecardPublished = hasScorecardPublishedField
      ? await saveScorecardPublished(req.body.scorecardPublished)
      : await getScorecardPublished();
    const rulesPublished = hasRulesPublishedField
      ? await saveRulesPublished(req.body.rulesPublished)
      : await getRulesPublished();
    const rulesContent = hasRulesContentField
      ? await saveRulesContent(req.body.rulesContent)
      : await getRulesContent();
    const lastSold = hasLastSoldField ? await saveLastSold(req.body.lastSold ?? null) : await getLastSold();
    res.json({ success: true, player, showPrices, squadPublished, lastSold, schedulePublished, scorecardPublished, rulesPublished, rulesContent });
  } catch (error) {
    next(error);
  }
});

// GET Female Auction pool (participants tagged "Female Auction")
router.get('/cricket/female-auction-pool', async (req, res, next) => {
  try {
    const list = await getFemaleAuctionPool();
    res.json({ success: true, players: list });
  } catch (error) {
    next(error);
  }
});

// GET synced Fortune Wheel state
router.get('/cricket/fortune-wheel', async (req, res, next) => {
  try {
    const [state, teams] = await Promise.all([
      getFortuneWheelState(),
      getAllTeams({ sportId: 'cricket', league: 'main' }),
    ]);
    if (Array.isArray(state.pairings) && state.pairings.length > 0 && Array.isArray(teams)) {
      const teamMap = new Map(teams.map((t) => [t.id, t]));
      const syncedPairings = state.pairings.filter((p) => {
        const t = teamMap.get(p.teamId);
        if (!t) return false;
        return (t.players || []).some((pl) => pl.id === p.womanId || pl.registrationId === p.womanId);
      });
      if (syncedPairings.length !== state.pairings.length) {
        state.pairings = syncedPairings;
        await saveFortuneWheelState(state);
      }
    }
    res.json({ success: true, state });
  } catch (error) {
    next(error);
  }
});

// POST trigger synchronized spin on /selected-womens when /team-wheel spins
router.post('/cricket/fortune-wheel/trigger-spin', async (req, res, next) => {
  try {
    const state = await getFortuneWheelState();
    state.spinTrigger = Date.now();
    await saveFortuneWheelState(state);
    res.json({ success: true, state });
  } catch (error) {
    next(error);
  }
});

// POST record a spin result (team or woman) and auto-pair + assign to team when both are ready
router.post('/cricket/fortune-wheel/spin', async (req, res, next) => {
  try {
    const { type, item } = req.body || {};
    const state = await getFortuneWheelState();
    if (type === 'team') state.pendingTeam = item;
    if (type === 'woman') state.pendingWoman = item;

    if (state.pendingTeam && state.pendingWoman) {
      const team = state.pendingTeam;
      const woman = state.pendingWoman;
      await assignWomanToTeamInDb(woman, team.id);
      await saveLastSold({
        playerName: woman.name,
        playerId: woman.id,
        avatarUrl: woman.avatarUrl || null,
        role: 'Player',
        centre: woman.centre || '',
        teamName: team.name,
        teamColor: team.colorCode || '#059669',
        soldPrice: 'Fortune Wheel',
        soldAt: new Date().toISOString(),
      });
      state.pairings = [
        ...(state.pairings || []).filter((p) => p.teamId !== team.id && p.womanId !== woman.id),
        {
          teamId: team.id,
          teamName: team.name,
          teamLogo: team.logoUrl || null,
          womanId: woman.id,
          womanName: woman.name,
          womanAvatar: woman.avatarUrl || null,
          pairedAt: new Date().toISOString(),
        },
      ];
      state.pendingTeam = null;
      state.pendingWoman = null;
    }

    await saveFortuneWheelState(state);
    res.json({ success: true, state });
  } catch (error) {
    next(error);
  }
});

// POST reset Fortune Wheel state (and unassign wheel-paired women from teams)
router.post('/cricket/fortune-wheel/reset', async (req, res, next) => {
  try {
    const state = await getFortuneWheelState();
    const pairings = Array.isArray(state.pairings) ? state.pairings : [];
    if (pairings.length > 0) {
      const teams = await getAllTeams({ sportId: 'cricket', league: 'main' });
      const teamMap = new Map((teams || []).map((t) => [t.id, t]));
      for (const p of pairings) {
        const team = teamMap.get(p.teamId);
        if (team) {
          const nextPlayers = (team.players || []).filter(
            (pl) => pl.id !== p.womanId && pl.registrationId !== p.womanId
          );
          if (nextPlayers.length !== (team.players || []).length) {
            team.players = nextPlayers;
            await updateTeam(team.id, team);
          }
        }
      }
    }
    const empty = { pendingTeam: null, pendingWoman: null, pairings: [], spinTrigger: null };
    await Promise.all([saveFortuneWheelState(empty), saveLastSold(null)]);
    res.json({ success: true, state: empty });
  } catch (error) {
    next(error);
  }
});

// Proxy external images (e.g. Google Drive logos) with CORS headers for canvas export
router.get('/proxy-image', async (req, res) => {
  try {
    const targetUrl = String(req.query.url || '');
    if (!targetUrl || !/^https?:\/\//i.test(targetUrl)) {
      return res.status(400).json({ error: 'Invalid url' });
    }
    const response = await fetch(targetUrl, {
      redirect: 'follow',
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    if (!response.ok) {
      return res.status(response.status).end();
    }
    const contentType = response.headers.get('content-type') || 'image/png';
    const buffer = Buffer.from(await response.arrayBuffer());
    res.setHeader('Content-Type', contentType);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.send(buffer);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to proxy image' });
  }
});

export default router;
