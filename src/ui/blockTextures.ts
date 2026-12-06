import Phaser from 'phaser';
import { COLORS } from '../config/display';

/**
 * 生成灰盒阶段使用的纯色纹理（真实素材到位前的占位，M5 起只用于程序绘制元素）。
 */
export function createBlockTextures(scene: Phaser.Scene): void {
    const make = (key: string, w: number, h: number, color: number, round = false) => {
        if (scene.textures.exists(key)) return;
        const g = scene.make.graphics({ x: 0, y: 0 }, false);
        g.fillStyle(color, 1);
        if (round) g.fillCircle(w / 2, h / 2, w / 2);
        else g.fillRect(0, 0, w, h);
        g.generateTexture(key, w, h);
        g.destroy();
    };
    make('block-player', 12, 12, COLORS.player);
    make('block-crawler', 12, 12, COLORS.crawler);
    make('block-charger', 14, 14, COLORS.charger);
    make('block-spark', 4, 4, COLORS.spark, true);
    make('block-shard', 5, 5, COLORS.shard);
    make('block-lantern', 6, 8, COLORS.lantern);
    make('block-wall', 16, 16, COLORS.wall);
    make('block-pixel', 1, 1, 0xffffff);
}
