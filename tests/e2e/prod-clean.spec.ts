import { expect, test } from '@playwright/test';

// 正式构建产物清洁检查：用 file:// 之外的独立静态服务不方便，这里直接在测试构建服务器上
// 对比加载正式构建的 JS。文件级字符串扫描由 scripts/check-dist.mjs（npm run check:dist）完成；
// 这里从运行时角度验证：正式构建加载后不存在测试钩子，URL 测试参数不生效。
test('prod-clean：正式构建运行时没有测试钩子', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', '与浏览器无关，只跑一次');
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/prod/?skipTitle=1&invincible=1&seed=x');
    await page.waitForFunction(() => document.querySelector('canvas') !== null);
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => typeof (window as unknown as Record<string, unknown>).__LL__)).toBe('undefined');
    expect(errors).toEqual([]);
});
