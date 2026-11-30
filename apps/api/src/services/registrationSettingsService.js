import db, { RPL_DB } from '../config/db.js';
import logger from '../config/logger.js';

export const DEFAULT_WAITLIST_BANNER_MESSAGE =
  'Player registrations for RPL Season 9 are currently full and accepting Waitlist entries only. Please complete the form below to join the waitlist — we will notify you on WhatsApp with a payment link if a spot opens up.';

export const DEFAULT_REGISTRATION_CLOSED_MESSAGE =
  'Player registrations for RPL Season 9 are now closed.';

export const DEFAULT_SPECTATOR_WAITLIST_BANNER_MESSAGE =
  '90’s Nostalgia Pass (Spectator) registrations for RPL Season 9 are currently full and accepting Waitlist entries only. Please complete the form below to join the waitlist — we will notify you on WhatsApp with a payment link if a spot opens up.';

export const DEFAULT_SPECTATOR_CLOSED_MESSAGE =
  '90’s Nostalgia Pass (Spectator) registrations for RPL Season 9 are now closed.';

export const DEFAULT_EDITS_LOCKED_MESSAGE =
  'Registration edits are currently closed. Your entry is locked — if you need any changes, please contact the Organizing Committee at +91 9321001499.';

/**
 * Evaluate whether registration form edits are currently allowed based on manual toggle and optional cutoff timestamp.
 */
export function areFormEditsCurrentlyAllowed(settings) {
  if (!settings) return true;
  if (settings.allow_form_edits === false) return false;
  if (settings.edit_cutoff_at) {
    const cutoffMs = Date.parse(settings.edit_cutoff_at);
    if (!Number.isNaN(cutoffMs) && Date.now() >= cutoffMs) {
      return false;
    }
  }
  return true;
}

let settingsCache = null;
let settingsCacheExpiresAt = 0;

/**
 * Invalidate in-memory registration settings cache immediately on admin update.
 */
export function invalidateRegistrationSettingsCache() {
  settingsCache = null;
  settingsCacheExpiresAt = 0;
}

/**
 * Read live registration mode settings from DB with 30s in-memory cache.
 */
export async function getRegistrationSettings() {
  const now = Date.now();
  if (settingsCache && now < settingsCacheExpiresAt) {
    return {
      ...settingsCache,
      effective_allow_form_edits: areFormEditsCurrentlyAllowed(settingsCache),
    };
  }

  const defaults = {
    player_registration_mode: 'open', // 'open' | 'waitlist' | 'closed'
    waitlist_banner_message: DEFAULT_WAITLIST_BANNER_MESSAGE,
    closed_message: DEFAULT_REGISTRATION_CLOSED_MESSAGE,
    spectator_registration_mode: 'open', // 'open' | 'waitlist' | 'closed'
    spectator_waitlist_banner_message: DEFAULT_SPECTATOR_WAITLIST_BANNER_MESSAGE,
    spectator_closed_message: DEFAULT_SPECTATOR_CLOSED_MESSAGE,
    allow_form_edits: true,
    edit_cutoff_at: null,
    effective_allow_form_edits: true,
  };

  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS ${RPL_DB}.rpl_registration_settings (
        setting_key VARCHAR(100) PRIMARY KEY,
        setting_value TEXT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    const [rows] = await db.query(
      `SELECT setting_key, setting_value FROM ${RPL_DB}.rpl_registration_settings`
    );

    const map = {};
    if (Array.isArray(rows)) {
      rows.forEach((r) => {
        map[r.setting_key] = r.setting_value;
      });
    }

    const playerMode = ['open', 'waitlist', 'closed'].includes(map.player_registration_mode)
      ? map.player_registration_mode
      : 'open';

    const spectatorMode = ['open', 'waitlist', 'closed'].includes(map.spectator_registration_mode)
      ? map.spectator_registration_mode
      : 'open';

    const allowFormEdits = map.allow_form_edits === undefined ? true : map.allow_form_edits !== 'false';
    const editCutoffAt = map.edit_cutoff_at && String(map.edit_cutoff_at).trim() ? String(map.edit_cutoff_at).trim() : null;

    settingsCache = {
      player_registration_mode: playerMode,
      waitlist_banner_message: map.waitlist_banner_message || defaults.waitlist_banner_message,
      closed_message: map.closed_message || defaults.closed_message,
      spectator_registration_mode: spectatorMode,
      spectator_waitlist_banner_message: map.spectator_waitlist_banner_message || defaults.spectator_waitlist_banner_message,
      spectator_closed_message: map.spectator_closed_message || defaults.spectator_closed_message,
      allow_form_edits: allowFormEdits,
      edit_cutoff_at: editCutoffAt,
    };
    settingsCacheExpiresAt = now + 30 * 1000;
    return {
      ...settingsCache,
      effective_allow_form_edits: areFormEditsCurrentlyAllowed(settingsCache),
    };
  } catch (err) {
    logger.warn('[REGISTRATION SETTINGS] DB read failed, using defaults:', err.message);
    return defaults;
  }
}

