import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, TILE } from '../config/display';
import { ARENA, COLUMNS, type Rect } from '../core/geometry';
import type { Rng } from '../core/rng';

// 升降梯门的中心 x 与门洞
export const LIFT_X = GAME_WIDTH / 2;

export interface ArenaObjects {
    walls: Phaser.Physics.Arcade.StaticGroup;
    liftZone: Phaser.GameObjects.Zone;
    liftLeaf: Phaser.GameObjects.Image;
    liftGlow: Phaser.GameObjects.Graphics;
}

/**
 * 用 0x72 图集按网格铺出一屏矿厅：随机地砖、上墙（墙顶+墙面）、两侧与下方边缘、四根立柱、上墙中央升降梯门。
 * 碰撞体：四周由世界边界负责，立柱为静态 body（只取柱脚 16×16）。
 */
export function buildArena(scene: Phaser.Scene, rng: Rng): ArenaObjects {
    const cols = GAME_WIDTH / TILE;
    const rows = Math.ceil(GAME_HEIGHT / TILE);
    scene.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x0b090e).setOrigin(0).setDepth(-20);

    // 地面：可行走区域内铺 floor_1…8（以干净地砖为主，偶尔裂纹）
    for (let y = ARENA.y; y < ARENA.y + ARENA.h; y += TILE) {
        for (let x = ARENA.x; x < ARENA.x + ARENA.w; x += TILE) {
            const roll = rng.next();
            const frame = roll < 0.88 ? 'floor_1' : `floor_${rng.int(2, 8)}`;
            scene.add.image(x, y, 'atlas', frame).setOrigin(0).setDepth(-10);
        }
    }

    // 上墙：第 0 行为墙顶，第 1 行为墙面
    for (let c = 0; c < cols; c++) {
        const x = c * TILE;
        scene.add.image(x, 0, 'atlas', 'wall_top_mid').setOrigin(0).setDepth(-5);
        const face = c === 0 ? 'wall_left' : c === cols - 1 ? 'wall_right' : 'wall_mid';
        scene.add.image(x, TILE, 'atlas', face).setOrigin(0).setDepth(-5);
    }
    // 墙面上的旗帜点缀
    for (const c of [6, cols - 7]) scene.add.image(c * TILE, TILE, 'atlas', 'wall_banner_red').setOrigin(0).setDepth(-4);

    // 两侧墙：竖向边缘
    for (let r = 2; r < rows - 1; r++) {
        scene.add.image(0, r * TILE, 'atlas', 'wall_edge_mid_left').setOrigin(0).setDepth(-5);
        scene.add.image(GAME_WIDTH - TILE, r * TILE, 'atlas', 'wall_edge_mid_right').setOrigin(0).setDepth(-5);
    }
    // 下墙：横向边缘与两个底角
    const bottomY = ARENA.y + ARENA.h;
    for (let c = 1; c < cols - 1; c++) scene.add.image(c * TILE, bottomY, 'atlas', 'wall_top_mid').setOrigin(0).setDepth(20);
    scene.add.image(0, bottomY, 'atlas', 'wall_edge_bottom_left').setOrigin(0).setDepth(20);
    scene.add.image(GAME_WIDTH - TILE, bottomY, 'atlas', 'wall_edge_bottom_right').setOrigin(0).setDepth(20);

    // 立柱：16×48 精灵，柱脚对齐碰撞格
    const walls = scene.physics.add.staticGroup();
    for (const c of COLUMNS) {
        scene.add.image(c.x, c.y + c.h, 'atlas', 'column').setOrigin(0, 1).setDepth(c.y + c.h);
        const body = scene.add.zone(c.x + c.w / 2, c.y + c.h / 2, c.w, c.h);
        walls.add(body);
    }

    // 升降梯门：门框 + 门扇（撤离时换成打开的门扇并发光）
    const gateLeft = LIFT_X - TILE;
    scene.add.image(gateLeft - TILE, 0, 'atlas', 'doors_frame_left').setOrigin(0).setDepth(-3);
    scene.add.image(gateLeft + TILE * 2, 0, 'atlas', 'doors_frame_right').setOrigin(0).setDepth(-3);
    scene.add.image(gateLeft, 0, 'atlas', 'doors_frame_top').setOrigin(0).setDepth(-3);
    const liftLeaf = scene.add.image(gateLeft, 0, 'atlas', 'doors_leaf_closed').setOrigin(0).setDepth(-2);
    const liftGlow = scene.add.graphics().setDepth(-1).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    liftGlow.fillStyle(0xffd27a, 0.35).fillCircle(LIFT_X, ARENA.y + 2, 34);
    liftGlow.fillStyle(0xffe9a8, 0.35).fillRect(gateLeft + 4, 6, TILE * 2 - 8, ARENA.y - 6);
    const liftZone = scene.add.zone(LIFT_X, ARENA.y + 8, 24, 16);
    scene.physics.add.existing(liftZone, true);

    return { walls, liftZone, liftLeaf, liftGlow };
}

export function columnRects(): readonly Rect[] {
    return COLUMNS;
}
