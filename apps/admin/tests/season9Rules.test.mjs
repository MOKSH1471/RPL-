import test from 'node:test';
import assert from 'node:assert/strict';

// Pure JS mirror of season9Rules.ts for node:test without TS loader
function getDefaultOversForStage(stage = '') {
  const s = stage.toLowerCase();
  if (s.includes('quarter') || s.includes('semi') || s.includes('final')) return 8;
  return 6;
}

function getWomanBattingRuns(action) {
  return { touch: 1, '1': 2, '4': 8, '6': 12 }[action];
}

function calculateSpecialOverAdjustment({ overType, runsScored, menWickets, womanWickets }) {
  if (overType === 'female') {
    return Math.floor(runsScored / 2) - runsScored - menWickets * 5;
  }
  if (overType === 'super') {
    return runsScored * 2 - runsScored - (menWickets + womanWickets) * 5;
  }
  return 0;
}

function shouldRetireAt36({ stage = 'league', isWoman = false, runs }) {
  const s = stage.toLowerCase();
  const isKnockout = s.includes('quarter') || s.includes('semi') || s.includes('final');
  if (isKnockout || isWoman) return false;
  return runs >= 36;
}

function canBowlerBowlAnotherOver({ oversPerSide, bowlerOversCompleted, bowlerId }) {
  const current = bowlerOversCompleted[bowlerId] || 0;
  if (oversPerSide <= 6) {
    return current >= 1 ? { allowed: false } : { allowed: true };
  }
  if (current >= 2) return { allowed: false };
  if (current === 1) {
    const bowlersWithTwo = Object.values(bowlerOversCompleted).filter((ov) => ov >= 2).length;
    if (bowlersWithTwo >= 2) return { allowed: false };
  }
  return { allowed: true };
}

test('Rule 2: default overs per stage (6 league, 8 knockout)', () => {
  assert.equal(getDefaultOversForStage('League Match'), 6);
  assert.equal(getDefaultOversForStage('Quarter Final 1'), 8);
  assert.equal(getDefaultOversForStage('Semi Final'), 8);
  assert.equal(getDefaultOversForStage('Final'), 8);
});

test('Rule 4: Female Over halves runs and deducts 5 only for men wickets', () => {
  // PDF Example: 20 runs, 1 man out -> 20/2 - 5 = 5 added (adjustment = -15)
  const adj = calculateSpecialOverAdjustment({
    overType: 'female',
    runsScored: 20,
    menWickets: 1,
    womanWickets: 0,
  });
  assert.equal(20 + adj, 5);

  // Woman out -> no -5 penalty
  const adjWomanOut = calculateSpecialOverAdjustment({
    overType: 'female',
    runsScored: 10,
    menWickets: 0,
    womanWickets: 1,
  });
  assert.equal(10 + adjWomanOut, 5);

  assert.equal(getWomanBattingRuns('touch'), 1);
  assert.equal(getWomanBattingRuns('1'), 2);
  assert.equal(getWomanBattingRuns('4'), 8);
  assert.equal(getWomanBattingRuns('6'), 12);
});

test('Rule 5: Super Over doubles runs and deducts 5 per wicket', () => {
  // PDF Example: 20 runs, 1 man out -> 20*2 - 5 = 35 added (adjustment = +15)
  const adj = calculateSpecialOverAdjustment({
    overType: 'super',
    runsScored: 20,
    menWickets: 1,
    womanWickets: 0,
  });
  assert.equal(20 + adj, 35);
});

test('Rule 3: 36-run retire applies only to men in league stage', () => {
  assert.equal(shouldRetireAt36({ stage: 'League Match', isWoman: false, runs: 36 }), true);
  assert.equal(shouldRetireAt36({ stage: 'League Match', isWoman: true, runs: 40 }), false);
  assert.equal(shouldRetireAt36({ stage: 'Final', isWoman: false, runs: 40 }), false);
});

test('Rule 2: Bowler over limits (1 in 6-over, max two 2-over bowlers in 8-over)', () => {
  assert.equal(canBowlerBowlAnotherOver({ oversPerSide: 6, bowlerOversCompleted: { b1: 1 }, bowlerId: 'b1' }).allowed, false);
  assert.equal(canBowlerBowlAnotherOver({ oversPerSide: 8, bowlerOversCompleted: { b1: 2, b2: 2, b3: 1 }, bowlerId: 'b3' }).allowed, false);
  assert.equal(canBowlerBowlAnotherOver({ oversPerSide: 8, bowlerOversCompleted: { b1: 2, b2: 1 }, bowlerId: 'b2' }).allowed, true);
});