/**
 * Persist updated registration mode settings and invalidate cache.
 */
export async function updateRegistrationSettings({
  player_registration_mode,
  waitlist_banner_message,
  closed_message,
  spectator_registration_mode,
  spectator_waitlist_banner_message,
  spectator_closed_message,
  allow_form_edits,
  edit_cutoff_at,
}) {
  await db.query(`
    CREATE TABLE IF NOT EXISTS ${RPL_DB}.rpl_registration_settings (
      setting_key VARCHAR(100) PRIMARY KEY,
      setting_value TEXT NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  const pairs = [];
  if (player_registration_mode !== undefined) {
    if (!['open', 'waitlist', 'closed'].includes(player_registration_mode)) {
      throw new Error('Invalid player_registration_mode. Must be open, waitlist, or closed.');
    }
    pairs.push(['player_registration_mode', player_registration_mode]);
  }
  if (waitlist_banner_message !== undefined) {
    pairs.push(['waitlist_banner_message', String(waitlist_banner_message || DEFAULT_WAITLIST_BANNER_MESSAGE).trim()]);
  }
  if (closed_message !== undefined) {
    pairs.push(['closed_message', String(closed_message || DEFAULT_REGISTRATION_CLOSED_MESSAGE).trim()]);
  }
  if (spectator_registration_mode !== undefined) {
    if (!['open', 'waitlist', 'closed'].includes(spectator_registration_mode)) {
      throw new Error('Invalid spectator_registration_mode. Must be open, waitlist, or closed.');
    }
    pairs.push(['spectator_registration_mode', spectator_registration_mode]);
  }
  if (spectator_waitlist_banner_message !== undefined) {
    pairs.push(['spectator_waitlist_banner_message', String(spectator_waitlist_banner_message || DEFAULT_SPECTATOR_WAITLIST_BANNER_MESSAGE).trim()]);
  }
  if (spectator_closed_message !== undefined) {
    pairs.push(['spectator_closed_message', String(spectator_closed_message || DEFAULT_SPECTATOR_CLOSED_MESSAGE).trim()]);
  }
  if (allow_form_edits !== undefined) {
    pairs.push(['allow_form_edits', Boolean(allow_form_edits) ? 'true' : 'false']);
  }
  if (edit_cutoff_at !== undefined) {
    const trimmed = edit_cutoff_at ? String(edit_cutoff_at).trim() : '';
    if (trimmed) {
      const parsedMs = Date.parse(trimmed);
      if (Number.isNaN(parsedMs)) {
        throw new Error('Invalid edit_cutoff_at date/time.');
      }
      pairs.push(['edit_cutoff_at', new Date(parsedMs).toISOString()]);
    } else {
      pairs.push(['edit_cutoff_at', '']);
    }
  }

  for (const [k, v] of pairs) {
    await db.query(
      `INSERT INTO ${RPL_DB}.rpl_registration_settings (setting_key, setting_value)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
      [k, v]
    );
  }

  invalidateRegistrationSettingsCache();
  return getRegistrationSettings();
}
