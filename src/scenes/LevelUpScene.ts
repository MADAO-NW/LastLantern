import Phaser from 'phaser';
import { COLORS, GAME_HEIGHT, GAME_WIDTH } from '../config/display';
import type { UpgradeDef } from '../config/upgrades';
import type { UpgradeLevels } from '../core/upgradeDraft';
import { onLocaleChange, t } from '../i18n';
import { textStyle } from '../ui/text';

export interface LevelUpData {
    choices: UpgradeDef[];
    levels: UpgradeLevels;
    onPick: (index: number) => void;
}

// 升级三选一：RunScene 暂停期间运行；键盘 1/2/3、方向键 + 回车/空格或鼠标选择
export class LevelUpScene extends Phaser.Scene {
    private data2: LevelUpData;
    private selected = 0;
    private cards: { box: Phaser.GameObjects.Rectangle; name: Phaser.GameObjects.Text; desc: Phaser.GameObjects.Text; rank: Phaser.GameObjects.Text }[] = [];
    private title: Phaser.GameObjects.Text;
    private footer: Phaser.GameObjects.Text;
    // 防止同一次按键既触发打开又触发选择
    private armedAt = 0;
    private picked = false;

    constructor() {
        super('LevelUpScene');
    }

    init(data: LevelUpData): void {
        this.data2 = data;
        this.selected = 0;
        this.cards = [];
        this.picked = false;
    }

    create(): void {
        this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.6).setOrigin(0);
        this.title = this.add.text(GAME_WIDTH / 2, 52, '', textStyle({ color: COLORS.accent })).setOrigin(0.5);
        const n = this.data2.choices.length;
        const w = 130;
        const gap = 12;
        const startX = GAME_WIDTH / 2 - ((n - 1) * (w + gap)) / 2;
        this.data2.choices.forEach((_choice, i) => {
            const x = startX + i * (w + gap);
            const box = this.add.rectangle(x, 135, w, 110, 0x241d2c).setStrokeStyle(1, 0x6b5a4a).setInteractive({ useHandCursor: true });
            const key = this.add.text(x, 92, `${i + 1}`, textStyle({ color: COLORS.textDim })).setOrigin(0.5);
            const name = this.add.text(x, 112, '', textStyle({ color: COLORS.accent, align: 'center', wordWrap: { width: w - 12, useAdvancedWrap: true } })).setOrigin(0.5, 0);
            const desc = this.add.text(x, 136, '', textStyle({ align: 'center', wordWrap: { width: w - 12, useAdvancedWrap: true } })).setOrigin(0.5, 0);
            const rank = this.add.text(x, 178, '', textStyle({ color: COLORS.textDim })).setOrigin(0.5);
            key.setDepth(1);
            box.on(Phaser.Input.Events.POINTER_OVER, () => this.select(i));
            box.on(Phaser.Input.Events.POINTER_DOWN, () => this.pick(i));
            this.cards.push({ box, name, desc, rank });
        });
        this.footer = this.add.text(GAME_WIDTH / 2, 214, '', textStyle({ color: COLORS.textDim })).setOrigin(0.5);
        this.refresh();
        this.select(0);

        const off = onLocaleChange(() => this.refresh());
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, off);

        this.armedAt = this.game.loop.time + 150;
        const kb = this.input.keyboard!;
        kb.on('keydown', (event: KeyboardEvent) => {
            if (this.game.loop.time < this.armedAt || event.repeat) return;
            if (event.key === '1' || event.key === '2' || event.key === '3') {
                const index = Number(event.key) - 1;
                if (index < this.cards.length) this.pick(index);
            } else if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') {
                this.select((this.selected + this.cards.length - 1) % this.cards.length);
            } else if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') {
                this.select((this.selected + 1) % this.cards.length);
            } else if (event.key === 'Enter' || event.key === ' ') {
                this.pick(this.selected);
            }
        });
    }

    private refresh(): void {
        this.title.setText(t('levelup.title'));
        this.footer.setText(t('levelup.footer'));
        this.data2.choices.forEach((choice, i) => {
            const card = this.cards[i];
            card.name.setText(t(choice.name));
            card.desc.setText(t(choice.desc));
            card.rank.setText(t('levelup.rank', { rank: this.data2.levels[choice.id] + 1, max: choice.max }));
        });
    }

    private select(index: number): void {
        this.selected = index;
        this.cards.forEach((c, i) => c.box.setStrokeStyle(i === index ? 2 : 1, i === index ? 0xffcc55 : 0x6b5a4a));
    }

    /**
     * 选定升级：只结算一次，交给 RunScene 应用并恢复游戏。
     */
    pick(index: number): void {
        if (this.picked || index < 0 || index >= this.data2.choices.length) return;
        this.picked = true;
        this.data2.onPick(index);
    }
}
