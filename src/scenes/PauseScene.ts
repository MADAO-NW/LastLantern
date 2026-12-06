import Phaser from 'phaser';
import { COLORS, GAME_HEIGHT, GAME_WIDTH } from '../config/display';
import { clampVolume, MAX_VOLUME } from '../core/settings';
import { getLocale, nextLocale, onLocaleChange, setLocale, t, type MessageKey } from '../i18n';
import { persistSettings } from '../systems/settingsStore';
import { setMasterVolume, sfx } from '../systems/AudioSystem';
import { textStyle } from '../ui/text';

export interface PauseData {
    onResume: () => void;
    onRestart: () => void;
    onQuit: () => void;
}

type ItemId = 'resume' | 'volume' | 'language' | 'restart' | 'quit';

// 菜单项与对应词条
const ITEMS: { id: ItemId; key: MessageKey }[] = [
    { id: 'resume', key: 'pause.resume' },
    { id: 'volume', key: 'pause.volume' },
    { id: 'language', key: 'pause.language' },
    { id: 'restart', key: 'pause.restart' },
    { id: 'quit', key: 'pause.quit' }
];

// 暂停菜单：继续、音量（0–10）、语言、重开本局、返回标题；Esc / P 继续
export class PauseScene extends Phaser.Scene {
    private data2: PauseData;
    private selected = 0;
    private title: Phaser.GameObjects.Text;
    private footer: Phaser.GameObjects.Text;
    private rows: Phaser.GameObjects.Text[] = [];
    private closed = false;

    constructor() {
        super('PauseScene');
    }

    init(data: PauseData): void {
        this.data2 = data;
        this.selected = 0;
        this.rows = [];
        this.closed = false;
    }

    create(): void {
        this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.65).setOrigin(0);
        this.title = this.add.text(GAME_WIDTH / 2, 56, '', textStyle({ fontSize: '24px', color: COLORS.accent })).setOrigin(0.5);
        ITEMS.forEach((item, i) => {
            const row = this.add.text(GAME_WIDTH / 2, 100 + i * 22, '', textStyle()).setOrigin(0.5).setInteractive({ useHandCursor: true });
            row.on(Phaser.Input.Events.POINTER_OVER, () => this.select(i));
            row.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
                this.select(i);
                if (item.id === 'volume') this.changeValue(pointer.x < GAME_WIDTH / 2 ? -1 : 1);
                else this.activate();
            });
            this.rows.push(row);
        });
        this.footer = this.add.text(GAME_WIDTH / 2, 232, '', textStyle({ color: COLORS.textDim })).setOrigin(0.5);
        this.refresh();

        const off = onLocaleChange(() => this.refresh());
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, off);

        // 打开菜单的那次按键不能同时把菜单关掉
        const armedAt = this.game.loop.time + 120;
        this.input.keyboard!.on('keydown', (event: KeyboardEvent) => {
            if (this.game.loop.time < armedAt || event.repeat) return;
            switch (event.key) {
                case 'Escape':
                case 'p':
                case 'P':
                    this.close('resume');
                    break;
                case 'ArrowUp':
                case 'w':
                case 'W':
                    this.select((this.selected + ITEMS.length - 1) % ITEMS.length);
                    break;
                case 'ArrowDown':
                case 's':
                case 'S':
                    this.select((this.selected + 1) % ITEMS.length);
                    break;
                case 'ArrowLeft':
                case 'a':
                case 'A':
                    this.changeValue(-1);
                    break;
                case 'ArrowRight':
                case 'd':
                case 'D':
                    this.changeValue(1);
                    break;
                case 'Enter':
                case ' ':
                    this.activate();
                    break;
            }
        });
    }

    private refresh(): void {
        this.title.setText(t('pause.title'));
        this.footer.setText(t('pause.footer'));
        const volume = clampVolume(Number(this.registry.get('volume') ?? 7));
        ITEMS.forEach((item, i) => {
            const params: Record<string, string> | undefined = item.id === 'volume'
                ? { volume: `◀ ${'■'.repeat(volume)}${'□'.repeat(MAX_VOLUME - volume)} ▶` }
                : item.id === 'language'
                    ? { language: `◀ ${t('language.name')} ▶` }
                    : undefined;
            this.rows[i].setText(t(item.key, params));
            this.rows[i].setColor(i === this.selected ? COLORS.accent : COLORS.text);
        });
    }

    private select(index: number): void {
        if (index === this.selected) return;
        this.selected = index;
        sfx('ui');
        this.refresh();
    }

    /**
     * 左右调整：音量 ±1、语言切换；其它项无效果。
     */
    private changeValue(delta: number): void {
        const item = ITEMS[this.selected].id;
        if (item === 'volume') {
            const volume = clampVolume(Number(this.registry.get('volume') ?? 7) + delta);
            this.registry.set('volume', volume);
            setMasterVolume(volume);
            persistSettings(this.registry);
            sfx('ui');
            this.refresh();
        } else if (item === 'language') {
            setLocale(nextLocale(getLocale()));
            persistSettings(this.registry);
            sfx('ui');
        }
    }

    private activate(): void {
        const item = ITEMS[this.selected].id;
        if (item === 'volume' || item === 'language') this.changeValue(1);
        else this.close(item);
    }

    private close(action: 'resume' | 'restart' | 'quit'): void {
        if (this.closed) return;
        this.closed = true;
        if (action === 'resume') this.data2.onResume();
        else if (action === 'restart') this.data2.onRestart();
        else this.data2.onQuit();
    }
}
