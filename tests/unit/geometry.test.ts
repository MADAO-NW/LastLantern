import { describe, expect, it } from 'vitest';
import { ARENA, COLUMNS, clampToArena, distance, farSide, normalizeInput, pickEdgePoint } from '../../src/core/geometry';
import { createRng } from '../../src/core/rng';

describe('geometry', () => {
    it('斜向归一化后速度等于直线速度', () => {
        const straight = normalizeInput(1, 0);
        const diagonal = normalizeInput(1, -1);
        expect(Math.hypot(straight.x, straight.y)).toBeCloseTo(1, 10);
        expect(Math.hypot(diagonal.x, diagonal.y)).toBeCloseTo(1, 10);
        expect(normalizeInput(0, 0)).toEqual({ x: 0, y: 0 });
    });

    it('边缘取点在矿厅内、满足最小距离且避开立柱', () => {
        const rng = createRng('edge');
        const player = { x: ARENA.x + ARENA.w / 2, y: ARENA.y + ARENA.h / 2 };
        for (let i = 0; i < 300; i++) {
            const p = pickEdgePoint(rng, player, 120);
            expect(p.x).toBeGreaterThanOrEqual(ARENA.x);
            expect(p.x).toBeLessThanOrEqual(ARENA.x + ARENA.w);
            expect(p.y).toBeGreaterThanOrEqual(ARENA.y);
            expect(p.y).toBeLessThanOrEqual(ARENA.y + ARENA.h);
            expect(distance(p, player)).toBeGreaterThanOrEqual(120);
            for (const c of COLUMNS) {
                const inside = p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h;
                expect(inside).toBe(false);
            }
        }
    });

    it('指定侧时只在该侧取点', () => {
        const rng = createRng('side');
        const player = { x: ARENA.x + 40, y: ARENA.y + ARENA.h / 2 };
        for (let i = 0; i < 50; i++) {
            const p = pickEdgePoint(rng, player, 120, 'right');
            expect(p.x).toBeGreaterThan(ARENA.x + ARENA.w - 10);
        }
        expect(farSide(player)).toBe('right');
        expect(farSide({ x: ARENA.x + ARENA.w - 5, y: 0 })).toBe('left');
    });

    it('限制在矿厅内', () => {
        expect(clampToArena({ x: -100, y: 9999 }, 4)).toEqual({ x: ARENA.x + 4, y: ARENA.y + ARENA.h - 4 });
    });
});
