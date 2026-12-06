import type { Tuning } from '../config/tuning';
import { emptyLevels, type UpgradeLevels, type XpState } from './upgradeDraft';

// 单帧计时上限：切回标签页或卡顿时不让局计时跳跃
export const MAX_FRAME_MS = 100;

export type Phase = 'running' | 'lost';

export interface RunStats {
    kills: number;
    shotsFired: number;
}

export interface RunState {
    phase: Phase;
    elapsedMs: number;
    hp: number;
    maxHp: number;
    stats: RunStats;
    xp: XpState;
    levels: UpgradeLevels;
}

export function createRunState(tuning: Pick<Tuning, 'maxHp'>): RunState {
    return {
        phase: 'running',
        elapsedMs: 0,
        hp: tuning.maxHp,
        maxHp: tuning.maxHp,
        stats: { kills: 0, shotsFired: 0 },
        xp: { level: 1, xp: 0, pendingLevelUps: 0 },
        levels: emptyLevels()
    };
}

/**
 * 推进局计时：只在进行中累加，单帧 delta 截断到 MAX_FRAME_MS。返回本帧实际推进的毫秒数。
 */
export function tickRun(state: RunState, deltaMs: number): number {
    if (state.phase !== 'running') return 0;
    const dt = Math.max(0, Math.min(MAX_FRAME_MS, deltaMs));
    state.elapsedMs += dt;
    return dt;
}

/**
 * 扣除生命；归零时进入失败阶段。返回本次是否致死。
 */
export function damagePlayer(state: RunState, amount: number): boolean {
    if (state.phase !== 'running') return false;
    state.hp = Math.max(0, state.hp - amount);
    if (state.hp === 0) {
        state.phase = 'lost';
        return true;
    }
    return false;
}

export function healPlayer(state: RunState, amount: number): void {
    state.hp = Math.min(state.maxHp, state.hp + amount);
}

export function formatTime(ms: number): string {
    const total = Math.max(0, Math.floor(ms / 1000));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
}
