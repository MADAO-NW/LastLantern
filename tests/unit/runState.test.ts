import { describe, expect, it } from 'vitest';
import { createRunState, damagePlayer, extractRun, formatTime, healPlayer, MAX_FRAME_MS, tickRun } from '../../src/core/runState';

describe('runState', () => {
    it('计时只在进行中累加，且单帧不超过上限', () => {
        const s = createRunState({ maxHp: 3 });
        expect(tickRun(s, 16).dt).toBe(16);
        expect(tickRun(s, 5000).dt).toBe(MAX_FRAME_MS);
        expect(s.elapsedMs).toBe(16 + MAX_FRAME_MS);
        s.phase = 'lost';
        expect(tickRun(s, 16).dt).toBe(0);
        expect(s.elapsedMs).toBe(16 + MAX_FRAME_MS);
    });

    it('计时到点进入撤离，撤离中继续计时、可受伤，进门胜利', () => {
        const s = createRunState({ maxHp: 3 });
        expect(extractRun(s)).toBe(false);
        for (let i = 0; i < 9; i++) expect(tickRun(s, 100, 1).extractStarted).toBe(false);
        const r = tickRun(s, 100, 1);
        expect(r.extractStarted).toBe(true);
        expect(s.phase).toBe('extract');
        expect(tickRun(s, 100, 1).extractStarted).toBe(false);
        expect(s.elapsedMs).toBe(1100);
        expect(damagePlayer(s, 1)).toBe(false);
        expect(s.hp).toBe(2);
        expect(extractRun(s)).toBe(true);
        expect(s.phase).toBe('won');
        expect(tickRun(s, 100, 1).dt).toBe(0);
        expect(damagePlayer(s, 5)).toBe(false);
        expect(s.hp).toBe(2);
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
        expect(s).toEqual({
            phase: 'running',
            elapsedMs: 0,
            hp: 10,
            maxHp: 10,
            stats: { kills: 0, shotsFired: 0 },
            xp: { level: 1, xp: 0, pendingLevelUps: 0 },
            levels: { pierce: 0, fireRate: 0, lightRadius: 0, knockback: 0, recharge: 0, magnet: 0 }
        });
        // 两次创建互不共享引用（重开后不会残留上一局的升级）
        const a = createRunState({ maxHp: 10 });
        a.levels.pierce = 3;
        expect(createRunState({ maxHp: 10 }).levels.pierce).toBe(0);
    });

    it('回血不超过上限', () => {
        const s = createRunState({ maxHp: 4 });
        damagePlayer(s, 2);
        healPlayer(s, 1);
        expect(s.hp).toBe(3);
        healPlayer(s, 5);
        expect(s.hp).toBe(4);
    });

    it('时间格式', () => {
        expect(formatTime(0)).toBe('0:00');
        expect(formatTime(65_400)).toBe('1:05');
        expect(formatTime(360_000)).toBe('6:00');
    });
});
