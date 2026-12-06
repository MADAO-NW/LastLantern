import Phaser from 'phaser';
import { COLORS, GAME_WIDTH } from '../config/display';
import { TUNING } from '../config/tuning';
import { getLocale, nextLocale, onLocaleChange, setLocale, t } from '../i18n';
import { textStyle } from '../ui/text';
import { persistSettings } from '../systems/settingsStore';

// 标题页：游戏名、目标说明、操作说明、语言切换、开始
export class TitleScene extends Phaser.Scene {
    private texts: { title: Phaser.GameObjects.Text; subtitle: Phaser.GameObjects.Text; start: Phaser.GameObjects.Text; controls: Phaser.GameObjects.Text; language: Phaser.GameObjects.Text };

    constructor() {
        super('TitleScene');
    }

    create(): void {
        this.registry.set('phase', 'title');
        this.cameras.main.setBackgroundColor(COLORS.background);
        const cx = GAME_WIDTH / 2;
        this.add.image(cx, 70, 'atlas', 'flask_big_yellow').setScale(2);
        this.texts = {
            title: this.add.text(cx, 104, '', textStyle({ fontSize: '24px', color: COLORS.accent })).setOrigin(0.5),
            subtitle: this.add.text(cx, 136, '', textStyle()).setOrigin(0.5),
            start: this.add.text(cx, 172, '', textStyle({ color: COLORS.accent })).setOrigin(0.5),
            controls: this.add.text(cx, 214, '', textStyle({ color: COLORS.textDim })).setOrigin(0.5),
            language: this.add.text(cx, 236, '', textStyle({ color: COLORS.textDim })).setOrigin(0.5)
        };
        this.tweens.add({ targets: this.texts.start, alpha: 0.4, duration: 700, yoyo: true, repeat: -1 });
        this.refreshTexts();

        const unsubscribe = onLocaleChange(() => this.refreshTexts());
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, unsubscribe);

        const keyboard = this.input.keyboard!;
        keyboard.on('keydown-ENTER', (event: KeyboardEvent) => !event.repeat && this.startRun());
        keyboard.on('keydown-SPACE', (event: KeyboardEvent) => !event.repeat && this.startRun());
        keyboard.on('keydown-L', (event: KeyboardEvent) => {
            if (event.repeat) return;
            setLocale(nextLocale(getLocale()));
            persistSettings(this.registry);
        });
        this.input.on(Phaser.Input.Events.POINTER_DOWN, () => this.startRun());
    }

    private refreshTexts(): void {
        this.texts.title.setText(t('game.title'));
        this.texts.subtitle.setText(t('title.subtitle', { minutes: Math.round(TUNING.runSeconds / 60) }));
        this.texts.start.setText(t('title.start'));
        this.texts.controls.setText(t('title.controls'));
        this.texts.language.setText(t('title.language', { language: t('language.name') }));
    }

    private startRun(): void {
        this.scene.start('RunScene');
    }
}
