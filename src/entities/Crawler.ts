import Phaser from 'phaser';
import { directionTo, type Vec } from '../core/geometry';

// 敌人自增编号来源（每局 RunScene 创建时重置）
let nextId = 1;

export function resetEnemyIds(): void {
    nextId = 1;
}

// 慢怪：直线追玩家，受击白闪并后退
export class Crawler extends Phaser.Physics.Arcade.Sprite {
    declare body: Phaser.Physics.Arcade.Body;
    readonly kind = 'crawler';
    readonly enemyId: number;
    hp: number;
    // 击退持续到的局内时间（期间不施加追击速度）
    knockUntil = 0;
    // 受击白闪结束时间
    flashUntil = 0;

    constructor(scene: Phaser.Scene, x: number, y: number, texture: string, hp: number) {
        super(scene, x, y, texture);
        this.enemyId = nextId++;
        this.hp = hp;
        scene.add.existing(this);
        scene.physics.add.existing(this);
        this.body.setSize(10, 10);
        this.setCollideWorldBounds(true);
        this.setDepth(5);
    }

    chase(target: Vec, now: number, speed: number): void {
        if (now >= this.flashUntil) this.clearTint();
        if (now < this.knockUntil) return;
        const dir = directionTo(this, target);
        this.setVelocity(dir.x * speed, dir.y * speed);
        if (dir.x !== 0) this.setFlipX(dir.x < 0);
    }

    /**
     * 受到伤害：白闪，并沿背离来源方向施加击退速度。返回是否死亡。
     */
    hit(damage: number, from: Vec, knockback: number, now: number): boolean {
        this.hp -= damage;
        this.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
        this.flashUntil = now + 80;
        if (knockback > 0) {
            const away = directionTo(from, this);
            this.setVelocity(away.x * knockback, away.y * knockback);
            this.knockUntil = now + 160;
        }
        return this.hp <= 0;
    }

    aiState(): string {
        return 'chase';
    }
}
