import { expect, test, type Page } from '@playwright/test';
import { advance, chooseUpgrade, openGame, press, snapshot } from './helpers';

// 交付截图：固定种子与固定时间点，中英文各 3 张（持灯走射、放灯引怪、升级选择）。
// 标题带 @screenshots 标签，常规 E2E 通过 grepInvert 排除；生成命令：npm run screenshots
const OUT = 'docs/screenshots';

interface Snap {
    phase: string;
    elapsedMs: number;
    player: { x: number; y: number };
    enemies: { x: number; y: number }[];
    lantern: { state: string };
    sparks: number;
    lanternStats: { pulses: number };
    shardList: { x: number; y: number }[];
}

const snap = (page: Page) => snapshot<Snap>(page);

async function shoot(page: Page, name: string): Promise<void> {
    await page.locator('canvas').screenshot({ path: `${OUT}/${name}.png` });
}

for (const locale of ['en', 'zh-CN'] as const) {
    test(`screenshots ${locale} @screenshots`, async ({ page, browserName }) => {
        test.skip(browserName !== 'chromium', '截图只用 Chromium 生成');
        test.setTimeout(240_000);
        await openGame(page, { seed: 'screens', skipTitle: true, invincible: true, locale });

        // 1. 持灯走射：等第一波进入射程，矿工向下边走边打，截在空中有火星时
        await advance(page, 2200);
        for (let i = 0; i < 200; i++) {
            const s = await snap(page);
            const near = s.enemies.some((e) => Math.hypot(e.x - s.player.x, e.y - s.player.y) < 120);
            if (near && s.sparks >= 1) break;
            await page.keyboard.down('s');
            await advance(page, 50);
            await page.keyboard.up('s');
            if (s.player.y > 220) await page.evaluate(() => window.__LL__!.setPlayerPosition(240, 120));
        }
        await shoot(page, `${locale}-1-walk-and-shoot`);

        // 2. 放灯引怪：怪群贴近时放灯并横向躲开，截在冲击波扩散时
        for (let i = 0; i < 300; i++) {
            const s = await snap(page);
            if (s.phase === 'levelup') {
                await chooseUpgrade(page);
                continue;
            }
            const near = s.enemies.filter((e) => Math.hypot(e.x - s.player.x, e.y - s.player.y) < 50).length;
            if (s.elapsedMs > 25_000 && near >= 4 && s.lantern.state === 'held_full') break;
            await page.evaluate(() => window.__LL__!.setPlayerPosition(240, 170));
            await advance(page, 200);
        }
        await press(page, ' ');
        await page.keyboard.down('d');
        await advance(page, 400);
        await page.keyboard.up('d');
        // 等到第二圈冲击波刚发出
        for (let i = 0; i < 40 && (await snap(page)).lanternStats.pulses < 2; i++) await advance(page, 50);
        await advance(page, 120);
        await shoot(page, `${locale}-2-lantern-trap`);

        // 3. 升级选择：把矿工摆到地上的经验晶片旁加速升级
        for (let i = 0; i < 600; i++) {
            const s = await snap(page);
            if (s.phase === 'levelup') break;
            const shard = s.shardList[0];
            if (shard) await page.evaluate(([x, y]) => window.__LL__!.setPlayerPosition(x, y), [shard.x + 18, shard.y]);
            await advance(page, 250);
        }
        expect((await snap(page)).phase).toBe('levelup');
        await advance(page, 300);
        await shoot(page, `${locale}-3-level-up`);
    });
}
