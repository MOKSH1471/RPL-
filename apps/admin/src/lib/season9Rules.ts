export type OverSpecialType = 'normal' | 'female' | 'super';

export function getDefaultOversForStage(stage?: string): number {
  const s = (stage || '').toLowerCase();
  if (s.includes('final') && !s.includes('quarter') && !s.includes('semi')) {
    return 8;
  }
  return 6;
}

export function getWomanBattingRuns(action: 'touch' | '1' | '4' | '6'): number {
  switch (action) {
    case 'touch':
      return 1;
    case '1':
      return 2;
    case '4':
      return 8;
    case '6':
      return 12;
  }
}

export function calculateSpecialOverAdjustment(params: {
  overType: OverSpecialType;
  runsScored: number;
  menWickets: number;
  womanWickets: number;
  isMaleToFemale?: boolean;
}): number {
  const { overType, runsScored, menWickets, womanWickets, isMaleToFemale } = params;
  if (overType === 'female') {
    const halved = Math.floor(runsScored / 2);
    const penalty = menWickets * 5;
    return halved - runsScored - penalty;
  }
  if (overType === 'super') {
    const doubled = runsScored * 2;
    const chargedWomanWickets = isMaleToFemale ? 0 : womanWickets;
    const penalty = (menWickets + chargedWomanWickets) * 5;
    return doubled - runsScored - penalty;
  }
  return 0;
}

export function shouldRetireAt36(params: {
  stage?: string;
  isWoman?: boolean;
  runs: number;
  oversPerSide?: number;
}): boolean {
  const s = (params.stage || 'league').toLowerCase();
  const isKnockout =
    s.includes('knockout') ||
    s.includes('quarter') ||
    s.includes('semi') ||
    s.includes('final');
  if (isKnockout || params.isWoman || (params.oversPerSide && params.oversPerSide >= 8)) return false;
  return params.runs >= 36;
}

export function canBowlerBowlAnotherOver(params: {
  oversPerSide: number;
  bowlerOversCompleted: Record<string, number>;
  bowlerId: string;
}): { allowed: boolean; reason?: string } {
  const { oversPerSide, bowlerOversCompleted, bowlerId } = params;
  const current = bowlerOversCompleted[bowlerId] || 0;
  if (oversPerSide <= 6) {
    if (current >= 1) {
      return { allowed: false, reason: 'In 6-over league matches, each bowler can bowl max 1 over.' };
    }
    return { allowed: true };
  }
  if (current >= 2) {
    return { allowed: false, reason: 'Max 2 overs per bowler in 8-over matches.' };
  }
  if (current === 1) {
    const bowlersWithTwo = Object.values(bowlerOversCompleted).filter((ov) => ov >= 2).length;
    if (bowlersWithTwo >= 2) {
      return { allowed: false, reason: 'Only 2 bowlers can bowl 2 overs in an 8-over match (2,2,1,1,1,1).' };
    }
  }
  return { allowed: true };
}
