import Phaser from 'phaser';
import type { Vec } from '../core/geometry';

// 矿工：移动、跑步/待机动画、受伤闪烁与无敌期
export class Player extends Phaser.Physics.Arcade.Sprite {
    declare body: Phaser.Physics.Arcade.Body;
    // 无敌期结束的局内时间（ms）
    invulnerableUntil = 0;
    private hitUntil = 0;

    constructor(scene: Phaser.Scene, x: number, y: number) {
        super(scene, x, y, 'atlas', 'dwarf_m_idle_anim_f0');
        this.setName('player');
        scene.add.existing(this);
        scene.physics.add.existing(this);
        // 16×28 的矿工精灵：碰撞体只取脚下 10×10，便于贴墙行走
        this.body.setSize(10, 10).setOffset(3, 17);
        this.setCollideWorldBounds(true);
        this.setDepth(10);
        this.play('player-idle');
    }

    move(dir: Vec, speed: number, now: number): void {
        this.setVelocity(dir.x * speed, dir.y * speed);
        if (dir.x !== 0) this.setFlipX(dir.x < 0);
        if (now < this.hitUntil) {
            this.anims.stop();
            this.setFrame('dwarf_m_hit_anim_f0');
            return;
        }
        const moving = dir.x !== 0 || dir.y !== 0;
        const key = moving ? 'player-run' : 'player-idle';
        if (this.anims.currentAnim?.key !== key || !this.anims.isPlaying) this.play(key, true);
    }

    isInvulnerable(now: number): boolean {
        return now < this.invulnerableUntil;
    }

    /**
     * 受击后进入无敌期：短暂显示受击帧，之后闪烁直到无敌结束。
     */
    startInvulnerable(now: number, durationMs: number): void {
        this.invulnerableUntil = now + durationMs;
        this.hitUntil = now + 180;
    }

    updateBlink(now: number): void {
        this.setAlpha(this.isInvulnerable(now) && Math.floor(now / 80) % 2 === 0 ? 0.35 : 1);
    }
}
