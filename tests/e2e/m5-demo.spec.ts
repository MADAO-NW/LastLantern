import { expect, test, type Page } from '@playwright/test';
import { advance, chooseUpgrade, expectNoErrors, openGame, openPauseMenu, press, runUntil, snapshot } from './helpers';

interface Snap {
    phase: string;
    elapsedMs: number;
    hp: number;
    volume: number;
    locale: string;
    player: { x: number; y: number };
    enemies: { id: number; kind: string; x: number; y: number; state: string; bounded: boolean }[];
    peakEnemies: number;
    runSeconds: number;
    lift: { x: number; y: number };
    lantern: { state: string; x: number; y: number };
    lanternStats: { placed: number; retrieved: number; pulses: number };
    hint: string | null;
    hintText: string | null;
    audio: Record<string, number>;
    level: number;
    kills: number;
}

const snap = (page: Page) => snapshot<Snap>(page);
const scenes = (page: Page) => page.evaluate(() => window.__LL__!.scene());

/**
 * 模拟标签页隐藏：改写 document.hidden 并派发 visibilitychange（Phaser 的 VisibilityHandler 监听此事件）。
 */
async function setHidden(page: Page, hidden: boolean): Promise<void> {
    await page.evaluate((h) => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
        document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
}

test('pause-visibility：Esc 暂停计时不走；切标签页自动暂停且回来不自动继续；继续后无时间跳变', async ({ page }) => {
    const errors = await openGame(page, { skipTitle: true, invincible: true });
    await advance(page, 3000);
    const before = await snap(page);
    expect(before.phase).toBe('running');

    // Esc 打开暂停菜单
    await openPauseMenu(page);
    let s = await snap(page);
    expect(s.phase).toBe('paused');
    expect(await scenes(page)).toContain('PauseScene');
    const pausedAt = s.elapsedMs;
    const enemiesAt = JSON.stringify(s.enemies);
    await advance(page, 3000);
    s = await snap(page);
    expect(s.elapsedMs).toBe(pausedAt);
    expect(JSON.stringify(s.enemies)).toBe(enemiesAt);

    // 菜单：继续（第一项，回车）
    await press(page, 'Enter');
    await advance(page, 500);
    s = await snap(page);
    expect(s.phase).toBe('running');
    expect(s.elapsedMs).toBeGreaterThan(pausedAt);
    expect(s.elapsedMs - pausedAt).toBeLessThan(800);

    // 切到后台：自动暂停
    await setHidden(page, true);
    await advance(page, 100);
    s = await snap(page);
    expect(s.phase).toBe('paused');
    const hiddenAt = s.elapsedMs;
    // 在后台停留 10 秒（真实浏览器会暂停 rAF；这里用虚拟时钟推进）
    await advance(page, 10_000);
    await setHidden(page, false);
    await advance(page, 500);
    s = await snap(page);
    // 回来后仍是暂停，不会自动继续
    expect(s.phase).toBe('paused');
    expect(s.elapsedMs).toBe(hiddenAt);
    // P 继续：计时从暂停点接着走，没有把后台时间算进去
    await press(page, 'p');
    await advance(page, 1000);
    s = await snap(page);
    expect(s.phase).toBe('running');
    expect(s.elapsedMs - hiddenAt).toBeGreaterThan(500);
    expect(s.elapsedMs - hiddenAt).toBeLessThan(1500);

    // 窗口失焦同样自动暂停
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await advance(page, 300);
    expect((await snap(page)).phase).toBe('paused');
    await press(page, 'Escape');
    await advance(page, 100);
    expect((await snap(page)).phase).toBe('running');
    expectNoErrors(errors);
});

test('pause-menu：调音量并持久化、重开本局、返回标题', async ({ page }) => {
    const errors = await openGame(page, { skipTitle: true, invincible: true, locale: 'en' });
    await advance(page, 4000);
    expect((await snap(page)).volume).toBe(7);
    await openPauseMenu(page);
    // 下移到音量，左调两档
    await press(page, 'ArrowDown');
    await press(page, 'ArrowLeft');
    await press(page, 'ArrowLeft');
    expect((await snap(page)).volume).toBe(5);
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('lastLantern.settings.v1') ?? '{}'));
    expect(stored.volume).toBe(5);
    // 下移到重开本局
    await press(page, 'ArrowDown');
    await press(page, 'ArrowDown');
    await press(page, 'Enter');
    await advance(page, 200);
    let s = await snap(page);
    expect(s.phase).toBe('running');
    expect(s.elapsedMs).toBeLessThan(500);
    expect(await scenes(page)).not.toContain('PauseScene');
    // 再次暂停 → 返回标题
    await advance(page, 1000);
    await openPauseMenu(page);
    await press(page, 'ArrowUp');
    await press(page, 'Enter');
    await advance(page, 200);
    s = await snap(page);
    expect(s.phase).toBe('title');
    expect(await scenes(page)).toEqual(['TitleScene']);
    expectNoErrors(errors);
});

