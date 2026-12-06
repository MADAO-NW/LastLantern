import { expect, type Page } from '@playwright/test';

export interface OpenOptions {
    seed?: string;
    runSeconds?: number;
    invincible?: boolean;
    locale?: 'en' | 'zh-CN';
    skipTitle?: boolean;
}

/**
 * 打开测试构建并等待启动完成。安装虚拟时钟，之后用 advance() 推进游戏时间。
 */
export async function openGame(page: Page, options: OpenOptions = {}): Promise<string[]> {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => {
        if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
    });
    const params = new URLSearchParams();
    params.set('seed', options.seed ?? 'e2e');
    if (options.runSeconds) params.set('runSeconds', String(options.runSeconds));
    if (options.invincible) params.set('invincible', '1');
    if (options.locale) params.set('locale', options.locale);
    if (options.skipTitle) params.set('skipTitle', '1');
    // 安装并立即暂停虚拟时钟：之后只有 runFor() 推进时间，不受真实时间与并行负载影响
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1000);
    await page.goto(`/?${params.toString()}`);
    // WebKit 下 Phaser 启动依赖计时器，先小步推进再等待就绪
    for (let i = 0; i < 100; i++) {
        const ready = await page.evaluate(() => window.__LL__?.ready === true);
        if (ready) break;
        await page.clock.runFor(100);
    }
    await expect.poll(() => page.evaluate(() => window.__LL__?.ready === true)).toBe(true);
    await advance(page, 100);
    return errors;
}

/**
 * 推进虚拟时间（毫秒），期间按 rAF 节奏逐帧运行游戏循环。
 */
export async function advance(page: Page, ms: number): Promise<void> {
    await page.clock.runFor(ms);
}

export async function snapshot<T = Record<string, unknown>>(page: Page): Promise<T> {
    return page.evaluate(() => window.__LL__!.snapshot()) as Promise<T>;
}

/**
 * 按住若干键一段游戏时间后松开。
 */
export async function hold(page: Page, keys: string[], ms: number): Promise<void> {
    for (const k of keys) await page.keyboard.down(k);
    await advance(page, ms);
    for (const k of keys) await page.keyboard.up(k);
    await advance(page, 32);
}

export async function press(page: Page, key: string): Promise<void> {
    await page.keyboard.down(key);
    await advance(page, 50);
    await page.keyboard.up(key);
    await advance(page, 50);
}

export function expectNoErrors(errors: string[]): void {
    expect(errors, errors.join('\n')).toEqual([]);
}

/**
 * 在升级界面选择一项：先越过 150ms 防误触窗口再按数字键。
 */
export async function chooseUpgrade(page: Page, key: '1' | '2' | '3' = '1'): Promise<void> {
    await advance(page, 200);
    await press(page, key);
}

interface LiveSnap {
    phase: string;
    elapsedMs: number;
    enemies: { x: number; y: number }[];
}

/**
 * 推进游戏时间直到进入指定阶段或局内时间超过 untilElapsedMs；升级时自动选第一项。
 */
export async function runUntil<T extends LiveSnap>(page: Page, phases: string[], untilElapsedMs: number, stepMs = 1000): Promise<T> {
    for (let guard = 0; guard < 2000; guard++) {
        const s = await snapshot<T>(page);
        if (phases.includes(s.phase) || s.elapsedMs >= untilElapsedMs) return s;
        if (s.phase === 'levelup') {
            await chooseUpgrade(page);
            continue;
        }
        await advance(page, Math.min(stepMs, Math.max(16, untilElapsedMs - s.elapsedMs)));
    }
    return snapshot<T>(page);
}

/**
 * 让矿工贴着敌人直到生命归零（只用钩子摆放位置，伤害走真实碰撞）；升级时自动选第一项。
 */
export async function dieByContact<T extends LiveSnap & { hp?: number }>(page: Page, finalStepMs = 400): Promise<T> {
    for (let guard = 0; guard < 2000; guard++) {
        const s = await snapshot<T>(page);
        if (s.phase === 'lost') return s;
        // 只剩最后 1 点生命时改用 finalStepMs 小步推进，使死亡后能立即停下
        const stepMs = (s.hp ?? 99) <= 1 ? finalStepMs : 400;
        if (s.phase === 'levelup') {
            await chooseUpgrade(page);
            continue;
        }
        const e = s.enemies[0];
        if (e) await page.evaluate(([x, y]) => window.__LL__!.setPlayerPosition(x, y), [e.x, e.y]);
        await advance(page, stepMs);
    }
    return snapshot<T>(page);
}

/**
 * 按 Esc 打开暂停菜单，并越过菜单的 120ms 防误触窗口。
 */
export async function openPauseMenu(page: Page): Promise<void> {
    await press(page, 'Escape');
    await advance(page, 200);
}
