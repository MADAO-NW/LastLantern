import Phaser from 'phaser';
import { directionTo, distance, type Vec } from '../core/geometry';
import { initialCharger, stepCharger, type ChargerState, type ChargerTuning } from '../core/chargerAi';
import { Enemy } from './Enemy';

// 冲锋怪：追击，靠近后停顿蓄力并在地面画出冲锋轨迹，再沿锁定方向突进
export class Charger extends Enemy {
    readonly kind = 'charger' as const;
    readonly shardDrop = 3;
    private ai: ChargerState = initialCharger();
    private readonly telegraph: Phaser.GameObjects.Graphics;
    private lastPos = { x: 0, y: 0 };

    constructor(scene: Phaser.Scene, x: number, y: number, hp: number, private readonly tuning: () => ChargerTuning & { chargerSpeed: number }) {
        super(scene, x, y, 'atlas', 'masked_orc_run_anim_f0', hp, { w: 12, h: 12, ox: 2, oy: 10 });
        this.play('charger-run');
        this.telegraph = scene.add.graphics().setDepth(3);
        this.lastPos = { x, y };
    }

    think(target: Vec, now: number, dtMs: number, separation: Vec): void {
        this.updateFlash(now);
        const t = this.tuning();
        // 固定步长物理：高刷新率显示器上有些帧物理不步进，此时位移为 0 不代表撞墙，
        // 只在物理真的推进过的帧才把位移交给冲锋状态机
        const stepped = this.scene.physics.world.stepsLastFrame > 0;
        const moved = distance(this, this.lastPos);
        this.lastPos = { x: this.x, y: this.y };
        const prevMode = this.ai.mode;
        this.ai = stepped || this.ai.mode !== 'charge'
            ? stepCharger(this.ai, dtMs, distance(this, target), directionTo(this, target), moved, t)
            : { ...this.ai, timeInMode: this.ai.timeInMode + dtMs };
        const mode = this.ai.mode;

        if (mode !== prevMode) this.onModeChanged(prevMode, mode);
        this.drawTelegraph(t);

        if (mode === 'windup' || mode === 'recover') {
            // 蓄力与硬直时原地不动，但被击退时让击退速度生效（只有冲刺中免疫击退）
            if (now >= this.knockUntil) this.setVelocity(0, 0);
            return;
        }
        if (mode === 'charge') {
            this.setVelocity(this.ai.dir.x * t.chargeSpeed, this.ai.dir.y * t.chargeSpeed);
            this.faceTowards(this.ai.dir.x);
            return;
        }
        if (now < this.knockUntil) return;
        const dir = directionTo(this, target);
        this.setVelocity(dir.x * t.chargerSpeed + separation.x * t.chargerSpeed * 0.6, dir.y * t.chargerSpeed + separation.y * t.chargerSpeed * 0.6);
        this.faceTowards(dir.x);
    }

    private onModeChanged(_from: string, to: string): void {
        if (to === 'windup') {
            this.anims.stop();
            this.setFrame('masked_orc_idle_anim_f0');
            this.faceTowards(this.ai.dir.x);
        } else if (to === 'charge') {
            this.play('charger-run');
            this.anims.timeScale = 2.5;
        } else if (to === 'recover') {
            this.anims.stop();
            this.anims.timeScale = 1;
        } else {
            this.anims.timeScale = 1;
            this.play('charger-run');
        }
    }

    /**
     * 蓄力期间在地面画出半透明红色冲锋轨迹：随蓄力进度由淡到浓，并标出终点。
     */
    private drawTelegraph(t: ChargerTuning): void {
        const g = this.telegraph;
        g.clear();
        if (this.ai.mode !== 'windup') return;
        const progress = Math.min(1, this.ai.timeInMode / t.chargeWindupMs);
        const { x: dx, y: dy } = this.ai.dir;
        const len = t.chargeDistance;
        const half = 6;
        const nx = -dy * half;
        const ny = dx * half;
        const sx = this.x;
        const sy = this.y + 4;
        const ex = sx + dx * len;
        const ey = sy + dy * len;
        g.fillStyle(0xff3b30, 0.12 + 0.28 * progress);
        g.fillPoints([
            new Phaser.Math.Vector2(sx + nx, sy + ny),
            new Phaser.Math.Vector2(ex + nx, ey + ny),
            new Phaser.Math.Vector2(ex - nx, ey - ny),
            new Phaser.Math.Vector2(sx - nx, sy - ny)
        ], true);
        g.lineStyle(1, 0xff6b5a, 0.5 + 0.5 * progress);
        g.strokeCircle(ex, ey, 5);
        // 头顶感叹号：前摇提示
        g.fillStyle(0xffe08a, 1);
        g.fillRect(this.x - 1, this.y - 18, 2, 5);
        g.fillRect(this.x - 1, this.y - 11, 2, 2);
    }

    protected canBeKnocked(): boolean {
        // 冲刺中不会被击退（只受伤害），否则击退波会让冲锋形同虚设
        return this.ai.mode !== 'charge';
    }

    aiState(): string {
        return this.ai.mode;
    }

    telegraphDir(): Vec {
        return { ...this.ai.dir };
    }

    cleanup(): void {
        this.telegraph.destroy();
    }
}