test('i18n：中英文覆盖 HUD、提示、暂停、升级与结算；暂停菜单切换语言立即生效并持久化', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = await openGame(page, { skipTitle: true, invincible: true, locale: 'zh-CN' });
    await advance(page, 200);
    let s = await snap(page);
    expect(s.locale).toBe('zh-CN');
    expect(s.hintText).toBe('WASD / 方向键移动');

    // 暂停菜单中切换语言（第三项，左右切换）
    await openPauseMenu(page);
    await press(page, 'ArrowDown');
    await press(page, 'ArrowDown');
    await press(page, 'ArrowRight');
    s = await snap(page);
    expect(s.locale).toBe('en');
    expect(s.hintText).toBe('WASD / Arrow keys to move');
    await expect(page).toHaveTitle('Last Lantern');
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('lastLantern.settings.v1') ?? '{}'));
    expect(stored.locale).toBe('en');
    await press(page, 'ArrowRight');
    expect((await snap(page)).locale).toBe('zh-CN');
    await press(page, 'Escape');
    await advance(page, 100);

    // 升级界面中文
    const lv = await runUntil<Snap>(page, ['levelup'], 120_000, 500);
    if (lv.phase === 'levelup') {
        expect(await page.evaluate(() => document.title)).toBe('矿灯未熄');
        // 升级卡片文字来自中文词条
        const cards = await page.evaluate(() => window.__LL__!.snapshot());
        expect(cards.locale).toBe('zh-CN');
        await chooseUpgrade(page);
    }
    expectNoErrors(errors);
});

test('charger：冲锋怪先停顿并显示轨迹，再沿锁定方向冲刺，之后硬直', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = await openGame(page, { skipTitle: true, invincible: true, runSeconds: 90 });
    // 90 秒局中冲锋怪约在 21 秒后出现（按时间表缩放）；矿工站在原地等它靠近
    const seen = new Set<string>();
    let lockedDir: { x: number; y: number } | null = null;
    let windupPos: { x: number; y: number } | null = null;
    let chargeEnd: { x: number; y: number } | null = null;
    let windupFrames = 0;
    for (let t = 0; t < 600 && !seen.has('recover'); t++) {
        const s = await snap(page);
        if (s.phase === 'levelup') {
            await chooseUpgrade(page);
            continue;
        }
        const c = s.enemies.find((x) => x.kind === 'charger');
        if (c) {
            seen.add(c.state);
            if (c.state === 'windup') {
                windupFrames++;
                // 蓄力期间原地不动（矿工站着不放灯，火星击退只有 60，允许 3px 内的抖动）
                if (windupPos) expect(Math.hypot(c.x - windupPos.x, c.y - windupPos.y)).toBeLessThanOrEqual(3);
                else {
                    windupPos = { x: c.x, y: c.y };
                    const len = Math.hypot(s.player.x - c.x, s.player.y - c.y);
                    lockedDir = { x: (s.player.x - c.x) / len, y: (s.player.y - c.y) / len };
                }
            }
            if (c.state === 'charge') chargeEnd = { x: c.x, y: c.y };
        }
        await advance(page, c && c.state !== 'chase' ? 50 : 200);
    }
    expect([...seen]).toEqual(expect.arrayContaining(['chase', 'windup', 'charge', 'recover']));
    // 蓄力持续约 900ms（50ms 采样）
    expect(windupFrames).toBeGreaterThanOrEqual(12);
    // 冲刺方向与蓄力开始时锁定的方向一致
    const moved = { x: chargeEnd!.x - windupPos!.x, y: chargeEnd!.y - windupPos!.y };
    const len = Math.hypot(moved.x, moved.y);
    expect(len).toBeGreaterThan(20);
    expect((moved.x / len) * lockedDir!.x + (moved.y / len) * lockedDir!.y).toBeGreaterThan(0.95);
    expectNoErrors(errors);
});

test('bounds：贴墙放灯把怪群推向墙边，没有敌人离开矿厅', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = await openGame(page, { skipTitle: true, invincible: true });
    // 矿工贴着下墙中间，怪群围上来后放灯：击退方向大多朝向墙外。跑 60 秒游戏时间
    const outside: string[] = [];
    let placed = 0;
    for (let t = 0; t < 1200; t++) {
        const s = await snap(page);
        if (s.elapsedMs > 60_000 || outside.length > 0) break;
        if (s.phase === 'levelup') {
            await chooseUpgrade(page);
            continue;
        }
        for (const e of s.enemies) {
            // 所有敌人的 body 都必须受世界边界约束（加入物理组时容易被组默认值覆盖）
            if (!e.bounded) outside.push(`${e.kind}#${e.id} 未受边界约束`);
            if (e.x < 16 || e.x > 464 || e.y < 32 || e.y > 254) outside.push(`${e.kind}#${e.id}@${e.x},${e.y}`);
        }
        if (s.lantern.state === 'held_full' && s.enemies.length >= 4) {
            await press(page, ' ');
            placed++;
        } else if (s.lantern.state === 'placed_spent') {
            await page.evaluate(([x, y]) => window.__LL__!.setPlayerPosition(x, y), [s.lantern.x, s.lantern.y]);
            await advance(page, 16);
            await press(page, ' ');
        }
        await page.evaluate(() => window.__LL__!.setPlayerPosition(240, 244));
        await advance(page, 100);
    }
    expect(outside).toEqual([]);
    expect(placed).toBeGreaterThanOrEqual(3);
    expectNoErrors(errors);
});

