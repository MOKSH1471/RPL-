import pool, { RPL_DB } from '../config/db.js';

let hasEnsuredPurseColumn = false;

async function ensureTotalPurseColumn() {
  if (hasEnsuredPurseColumn) return;
  try {
    const [cols] = await pool.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rpl_cricket_teams' AND COLUMN_NAME IN ('total_purse', 'group_name', 'owner1_name', 'owner2_name')`
    );
    const existing = new Set(Array.isArray(cols) ? cols.map((c) => c.COLUMN_NAME) : []);
    if (!existing.has('total_purse')) {
      await pool.query(`ALTER TABLE rpl_cricket_teams ADD COLUMN total_purse INT NULL`);
    }
    if (!existing.has('group_name')) {
      await pool.query(`ALTER TABLE rpl_cricket_teams ADD COLUMN group_name VARCHAR(64) NULL`);
    }
    if (!existing.has('owner1_name')) {
      await pool.query(`ALTER TABLE rpl_cricket_teams ADD COLUMN owner1_name VARCHAR(255) NULL`);
    }
    if (!existing.has('owner2_name')) {
      await pool.query(`ALTER TABLE rpl_cricket_teams ADD COLUMN owner2_name VARCHAR(255) NULL`);
    }
    hasEnsuredPurseColumn = true;
  } catch (err) {
    hasEnsuredPurseColumn = false;
  }
}

/**
 * Fetch all teams with squads (optionally filtered by sportId / league)
 */
