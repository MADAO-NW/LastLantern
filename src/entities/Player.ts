import Phaser from 'phaser';
import type { Vec } from '../core/geometry';

// 矿工：移动、受伤闪烁、无敌期
export class Player extends Phaser.Physics.Arcade.Sprite {
    declare body: Phaser.Physics.Arcade.Body;
    // 无敌期结束的局内时间（ms）
    invulnerableUntil = 0;

    constructor(scene: Phaser.Scene, x: number, y: number, texture: string) {
        super(scene, x, y, texture);
        this.setName('player');
        scene.add.existing(this);
        scene.physics.add.existing(this);
        this.body.setSize(10, 10);
        this.setCollideWorldBounds(true);
        this.setDepth(10);
    }

    move(dir: Vec, speed: number): void {
        this.setVelocity(dir.x * speed, dir.y * speed);
        if (dir.x !== 0) this.setFlipX(dir.x < 0);
    }

    isInvulnerable(now: number): boolean {
        return now < this.invulnerableUntil;
    }

    /**
     * 受击后进入无敌期，期间闪烁。
     */
    startInvulnerable(now: number, durationMs: number): void {
        this.invulnerableUntil = now + durationMs;
    }

    updateBlink(now: number): void {
        this.setAlpha(this.isInvulnerable(now) && Math.floor(now / 80) % 2 === 0 ? 0.35 : 1);
    }
}
