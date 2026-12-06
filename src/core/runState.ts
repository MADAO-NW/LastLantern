import type { Tuning } from '../config/tuning';
import { emptyLevels, type UpgradeLevels, type XpState } from './upgradeDraft';

// 单帧计时上限：切回标签页或卡顿时不让局计时跳跃
export const MAX_FRAME_MS = 100;

// running：计时中；extract：升降梯已亮、等待撤离（怪物继续追）；won / lost：结算
export type Phase = 'running' | 'extract' | 'won' | 'lost';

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

export function isLive(state: RunState): boolean {
    return state.phase === 'running' || state.phase === 'extract';
}

/**
 * 推进局计时：只在 running / extract 中累加，单帧 delta 截断到 MAX_FRAME_MS。
 * 计时到达 runSeconds 时从 running 进入 extract。返回本帧实际推进的毫秒数与是否刚进入撤离。
 */
export function tickRun(state: RunState, deltaMs: number, runSeconds = Infinity): { dt: number; extractStarted: boolean } {
    if (!isLive(state)) return { dt: 0, extractStarted: false };
    const dt = Math.max(0, Math.min(MAX_FRAME_MS, deltaMs));
    state.elapsedMs += dt;
    if (state.phase === 'running' && state.elapsedMs >= runSeconds * 1000) {
        state.phase = 'extract';
        return { dt, extractStarted: true };
    }
    return { dt, extractStarted: false };
}

/**
 * 撤离成功：只在 extract 阶段有效。
 */
export function extractRun(state: RunState): boolean {
    if (state.phase !== 'extract') return false;
    state.phase = 'won';
    return true;
}

/**
 * 扣除生命；归零时进入失败阶段。返回本次是否致死。
 */
export function damagePlayer(state: RunState, amount: number): boolean {
    if (!isLive(state)) return false;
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
