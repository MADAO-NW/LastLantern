// 矿灯状态机（纯函数）：持灯充电 → 满电 → 放下（三圈脉冲）→ 耗尽 → 取回
export type LanternMode = 'held_charging' | 'held_full' | 'placed' | 'placed_spent';

export interface LanternState {
    mode: LanternMode;
    // 充电进度 0–1（仅 held_* 有意义）
    charge: number;
    // 剩余脉冲次数（placed 时 pulseCount→0）
    pulsesLeft: number;
    // 距下一次脉冲的毫秒数（placed）
    nextPulseInMs: number;
}

export interface LanternTuning {
    pulseCount: number;
    pulseIntervalMs: number;
    rechargeMs: number;
    pickupRadius: number;
}

export type LanternEvent =
    | { type: 'tick'; dtMs: number }
    | { type: 'space'; distanceToLantern: number };

export type LanternEffect =
    | { type: 'placed' }
    | { type: 'pulse'; index: number }
    | { type: 'spent' }
    | { type: 'retrieved'; cancelledPulses: number }
    | { type: 'charged' }
    | { type: 'noCharge' }
    | { type: 'tooFar' };

export interface LanternStep {
    state: LanternState;
    effects: LanternEffect[];
}

export function initialLantern(): LanternState {
    return { mode: 'held_full', charge: 1, pulsesLeft: 0, nextPulseInMs: 0 };
}

export function isHeld(state: LanternState): boolean {
    return state.mode === 'held_charging' || state.mode === 'held_full';
}

/**
 * 推进状态机一步。tick 推进充电与脉冲计时；space 依据当前状态放下或取回。
 */
export function stepLantern(state: LanternState, event: LanternEvent, tuning: LanternTuning): LanternStep {
    const effects: LanternEffect[] = [];
    let s: LanternState = { ...state };

    if (event.type === 'tick') {
        const dt = Math.max(0, event.dtMs);
        if (s.mode === 'held_charging') {
            s.charge = Math.min(1, s.charge + dt / tuning.rechargeMs);
            if (s.charge >= 1) {
                s.mode = 'held_full';
                effects.push({ type: 'charged' });
            }
        } else if (s.mode === 'placed') {
            let remaining = dt;
            // 一个 tick 内可能跨过多个脉冲间隔（大 dt），逐个结算
            while (s.mode === 'placed' && remaining >= s.nextPulseInMs) {
                remaining -= s.nextPulseInMs;
                s.pulsesLeft--;
                effects.push({ type: 'pulse', index: tuning.pulseCount - s.pulsesLeft - 1 });
                if (s.pulsesLeft <= 0) {
                    s.mode = 'placed_spent';
                    s.nextPulseInMs = 0;
                    effects.push({ type: 'spent' });
                } else {
                    s.nextPulseInMs = tuning.pulseIntervalMs;
                }
            }
            if (s.mode === 'placed') s.nextPulseInMs -= remaining;
        }
        return { state: s, effects };
    }

    // 空格
    if (s.mode === 'held_full') {
        // 放下后立即发第一圈，之后每 pulseIntervalMs 一圈
        s = { mode: 'placed', charge: 0, pulsesLeft: tuning.pulseCount, nextPulseInMs: 0 };
        effects.push({ type: 'placed' });
        const first = stepLantern(s, { type: 'tick', dtMs: 0 }, tuning);
        return { state: first.state, effects: [...effects, ...first.effects] };
    }
    if (s.mode === 'held_charging') {
        effects.push({ type: 'noCharge' });
        return { state: s, effects };
    }
    // placed / placed_spent：只有站在灯旁才能取回
    if (event.distanceToLantern > tuning.pickupRadius) {
        effects.push({ type: 'tooFar' });
        return { state: s, effects };
    }
    const cancelled = s.mode === 'placed' ? s.pulsesLeft : 0;
    s = { mode: 'held_charging', charge: 0, pulsesLeft: 0, nextPulseInMs: 0 };
    effects.push({ type: 'retrieved', cancelledPulses: cancelled });
    return { state: s, effects };
}
