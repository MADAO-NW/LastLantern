import Phaser from 'phaser';
import { COLORS, GAME_HEIGHT, GAME_WIDTH } from '../config/display';
import { t } from '../i18n';
import { textStyle } from '../ui/text';

// 一局玩法的编排者（M0 占位，M1 起实现）
export class RunScene extends Phaser.Scene {
    constructor() {
        super('RunScene');
    }

    create(): void {
        this.registry.set('phase', 'running');
        this.cameras.main.setBackgroundColor(COLORS.background);
        this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2, t('game.title'), textStyle()).setOrigin(0.5);
    }
}
