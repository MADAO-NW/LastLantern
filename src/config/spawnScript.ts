// 固定刷怪时间表：每段在 [fromSec, toSec) 内每 intervalMs 刷 batch 只，场上同类不超过 maxAlive。
// 两套时间表：短局（M4 灰盒 90 秒验证用，测试可通过 runSeconds 缩短）与正式 6 分钟局。
export type EnemyKind = 'crawler' | 'charger';

export interface SpawnSegment {
    fromSec: number;
    toSec: number;
    kind: EnemyKind;
    intervalMs: number;
    batch: number;
    maxAlive: number;
    // same：集中在离玩家较远的同一侧；random：四边随机
    side: 'same' | 'random';
}

// 正式 6 分钟局的时间表（按局时长等比例缩放到实际 runSeconds）
export const SPAWN_SCRIPT: readonly SpawnSegment[] = [
    // 教学第一波：开局 2 秒起，4 只慢怪从同一侧进入
    { fromSec: 2, toSec: 3, kind: 'crawler', intervalMs: 1000, batch: 4, maxAlive: 4, side: 'same' },
    { fromSec: 12, toSec: 60, kind: 'crawler', intervalMs: 2500, batch: 2, maxAlive: 10, side: 'random' },
    { fromSec: 60, toSec: 150, kind: 'crawler', intervalMs: 1800, batch: 3, maxAlive: 22, side: 'random' },
    { fromSec: 60, toSec: 150, kind: 'charger', intervalMs: 12000, batch: 1, maxAlive: 2, side: 'random' },
    { fromSec: 150, toSec: 270, kind: 'crawler', intervalMs: 1400, batch: 4, maxAlive: 36, side: 'random' },
    { fromSec: 150, toSec: 270, kind: 'charger', intervalMs: 9000, batch: 1, maxAlive: 4, side: 'random' },
    { fromSec: 270, toSec: 360, kind: 'crawler', intervalMs: 1000, batch: 5, maxAlive: 50, side: 'random' },
    { fromSec: 270, toSec: 360, kind: 'charger', intervalMs: 7000, batch: 2, maxAlive: 6, side: 'random' },
    // 撤离阶段：升降梯亮起后怪物继续涌入
    { fromSec: 360, toSec: 99999, kind: 'crawler', intervalMs: 1200, batch: 4, maxAlive: 50, side: 'random' },
    { fromSec: 360, toSec: 99999, kind: 'charger', intervalMs: 8000, batch: 1, maxAlive: 6, side: 'random' }
];

// 时间表编写时的参考局时长（秒）
export const SCRIPT_RUN_SECONDS = 360;
