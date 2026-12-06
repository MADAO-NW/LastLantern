import { SCRIPT_RUN_SECONDS, type EnemyKind, type SpawnSegment } from '../config/spawnScript';

export interface SpawnOrder {
    kind: EnemyKind;
    count: number;
    side: 'same' | 'random';
}

export interface PlannerState {
    // 每段距下一次刷新的剩余毫秒；-1 表示该段尚未开始
    timers: number[];
}

export interface PlannerOptions {
    runSeconds: number;
    maxEnemies: number;
    // 是否启用冲锋怪（M4 短局不启用）
    chargers: boolean;
}

export function createPlanner(script: readonly SpawnSegment[]): PlannerState {
    return { timers: script.map(() => -1) };
}

/**
 * 把时间表的秒数按实际局时长缩放：教学第一波（开局 10 秒内）保持原始秒数，其余等比例缩放，
 * 使缩短的测试局与正式局拥有相同的节奏结构。
 */
export function scaleSec(sec: number, runSeconds: number): number {
    if (sec <= 10) return sec;
    if (sec >= SCRIPT_RUN_SECONDS) return runSeconds + (sec - SCRIPT_RUN_SECONDS);
    return 10 + ((sec - 10) * (runSeconds - 10)) / (SCRIPT_RUN_SECONDS - 10);
}

/**
 * 推进一帧，返回本帧需要刷出的敌人。alive 为当前场上各类敌人数量；达到同类上限或总上限时跳过本次刷新（不排队）。
 */
export function stepPlanner(
    state: PlannerState,
    script: readonly SpawnSegment[],
    elapsedMs: number,
    dtMs: number,
    alive: Record<EnemyKind, number>,
    options: PlannerOptions
): { state: PlannerState; orders: SpawnOrder[] } {
    const timers = [...state.timers];
    const orders: SpawnOrder[] = [];
    let total = alive.crawler + alive.charger;
    const counts = { ...alive };
    script.forEach((seg, i) => {
        if (seg.kind === 'charger' && !options.chargers) return;
        const from = scaleSec(seg.fromSec, options.runSeconds) * 1000;
        const to = scaleSec(seg.toSec, options.runSeconds) * 1000;
        if (elapsedMs < from || elapsedMs >= to) return;
        // 段落刚开始：立即刷第一批
        if (timers[i] < 0) timers[i] = 0;
        else timers[i] -= dtMs;
        if (timers[i] > 0) return;
        timers[i] = seg.intervalMs;
        const room = Math.min(seg.maxAlive - counts[seg.kind], options.maxEnemies - total);
        const count = Math.min(seg.batch, Math.max(0, room));
        if (count <= 0) return;
        orders.push({ kind: seg.kind, count, side: seg.side });
        counts[seg.kind] += count;
        total += count;
    });
    return { state: { timers }, orders };
}