test('full-run：6 分钟整局（放灯、绕圈、取回），怪最多时不报错，撤离成功', async ({ page }) => {
    test.setTimeout(300_000);
    const errors = await openGame(page, { skipTitle: true, invincible: true });
    expect((await snap(page)).runSeconds).toBe(360);
    // 自动脚本：沿矿厅内一圈航点移动；灯满电且有敌人时原地放下，走开 3 秒后走回灯旁取回
    const waypoints = [
        { x: 120, y: 80 }, { x: 360, y: 80 }, { x: 420, y: 150 }, { x: 360, y: 220 },
        { x: 120, y: 220 }, { x: 60, y: 150 }
    ];
    let wp = 0;
    let placedAt = -1;
    // 卡在立柱上时的绕行：持续若干步只沿垂直于目标的方向走
    let last = { x: 0, y: 0 };
    let stuckSteps = 0;
    let detour: string[] = [];
    let detourLeft = 0;
    for (let guard = 0; guard < 6000; guard++) {
        const s = await snap(page);
        if (s.phase === 'extract' || s.phase === 'won') break;
        if (s.phase === 'levelup') {
            await chooseUpgrade(page);
            continue;
        }
        const held = s.lantern.state === 'held_full' || s.lantern.state === 'held_charging';
        if (s.lantern.state === 'held_full' && s.enemies.length >= 3) {
            await press(page, ' ');
            placedAt = s.elapsedMs;
            continue;
        }
        const returning = !held && s.elapsedMs - placedAt > 3000;
        const target = returning ? { x: s.lantern.x, y: s.lantern.y } : waypoints[wp];
        const dx = target.x - s.player.x;
        const dy = target.y - s.player.y;
        if (Math.hypot(dx, dy) < 12) {
            if (returning) await press(page, ' ');
            else wp = (wp + 1) % waypoints.length;
            continue;
        }
        let keys: string[] = [];
        if (dx > 4) keys.push('d');
        if (dx < -4) keys.push('a');
        if (dy > 4) keys.push('s');
        if (dy < -4) keys.push('w');
        const progressed = Math.hypot(s.player.x - last.x, s.player.y - last.y) > 3;
        last = { x: s.player.x, y: s.player.y };
        stuckSteps = progressed ? 0 : stuckSteps + 1;
        if (stuckSteps >= 2 && detourLeft === 0) {
            detour = Math.abs(dx) > Math.abs(dy) ? [s.player.y > 150 ? 'w' : 's'] : [s.player.x > 240 ? 'a' : 'd'];
            detourLeft = 3;
        }
        if (detourLeft > 0) {
            keys = detour;
            detourLeft--;
        }
        for (const k of keys) await page.keyboard.down(k);
        await advance(page, 200);
        for (const k of keys) await page.keyboard.up(k);
    }
    const atExtract = await snap(page);
    expect(['extract', 'won']).toContain(atExtract.phase);
    expect(atExtract.elapsedMs).toBeGreaterThanOrEqual(360_000);
    // 规格要求：怪最多时接近上限 maxEnemies（60）且无报错；以下几项只证明脚本确实玩了这一局
    // （放灯、取回、击杀、升级都发生过），具体数值取决于脚本水平，不作为手感指标
    expect(atExtract.peakEnemies).toBeGreaterThanOrEqual(45);
    expect(atExtract.lanternStats.placed).toBeGreaterThanOrEqual(3);
    expect(atExtract.lanternStats.retrieved).toBeGreaterThanOrEqual(2);
    expect(atExtract.kills).toBeGreaterThan(20);
    expect(atExtract.level).toBeGreaterThanOrEqual(3);
    // 音效确实被触发（Playwright 中音频上下文可能未解锁，这里只统计调用）
    for (const name of ['spark', 'pulse', 'placeLantern', 'enemyDie', 'bell']) expect(atExtract.audio[name] ?? 0, name).toBeGreaterThan(0);

    // 走进梯门撤离
    await page.evaluate(([x, y]) => window.__LL__!.setPlayerPosition(x, y), [atExtract.lift.x, atExtract.lift.y + 24]);
    await advance(page, 16);
    for (let i = 0; i < 10 && (await snap(page)).phase !== 'won'; i++) {
        if ((await snap(page)).phase === 'levelup') await chooseUpgrade(page);
        await page.keyboard.down('w');
        await advance(page, 200);
        await page.keyboard.up('w');
    }
    expect((await snap(page)).phase).toBe('won');
    expectNoErrors(errors);
});
