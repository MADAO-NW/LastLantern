import type { MessageKey } from '../i18n';

export type UpgradeId = 'pierce' | 'fireRate' | 'lightRadius' | 'knockback' | 'recharge' | 'magnet';

export interface UpgradeDef {
    id: UpgradeId;
    max: number;
    name: MessageKey;
    desc: MessageKey;
}

// 六项单局升级：每层效果见 core/upgradeDraft.ts 的 applyUpgrades
export const UPGRADES: readonly UpgradeDef[] = [
    { id: 'pierce', max: 3, name: 'upgrade.pierce.name', desc: 'upgrade.pierce.desc' },
    { id: 'fireRate', max: 5, name: 'upgrade.fireRate.name', desc: 'upgrade.fireRate.desc' },
    { id: 'lightRadius', max: 4, name: 'upgrade.lightRadius.name', desc: 'upgrade.lightRadius.desc' },
    { id: 'knockback', max: 4, name: 'upgrade.knockback.name', desc: 'upgrade.knockback.desc' },
    { id: 'recharge', max: 4, name: 'upgrade.recharge.name', desc: 'upgrade.recharge.desc' },
    { id: 'magnet', max: 3, name: 'upgrade.magnet.name', desc: 'upgrade.magnet.desc' }
];

// 每层效果系数
export const UPGRADE_EFFECTS = {
    fireRateFactor: 0.85,
    lightRadiusBonus: 0.12,
    knockbackBonus: 0.25,
    knockbackDamage: 1,
    rechargeFactor: 0.8,
    magnetBonus: 0.3
} as const;
