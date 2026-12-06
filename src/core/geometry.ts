import { GAME_HEIGHT, GAME_WIDTH, TILE } from '../config/display';
import type { Rng } from './rng';

export interface Vec {
    x: number;
    y: number;
}

export interface Rect {
    x: number;
    y: number;
    w: number;
    h: number;
}

/**
 * 把方向输入归一化为单位向量：斜向与直线等速；无输入返回零向量。
 */
export function normalizeInput(dx: number, dy: number): Vec {
    const len = Math.hypot(dx, dy);
    if (len === 0) return { x: 0, y: 0 };
    return { x: dx / len, y: dy / len };
}

export function distance(a: Vec, b: Vec): number {
    return Math.hypot(a.x - b.x, a.y - b.y);
}

export function directionTo(from: Vec, to: Vec): Vec {
    return normalizeInput(to.x - from.x, to.y - from.y);
}

// 矿厅可行走区域：外圈一格墙（顶部两格：墙面 + 墙顶），单位 px
export const ARENA: Rect = { x: TILE, y: TILE * 2, w: GAME_WIDTH - TILE * 2, h: GAME_HEIGHT - TILE * 3 };

// 四根立柱的碰撞矩形（与 RunScene 绘制一致）
export const COLUMNS: Rect[] = [
    { x: TILE * 8, y: TILE * 6, w: TILE, h: TILE },
    { x: TILE * 21, y: TILE * 6, w: TILE, h: TILE },
    { x: TILE * 8, y: TILE * 12, w: TILE, h: TILE },
    { x: TILE * 21, y: TILE * 12, w: TILE, h: TILE }
];

export type Side = 'left' | 'right' | 'top' | 'bottom';

function insideRect(p: Vec, r: Rect, margin: number): boolean {
    return p.x >= r.x - margin && p.x <= r.x + r.w + margin && p.y >= r.y - margin && p.y <= r.y + r.h + margin;
}

/**
 * 在可行走区域内侧一圈取刷新点：距离玩家至少 minDistance，避开立柱。
 * side 指定时只在该侧取点；多次尝试仍不满足距离时返回离玩家最远的候选点。
 */
export function pickEdgePoint(rng: Rng, player: Vec, minDistance: number, side?: Side): Vec {
    const inset = 6;
    const left = ARENA.x + inset;
    const right = ARENA.x + ARENA.w - inset;
    const top = ARENA.y + inset;
    const bottom = ARENA.y + ARENA.h - inset;
    let best: Vec = { x: left, y: top };
    let bestDist = -1;
    for (let attempt = 0; attempt < 24; attempt++) {
        const s: Side = side ?? rng.pick<Side>(['left', 'right', 'top', 'bottom']);
        const p: Vec =
            s === 'left' ? { x: left, y: rng.range(top, bottom) }
            : s === 'right' ? { x: right, y: rng.range(top, bottom) }
            : s === 'top' ? { x: rng.range(left, right), y: top }
            : { x: rng.range(left, right), y: bottom };
        if (COLUMNS.some((c) => insideRect(p, c, 10))) continue;
        const d = distance(p, player);
        if (d >= minDistance) return p;
        if (d > bestDist) {
            best = p;
            bestDist = d;
        }
    }
    return best;
}

/**
 * 玩家所在半场对侧，用于第一波“同侧集中”刷怪。
 */
export function farSide(player: Vec): Side {
    return player.x < ARENA.x + ARENA.w / 2 ? 'right' : 'left';
}

export function clampToArena(p: Vec, margin: number): Vec {
    return {
        x: Math.max(ARENA.x + margin, Math.min(ARENA.x + ARENA.w - margin, p.x)),
        y: Math.max(ARENA.y + margin, Math.min(ARENA.y + ARENA.h - margin, p.y))
    };
}