export async function getAllTeams({ sportId, league } = {}) {
  await ensureTotalPurseColumn();
  const conditions = [];
  const params = [];

  if (sportId) {
    conditions.push('sport_id = ?');
    params.push(sportId);
  }
  if (league !== undefined && league !== null && league !== '') {
    conditions.push('league = ?');
    params.push(league);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.query(`SELECT * FROM rpl_cricket_teams ${whereClause} ORDER BY name ASC`, params);
  const teams = rows.map((r) => {
    const resolvedSportId = r.sport_id || 'cricket';
    const parsedInn1 = typeof r.innings1 === 'string' ? JSON.parse(r.innings1) : r.innings1;
    const actionLog = Array.isArray(parsedInn1?._actionLog) ? parsedInn1._actionLog : [];
    return {
      id: r.id,
      name: r.name,
      shortName: r.short_name,
      logoUrl: r.logo_url,
      colorCode: r.color_code,
      sportId: resolvedSportId,
      league: r.league ?? (resolvedSportId === 'cricket' ? 'main' : null),
      groupName: r.group_name || '',
      owner1Name: r.owner1_name || '',
      owner2Name: r.owner2_name || '',
      totalPurse: r.total_purse !== undefined && r.total_purse !== null ? Number(r.total_purse) : null,
      players: typeof r.players === 'string' ? JSON.parse(r.players) : (r.players || []),
    };
  });

  // Enrich missing avatarUrl / battingStyle / bowlingStyle from rpl_registrations so /squad always has full profiles
  const enrichIds = new Set();
  teams.forEach((t) => {
    (t.players || []).forEach((p) => {
      if ((!p.avatarUrl || !p.battingStyle || !p.bowlingStyle) && (p.registrationId || p.id)) {
        enrichIds.add(p.registrationId || p.id);
      }
    });
  });

  if (enrichIds.size > 0) {
    try {
      const ids = Array.from(enrichIds);
      const placeholders = ids.map(() => '?').join(', ');
      const [regRows] = await pool.query(
        `SELECT id, player_photo_url, sport_answers FROM ${RPL_DB}.rpl_registrations WHERE id IN (${placeholders})`,
        ids
      );
      const regMap = new Map(regRows.map((rp) => {
        let sa = {};
        try {
          sa = typeof rp.sport_answers === 'string' ? JSON.parse(rp.sport_answers) : (rp.sport_answers || {});
        } catch (e) {}
        const cAns = sa.cricket || sa['womens-sports'] || sa['kaccha-pakka'] || {};
        return [
          rp.id,
          {
            photo: rp.player_photo_url || null,
            battingStyle: cAns.battingStyle || cAns.batting_style || null,
            bowlingStyle: cAns.bowlingStyle || cAns.bowling_style || null,
          },
        ];
      }));
      teams.forEach((t) => {
        t.players = (t.players || []).map((p) => {
          const lookupId = p.registrationId || p.id;
          const info = regMap.get(lookupId);
          if (!info) return p;
          return {
            ...p,
            avatarUrl: p.avatarUrl || info.photo || undefined,
            battingStyle: p.battingStyle || info.battingStyle || undefined,
            bowlingStyle: p.bowlingStyle || info.bowlingStyle || undefined,
          };
        });
      });
    } catch (photoErr) {
      // Non-fatal: return teams as-is if enrichment fails
    }
  }

  return teams;
}

/**
 * Create or save a new team with roster
 */
export async function createTeam(team) {
  await ensureTotalPurseColumn();
  const id = team.id || `team-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const name = team.name || 'New Team';
  const shortName = team.shortName || team.name?.substring(0, 3).toUpperCase() || 'NEW';
  const logoUrl = team.logoUrl || null;
  const colorCode = team.colorCode || '#F59E0B';
  const sportId = team.sportId || 'cricket';
  const league = team.league !== undefined ? team.league : (sportId === 'cricket' ? 'main' : null);
  const groupName = team.groupName ? String(team.groupName).trim() || null : null;
  const owner1Name = team.owner1Name ? String(team.owner1Name).trim() || null : null;
  const owner2Name = team.owner2Name ? String(team.owner2Name).trim() || null : null;
  const totalPurse =
    team.totalPurse !== undefined && team.totalPurse !== null && team.totalPurse !== '' && !Number.isNaN(Number(team.totalPurse))
      ? Number(team.totalPurse)
      : null;
  const players = JSON.stringify(team.players || []);

  await pool.query(
    `INSERT INTO rpl_cricket_teams (id, name, short_name, logo_url, color_code, sport_id, league, group_name, owner1_name, owner2_name, total_purse, players)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE 
       name = VALUES(name),
       short_name = VALUES(short_name),
       logo_url = VALUES(logo_url),
       color_code = VALUES(color_code),
       sport_id = VALUES(sport_id),
       league = VALUES(league),
       group_name = VALUES(group_name),
       owner1_name = VALUES(owner1_name),
       owner2_name = VALUES(owner2_name),
       total_purse = VALUES(total_purse),
       players = VALUES(players)`,
    [id, name, shortName, logoUrl, colorCode, sportId, league, groupName, owner1Name, owner2Name, totalPurse, players]
  );

  return { id, name, shortName, logoUrl, colorCode, sportId, league, groupName: groupName || '', owner1Name: owner1Name || '', owner2Name: owner2Name || '', totalPurse, players: team.players || [] };
}

/**
 * Update an existing team
 */
export async function updateTeam(id, team) {
  await ensureTotalPurseColumn();
  const name = team.name;
  const shortName = team.shortName;
  const logoUrl = team.logoUrl;
  const colorCode = team.colorCode;
  const sportId = team.sportId;
  const league = team.league;
  const groupName = team.groupName ? String(team.groupName).trim() || null : null;
  const totalPurse =
    team.totalPurse !== undefined && team.totalPurse !== null && team.totalPurse !== '' && !Number.isNaN(Number(team.totalPurse))
      ? Number(team.totalPurse)
      : null;
  const players = JSON.stringify(team.players || []);

  await pool.query(
    `UPDATE rpl_cricket_teams 
     SET name = COALESCE(?, name),
         short_name = COALESCE(?, short_name),
         logo_url = COALESCE(?, logo_url),
         color_code = COALESCE(?, color_code),
         sport_id = COALESCE(?, sport_id),
         league = COALESCE(?, league),
         group_name = ?,
         total_purse = ?,
         players = ?
     WHERE id = ?`,
    [name, shortName, logoUrl, colorCode, sportId, league, groupName, totalPurse, players, id]
  );

  return { id, ...team };
}

/**
 * Delete a team (blocks if referenced by matches unless force=true)
 */
export async function deleteTeam(id, { force = false } = {}) {
  if (!force) {
    const [matches] = await pool.query(
      `SELECT id, match_number, stage FROM rpl_cricket_matches WHERE team_a_id = ? OR team_b_id = ?`,
      [id, id]
    );
    if (matches.length > 0) {
      const err = new Error(
        `Cannot delete team: it is referenced in ${matches.length} scheduled/live match(es) (e.g. Match #${matches[0].match_number}). Delete or update those matches first.`
      );
      err.status = 409;
      err.code = 'TEAM_HAS_MATCHES';
      throw err;
    }
  }
  await pool.query(`DELETE FROM rpl_cricket_teams WHERE id = ?`, [id]);
  return { success: true, id };
}

