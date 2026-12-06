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
    await page.clock.install({ time: 0 });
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
 * 推进虚拟时间（毫秒）。按 16ms 一帧的小步推进，保证键盘按住期间每帧都被处理。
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
