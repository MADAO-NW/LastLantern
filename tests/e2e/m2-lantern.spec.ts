import { expect, test, type Page } from '@playwright/test';
import { advance, expectNoErrors, openGame, press, snapshot } from './helpers';

interface Snap {
    phase: string;
    player: { x: number; y: number };
    enemies: { id: number; x: number; y: number }[];
    shotsFired: number;
    lantern: { state: string; x: number; y: number; pulsesLeft: number; charge: number };
    lanternStats: { placed: number; retrieved: number; pulses: number; pulseKills: number; pulseHits: number };
}

const snap = (page: Page) => snapshot<Snap>(page);

test('lantern：放灯停火、三圈后耗尽、提前取回取消剩余脉冲、回收 5 秒后可再放', async ({ page }) => {
    const errors = await openGame(page, { skipTitle: true, invincible: true });
    expect((await snap(page)).lantern.state).toBe('held_full');

    // 持灯 5 秒：第一波 2 秒刷出，进入射程后开火
    await advance(page, 5000);
    const beforePlace = await snap(page);
    expect(beforePlace.shotsFired).toBeGreaterThan(0);

    // 放下：立即第一圈，矿工停火
    await press(page, ' ');
    let s = await snap(page);
    expect(s.lantern.state).toBe('placed');
    expect(s.lanternStats.placed).toBe(1);
    expect(s.lanternStats.pulses).toBe(1);
    expect(s.lantern.pulsesLeft).toBe(2);
    const shotsAtPlace = s.shotsFired;

    // 3 秒后三圈放完、进入耗尽；期间没有新的火星
    await advance(page, 2500);
    s = await snap(page);
    expect(s.lantern.state).toBe('placed_spent');
    expect(s.lanternStats.pulses).toBe(3);
    expect(s.shotsFired).toBe(shotsAtPlace);

    // 站在灯旁取回 → 充电
    await press(page, ' ');
    s = await snap(page);
    expect(s.lantern.state).toBe('held_charging');
    expect(s.lanternStats.retrieved).toBe(1);

    // 4.5 秒时仍在充电，按空格无效
    await advance(page, 4300);
    await press(page, ' ');
    s = await snap(page);
    expect(s.lantern.state).toBe('held_charging');
    expect(s.lanternStats.placed).toBe(1);

    // 超过 5 秒充满，可以再次放下
    await advance(page, 600);
    expect((await snap(page)).lantern.state).toBe('held_full');
    await press(page, ' ');
    s = await snap(page);
    expect(s.lantern.state).toBe('placed');
    expect(s.lanternStats.pulses).toBe(4);

    // 立即提前取回：剩余两圈被取消
    await press(page, ' ');
    s = await snap(page);
    expect(s.lantern.state).toBe('held_charging');
    await advance(page, 3000);
    expect((await snap(page)).lanternStats.pulses).toBe(4);

    // 离灯太远不能取回：放下后把矿工摆到远处再按空格
    await advance(page, 2500);
    expect((await snap(page)).lantern.state).toBe('held_full');
    await page.evaluate(() => window.__LL__!.setPlayerPosition(100, 200));
    await advance(page, 16);
    await press(page, ' ');
    expect((await snap(page)).lantern.state).toBe('placed');
    await page.evaluate(() => window.__LL__!.setPlayerPosition(380, 80));
    await advance(page, 16);
    const far = await snap(page);
    expect(Math.hypot(far.player.x - far.lantern.x, far.player.y - far.lantern.y)).toBeGreaterThan(100);
    await press(page, ' ');
    const stillPlaced = await snap(page);
    expect(['placed', 'placed_spent']).toContain(stillPlaced.lantern.state);
    expect(stillPlaced.lanternStats.retrieved).toBe(2);
    expectNoErrors(errors);
});

test('lantern：击退波伤害并推开半径内的敌人', async ({ page }) => {
    const errors = await openGame(page, { skipTitle: true, invincible: true });
    // 第一波 2 秒时刷出；矿灯放下前先别让矿工开火（刚刷出的敌人都在射程外）
    await advance(page, 2100);
    const s0 = await snap(page);
    expect(s0.enemies.length).toBeGreaterThan(0);
    const enemy = s0.enemies[0];
    // 把矿工摆到敌人外侧 30px（靠墙一侧），放灯后击退方向朝向矿厅中央、不会被墙挡住
    const cx = 240;
    const cy = 150;
    const len = Math.hypot(cx - enemy.x, cy - enemy.y);
    const ux = (cx - enemy.x) / len;
    const uy = (cy - enemy.y) / len;
    // 敌人先往中央挪一段，留出矿工站在它外侧的空间
    await page.evaluate(([x, y]) => window.__LL__!.setPlayerPosition(x, y), [enemy.x + ux * 80, enemy.y + uy * 80]);
    await advance(page, 600);
    const mid = (await snap(page)).enemies.find((e) => e.id === enemy.id)!;
    await page.evaluate(([x, y]) => window.__LL__!.setPlayerPosition(x, y), [mid.x - ux * 30, mid.y - uy * 30]);
    await advance(page, 16);
    const before = await snap(page);
    const target = before.enemies.find((e) => e.id === enemy.id)!;
    const distBefore = Math.hypot(target.x - before.player.x, target.y - before.player.y);
    expect(distBefore).toBeLessThan(40);
    await press(page, ' ');
    const after = await snap(page);
    expect(after.lanternStats.pulseHits).toBeGreaterThanOrEqual(1);
    const pushed = after.enemies.find((e) => e.id === enemy.id);
    if (pushed) {
        const distAfter = Math.hypot(pushed.x - after.lantern.x, pushed.y - after.lantern.y);
        expect(distAfter).toBeGreaterThan(distBefore + 10);
    }
    // 后续两圈在敌人追回来时把它击杀
    await advance(page, 2500);
    expect((await snap(page)).lanternStats.pulseKills).toBeGreaterThanOrEqual(1);
    expectNoErrors(errors);
});

test('lantern：同一帧内按下又松开空格（快速轻点）也能放下矿灯', async ({ page }) => {
    const errors = await openGame(page, { skipTitle: true, invincible: true });
    expect((await snap(page)).lantern.state).toBe('held_full');
    // 不推进游戏时间，直接连续派发 keydown 与 keyup：两者会在同一帧的输入队列里被处理
    await page.keyboard.press(' ');
    await advance(page, 50);
    expect((await snap(page)).lantern.state).toBe('placed');
    expectNoErrors(errors);
});
