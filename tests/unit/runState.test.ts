import { describe, expect, it } from 'vitest';
import { createRunState, damagePlayer, formatTime, MAX_FRAME_MS, tickRun } from '../../src/core/runState';

describe('runState', () => {
    it('计时只在进行中累加，且单帧不超过上限', () => {
        const s = createRunState({ maxHp: 3 });
        expect(tickRun(s, 16)).toBe(16);
        expect(tickRun(s, 5000)).toBe(MAX_FRAME_MS);
        expect(s.elapsedMs).toBe(16 + MAX_FRAME_MS);
        s.phase = 'lost';
        expect(tickRun(s, 16)).toBe(0);
        expect(s.elapsedMs).toBe(16 + MAX_FRAME_MS);
    });

    it('生命归零进入失败', () => {
        const s = createRunState({ maxHp: 2 });
        expect(damagePlayer(s, 1)).toBe(false);
        expect(s.hp).toBe(1);
        expect(damagePlayer(s, 5)).toBe(true);
        expect(s.hp).toBe(0);
        expect(s.phase).toBe('lost');
        expect(damagePlayer(s, 1)).toBe(false);
    });

    it('新建状态为全新初值', () => {
        const s = createRunState({ maxHp: 10 });
        expect(s).toEqual({ phase: 'running', elapsedMs: 0, hp: 10, maxHp: 10, stats: { kills: 0, shotsFired: 0 } });
    });

    it('时间格式', () => {
        expect(formatTime(0)).toBe('0:00');
        expect(formatTime(65_400)).toBe('1:05');
        expect(formatTime(360_000)).toBe('6:00');
    });
});