/**
 * Fetch all matches with team details & innings JSON
 */
export async function getAllMatches() {
  const teams = await getAllTeams();
  const teamMap = new Map(teams.map((t) => [t.id, t]));

  const [rows] = await pool.query(`
    SELECT * FROM rpl_cricket_matches 
    ORDER BY match_number ASC, created_at DESC
  `);

  return rows.map((r) => {
    const teamA = teamMap.get(r.team_a_id) || {
      id: r.team_a_id,
      name: 'Team A',
      shortName: 'TMA',
      colorCode: '#D97706',
      players: [],
    };
    const teamB = teamMap.get(r.team_b_id) || {
      id: r.team_b_id,
      name: 'Team B',
      shortName: 'TMB',
      colorCode: '#0891B2',
      players: [],
    };

    const parsedInn1 = typeof r.innings1 === 'string' ? JSON.parse(r.innings1) : r.innings1;
    const actionLog = Array.isArray(parsedInn1?._actionLog) ? parsedInn1._actionLog : [];
    return {
      id: r.id,
      tournamentName: r.tournament_name,
      matchNumber: r.match_number,
      stage: r.stage,
      venue: r.venue,
      oversPerSide: r.overs_per_side,
      scheduledAt: r.scheduled_at || null,
      teamA,
      teamB,
      tossWinnerId: r.toss_winner_id,
      tossDecision: r.toss_decision,
      status: r.status,
      currentInningsNumber: r.current_innings_number || 1,
      target: r.target,
      winnerTeamId: r.winner_team_id,
      resultSummary: r.result_summary,
      innings1: parsedInn1,
      actionLog,
      innings2: r.innings2
        ? typeof r.innings2 === 'string'
          ? JSON.parse(r.innings2)
          : r.innings2
        : undefined,
      streamOverlayToken: r.stream_overlay_token,
    };
  });
}

/**
 * Fetch a single match by ID
 */
export async function getMatchById(id) {
  const matches = await getAllMatches();
  return matches.find((m) => m.id === id) || null;
}

/**
 * Create a new scheduled match
 */
export async function createMatch(m) {
  const [result] = await pool.query(
    `INSERT INTO rpl_cricket_matches
      (id, tournament_name, match_number, stage, venue, overs_per_side, team_a_id, team_b_id, toss_winner_id, toss_decision, status, current_innings_number, target, innings1, innings2, stream_overlay_token)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       match_number = VALUES(match_number)`,
    [
      m.id,
      m.tournamentName || 'RPL Season 9 Premier Cup',
      m.matchNumber || 1,
      m.stage || 'League Match',
      m.venue || 'RPL Main Stadium',
      m.oversPerSide || 10,
      m.teamA?.id || m.team_a_id,
      m.teamB?.id || m.team_b_id,
      m.tossWinnerId || null,
      m.tossDecision || null,
      m.status || 'upcoming',
      m.currentInningsNumber || 1,
      m.target || null,
      JSON.stringify(
        m.actionLog
          ? { ...(m.innings1 || {}), _actionLog: m.actionLog.slice(-200) }
          : (m.innings1 || {})
      ),
      m.innings2 ? JSON.stringify(m.innings2) : null,
      m.streamOverlayToken || null,
    ]
  );
  return getMatchById(m.id);
}

