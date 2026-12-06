import { expect, test } from '@playwright/test';
import { advance, expectNoErrors, openGame, press, snapshot } from './helpers';

test('boot：标题出现、字体加载、WebGL 渲染', async ({ page }) => {
    const errors = await openGame(page, { locale: 'en' });
    expect(await page.evaluate(() => window.__LL__!.renderer())).toBe('WEBGL');
    expect(await page.evaluate(() => window.__LL__!.fontReady())).toBe(true);
    expect(await page.evaluate(() => window.__LL__!.scene())).toContain('TitleScene');
    expect((await snapshot(page)).phase).toBe('title');
    await expect(page).toHaveTitle('Last Lantern');
    // 画布按整数倍放大：1440×810 视口下逻辑分辨率 480×270 应放大 3 倍
    const size = await page.evaluate(() => {
        const c = document.querySelector('canvas')!;
        return { w: c.getBoundingClientRect().width, h: c.getBoundingClientRect().height };
    });
    expect(size).toEqual({ w: 1440, h: 810 });
    await press(page, 'Enter');
    await advance(page, 200);
    expect((await snapshot(page)).phase).toBe('running');
    expectNoErrors(errors);
});

test('i18n：标题页语言切换立即生效并持久化', async ({ page }) => {
    const errors = await openGame(page, { locale: 'en' });
    await expect(page).toHaveTitle('Last Lantern');
    await press(page, 'l');
    expect((await snapshot(page)).locale).toBe('zh-CN');
    await expect(page).toHaveTitle('矿灯未熄');
    const stored = await page.evaluate(() => localStorage.getItem('lastLantern.settings.v1'));
    expect(JSON.parse(stored!)).toMatchObject({ locale: 'zh-CN' });
    // 刷新后（不带 locale 参数）沿用已保存的语言
    await page.goto('/?seed=e2e');
    for (let i = 0; i < 100 && !(await page.evaluate(() => window.__LL__?.ready === true)); i++) await page.clock.runFor(100);
    await advance(page, 100);
    expect((await snapshot(page)).locale).toBe('zh-CN');
    await expect(page).toHaveTitle('矿灯未熄');
    expectNoErrors(errors);
});
