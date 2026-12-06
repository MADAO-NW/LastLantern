import { describe, expect, it } from 'vitest';
import { initialCharger, stepCharger, type ChargerState } from '../../src/core/chargerAi';

const T = { chargeTriggerDistance: 110, chargeWindupMs: 900, chargeSpeed: 260, chargeDistance: 150, chargeRecoverMs: 600, chargeCooldownMs: 2500 };
const right = { x: 1, y: 0 };
const up = { x: 0, y: -1 };

describe('chargerAi', () => {
    it('远处追击，进入触发距离后蓄力并锁定方向', () => {
        let s = initialCharger();
        s = stepCharger(s, 16, 200, right, 0, T);
        expect(s.mode).toBe('chase');
        s = stepCharger(s, 16, 100, up, 0, T);
        expect(s.mode).toBe('windup');
        expect(s.dir).toEqual(up);
        // 蓄力期间玩家移动，方向不变
        s = stepCharger(s, 400, 50, right, 0, T);
        expect(s.mode).toBe('windup');
        expect(s.dir).toEqual(up);
    });

    it('蓄力满 chargeWindupMs 后冲刺，冲满距离后硬直，硬直后带冷却回到追击', () => {
        let s: ChargerState = { ...initialCharger(), mode: 'windup', dir: right };
        s = stepCharger(s, 899, 50, right, 0, T);
        expect(s.mode).toBe('windup');
        s = stepCharger(s, 1, 50, right, 0, T);
        expect(s.mode).toBe('charge');
        const perFrame = (260 * 16) / 1000;
        let frames = 0;
        while (s.mode === 'charge' && frames < 100) {
            s = stepCharger(s, 16, 50, right, perFrame, T);
            frames++;
        }
        expect(s.mode).toBe('recover');
        expect(s.traveled).toBeGreaterThanOrEqual(150);
        expect(frames).toBe(Math.ceil(150 / perFrame));
        s = stepCharger(s, 599, 50, right, 0, T);
        expect(s.mode).toBe('recover');
        s = stepCharger(s, 1, 50, right, 0, T);
        expect(s.mode).toBe('chase');
        expect(s.cooldownLeft).toBe(2500);
    });

    it('冷却期间靠近也不会再次蓄力', () => {
        let s: ChargerState = { ...initialCharger(), cooldownLeft: 2500 };
        s = stepCharger(s, 1000, 10, right, 0, T);
        expect(s.mode).toBe('chase');
        s = stepCharger(s, 1500, 10, right, 0, T);
        expect(s.cooldownLeft).toBe(0);
        expect(s.mode).toBe('windup');
    });

    it('冲刺撞墙停住时提前进入硬直', () => {
        let s: ChargerState = { ...initialCharger(), mode: 'charge', dir: right };
        s = stepCharger(s, 16, 50, right, 4, T);
        s = stepCharger(s, 16, 50, right, 4, T);
        s = stepCharger(s, 16, 50, right, 4, T);
        s = stepCharger(s, 16, 50, right, 4, T);
        expect(s.mode).toBe('charge');
        s = stepCharger(s, 16, 50, right, 0, T);
        expect(s.mode).toBe('recover');
    });

    it('120Hz：物理隔帧步进时，只把步进帧的位移交给状态机，冲刺仍能冲满距离', () => {
        // 模拟 Charger.think 在 120Hz 下的调用：每两帧只有一帧物理推进（位移 260×1/60），另一帧不调用 charge 判定
        let s: ChargerState = { ...initialCharger(), mode: 'charge', dir: right };
        const perStep = 260 / 60;
        let frames = 0;
        while (s.mode === 'charge' && frames < 200) {
            frames++;
            if (frames % 2 === 0) s = stepCharger(s, 1000 / 60, 50, right, perStep, T);
            else s = { ...s, timeInMode: s.timeInMode + 1000 / 120 };
        }
        expect(s.mode).toBe('recover');
        expect(s.traveled).toBeGreaterThanOrEqual(150);
    });
});
