import Phaser from 'phaser';
import { directionTo, distance, type Vec } from '../core/geometry';

// 经验晶片：进入拾取半径后飞向矿工，接触即拾取
export class XpShard extends Phaser.Physics.Arcade.Sprite {
    declare body: Phaser.Physics.Arcade.Body;
    value = 1;

    drop(x: number, y: number, value: number): void {
        this.enableBody(true, x, y, true, true);
        this.body.setSize(6, 6);
        this.setDepth(4);
        this.value = value;
        this.setVelocity(0, 0);
        if (this.scene.anims.exists('shard-spin') && this.texture.key === 'atlas') this.play('shard-spin');
    }

    /**
     * 每帧：在磁吸半径内时加速飞向目标，否则静止。
     */
    attract(target: Vec, magnetRadius: number): void {
        const d = distance(this, target);
        if (d > magnetRadius) {
            this.setVelocity(0, 0);
            return;
        }
        const dir = directionTo(this, target);
        const speed = 140 + (magnetRadius - d) * 4;
        this.setVelocity(dir.x * speed, dir.y * speed);
    }

    release(): void {
        this.disableBody(true, true);
    }
}
