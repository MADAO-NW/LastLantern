import Phaser from 'phaser';
import type { Vec } from '../core/geometry';

// 火星弹：直线飞行，可穿透若干敌人，同一枚火星对同一敌人只结算一次
export class Spark extends Phaser.Physics.Arcade.Image {
    declare body: Phaser.Physics.Arcade.Body;
    // 发射时的局内时间
    bornAt = 0;
    // 剩余可穿透次数（命中时先扣，扣到负数时回收）
    pierceLeft = 0;
    // 已命中的敌人编号
    readonly hitIds = new Set<number>();

    fire(from: Vec, dir: Vec, speed: number, pierce: number, now: number): void {
        this.enableBody(true, from.x, from.y, true, true);
        this.body.setSize(4, 4);
        this.setDepth(8);
        this.setVelocity(dir.x * speed, dir.y * speed);
        this.bornAt = now;
        this.pierceLeft = pierce;
        this.hitIds.clear();
    }

    release(): void {
        this.disableBody(true, true);
    }
}
