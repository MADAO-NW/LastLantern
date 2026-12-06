import { describe, expect, it } from 'vitest';
import { createRng } from '../../src/core/rng';

describe('rng', () => {
    it('同种子序列一致', () => {
        const a = createRng('lantern');
        const b = createRng('lantern');
        const seqA = Array.from({ length: 20 }, () => a.next());
        const seqB = Array.from({ length: 20 }, () => b.next());
        expect(seqA).toEqual(seqB);
    });

    it('不同种子序列不同', () => {
        const a = createRng('a');
        const b = createRng('b');
        expect(Array.from({ length: 5 }, () => a.next())).not.toEqual(Array.from({ length: 5 }, () => b.next()));
    });

    it('取值范围正确', () => {
        const r = createRng('range');
        for (let i = 0; i < 1000; i++) {
            const v = r.next();
            expect(v).toBeGreaterThanOrEqual(0);
            expect(v).toBeLessThan(1);
            const n = r.int(2, 5);
            expect(n).toBeGreaterThanOrEqual(2);
            expect(n).toBeLessThanOrEqual(5);
        }
        expect(() => r.pick([])).toThrow();
    });
});
