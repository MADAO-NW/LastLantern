import { describe, expect, it } from 'vitest';
import { initialLantern, isHeld, stepLantern, type LanternEffect, type LanternState } from '../../src/core/lanternState';

const T = { pulseCount: 3, pulseIntervalMs: 1000, rechargeMs: 5000, pickupRadius: 20 };
const types = (effects: LanternEffect[]) => effects.map((e) => e.type);
const tick = (s: LanternState, dtMs: number) => stepLantern(s, { type: 'tick', dtMs }, T);
const space = (s: LanternState, distanceToLantern = 0) => stepLantern(s, { type: 'space', distanceToLantern }, T);

describe('lanternState', () => {
    it('开局满电持灯', () => {
        const s = initialLantern();
        expect(s.mode).toBe('held_full');
        expect(s.charge).toBe(1);
        expect(isHeld(s)).toBe(true);
    });

    it('满电按空格放下，立即发第一圈，之后每秒一圈共三圈', () => {
        const placed = space(initialLantern());
        expect(placed.state.mode).toBe('placed');
        expect(types(placed.effects)).toEqual(['placed', 'pulse']);
        expect(placed.state.pulsesLeft).toBe(2);
        expect(isHeld(placed.state)).toBe(false);

        const half = tick(placed.state, 999);
        expect(types(half.effects)).toEqual([]);
        const second = tick(half.state, 1);
        expect(second.effects).toEqual([{ type: 'pulse', index: 1 }]);
        expect(second.state.pulsesLeft).toBe(1);
        const third = tick(second.state, 1000);
        expect(types(third.effects)).toEqual(['pulse', 'spent']);
        expect(third.state.mode).toBe('placed_spent');
        expect(third.state.pulsesLeft).toBe(0);
        // 耗尽后不再有脉冲
        expect(tick(third.state, 5000).effects).toEqual([]);
    });

    it('大 dt 一次跨过多个脉冲时逐个结算', () => {
        const placed = space(initialLantern()).state;
        const r = tick(placed, 2500);
        expect(r.effects).toEqual([{ type: 'pulse', index: 1 }, { type: 'pulse', index: 2 }, { type: 'spent' }]);
    });

    it('提前取回取消剩余脉冲并开始充电', () => {
        const placed = space(initialLantern()).state;
        const r = space(placed, 5);
        expect(r.effects).toEqual([{ type: 'retrieved', cancelledPulses: 2 }]);
        expect(r.state.mode).toBe('held_charging');
        expect(r.state.charge).toBe(0);
        expect(tick(r.state, 3000).effects.some((e) => e.type === 'pulse')).toBe(false);
    });

    it('离灯太远按空格无效', () => {
        const placed = space(initialLantern()).state;
        const r = space(placed, 21);
        expect(r.effects).toEqual([{ type: 'tooFar' }]);
        expect(r.state.mode).toBe('placed');
    });

    it('耗尽后取回', () => {
        const spent = tick(space(initialLantern()).state, 3000).state;
        expect(spent.mode).toBe('placed_spent');
        const r = space(spent, 0);
        expect(r.effects).toEqual([{ type: 'retrieved', cancelledPulses: 0 }]);
        expect(r.state.mode).toBe('held_charging');
    });

    it('充电中按空格无效，恰好 rechargeMs 后满电', () => {
        const charging = space(space(initialLantern()).state, 0).state;
        expect(space(charging).effects).toEqual([{ type: 'noCharge' }]);
        expect(space(charging).state.mode).toBe('held_charging');
        const almost = tick(charging, 4999);
        expect(almost.state.mode).toBe('held_charging');
        expect(almost.state.charge).toBeCloseTo(4999 / 5000, 6);
        const full = tick(almost.state, 1);
        expect(full.state.mode).toBe('held_full');
        expect(types(full.effects)).toEqual(['charged']);
        // 满电后可再次放下
        expect(space(full.state).state.mode).toBe('placed');
    });

    it('不修改传入的状态对象', () => {
        const s = initialLantern();
        const copy = { ...s };
        space(s);
        expect(s).toEqual(copy);
    });
});
