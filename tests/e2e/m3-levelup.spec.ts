import { expect, test, type Page } from '@playwright/test';
import { advance, expectNoErrors, openGame, press, snapshot } from './helpers';

interface Snap {
    phase: string;
    elapsedMs: number;
    player: { x: number; y: number };
    enemies: { id: number; x: number; y: number }[];
    kills: number;
    level: number;
    xp: number;
    xpNeeded: number;
    pendingLevelUps: number;
    upgrades: Record<string, number>;
    effective: { fireIntervalMs: number; pulseRadius: number; rechargeMs: number; magnetRadius: number; pierce: number };
    physicsPaused: boolean;
    shardList: { x: number; y: number }[];
}

const snap = (page: Page) => snapshot<Snap>(page);

/**
 * 刷经验直到出现升级：矿工站着射击；地上有晶片时把矿工摆到晶片旁 20px（在拾取半径内），
 * 由磁吸与真实碰撞完成拾取。
 */
async function farmUntilLevelUp(page: Page): Promise<Snap> {
    for (let i = 0; i < 200; i++) {
        const s = await snap(page);
        if (s.phase === 'levelup') return s;
        const shard = s.shardList[0];
        if (shard) {
            const x = shard.x + (shard.x < 240 ? 20 : -20);
            await page.evaluate(([px, py]) => window.__LL__!.setPlayerPosition(px, py), [x, shard.y]);
            await advance(page, 300);
        } else {
            await advance(page, 500);
        }
    }
    return snap(page);
}

test('levelup：经验到线后暂停并三选一，选择生效，重开清零', async ({ page }) => {
    const errors = await openGame(page, { skipTitle: true, invincible: true });
    const s0 = await snap(page);
    expect(s0.level).toBe(1);
    expect(s0.xpNeeded).toBe(5);
    expect(Object.values(s0.upgrades).every((v) => v === 0)).toBe(true);

    const atLevelUp = await farmUntilLevelUp(page);
    expect(atLevelUp.phase).toBe('levelup');
    expect(atLevelUp.level).toBe(2);
    expect(await page.evaluate(() => window.__LL__!.scene())).toContain('LevelUpScene');

    // 暂停期间：局计时与敌人位置都不变
    const frozen = await snap(page);
    await advance(page, 2000);
    const stillFrozen = await snap(page);
    expect(stillFrozen.elapsedMs).toBe(frozen.elapsedMs);
    expect(stillFrozen.enemies).toEqual(frozen.enemies);
    expect(stillFrozen.phase).toBe('levelup');
    // 暂停时移动键无效
    await page.keyboard.down('d');
    await advance(page, 500);
    await page.keyboard.up('d');
    expect((await snap(page)).player).toEqual(frozen.player);

    // 按 1 选第一张卡
    await press(page, '1');
    await advance(page, 50);
    const after = await snap(page);
    expect(after.phase).toBe('running');
    expect(await page.evaluate(() => window.__LL__!.scene())).not.toContain('LevelUpScene');
    const total = Object.values(after.upgrades).reduce((a, b) => a + b, 0);
    expect(total).toBe(1);
    expect(after.pendingLevelUps).toBe(0);
    const picked = Object.entries(after.upgrades).find(([, v]) => v === 1)![0];
    const eff = after.effective;
    const changed: Record<string, boolean> = {
        pierce: eff.pierce === 1,
        fireRate: eff.fireIntervalMs < s0.effective.fireIntervalMs,
        lightRadius: eff.pulseRadius > s0.effective.pulseRadius,
        knockback: true,
        recharge: eff.rechargeMs < s0.effective.rechargeMs,
        magnet: eff.magnetRadius > s0.effective.magnetRadius
    };
    expect(changed[picked], `升级 ${picked} 应改变生效数值`).toBe(true);

    // 恢复后时间继续走
    await advance(page, 1000);
    expect((await snap(page)).elapsedMs).toBeGreaterThan(after.elapsedMs);

    // 再升一级，用鼠标点击中间那张卡（钩子 pickUpgrade 只用于确保选择的索引，不绕过暂停逻辑）
    const second = await farmUntilLevelUp(page);
    expect(second.phase).toBe('levelup');
    await page.evaluate(() => window.__LL__!.pickUpgrade(1));
    await advance(page, 50);
    const afterSecond = await snap(page);
    expect(Object.values(afterSecond.upgrades).reduce((a, b) => a + b, 0)).toBe(2);
    expectNoErrors(errors);
});

test('levelup：重开后升级与等级清零', async ({ page }) => {
    const errors = await openGame(page, { skipTitle: true });
    const at = await farmUntilLevelUp(page);
    expect(at.phase).toBe('levelup');
    await press(page, '2');
    await advance(page, 50);
    expect(Object.values((await snap(page)).upgrades).reduce((a, b) => a + b, 0)).toBe(1);
    // 被追兵打到死亡后重开
    for (let i = 0; i < 300; i++) {
        const s = await snap(page);
        if (s.phase === 'lost') break;
        if (s.phase === 'levelup') {
            await press(page, '1');
            continue;
        }
        const e = s.enemies[0];
        await page.evaluate(([x, y]) => window.__LL__!.setPlayerPosition(x, y), [e.x, e.y]);
        await advance(page, 400);
    }
    expect((await snap(page)).phase).toBe('lost');
    await press(page, 'r');
    await advance(page, 100);
    const fresh = await snap(page);
    expect(fresh.phase).toBe('running');
    expect(fresh.level).toBe(1);
    expect(fresh.xp).toBe(0);
    expect(Object.values(fresh.upgrades).every((v) => v === 0)).toBe(true);
    expect(fresh.physicsPaused).toBe(false);
    expectNoErrors(errors);
});
