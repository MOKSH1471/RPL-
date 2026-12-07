import { Router } from 'express';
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
} from '../services/cricket.service.js';
import { verifyAuth, requireAnyPermission, requireSuperAdmin } from '../middleware/auth.js';

const router = Router();

// GET all teams with squads (Public for match cards & standings)
router.get('/cricket/teams', async (req, res, next) => {
  try {
    const { sportId, league } = req.query;
    const teams = await getAllTeams({ sportId, league });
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

// GET all cricket matches (Public for live scorecards)
router.get('/cricket/matches', async (req, res, next) => {
  try {
    const matches = await getAllMatches();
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
    res.json(updated);
  } catch (error) {
    next(error);
  }
});

// DELETE a match (Super Admin only - prevents ground scorers from accidentally deleting tournament records)
router.delete('/cricket/matches/:id', verifyAuth, requireSuperAdmin, async (req, res, next) => {
  try {
    const result = await deleteMatch(req.params.id);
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

// GET public "Next in Auction" spotlight player, price visibility, squad/schedule/scorecard publish flags & last sold
router.get('/cricket/auction-spotlight', async (req, res, next) => {
  try {
    const [player, showPrices, squadPublished, lastSold, schedulePublished, scorecardPublished, rulesPublished, rulesContent] = await Promise.all([
      getAuctionSpotlight(),
      getSquadPriceVisibility(),
      getSquadPublished(),
      getLastSold(),
      getSchedulePublished(),
      getScorecardPublished(),
      getRulesPublished(),
      getRulesContent(),
    ]);
    res.json({ success: true, player, showPrices, squadPublished, lastSold, schedulePublished, scorecardPublished, rulesPublished, rulesContent });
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

export default router;
