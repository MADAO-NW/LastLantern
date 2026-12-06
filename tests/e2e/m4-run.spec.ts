import { expect, test, type Page } from '@playwright/test';
import { advance, dieByContact, expectNoErrors, hold, openGame, press, runUntil as runUntilShared, snapshot } from './helpers';

interface Snap {
    phase: string;
    elapsedMs: number;
    hp: number;
    player: { x: number; y: number };
    enemies: { id: number; x: number; y: number }[];
    runSeconds: number;
    lift: { x: number; y: number };
    level: number;
}

const snap = (page: Page) => snapshot<Snap>(page);

const runUntil = (page: Page, phases: string[], untilMs: number, stepMs = 1000) => runUntilShared<Snap>(page, phases, untilMs, stepMs);

test('extract-win：90 秒局，到点铃响开门，走进梯门获胜，结算可重开', async ({ page }) => {
    test.setTimeout(180_000);
    const errors = await openGame(page, { skipTitle: true, invincible: true, runSeconds: 90 });
    const s0 = await snap(page);
    expect(s0.runSeconds).toBe(90);

    // 89 秒时仍在计时
    const before = await runUntil(page, ['extract'], 89_000);
    expect(before.phase).toBe('running');
    expect(before.elapsedMs).toBeGreaterThanOrEqual(89_000);
    expect(before.elapsedMs).toBeLessThan(90_000);

    const atExtract = await runUntil(page, ['extract'], 95_000, 100);
    expect(atExtract.phase).toBe('extract');
    expect(atExtract.elapsedMs).toBeGreaterThanOrEqual(90_000);

    // 撤离阶段怪物仍在追：几秒后场上仍有敌人，计时继续（途中升级自动选择）
    const during = await runUntil(page, [], atExtract.elapsedMs + 3000, 500);
    expect(during.phase).toBe('extract');
    expect(during.enemies.length).toBeGreaterThan(0);
    expect(during.elapsedMs).toBeGreaterThan(atExtract.elapsedMs);

    // 把矿工放到梯门下方，用真实按键向上走进梯门
    await page.evaluate(([x, y]) => window.__LL__!.setPlayerPosition(x, y), [during.lift.x, during.lift.y + 30]);
    await advance(page, 16);
    await hold(page, ['w'], 800);
    const won = await snap(page);
    expect(won.phase).toBe('won');
    expect(await page.evaluate(() => window.__LL__!.scene())).toContain('ResultScene');
    // 结算后计时冻结
    await advance(page, 2000);
    expect((await snap(page)).elapsedMs).toBe(won.elapsedMs);

    // 一键重开
    await press(page, 'r');
    await advance(page, 100);
    const fresh = await snap(page);
    expect(fresh.phase).toBe('running');
    expect(fresh.elapsedMs).toBeLessThan(500);
    expect(fresh.level).toBe(1);
    expect(await page.evaluate(() => window.__LL__!.scene())).not.toContain('ResultScene');
    expectNoErrors(errors);
});

test('extract-win：撤离前走到梯门不会获胜', async ({ page }) => {
    const errors = await openGame(page, { skipTitle: true, invincible: true, runSeconds: 30 });
    const s = await snap(page);
    expect(s.runSeconds).toBe(30);
    await page.evaluate(([x, y]) => window.__LL__!.setPlayerPosition(x, y), [s.lift.x, s.lift.y]);
    await advance(page, 500);
    expect((await snap(page)).phase).toBe('running');
    // 短局到点后站在门口即胜利
    const atExtract = await runUntil(page, ['extract', 'won'], 35_000, 500);
    expect(['extract', 'won']).toContain(atExtract.phase);
    await page.evaluate(([x, y]) => window.__LL__!.setPlayerPosition(x, y), [s.lift.x, s.lift.y + 20]);
    await hold(page, ['ArrowUp'], 600);
    expect((await snap(page)).phase).toBe('won');
    expectNoErrors(errors);
});

test('lose：生命归零进入失败结算，Esc 回标题，再开新局', async ({ page }) => {
    const errors = await openGame(page, { skipTitle: true });
    await advance(page, 2200);
    // 小步推进，使生命归零后立即停下，保证随后的按键落在结算页 300ms 防误触窗口内
    await dieByContact(page, 50);
    const lost = await snap(page);
    expect(lost.phase).toBe('lost');
    expect(lost.hp).toBe(0);
    expect(await page.evaluate(() => window.__LL__!.scene())).toContain('ResultScene');

    // 结算页刚出现时的按键被忽略（防误触）：在结算页出现的同一时刻派发 Esc（不推进游戏时间）
    await page.evaluate(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
    });
    await advance(page, 32);
    expect(await page.evaluate(() => window.__LL__!.scene())).toContain('ResultScene');
    await advance(page, 400);
    await press(page, 'Escape');
    await advance(page, 100);
    const scenes = await page.evaluate(() => window.__LL__!.scene());
    expect(scenes).toContain('TitleScene');
    expect(scenes).not.toContain('RunScene');
    expect((await snap(page)).phase).toBe('title');

    await press(page, 'Enter');
    await advance(page, 100);
    const fresh = await snap(page);
    expect(fresh.phase).toBe('running');
    expect(fresh.hp).toBe(10);
    expectNoErrors(errors);
});
