// 全部手感数值：唯一数据源。调参时每次只改一个值，用同一段追逐对比前后差异。
// 单位：像素 px、毫秒 ms、像素/秒 px/s。
export const TUNING = {
    // 局
    runSeconds: 360,
    maxEnemies: 60,
    spawnMinDistance: 120,

    // 玩家
    playerSpeed: 90,
    maxHp: 10,
    invulnerableMs: 800,

    // 射击
    fireIntervalMs: 700,
    fireRange: 150,
    sparkSpeed: 220,
    sparkDamage: 1,
    sparkLifetimeMs: 1200,
    maxSparks: 80,

    // 矿灯
    pulseCount: 3,
    pulseIntervalMs: 1000,
    pulseRadius: 64,
    pulseDamage: 2,
    pulseKnockback: 260,
    pickupRadius: 20,
    rechargeMs: 5000,

    // 慢怪
    crawlerSpeed: 38,
    crawlerHp: 3,

    // 冲锋怪
    chargerSpeed: 30,
    chargerHp: 8,
    chargeTriggerDistance: 110,
    chargeWindupMs: 900,
    chargeSpeed: 260,
    chargeDistance: 150,
    chargeRecoverMs: 600,
    chargeCooldownMs: 2500,

    // 经验
    magnetRadius: 36,
    xpBase: 5,
    xpGrowth: 3,
    maxShards: 120
} as const;

export type Tuning = { -readonly [K in keyof typeof TUNING]: number };
