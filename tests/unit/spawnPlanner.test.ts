import { describe, expect, it } from 'vitest';
import { SPAWN_SCRIPT } from '../../src/config/spawnScript';
import { createPlanner, scaleSec, stepPlanner, type SpawnOrder } from '../../src/core/spawnPlanner';

const opts = { runSeconds: 360, maxEnemies: 60, chargers: true };

/**
 * 以固定帧长模拟一段时间，场上敌人只增不减（最坏情况），返回所有刷怪指令及其时间。
 */
function simulate(untilMs: number, options = opts, frameMs = 16) {
    let state = createPlanner(SPAWN_SCRIPT);
    const alive = { crawler: 0, charger: 0 };
    const log: { t: number; order: SpawnOrder }[] = [];
    for (let t = 0; t < untilMs; t += frameMs) {
        const r = stepPlanner(state, SPAWN_SCRIPT, t, frameMs, alive, options);
        state = r.state;
        for (const order of r.orders) {
            alive[order.kind] += order.count;
            log.push({ t, order });
        }
    }
    return { log, alive };
}

describe('spawnPlanner', () => {
    it('第一波：2 秒时 4 只慢怪同侧进入，之后 12 秒前不再刷', () => {
        const { log } = simulate(11_000);
        expect(log.length).toBe(1);
        expect(log[0].t).toBeGreaterThanOrEqual(2000);
        expect(log[0].t).toBeLessThan(2100);
        expect(log[0].order).toEqual({ kind: 'crawler', count: 4, side: 'same' });
    });

    it('冲锋怪在 60 秒后才出现；关闭冲锋怪时不刷', () => {
        const { log } = simulate(70_000);
        const firstCharger = log.find((l) => l.order.kind === 'charger');
        expect(firstCharger).toBeDefined();
        expect(firstCharger!.t).toBeGreaterThanOrEqual(60_000);
        const none = simulate(200_000, { ...opts, chargers: false });
        expect(none.log.some((l) => l.order.kind === 'charger')).toBe(false);
    });

    it('总数不超过 maxEnemies，同类不超过段上限', () => {
        const { alive } = simulate(400_000);
        expect(alive.crawler + alive.charger).toBeLessThanOrEqual(60);
        expect(alive.charger).toBeLessThanOrEqual(6);
        const small = simulate(400_000, { ...opts, maxEnemies: 15 });
        expect(small.alive.crawler + small.alive.charger).toBe(15);
    });

    it('达到上限时跳过而不是排队：清场后不会一次补出积压', () => {
        let state = createPlanner(SPAWN_SCRIPT);
        const full = { crawler: 10, charger: 0 };
        for (let t = 12_000; t < 40_000; t += 16) state = stepPlanner(state, SPAWN_SCRIPT, t, 16, full, opts).state;
        const empty = { crawler: 0, charger: 0 };
        let spawned = 0;
        for (let t = 40_000; t < 40_100; t += 16) {
            const r = stepPlanner(state, SPAWN_SCRIPT, t, 16, empty, opts);
            state = r.state;
            spawned += r.orders.reduce((a, o) => a + o.count, 0);
        }
        expect(spawned).toBeLessThanOrEqual(2);
    });

    it('缩短局时长时时间表等比例缩放，第一波不变', () => {
        expect(scaleSec(2, 90)).toBe(2);
        expect(scaleSec(360, 90)).toBe(90);
        expect(scaleSec(185, 90)).toBeCloseTo(50, 6);
        const shortOpts = { runSeconds: 90, maxEnemies: 60, chargers: false };
        const short = simulate(95_000, shortOpts);
        expect(short.log[0].order.count).toBe(4);
        // 撤离阶段（90 秒后）场上有空位时仍在刷怪
        let state = createPlanner(SPAWN_SCRIPT);
        for (let t = 0; t < 90_000; t += 16) state = stepPlanner(state, SPAWN_SCRIPT, t, 16, { crawler: 0, charger: 0 }, shortOpts).state;
        let extractSpawns = 0;
        for (let t = 90_000; t < 93_000; t += 16) {
            const r = stepPlanner(state, SPAWN_SCRIPT, t, 16, { crawler: 0, charger: 0 }, shortOpts);
            state = r.state;
            extractSpawns += r.orders.length;
        }
        expect(extractSpawns).toBeGreaterThan(0);
    });

    it('同样输入得到同样结果', () => {
        expect(simulate(120_000).log).toEqual(simulate(120_000).log);
    });
});
