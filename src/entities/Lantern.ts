import Phaser from 'phaser';
import { COLORS } from '../config/display';
import { initialLantern, isHeld, stepLantern, type LanternEffect, type LanternState, type LanternTuning } from '../core/lanternState';
import type { Vec } from '../core/geometry';

// 矿灯视图：驱动纯函数状态机，绘制灯体、光圈、脉冲环与剩余脉冲格
export class Lantern {
    state: LanternState = initialLantern();
    readonly sprite: Phaser.GameObjects.Image;
    private readonly glow: Phaser.GameObjects.Graphics;
    private readonly pips: Phaser.GameObjects.Graphics;
    // 当前放置位置（placed 期间有效）
    readonly pos = { x: 0, y: 0 };

    constructor(private readonly scene: Phaser.Scene, texture: string, frame?: string) {
        this.glow = scene.add.graphics().setDepth(2).setBlendMode(Phaser.BlendModes.ADD);
        this.sprite = scene.add.image(0, 0, texture, frame).setDepth(9);
        this.pips = scene.add.graphics().setDepth(12);
    }

    get held(): boolean {
        return isHeld(this.state);
    }

    step(event: Parameters<typeof stepLantern>[1], tuning: LanternTuning, holder: Vec): LanternEffect[] {
        const wasHeld = this.held;
        const result = stepLantern(this.state, event, tuning);
        this.state = result.state;
        if (wasHeld && !this.held) {
            this.pos.x = holder.x;
            this.pos.y = holder.y;
        }
        return result.effects;
    }

    /**
     * 每帧刷新视图：持灯时跟随矿工，放下后停在原地；耗尽后变暗。
     */
    render(holder: Vec, pulseRadius: number, now: number, pulseCount: number): void {
        const held = this.held;
        const x = held ? holder.x + 6 : this.pos.x;
        const y = held ? holder.y - 2 : this.pos.y;
        this.sprite.setPosition(x, y);
        const spent = this.state.mode === 'placed_spent';
        const charging = this.state.mode === 'held_charging';
        this.sprite.setAlpha(spent ? 0.45 : charging ? 0.6 + 0.4 * this.state.charge : 1);

        this.glow.clear();
        const flicker = 1 + Math.sin(now / 120) * 0.04;
        if (!spent) {
            const r = held ? 26 * (0.6 + 0.4 * this.state.charge) : pulseRadius;
            this.glow.fillStyle(COLORS.lanternGlow, held ? 0.10 : 0.12);
            this.glow.fillCircle(x, y, r * flicker);
            this.glow.fillStyle(COLORS.lanternGlow, 0.10);
            this.glow.fillCircle(x, y, r * 0.55 * flicker);
        } else {
            this.glow.fillStyle(COLORS.lanternGlow, 0.05);
            this.glow.fillCircle(x, y, 10);
        }
        if (!held) {
            this.glow.lineStyle(1, COLORS.lantern, spent ? 0.25 : 0.4);
            this.glow.strokeCircle(x, y, pulseRadius);
        }

        // 剩余脉冲格：放下时显示在灯上方
        this.pips.clear();
        if (!held) {
            for (let i = 0; i < pulseCount; i++) {
                const filled = i < this.state.pulsesLeft;
                this.pips.fillStyle(filled ? COLORS.lantern : 0x4a4038, 1);
                this.pips.fillRect(x - (pulseCount * 4) / 2 + i * 4, y - 12, 3, 3);
            }
        }
    }

    /**
     * 从灯的位置向外扩散一圈脉冲环（纯视觉，伤害判定由 RunScene 在发出瞬间结算）。
     */
    showPulse(radius: number): void {
        const ring = this.scene.add.graphics().setDepth(11).setBlendMode(Phaser.BlendModes.ADD);
        const x = this.pos.x;
        const y = this.pos.y;
        const state = { r: 4, a: 0.9 };
        this.scene.tweens.add({
            targets: state,
            r: radius,
            a: 0,
            duration: 320,
            ease: 'Cubic.easeOut',
            onUpdate: () => {
                ring.clear();
                ring.lineStyle(3, COLORS.lantern, state.a);
                ring.strokeCircle(x, y, state.r);
            },
            onComplete: () => ring.destroy()
        });
    }

    flashNoCharge(): void {
        this.scene.tweens.add({ targets: this.sprite, alpha: 0.2, duration: 70, yoyo: true, repeat: 1 });
    }
}
