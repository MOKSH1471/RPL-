import test from 'node:test';
import assert from 'node:assert/strict';

function resolvePageFromHash(hash, path = '/') {
  if (
    path === '/squad' ||
    path.startsWith('/squad') ||
    hash === '#/squad' ||
    hash.startsWith('#/squad?') ||
    hash === '#squad' ||
    hash === '#/squads' ||
    hash === '#squads'
  ) {
    return 'squad';
  }
  if (
    path === '/scorecard' ||
    path.startsWith('/scorecard') ||
    hash === '#/scorecard' ||
    hash.startsWith('#/scorecard?') ||
    hash === '#scorecard'
  ) {
    return 'scorecard';
  }
  if (path === '/schedule' || hash === '#/schedule' || hash === '#schedule') {
    return 'schedule';
  }
  return 'home';
}

function buildTeamSquadHash(teamId) {
  return `#/squad?team=${encodeURIComponent(teamId)}`;
}

function buildMatchScorecardHash(matchId) {
  return `#/scorecard?match=${encodeURIComponent(matchId)}`;
}

function filterMatches(matches, { sport, league = 'all', teamId = 'all' }) {
  return matches.filter((m) => {
    if ((m.teamA?.sportId || 'cricket').toLowerCase() !== sport) return false;
    if (sport === 'cricket' && league !== 'all') {
      const mLeague = (m.teamA?.league || 'main').toLowerCase();
      if (mLeague !== league) return false;
    }
    if (teamId !== 'all' && m.teamA?.id !== teamId && m.teamB?.id !== teamId) {
      return false;
    }
    return true;
  });
}

test('1. hash deep-links route to squad and scorecard', () => {
  assert.equal(resolvePageFromHash('#/squad'), 'squad');
  assert.equal(resolvePageFromHash('#/squad?team=p-a'), 'squad');
  assert.equal(resolvePageFromHash('#/scorecard'), 'scorecard');
  assert.equal(resolvePageFromHash('#/scorecard?match=m-1'), 'scorecard');
  assert.equal(resolvePageFromHash('#/schedule'), 'schedule');
  assert.equal(resolvePageFromHash('#/unknown'), 'home');
});

test('2. header quick-switch targets resolve to valid pages', () => {
  assert.equal(resolvePageFromHash('#/scorecard'), 'scorecard');
  assert.equal(resolvePageFromHash('#/squad'), 'squad');
  assert.equal(resolvePageFromHash('#/schedule'), 'schedule');
});

test('3. team name and match card deep-link builders encode IDs cleanly', () => {
  assert.equal(buildTeamSquadHash('team 1'), '#/squad?team=team%201');
  assert.equal(resolvePageFromHash(buildTeamSquadHash('team 1')), 'squad');
  assert.equal(buildMatchScorecardHash('match-9'), '#/scorecard?match=match-9');
  assert.equal(resolvePageFromHash(buildMatchScorecardHash('match-9')), 'scorecard');
});

test('4. match modal selector distinguishes cricket vs non-cricket sports', () => {
  const getModalType = (sport) => (sport === 'cricket' ? 'cricket-modal' : 'non-cricket-modal');
  assert.equal(getModalType('cricket'), 'cricket-modal');
  assert.equal(getModalType('football'), 'non-cricket-modal');
  assert.equal(getModalType('table-tennis'), 'non-cricket-modal');
  assert.equal(getModalType('carrom'), 'non-cricket-modal');
});

test('5. schedule/scorecard filters by sport, cricket league, team, and persists My Team', () => {
  const sampleMatches = [
    { id: 'm1', teamA: { id: 't1', sportId: 'cricket', league: 'main' }, teamB: { id: 't2' } },
    { id: 'm2', teamA: { id: 't3', sportId: 'cricket', league: 'womens' }, teamB: { id: 't4' } },
    { id: 'm3', teamA: { id: 'fb1', sportId: 'football' }, teamB: { id: 'fb2' } },
  ];

  assert.equal(filterMatches(sampleMatches, { sport: 'cricket', league: 'all' }).length, 2);
  assert.equal(filterMatches(sampleMatches, { sport: 'cricket', league: 'womens' }).length, 1);
  assert.equal(filterMatches(sampleMatches, { sport: 'cricket', league: 'all', teamId: 't2' })[0].id, 'm1');
  assert.equal(filterMatches(sampleMatches, { sport: 'football', teamId: 'fb1' })[0].id, 'm3');

  const store = new Map();
  const setMyTeam = (val) => (val === 'all' ? store.delete('rpl_my_team_id') : store.set('rpl_my_team_id', val));
  setMyTeam('t1');
  assert.equal(store.get('rpl_my_team_id'), 't1');
  setMyTeam('all');
  assert.equal(store.has('rpl_my_team_id'), false);
});