/**
 * Update a match (live scores, status, winner, balls)
 */
export async function updateMatch(id, m) {
  await pool.query(
    `UPDATE rpl_cricket_matches SET
      status = ?,
      current_innings_number = ?,
      target = ?,
      winner_team_id = ?,
      result_summary = ?,
      innings1 = ?,
      innings2 = ?,
      overs_per_side = ?,
      scheduled_at = COALESCE(?, scheduled_at),
      toss_winner_id = COALESCE(?, toss_winner_id),
      toss_decision = COALESCE(?, toss_decision),
      stage = COALESCE(?, stage),
      match_number = COALESCE(?, match_number)
     WHERE id = ?`,
    [
      m.resultSummary ? 'completed' : (m.status || 'live'),
      m.currentInningsNumber || 1,
      m.target || null,
      m.winnerTeamId || null,
      m.resultSummary || null,
      JSON.stringify(
        m.actionLog
          ? { ...(m.innings1 || {}), _actionLog: m.actionLog.slice(-200) }
          : (m.innings1 || {})
      ),
      m.innings2 ? JSON.stringify(m.innings2) : null,
      m.oversPerSide || 10,
      m.scheduledAt || null,
      m.tossWinnerId || null,
      m.tossDecision || null,
      m.stage || null,
      m.matchNumber ?? null,
      id,
    ]
  );
  return getMatchById(id);
}

/**
 * Delete a match
 */
export async function deleteMatch(id) {
  await pool.query(`DELETE FROM rpl_cricket_matches WHERE id = ?`, [id]);
  return { success: true, deletedId: id };
}

