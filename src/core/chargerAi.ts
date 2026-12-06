// 冲锋怪 AI（纯函数）：追击 → 进入触发距离后停顿蓄力（锁定方向并显示轨迹）→ 沿锁定方向冲刺 → 硬直 → 冷却后恢复追击
import type { Vec } from './geometry';

export type ChargerMode = 'chase' | 'windup' | 'charge' | 'recover';

export interface ChargerState {
    mode: ChargerMode;
    // 当前阶段已持续的毫秒
    timeInMode: number;
    // 锁定的冲锋方向（windup 开始时指向玩家）
    dir: Vec;
    // 本次冲刺已移动的距离
    traveled: number;
    // 冷却剩余毫秒（期间即使靠近也不会蓄力）
    cooldownLeft: number;
}

export interface ChargerTuning {
    chargeTriggerDistance: number;
    chargeWindupMs: number;
    chargeSpeed: number;
    chargeDistance: number;
    chargeRecoverMs: number;
    chargeCooldownMs: number;
}

export function initialCharger(): ChargerState {
    return { mode: 'chase', timeInMode: 0, dir: { x: 1, y: 0 }, traveled: 0, cooldownLeft: 0 };
}

/**
 * 推进一帧。distanceToPlayer / dirToPlayer 为当前帧的相对位置；moved 为上一帧冲刺实际移动距离（撞墙时会小于期望值）。
 */
export function stepCharger(
    state: ChargerState,
    dtMs: number,
    distanceToPlayer: number,
    dirToPlayer: Vec,
    moved: number,
    t: ChargerTuning
): ChargerState {
    const s: ChargerState = { ...state, timeInMode: state.timeInMode + dtMs, cooldownLeft: Math.max(0, state.cooldownLeft - dtMs) };
    switch (s.mode) {
        case 'chase':
            if (s.cooldownLeft <= 0 && distanceToPlayer <= t.chargeTriggerDistance) {
                return { ...s, mode: 'windup', timeInMode: 0, dir: { ...dirToPlayer }, traveled: 0 };
            }
            return s;
        case 'windup':
            if (s.timeInMode >= t.chargeWindupMs) return { ...s, mode: 'charge', timeInMode: 0, traveled: 0 };
            return s;
        case 'charge': {
            const traveled = s.traveled + moved;
            // 冲完预定距离，或撞墙基本停住（本帧移动不到期望的 1/4）时结束冲刺
            const expected = (t.chargeSpeed * dtMs) / 1000;
            const blocked = s.timeInMode > 50 && moved < expected * 0.25;
            if (traveled >= t.chargeDistance || blocked) return { ...s, mode: 'recover', timeInMode: 0, traveled };
            return { ...s, traveled };
        }
        case 'recover':
            if (s.timeInMode >= t.chargeRecoverMs) return { ...s, mode: 'chase', timeInMode: 0, cooldownLeft: t.chargeCooldownMs };
            return s;
    }
}
