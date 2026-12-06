import Phaser from 'phaser';
import { COLORS, FONT_FAMILY, FONT_URL, GAME_HEIGHT, GAME_WIDTH } from '../config/display';
import { t } from '../i18n';
import { textStyle } from '../ui/text';

// 角色与敌人的动画定义：key、图集帧前缀、帧数
const ANIMATIONS: { key: string; prefix: string; frames: number; repeat: number }[] = [
    { key: 'player-idle', prefix: 'dwarf_m_idle_anim_f', frames: 4, repeat: -1 },
    { key: 'player-run', prefix: 'dwarf_m_run_anim_f', frames: 4, repeat: -1 },
    { key: 'crawler-run', prefix: 'tiny_zombie_run_anim_f', frames: 4, repeat: -1 },
    { key: 'charger-run', prefix: 'masked_orc_run_anim_f', frames: 4, repeat: -1 },
    { key: 'charger-idle', prefix: 'masked_orc_idle_anim_f', frames: 4, repeat: -1 },
    { key: 'shard-spin', prefix: 'coin_anim_f', frames: 4, repeat: -1 }
];

// 加载字体与图集，注册动画，然后进入标题或直接开局（测试参数）
export class BootScene extends Phaser.Scene {
    constructor() {
        super('BootScene');
    }

    preload(): void {
        const loading = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2, t('boot.loading'), textStyle({ fontFamily: 'sans-serif' })).setOrigin(0.5);
        this.load.font(FONT_FAMILY, FONT_URL, 'opentype');
        this.load.atlas('atlas', 'assets/atlas.png', 'assets/atlas.json');
        this.load.once(Phaser.Loader.Events.COMPLETE, () => loading.destroy());
        this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, () => {
            loading.setText(t('boot.error')).setColor(COLORS.danger);
        });
    }

    create(): void {
        for (const anim of ANIMATIONS) {
            if (this.anims.exists(anim.key)) continue;
            this.anims.create({
                key: anim.key,
                frames: this.anims.generateFrameNames('atlas', { prefix: anim.prefix, start: 0, end: anim.frames - 1 }),
                frameRate: 8,
                repeat: anim.repeat
            });
        }
        this.registry.set('booted', true);
        const skipTitle = this.registry.get('skipTitle') === true;
        this.scene.start(skipTitle ? 'RunScene' : 'TitleScene');
    }
}
