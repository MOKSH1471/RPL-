import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import { areFormEditsCurrentlyAllowed } from '../apps/api/src/services/registrationSettingsService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Transpile apps/web/src/lib/cricketStatsUtils.ts with web's rplHistoricalStats.json
const webStatsJsonUrl = pathToFileURL(
  path.resolve(__dirname, '../apps/web/src/data/rplHistoricalStats.json')
).href;
const webRawTs = fs
  .readFileSync(path.resolve(__dirname, '../apps/web/src/lib/cricketStatsUtils.ts'), 'utf8')
  .replace("'@/data/rplHistoricalStats.json'", `'${webStatsJsonUrl}' with { type: 'json' }`);
const { outputText: webJs } = ts.transpileModule(webRawTs, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const { getHistoricalCricketStats: getWebHistoricalStats } = await import(
  `data:text/javascript;base64,${Buffer.from(webJs).toString('base64')}`
);

test('areFormEditsCurrentlyAllowed: respects manual toggle and cutoff timestamps', () => {
  assert.equal(areFormEditsCurrentlyAllowed({ allow_form_edits: true, edit_cutoff_at: null }), true);
  assert.equal(areFormEditsCurrentlyAllowed({ allow_form_edits: false, edit_cutoff_at: null }), false);

  const pastIso = new Date(Date.now() - 60_000).toISOString();
  assert.equal(areFormEditsCurrentlyAllowed({ allow_form_edits: true, edit_cutoff_at: pastIso }), false);

  const futureIso = new Date(Date.now() + 60_000).toISOString();
  assert.equal(areFormEditsCurrentlyAllowed({ allow_form_edits: true, edit_cutoff_at: futureIso }), true);

  // Manual lock overrides future cutoff
  assert.equal(areFormEditsCurrentlyAllowed({ allow_form_edits: false, edit_cutoff_at: futureIso }), false);
});

test('Team purse & soldPrice calculation computes spent and remaining accurately', () => {
  const players = [
    { id: '1', name: 'Player A', soldPrice: 25000 },
    { id: '2', name: 'Player B', soldPrice: 18000 },
    { id: '3', name: 'Player C', soldPrice: null },
  ];
  const totalPurse = 100000;
  const spent = players.reduce((sum, p) => sum + (Number(p.soldPrice) || 0), 0);
  const remaining = totalPurse - spent;

  assert.equal(spent, 43000);
  assert.equal(remaining, 57000);
});

test('Web getHistoricalCricketStats resolves S6-S8 stats by registrationId', () => {
  const viral = getWebHistoricalStats('0687f472-af73-4411-83be-9af88412bf6f', 'Viral K. Sheth');
  assert.ok(viral, 'Expected S6-S8 stats for Viral K. Sheth');
  assert.ok(viral.batting && viral.batting.matches > 0);
});

test('Squad visibility flags default to true and respect explicit false', () => {
  const parseState = (data) => ({
    player: data?.player || null,
    showPrices: data?.showPrices !== false,
    squadPublished: data?.squadPublished !== false,
    lastSold: data?.lastSold || null,
  });

  assert.deepEqual(parseState({}), {
    player: null,
    showPrices: true,
    squadPublished: true,
    lastSold: null,
  });

  assert.deepEqual(parseState({ showPrices: false, squadPublished: false }), {
    player: null,
    showPrices: false,
    squadPublished: false,
    lastSold: null,
  });
});

test('Team groupName normalization, filtering, and alphabetical grouping', () => {
  const normalizeGroup = (val) => (val ? String(val).trim() || null : null);
  assert.equal(normalizeGroup('  Group A  '), 'Group A');
  assert.equal(normalizeGroup('   '), null);
  assert.equal(normalizeGroup(undefined), null);

  const teams = [
    { id: 't1', name: 'Zebra', groupName: 'Group B' },
    { id: 't2', name: 'Alpha', groupName: 'Group A' },
    { id: 't3', name: 'Beta', groupName: '' },
  ];
  const groups = Array.from(new Set(teams.map((t) => t.groupName.trim()).filter(Boolean))).sort((a, b) =>
    a.localeCompare(b)
  );
  assert.deepEqual(groups, ['Group A', 'Group B']);
});

test('Shareable team deep-link parses ?team= from hash or search', () => {
  const extractTeamIds = (hash, search) => {
    const hashQuery = hash.split('?')[1] || '';
    const params = new URLSearchParams(hashQuery || search);
    const teamParam = params.get('team');
    return teamParam ? [teamParam] : [];
  };

  assert.deepEqual(extractTeamIds('#/squad?team=team-123', ''), ['team-123']);
  assert.deepEqual(extractTeamIds('#/squad', '?team=team-456'), ['team-456']);
  assert.deepEqual(extractTeamIds('#/squad', ''), []);
});

test('Last Sold spotlight respects showPrices flag', () => {
  const lastSold = {
    playerName: 'Viral K. Sheth',
    teamName: 'Aashray Strikers',
    soldPrice: 18000,
  };
  const shouldShowPrice = (showPrices, info) =>
    Boolean(showPrices && info.soldPrice !== undefined && info.soldPrice !== null);

  assert.equal(shouldShowPrice(true, lastSold), true);
  assert.equal(shouldShowPrice(false, lastSold), false);
});
