import Phaser from 'phaser';
import { directionTo, type Vec } from '../core/geometry';
import { Enemy } from './Enemy';

// 慢怪：直线追玩家，受分离力影响避免与同伴完全重叠
export class Crawler extends Enemy {
    readonly kind = 'crawler' as const;
    readonly shardDrop = 1;

    constructor(scene: Phaser.Scene, x: number, y: number, hp: number, private readonly speed: () => number) {
        super(scene, x, y, 'atlas', 'tiny_zombie_run_anim_f0', hp, { w: 10, h: 10, ox: 3, oy: 5 });
        this.play('crawler-run');
    }

    think(target: Vec, now: number, _dtMs: number, separation: Vec): void {
        this.updateFlash(now);
        if (now < this.knockUntil) return;
        const dir = directionTo(this, target);
        const speed = this.speed();
        this.setVelocity(dir.x * speed + separation.x * speed * 0.6, dir.y * speed + separation.y * speed * 0.6);
        this.faceTowards(dir.x);
    }

    aiState(): string {
        return 'chase';
    }
}
