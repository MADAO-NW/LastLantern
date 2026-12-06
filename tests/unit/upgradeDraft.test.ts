import { describe, expect, it } from 'vitest';
import { TUNING } from '../../src/config/tuning';
import { UPGRADES } from '../../src/config/upgrades';
import { addXp, allMaxed, applyUpgrades, draftUpgrades, emptyLevels, xpToLevel } from '../../src/core/upgradeDraft';
import { createRng } from '../../src/core/rng';

const base = { ...TUNING };

describe('upgradeDraft', () => {
    it('三选一互不重复', () => {
        const rng = createRng('draft');
        for (let i = 0; i < 200; i++) {
            const ids = draftUpgrades(rng, emptyLevels()).map((u) => u.id);
            expect(ids.length).toBe(3);
            expect(new Set(ids).size).toBe(3);
        }
    });

    it('满级升级不再出现；可用不足 3 个时返回实际数量；全满返回空', () => {
        const rng = createRng('max');
        const levels = emptyLevels();
        for (const u of UPGRADES) levels[u.id] = u.max;
        levels.magnet = 0;
        levels.recharge = 1;
        for (let i = 0; i < 50; i++) {
            const ids = draftUpgrades(rng, levels).map((u) => u.id).sort();
            expect(ids).toEqual(['magnet', 'recharge']);
        }
        levels.magnet = 3;
        levels.recharge = 4;
        expect(allMaxed(levels)).toBe(true);
        expect(draftUpgrades(rng, levels)).toEqual([]);
    });

    it('同种子抽取结果一致', () => {
        const a = draftUpgrades(createRng('same'), emptyLevels()).map((u) => u.id);
        const b = draftUpgrades(createRng('same'), emptyLevels()).map((u) => u.id);
        expect(a).toEqual(b);
    });

    it('效果叠加公式', () => {
        const levels = { pierce: 2, fireRate: 2, lightRadius: 1, knockback: 2, recharge: 1, magnet: 1 };
        const t = applyUpgrades(base, levels);
        expect(t.pierce).toBe(2);
        expect(t.fireIntervalMs).toBeCloseTo(base.fireIntervalMs * 0.85 * 0.85, 6);
        expect(t.pulseRadius).toBeCloseTo(base.pulseRadius * 1.12, 6);
        expect(t.pulseKnockback).toBeCloseTo(base.pulseKnockback * 1.5, 6);
        expect(t.pulseDamage).toBe(base.pulseDamage + 2);
        expect(t.rechargeMs).toBeCloseTo(base.rechargeMs * 0.8, 6);
        expect(t.magnetRadius).toBeCloseTo(base.magnetRadius * 1.3, 6);
        // 不修改基础数值
        expect(applyUpgrades(base, emptyLevels())).toMatchObject({ ...base, pierce: 0 });
    });

    it('经验阈值与连升', () => {
        expect(xpToLevel(1, 5, 3)).toBe(5);
        expect(xpToLevel(3, 5, 3)).toBe(11);
        let s = { level: 1, xp: 0, pendingLevelUps: 0 };
        s = addXp(s, 4, 5, 3);
        expect(s).toEqual({ level: 1, xp: 4, pendingLevelUps: 0 });
        s = addXp(s, 1, 5, 3);
        expect(s).toEqual({ level: 2, xp: 0, pendingLevelUps: 1 });
        // 一次获得 8 + 11 = 19 经验：从 2 级连升两级
        s = addXp(s, 19, 5, 3);
        expect(s).toEqual({ level: 4, xp: 0, pendingLevelUps: 3 });
    });
});
