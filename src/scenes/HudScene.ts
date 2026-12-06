import Phaser from 'phaser';
import { COLORS, GAME_HEIGHT, GAME_WIDTH } from '../config/display';
import { formatTime, type RunState } from '../core/runState';
import type { Vec } from '../core/geometry';
import { onLocaleChange, t } from '../i18n';
import { textStyle } from '../ui/text';

// 并行 HUD：生命、计时、受伤方向、失败提示
export class HudScene extends Phaser.Scene {
    private run: RunState;
    private xpNeeded: () => number;
    private runSeconds = 0;
    private levelText: Phaser.GameObjects.Text;
    private xpBar: Phaser.GameObjects.Graphics;
    private hpText: Phaser.GameObjects.Text;
    private timeText: Phaser.GameObjects.Text;
    private centerText: Phaser.GameObjects.Text;
    private damageMarker: Phaser.GameObjects.Graphics;
    private damageUntil = 0;

    constructor() {
        super('HudScene');
    }

    init(data: { run: RunState; xpNeeded: () => number; runSeconds: number }): void {
        this.run = data.run;
        this.xpNeeded = data.xpNeeded;
        this.runSeconds = data.runSeconds;
        this.damageUntil = 0;
    }

    create(): void {
        this.hpText = this.add.text(4, 2, '', textStyle({ color: COLORS.danger }));
        this.timeText = this.add.text(GAME_WIDTH / 2, 2, '', textStyle()).setOrigin(0.5, 0);
        this.centerText = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2, '', textStyle({ color: COLORS.accent, align: 'center' })).setOrigin(0.5).setVisible(false);
        this.damageMarker = this.add.graphics();
        this.levelText = this.add.text(GAME_WIDTH - 4, 2, '', textStyle({ color: COLORS.accent })).setOrigin(1, 0);
        this.xpBar = this.add.graphics();
        const off = onLocaleChange(() => this.refreshCenter());
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, off);
    }

    update(time: number): void {
        this.hpText.setText(`HP ${this.run.hp}/${this.run.maxHp}`);
        const remaining = this.runSeconds * 1000 - this.run.elapsedMs;
        this.timeText.setText(t('hud.time', { time: formatTime(remaining > 0 ? remaining : 0) }));
        this.timeText.setColor(this.run.phase === 'extract' ? COLORS.accent : COLORS.text);
        this.levelText.setText(t('hud.level', { level: this.run.xp.level }));
        const ratio = Math.min(1, this.run.xp.xp / Math.max(1, this.xpNeeded()));
        this.xpBar.clear();
        this.xpBar.fillStyle(0x1b1622, 1).fillRect(0, GAME_HEIGHT - 3, GAME_WIDTH, 3);
        this.xpBar.fillStyle(COLORS.shard, 1).fillRect(0, GAME_HEIGHT - 3, Math.round(GAME_WIDTH * ratio), 3);
        if (time > this.damageUntil) this.damageMarker.clear();
    }

    /**
     * 在屏幕边缘画出伤害来源方向的红色楔形标记。
     */
    showDamageFrom(dir: Vec): void {
        const cx = GAME_WIDTH / 2 + dir.x * (GAME_WIDTH / 2 - 14);
        const cy = GAME_HEIGHT / 2 + dir.y * (GAME_HEIGHT / 2 - 14);
        const g = this.damageMarker;
        g.clear();
        g.fillStyle(0xff3b30, 0.85);
        const angle = Math.atan2(dir.y, dir.x);
        const tip = { x: cx + Math.cos(angle) * 8, y: cy + Math.sin(angle) * 8 };
        const l = { x: cx + Math.cos(angle + 2.4) * 8, y: cy + Math.sin(angle + 2.4) * 8 };
        const r = { x: cx + Math.cos(angle - 2.4) * 8, y: cy + Math.sin(angle - 2.4) * 8 };
        g.fillTriangle(tip.x, tip.y, l.x, l.y, r.x, r.y);
        this.damageUntil = this.time.now + 400;
    }

    showExtract(): void {
        this.centerText.setVisible(true).setY(GAME_HEIGHT / 2 - 40);
        this.refreshCenter();
        this.time.delayedCall(3000, () => this.centerText.setVisible(false));
    }

    private refreshCenter(): void {
        if (!this.centerText.visible) return;
        this.centerText.setText(t('hud.extract'));
    }
}
