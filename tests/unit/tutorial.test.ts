import { beforeEach, describe, expect, it } from 'vitest';
import { completeHint, currentHint, resetTutorialSession, type TutorialInput } from '../../src/systems/TutorialSystem';

const base: TutorialInput = {
    movedMs: 0,
    enemies: 0,
    lanternMode: 'held_full',
    distanceToLantern: 0,
    placedCount: 0,
    retrievedCount: 0,
    levelUpOpen: false,
    extracting: false
};

describe('tutorial', () => {
    beforeEach(() => resetTutorialSession());

    it('按顺序出现：移动 → 放灯 → 脉冲说明 → 取回', () => {
        expect(currentHint(base)).toBe('move');
        expect(currentHint({ ...base, movedMs: 1500 })).toBe(null);
        expect(currentHint({ ...base, movedMs: 1500, enemies: 4 })).toBe('place');
        const placed = { ...base, movedMs: 1500, enemies: 4, lanternMode: 'placed' as const, placedCount: 1 };
        expect(currentHint(placed)).toBe('pulses');
        expect(currentHint({ ...placed, lanternMode: 'placed_spent', distanceToLantern: 10 })).toBe(null);
        expect(currentHint({ ...placed, lanternMode: 'placed_spent', distanceToLantern: 60 })).toBe('retrieve');
        expect(currentHint({ ...placed, lanternMode: 'held_charging', retrievedCount: 1 })).toBe(null);
    });

    it('已完成的提示在同一会话中不再出现（重开不重复）', () => {
        currentHint({ ...base, movedMs: 2000, placedCount: 1, retrievedCount: 1 });
        expect(currentHint({ ...base, enemies: 4 })).toBe(null);
        resetTutorialSession();
        expect(currentHint({ ...base, enemies: 4 })).toBe('move');
    });

    it('升级与撤离提示优先显示，完成后不再出现', () => {
        expect(currentHint({ ...base, levelUpOpen: true })).toBe('levelup');
        completeHint('levelup');
        expect(currentHint({ ...base, levelUpOpen: true })).toBe('move');
        expect(currentHint({ ...base, extracting: true, levelUpOpen: true })).toBe('extract');
        completeHint('extract');
        expect(currentHint({ ...base, extracting: true })).toBe('move');
    });
});
