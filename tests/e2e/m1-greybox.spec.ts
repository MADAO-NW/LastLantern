import { expect, test } from '@playwright/test';
import { advance, dieByContact, expectNoErrors, hold, openGame, press, snapshot } from './helpers';

interface Snap {
    phase: string;
    player: { x: number; y: number; vx: number; vy: number; body: { x: number; y: number; w: number; h: number } };
    players: number;
    enemies: { id: number; x: number; y: number }[];
    shotsFired: number;
    activeTimers: number;
    hp: number;
    elapsedMs: number;
}

const SPEED = 90;
const FIRE_INTERVAL = 700;

test('movement：四向与斜向等速，贴墙不出界', async ({ page }) => {
    const errors = await openGame(page, { skipTitle: true, invincible: true });
    // 按住期间读取物理速度：斜向与直线的速度模长必须相同
    const speedWhile = async (keys: string[]) => {
        await page.evaluate(() => window.__LL__!.setPlayerPosition(240, 150));
        for (const k of keys) await page.keyboard.down(k);
        await advance(page, 300);
        const s = await snapshot<Snap>(page);
        for (const k of keys) await page.keyboard.up(k);
        await advance(page, 50);
        return { speed: Math.hypot(s.player.vx, s.player.vy), vx: s.player.vx, vy: s.player.vy };
    };
    const right = await speedWhile(['d']);
    expect(right.speed).toBeCloseTo(SPEED, 3);
    expect(right.vx).toBeGreaterThan(0);
    const up = await speedWhile(['ArrowUp']);
    expect(up.speed).toBeCloseTo(SPEED, 3);
    expect(up.vy).toBeLessThan(0);
    const diag = await speedWhile(['d', 'w']);
    expect(diag.speed).toBeCloseTo(SPEED, 3);
    expect(diag.vx).toBeGreaterThan(0);
    expect(diag.vy).toBeLessThan(0);
    const diag2 = await speedWhile(['ArrowLeft', 'ArrowDown']);
    expect(diag2.speed).toBeCloseTo(SPEED, 3);

    // 实际位移粗检：1 秒内直线与斜向位移都接近 速度×时间。精确的等速断言由上面的速度模长保证；
    // 这里按键事件与虚拟时钟帧边界的对齐在并行负载下会差 2–3 帧，所以容差取 10%
    await page.evaluate(() => window.__LL__!.setPlayerPosition(150, 150));
    await advance(page, 50);
    const a = (await snapshot<Snap>(page)).player;
    await hold(page, ['d'], 1000);
    const b = (await snapshot<Snap>(page)).player;
    await page.evaluate(() => window.__LL__!.setPlayerPosition(150, 220));
    await advance(page, 50);
    const c = (await snapshot<Snap>(page)).player;
    await hold(page, ['d', 'w'], 1000);
    const d = (await snapshot<Snap>(page)).player;
    const straight = Math.hypot(b.x - a.x, b.y - a.y);
    const diagonal = Math.hypot(d.x - c.x, d.y - c.y);
    expect(Math.abs(straight - SPEED)).toBeLessThanOrEqual(SPEED * 0.1);
    expect(Math.abs(diagonal - SPEED)).toBeLessThanOrEqual(SPEED * 0.1);

    // 持续向角落按住，矿工的碰撞体必须仍在矿厅可行走区域（x 16–464，y 32–254）内
    await hold(page, ['a', 'w'], 5000);
    const p = (await snapshot<Snap>(page)).player.body;
    expect(p.x).toBeGreaterThanOrEqual(16);
    expect(p.y).toBeGreaterThanOrEqual(32);
    await hold(page, ['d', 's'], 8000);
    const q = (await snapshot<Snap>(page)).player.body;
    expect(q.x + q.w).toBeLessThanOrEqual(480 - 16);
    expect(q.y + q.h).toBeLessThanOrEqual(270 - 16);
    expectNoErrors(errors);
});

test('restart-x3：死亡后按 R 重开三次，对象与射击频率不叠加', async ({ page }) => {
    test.setTimeout(240_000);
    const errors = await openGame(page, { skipTitle: true });
    const shotsPerWindow: number[] = [];
    const firstWave: string[] = [];
    for (let round = 0; round < 4; round++) {
        const s0 = await snapshot<Snap>(page);
        expect(s0.phase).toBe('running');
        expect(s0.players).toBe(1);
        // 时间表刷怪：开局没有敌人，2 秒时第一波 4 只
        expect(s0.enemies.length).toBe(0);
        expect(s0.activeTimers).toBe(0);
        expect(s0.elapsedMs).toBeLessThan(500);
        expect(s0.hp).toBe(10);
        await advance(page, 2200);
        const wave = await snapshot<Snap>(page);
        expect(wave.enemies.length).toBe(4);
        expect(wave.players).toBe(1);
        firstWave.push(JSON.stringify(wave.enemies.map((e) => e.id)));
        // 原地站立到 8 秒：第一波进入射程后自动射击，统计射击次数
        await advance(page, 5800);
        const s1 = await snapshot<Snap>(page);
        shotsPerWindow.push(s1.shotsFired);
        expect(s1.players).toBe(1);
        expect(s1.enemies.length).toBeLessThanOrEqual(4);
        // 射击频率上限：8 秒内最多 8000/700 + 1 发，叠加的射击计时器会超过它
        expect(s1.shotsFired).toBeLessThanOrEqual(Math.floor(8000 / FIRE_INTERVAL) + 1);
        // 把矿工摆到敌人身上直到生命归零（只用钩子摆放位置，伤害走真实碰撞）
        await dieByContact(page);
        const dead = await snapshot<Snap>(page);
        expect(dead.phase).toBe('lost');
        expect(dead.hp).toBe(0);
        expect(await page.evaluate(() => window.__LL__!.scene())).toContain('ResultScene');
        if (round < 3) {
            await advance(page, 400);
            await press(page, 'r');
            await advance(page, 100);
            expect(await page.evaluate(() => window.__LL__!.scene())).not.toContain('ResultScene');
        }
    }
    expect(shotsPerWindow[0]).toBeGreaterThan(0);
    // 固定种子下每局同一时间窗射击次数一致（允许帧对齐带来的 ±1），证明射击没有叠加
    expect(Math.max(...shotsPerWindow) - Math.min(...shotsPerWindow)).toBeLessThanOrEqual(1);
    // 敌人编号每局从 1 开始，没有沿用上一局的对象
    expect(new Set(firstWave).size).toBe(1);
    expectNoErrors(errors);
});
