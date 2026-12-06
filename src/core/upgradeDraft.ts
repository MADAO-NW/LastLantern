import type { Tuning } from '../config/tuning';
import { UPGRADE_EFFECTS, UPGRADES, type UpgradeDef, type UpgradeId } from '../config/upgrades';
import type { Rng } from './rng';

export type UpgradeLevels = Record<UpgradeId, number>;

// 实体每帧读取的生效数值：基础数值叠加升级后的结果
export interface EffectiveTuning extends Tuning {
    pierce: number;
}

export function emptyLevels(): UpgradeLevels {
    return { pierce: 0, fireRate: 0, lightRadius: 0, knockback: 0, recharge: 0, magnet: 0 };
}

/**
 * 叠加升级效果：乘法类按层数取幂，加法类按层数线性叠加。
 */
export function applyUpgrades(base: Tuning, levels: UpgradeLevels): EffectiveTuning {
    const e = UPGRADE_EFFECTS;
    return {
        ...base,
        pierce: levels.pierce,
        fireIntervalMs: base.fireIntervalMs * Math.pow(e.fireRateFactor, levels.fireRate),
        pulseRadius: base.pulseRadius * (1 + e.lightRadiusBonus * levels.lightRadius),
        pulseKnockback: base.pulseKnockback * (1 + e.knockbackBonus * levels.knockback),
        pulseDamage: base.pulseDamage + e.knockbackDamage * levels.knockback,
        rechargeMs: base.rechargeMs * Math.pow(e.rechargeFactor, levels.recharge),
        magnetRadius: base.magnetRadius * (1 + e.magnetBonus * levels.magnet)
    };
}

/**
 * 从未满级的升级中按种子随机抽取最多 count 个互不重复的选项。
 */
export function draftUpgrades(rng: Rng, levels: UpgradeLevels, count = 3): UpgradeDef[] {
    const pool = UPGRADES.filter((u) => levels[u.id] < u.max);
    const picked: UpgradeDef[] = [];
    const remaining = [...pool];
    while (picked.length < count && remaining.length > 0) {
        const index = Math.floor(rng.next() * remaining.length);
        picked.push(remaining.splice(index, 1)[0]);
    }
    return picked;
}

export function xpToLevel(level: number, xpBase: number, xpGrowth: number): number {
    return xpBase + xpGrowth * (level - 1);
}

export interface XpState {
    level: number;
    xp: number;
    // 已获得但尚未选择的升级次数
    pendingLevelUps: number;
}

/**
 * 增加经验；跨过阈值时提升等级并累计待选升级次数（一次拾取可能连升多级）。
 */
export function addXp(state: XpState, amount: number, xpBase: number, xpGrowth: number): XpState {
    const s = { ...state, xp: state.xp + amount };
    while (s.xp >= xpToLevel(s.level, xpBase, xpGrowth)) {
        s.xp -= xpToLevel(s.level, xpBase, xpGrowth);
        s.level++;
        s.pendingLevelUps++;
    }
    return s;
}

export function allMaxed(levels: UpgradeLevels): boolean {
    return UPGRADES.every((u) => levels[u.id] >= u.max);
}