export const DEFAULT_TEAM_RULES = {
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

function mergeTeamRules(raw) {
  const parsed = typeof raw === 'string' ? JSON.parse(raw) : (raw || {});
  const merged = {};
  for (const [key, def] of Object.entries(DEFAULT_TEAM_RULES)) {
    const incoming = parsed[key] || {};
    merged[key] = {
      ...def,
      ...incoming,
      customRules: Array.isArray(incoming.customRules) ? incoming.customRules : (def.customRules || []),
    };
  }
  return merged;
}

/**
 * Fetch admin-configurable team composition rules from rpl_registration_settings
 */
export async function getTeamCompositionRules() {
  try {
    const [rows] = await pool.query(
      `SELECT setting_value FROM ${RPL_DB}.rpl_registration_settings WHERE setting_key = 'team_composition_rules' LIMIT 1`
    );
    if (rows.length > 0 && rows[0].setting_value) {
      return mergeTeamRules(rows[0].setting_value);
    }
  } catch (err) {
    console.warn('⚠️ [TEAM RULES] Failed to read from rpl_registration_settings, using defaults:', err.message);
  }
  return mergeTeamRules({});
}

/**
 * Save admin-configurable team composition rules to rpl_registration_settings
 */
export async function saveTeamCompositionRules(rules) {
  const merged = mergeTeamRules(rules);
  await pool.query(
    `INSERT INTO ${RPL_DB}.rpl_registration_settings (setting_key, setting_value)
     VALUES ('team_composition_rules', ?)
     ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
    [JSON.stringify(merged)]
  );
  return merged;
}

/**
 * Get the currently highlighted "Next in Auction" player from rpl_registration_settings
 */
export async function getAuctionSpotlight() {
  try {
    const [rows] = await pool.query(
      `SELECT setting_value FROM ${RPL_DB}.rpl_registration_settings WHERE setting_key = 'auction_spotlight_player' LIMIT 1`
    );
    if (rows.length > 0 && rows[0].setting_value) {
      const parsed = typeof rows[0].setting_value === 'string'
        ? JSON.parse(rows[0].setting_value)
        : rows[0].setting_value;
      if (parsed && parsed.id && parsed.name) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('⚠️ [AUCTION SPOTLIGHT] Failed to read:', err.message);
  }
  return null;
}

/**
 * Set or clear the "Next in Auction" player in rpl_registration_settings
 */
export async function saveAuctionSpotlight(player) {
  const payload = player && player.id && player.name
    ? {
        id: String(player.id),
        registrationId: player.registrationId ? String(player.registrationId) : String(player.id),
        name: String(player.name),
        role: player.role ? String(player.role) : undefined,
        battingStyle: player.battingStyle ? String(player.battingStyle) : undefined,
        bowlingStyle: player.bowlingStyle ? String(player.bowlingStyle) : undefined,
        centre: player.centre ? String(player.centre) : undefined,
        avatarUrl: player.avatarUrl ? String(player.avatarUrl) : undefined,
        sportId: player.sportId ? String(player.sportId) : 'cricket',
        league: player.league !== undefined ? player.league : 'main',
        updatedAt: new Date().toISOString(),
      }
    : null;

  await pool.query(
    `INSERT INTO ${RPL_DB}.rpl_registration_settings (setting_key, setting_value)
     VALUES ('auction_spotlight_player', ?)
     ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
    [payload ? JSON.stringify(payload) : '']
  );
  return payload;
}

/**
 * Get whether auction sold prices & team purses should be shown publicly on /squad (default true)
 */
export async function getSquadPriceVisibility() {
  try {
    const [rows] = await pool.query(
      `SELECT setting_value FROM ${RPL_DB}.rpl_registration_settings WHERE setting_key = 'squad_show_prices' LIMIT 1`
    );
    if (rows.length > 0 && rows[0].setting_value !== null && rows[0].setting_value !== undefined) {
      return rows[0].setting_value !== 'false';
    }
  } catch (err) {
    console.warn('⚠️ [SQUAD PRICES] Failed to read:', err.message);
  }
  return true;
}

/**
 * Set whether auction sold prices & team purses are visible on /squad
 */
export async function saveSquadPriceVisibility(showPrices) {
  const val = showPrices === false ? 'false' : 'true';
  await pool.query(
    `INSERT INTO ${RPL_DB}.rpl_registration_settings (setting_key, setting_value)
     VALUES ('squad_show_prices', ?)
     ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
    [val]
  );
  return val === 'true';
}

/**
 * Get whether squads are published publicly on /squad (default true)
 */
export async function getSquadPublished() {
  try {
    const [rows] = await pool.query(
      `SELECT setting_value FROM ${RPL_DB}.rpl_registration_settings WHERE setting_key = 'squad_published' LIMIT 1`
    );
    if (rows.length > 0 && rows[0].setting_value !== null && rows[0].setting_value !== undefined) {
      return rows[0].setting_value !== 'false';
    }
  } catch (err) {
    console.warn('⚠️ [SQUAD PUBLISHED] Failed to read:', err.message);
  }
  return true;
}

/**
 * Set whether squads are published publicly on /squad
 */
export async function saveSquadPublished(published) {
  const val = published === false ? 'false' : 'true';
  await pool.query(
    `INSERT INTO ${RPL_DB}.rpl_registration_settings (setting_key, setting_value)
     VALUES ('squad_published', ?)
     ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
    [val]
  );
  return val === 'true';
}

/**
 * Get the last sold player info for live /squad display
 */
export async function getLastSold() {
  try {
    const [rows] = await pool.query(
      `SELECT setting_value FROM ${RPL_DB}.rpl_registration_settings WHERE setting_key = 'auction_last_sold' LIMIT 1`
    );
    if (rows.length > 0 && rows[0].setting_value) {
      return JSON.parse(rows[0].setting_value);
    }
  } catch (err) {
    console.warn('⚠️ [LAST SOLD] Failed to read:', err.message);
  }
  return null;
}

/**
 * Save or clear the last sold player info
 */
export async function saveLastSold(lastSold) {
  const value = lastSold ? JSON.stringify(lastSold) : '';
  await pool.query(
    `INSERT INTO ${RPL_DB}.rpl_registration_settings (setting_key, setting_value)
     VALUES ('auction_last_sold', ?)
     ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
    [value]
  );
  return lastSold || null;
}

/**
 * Get whether live schedule is published on /schedule (default false)
 */
export async function getSchedulePublished() {
  try {
    const [rows] = await pool.query(
      `SELECT setting_value FROM ${RPL_DB}.rpl_registration_settings WHERE setting_key = 'schedule_published' LIMIT 1`
    );
    if (rows.length > 0 && rows[0].setting_value !== null && rows[0].setting_value !== undefined) {
      return rows[0].setting_value === 'true';
    }
  } catch (err) {
    console.warn('⚠️ [SCHEDULE PUBLISHED] Failed to read:', err.message);
  }
  return false;
}

/**
 * Set whether live schedule is published on /schedule
 */
export async function saveSchedulePublished(published) {
  const val = published === true ? 'true' : 'false';
  await pool.query(
    `INSERT INTO ${RPL_DB}.rpl_registration_settings (setting_key, setting_value)
     VALUES ('schedule_published', ?)
     ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
    [val]
  );
  return val === 'true';
}

/**
 * Get whether live scorecard is published on /scorecard (default false)
 */
export async function getScorecardPublished() {
  try {
    const [rows] = await pool.query(
      `SELECT setting_value FROM ${RPL_DB}.rpl_registration_settings WHERE setting_key = 'scorecard_published' LIMIT 1`
    );
    if (rows.length > 0 && rows[0].setting_value !== null && rows[0].setting_value !== undefined) {
      return rows[0].setting_value === 'true';
    }
  } catch (err) {
    console.warn('⚠️ [SCORECARD PUBLISHED] Failed to read:', err.message);
  }
  return false;
}

/**
 * Set whether live scorecard is published on /scorecard
 */
export async function saveScorecardPublished(published) {
  const val = published === true ? 'true' : 'false';
  await pool.query(
    `INSERT INTO ${RPL_DB}.rpl_registration_settings (setting_key, setting_value)
     VALUES ('scorecard_published', ?)
     ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
    [val]
  );
  return val === 'true';
}

/**
 * Get whether rules page is published on /rules (default true)
 */
export async function getRulesPublished() {
  try {
    const [rows] = await pool.query(
      `SELECT setting_value FROM ${RPL_DB}.rpl_registration_settings WHERE setting_key = 'rules_published' LIMIT 1`
    );
    if (rows.length > 0 && rows[0].setting_value !== null && rows[0].setting_value !== undefined) {
      return rows[0].setting_value === 'true';
    }
  } catch (err) {
    console.warn('⚠️ [RULES PUBLISHED] Failed to read:', err.message);
  }
  return true;
}

/**
 * Set whether rules page is published on /rules
 */
export async function saveRulesPublished(published) {
  const val = published === true ? 'true' : 'false';
  await pool.query(
    `INSERT INTO ${RPL_DB}.rpl_registration_settings (setting_key, setting_value)
     VALUES ('rules_published', ?)
     ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
    [val]
  );
  return val === 'true';
}

/**
 * Get custom rules content JSON (null if using default Season 9 rules)
 */
export async function getRulesContent() {
  try {
    const [rows] = await pool.query(
      `SELECT setting_value FROM ${RPL_DB}.rpl_registration_settings WHERE setting_key = 'rules_content' LIMIT 1`
    );
    if (rows.length > 0 && rows[0].setting_value) {
      return JSON.parse(rows[0].setting_value);
    }
  } catch (err) {
    console.warn('⚠️ [RULES CONTENT] Failed to read:', err.message);
  }
  return null;
}

/**
 * Save custom rules content JSON (or null to reset to default)
 */
export async function saveRulesContent(content) {
  const val = content ? JSON.stringify(content) : '';
  await pool.query(
    `INSERT INTO ${RPL_DB}.rpl_registration_settings (setting_key, setting_value)
     VALUES ('rules_content', ?)
     ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
    [val]
  );
  return content || null;
}

/**
 * Get participants tagged "Female Auction"
 */
export async function getFemaleAuctionPool() {
  const [rows] = await pool.query(
    `SELECT id, full_name, player_photo_url, general_details
     FROM ${RPL_DB}.rpl_registrations`
  );
  const poolList = [];
  for (const r of rows) {
    let gd = {};
    try {
      gd = typeof r.general_details === 'string' ? JSON.parse(r.general_details) : (r.general_details || {});
    } catch {}
    const rawTags = gd.tags ?? r.tags;
    let tags = [];
    if (Array.isArray(rawTags)) tags = rawTags;
    else if (typeof rawTags === 'string') {
      try {
        const parsed = JSON.parse(rawTags);
        if (Array.isArray(parsed)) tags = parsed;
      } catch {
        tags = rawTags.split(',').map((s) => s.trim());
      }
    }
    const hasTag = tags.some((t) => String(t).trim().toLowerCase() === 'female auction');
    if (hasTag) {
      poolList.push({
        id: r.id,
        name: r.full_name || gd.fullName || 'Player',
        avatarUrl: r.player_photo_url || null,
        centre: gd.centre || gd.center || '',
      });
    }
  }
  return poolList;
}

/**
 * Get synced Fortune Wheel state
 */
export async function getFortuneWheelState() {
  try {
    const [rows] = await pool.query(
      `SELECT setting_value FROM ${RPL_DB}.rpl_registration_settings WHERE setting_key = 'fortune_wheel_state' LIMIT 1`
    );
    if (rows.length > 0 && rows[0].setting_value) {
      return JSON.parse(rows[0].setting_value);
    }
  } catch {}
  return {
    pendingTeam: null,
    pendingWoman: null,
    pairings: [],
    spinTrigger: null,
  };
}

export async function saveFortuneWheelState(state) {
  await pool.query(
    `INSERT INTO ${RPL_DB}.rpl_registration_settings (setting_key, setting_value)
     VALUES ('fortune_wheel_state', ?)
     ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
    [JSON.stringify(state)]
  );
  return state;
}

/**
 * Assign a paired woman to a team in rpl_cricket_teams
 */
export async function assignWomanToTeamInDb(woman, teamId) {
  const [rows] = await pool.query(
    `SELECT * FROM rpl_cricket_teams WHERE id = ? LIMIT 1`,
    [teamId]
  );
  if (rows.length === 0) return null;
  const row = rows[0];
  let players = [];
  try {
    players = typeof row.players === 'string' ? JSON.parse(row.players) : (row.players || []);
  } catch {}
  const already = players.some((p) => p.id === woman.id || p.registrationId === woman.id);
  if (!already) {
    players.push({
      id: woman.id,
      registrationId: woman.id,
      name: woman.name,
      avatarUrl: woman.avatarUrl || null,
      centre: woman.centre || '',
      role: 'Player',
      isCaptain: false,
      isViceCaptain: false,
      soldPrice: null,
    });
    await pool.query(
      `UPDATE rpl_cricket_teams SET players = ? WHERE id = ?`,
      [JSON.stringify(players), teamId]
    );
  }
  return true;
}
