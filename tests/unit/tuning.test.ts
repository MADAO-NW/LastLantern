import { describe, expect, it } from 'vitest';
import { TUNING } from '../../src/config/tuning';

describe('tuning', () => {
    it('所有数值为正', () => {
        for (const [key, value] of Object.entries(TUNING)) expect(value, key).toBeGreaterThan(0);
    });

    it('三圈击退在约 3 秒内放完', () => {
        expect(TUNING.pulseIntervalMs * (TUNING.pulseCount - 1)).toBeLessThanOrEqual(3000);
    });

    it('上限与次数类数值为整数', () => {
        for (const key of ['maxEnemies', 'maxSparks', 'maxShards', 'pulseCount', 'maxHp', 'crawlerHp', 'chargerHp'] as const) {
            expect(Number.isInteger(TUNING[key]), key).toBe(true);
        }
    });
});
