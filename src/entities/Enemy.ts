import Phaser from 'phaser';
import { directionTo, type Vec } from '../core/geometry';

// 敌人自增编号来源（每局 RunScene 创建时重置）
let nextId = 1;

export function resetEnemyIds(): void {
    nextId = 1;
}

export type EnemyKind = 'crawler' | 'charger';

// 两类敌人共享：编号、生命、受击白闪与击退、死亡掉落数、彼此分离
export abstract class Enemy extends Phaser.Physics.Arcade.Sprite {
    declare body: Phaser.Physics.Arcade.Body;
    abstract readonly kind: EnemyKind;
    abstract readonly shardDrop: number;
    readonly enemyId: number;
    hp: number;
    // 击退持续到的局内时间（期间不施加自身移动速度）
    protected knockUntil = 0;
    // 受击白闪结束时间
    private flashUntil = 0;

    constructor(scene: Phaser.Scene, x: number, y: number, texture: string, frame: string | undefined, hp: number, bodySize: { w: number; h: number; ox: number; oy: number }) {
        super(scene, x, y, texture, frame);
        this.enemyId = nextId++;
        this.hp = hp;
        scene.add.existing(this);
        scene.physics.add.existing(this);
        this.body.setSize(bodySize.w, bodySize.h).setOffset(bodySize.ox, bodySize.oy);
        this.setCollideWorldBounds(true);
        this.setDepth(5);
    }

    /**
     * 每帧行为；separation 为来自邻近同伴的分离向量（避免完全重叠）。
     */
    abstract think(target: Vec, now: number, dtMs: number, separation: Vec): void;

    abstract aiState(): string;

    /**
     * 受到伤害：白闪，并沿背离来源方向施加击退速度。返回是否死亡。
     */
    hit(damage: number, from: Vec, knockback: number, now: number): boolean {
        this.hp -= damage;
        this.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
        this.flashUntil = now + 80;
        if (knockback > 0 && this.canBeKnocked()) {
            const away = directionTo(from, this);
            this.setVelocity(away.x * knockback, away.y * knockback);
            this.knockUntil = now + 160;
        }
        return this.hp <= 0;
    }

    protected canBeKnocked(): boolean {
        return true;
    }

    protected updateFlash(now: number): void {
        if (now >= this.flashUntil && this.isTinted) this.clearTint();
    }

    protected faceTowards(dx: number): void {
        if (dx !== 0) this.setFlipX(dx < 0);
    }

    /**
     * 每帧调用：在场景的 shutdown 之外移除时需要清理的附属图形。
     */
    cleanup(): void {}
}
