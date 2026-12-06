import Phaser from 'phaser';
import { COLORS, GAME_HEIGHT, GAME_WIDTH } from '../config/display';
import { formatTime } from '../core/runState';
import { onLocaleChange, t } from '../i18n';
import { textStyle } from '../ui/text';

export interface ResultData {
    won: boolean;
    elapsedMs: number;
    level: number;
    kills: number;
    placed: number;
    retrieved: number;
    pulseKills: number;
    onRetry: () => void;
    onQuit: () => void;
}

// 胜负结算页：统计数据 + 一键重开（R / 回车 / 点击）与返回标题（Esc）
export class ResultScene extends Phaser.Scene {
    private result: ResultData;
    private texts: Phaser.GameObjects.Text[] = [];
    private done = false;

    constructor() {
        super('ResultScene');
    }

    init(data: ResultData): void {
        this.result = data;
        this.texts = [];
        this.done = false;
    }

    create(): void {
        this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.7).setOrigin(0);
        const cx = GAME_WIDTH / 2;
        const color = this.result.won ? COLORS.accent : COLORS.danger;
        this.texts = [
            this.add.text(cx, 58, '', textStyle({ fontSize: '24px', color })).setOrigin(0.5),
            this.add.text(cx, 98, '', textStyle()).setOrigin(0.5),
            this.add.text(cx, 116, '', textStyle()).setOrigin(0.5),
            this.add.text(cx, 134, '', textStyle()).setOrigin(0.5),
            this.add.text(cx, 152, '', textStyle()).setOrigin(0.5),
            this.add.text(cx, 170, '', textStyle()).setOrigin(0.5),
            this.add.text(cx, 204, '', textStyle({ color: COLORS.accent })).setOrigin(0.5),
            this.add.text(cx, 222, '', textStyle({ color: COLORS.textDim })).setOrigin(0.5)
        ];
        this.refresh();
        const off = onLocaleChange(() => this.refresh());
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, off);

        // 结算出现后 300ms 内忽略按键，防止死亡瞬间连按把结算页直接跳过
        const armedAt = this.game.loop.time + 300;
        const kb = this.input.keyboard!;
        kb.on('keydown', (event: KeyboardEvent) => {
            if (this.game.loop.time < armedAt || event.repeat) return;
            if (event.key === 'r' || event.key === 'R' || event.key === 'Enter') this.retry();
            else if (event.key === 'Escape') this.quit();
        });
        this.texts[6].setInteractive({ useHandCursor: true }).on(Phaser.Input.Events.POINTER_DOWN, () => this.retry());
        this.texts[7].setInteractive({ useHandCursor: true }).on(Phaser.Input.Events.POINTER_DOWN, () => this.quit());
    }

    private refresh(): void {
        const r = this.result;
        const lines = [
            t(r.won ? 'result.won' : 'result.lost'),
            t('result.time', { time: formatTime(r.elapsedMs) }),
            t('result.level', { level: r.level }),
            t('result.kills', { kills: r.kills }),
            t('result.lantern', { placed: r.placed, retrieved: r.retrieved }),
            t('result.pulseKills', { kills: r.pulseKills }),
            t('result.retry'),
            t('result.quit')
        ];
        lines.forEach((line, i) => this.texts[i].setText(line));
    }

    private retry(): void {
        if (this.done) return;
        this.done = true;
        this.result.onRetry();
    }

    private quit(): void {
        if (this.done) return;
        this.done = true;
        this.result.onQuit();
    }
}
