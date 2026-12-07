import { expect, test, type Frame, type Page } from '@playwright/test';

// 模拟 itch.io 的嵌入方式：外层页面（scripts/stage-prod.mjs 生成的 itch-parent.html，经 localhost 打开）与
// 游戏 iframe（127.0.0.1）跨站；外层页面必须由真实预览服务器提供，Playwright route 伪造的页面会被 Chromium
// 当作公网页面，按本地网络访问限制拦截 iframe。iframe 960×540（逻辑分辨率的 2 倍），外层页面本身可滚动。
// 本文件用真实时间运行（不装虚拟时钟），只验证嵌入相关行为
const PARENT_URL = 'http://localhost:4174/itch-parent.html?seed=embed&locale=en&invincible=1';

/**
 * 打开模拟的 itch 页面并等待 iframe 内的游戏启动完成，返回游戏所在 frame。
 */
async function openEmbedded(page: Page): Promise<{ frame: Frame; errors: string[] }> {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => {
        if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
    });
    await page.goto(PARENT_URL);
    const frame = (await (await page.waitForSelector('#game')).contentFrame())!;
    await expect.poll(() => frame.evaluate(() => window.__LL__?.ready === true).catch(() => false), { timeout: 30_000 }).toBe(true);
    return { frame, errors };
}

function phase(frame: Frame): Promise<string> {
    return frame.evaluate(() => String(window.__LL__!.snapshot().phase));
}

test('itch 嵌入：960×540 时画面按 2 倍整数缩放铺满', async ({ page }) => {
    const { frame, errors } = await openEmbedded(page);
    const rect = await frame.evaluate(() => {
        const r = document.querySelector('canvas')!.getBoundingClientRect();
        return { w: r.width, h: r.height, x: r.left, y: r.top };
    });
    expect(rect).toEqual({ w: 960, h: 540, x: 0, y: 0 });
    expect(errors).toEqual([]);
});

test('itch 嵌入：标题页方向键与空格不滚动父页面，键盘可直接开始', async ({ page }) => {
    const { frame, errors } = await openEmbedded(page);
    await page.locator('#game').focus();
    for (const key of ['ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowDown']) await page.keyboard.press(key);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await page.keyboard.press('Space');
    await expect.poll(() => phase(frame)).toBe('running');
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    expect(errors).toEqual([]);
});

test('itch 嵌入：点击画面开始后可用键盘移动，点到 iframe 外自动暂停', async ({ page }) => {
    const { frame, errors } = await openEmbedded(page);
    await page.frameLocator('#game').locator('canvas').click();
    await expect.poll(() => phase(frame)).toBe('running');
    const startX = await frame.evaluate(() => (window.__LL__!.snapshot().player as { x: number }).x);
    await page.keyboard.down('ArrowRight');
    await expect.poll(() => frame.evaluate(() => (window.__LL__!.snapshot().player as { x: number }).x)).toBeGreaterThan(startX + 10);
    await page.keyboard.up('ArrowRight');
    await page.keyboard.press('ArrowDown');
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    // 点击 iframe 外的父页面：iframe 失焦，游戏应自动暂停
    await page.mouse.click(1200, 60);
    await expect.poll(() => phase(frame)).toBe('paused');
    expect(errors).toEqual([]);
});
