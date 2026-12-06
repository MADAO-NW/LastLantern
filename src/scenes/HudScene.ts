import Phaser from 'phaser';
import { COLORS, GAME_HEIGHT, GAME_WIDTH } from '../config/display';
import { formatTime, type RunState } from '../core/runState';
import type { Vec } from '../core/geometry';
import { onLocaleChange, t } from '../i18n';
import { HINT_KEYS, type HintId } from '../systems/TutorialSystem';
import { textStyle } from '../ui/text';

interface LanternInfo {
    held: boolean;
    x: number;
    y: number;
    charge: number;
    player: Vec;
}

export interface HudData {
    run: RunState;
    xpNeeded: () => number;
    runSeconds: number;
    lanternInfo: () => LanternInfo;
}

// 并行 HUD：生命（心）、剩余时间、等级与经验条、矿灯充电、教学提示、受伤方向、离灯太远时的指示箭头
export class HudScene extends Phaser.Scene {
    private data2: HudData;
    private hearts: Phaser.GameObjects.Image[] = [];
    private timeText: Phaser.GameObjects.Text;
    private levelText: Phaser.GameObjects.Text;
    private chargeLabel: Phaser.GameObjects.Text;
    private hintText: Phaser.GameObjects.Text;
    private gfx: Phaser.GameObjects.Graphics;
    private damageMarker: Phaser.GameObjects.Graphics;
    private damageUntil = 0;
    private hint: HintId | null = null;
    private pulseCount = 3;
    private extracting = false;

    constructor() {
        super('HudScene');
    }

    init(data: HudData): void {
        this.data2 = data;
        this.damageUntil = 0;
        this.hearts = [];
        this.hint = null;
        this.extracting = false;
    }

    create(): void {
        const heartCount = Math.ceil(this.data2.run.maxHp / 2);
        for (let i = 0; i < heartCount; i++) this.hearts.push(this.add.image(4 + i * 14, 4, 'atlas', 'ui_heart_full').setOrigin(0));
        // 计时放在生命心右侧，避开上墙中央的升降梯门
        this.timeText = this.add.text(4 + heartCount * 14 + 6, 2, '', textStyle()).setOrigin(0, 0);
        this.levelText = this.add.text(GAME_WIDTH - 4, 2, '', textStyle({ color: COLORS.accent })).setOrigin(1, 0);
        this.chargeLabel = this.add.text(4, GAME_HEIGHT - 20, '', textStyle({ color: COLORS.textDim }));
        this.hintText = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT - 34, '', textStyle({ color: COLORS.accent, align: 'center', backgroundColor: '#000000aa', padding: { x: 4, y: 1 } }))
            .setOrigin(0.5).setVisible(false);
        this.gfx = this.add.graphics();
        this.damageMarker = this.add.graphics();
        this.refreshTexts();
        const off = onLocaleChange(() => this.refreshTexts());
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, off);
    }

    update(time: number): void {
        const run = this.data2.run;
        // 每颗心 2 点生命
        this.hearts.forEach((heart, i) => {
            const hp = run.hp - i * 2;
            heart.setFrame(hp >= 2 ? 'ui_heart_full' : hp === 1 ? 'ui_heart_half' : 'ui_heart_empty');
        });
        const remaining = this.data2.runSeconds * 1000 - run.elapsedMs;
        const extracting = run.phase === 'extract';
        this.timeText.setText(t('hud.time', { time: formatTime(remaining > 0 ? remaining : 0) }));
        this.timeText.setColor(extracting ? COLORS.accent : remaining < 30_000 ? COLORS.danger : COLORS.text);
        // 撤离阶段：没有教学提示时，提示行常驻“快到梯门去”
        if (extracting !== this.extracting) {
            this.extracting = extracting;
            this.refreshTexts();
        }
        this.levelText.setText(t('hud.level', { level: run.xp.level }));

        const g = this.gfx;
        g.clear();
        // 经验条：屏幕底边
        const ratio = Math.min(1, run.xp.xp / Math.max(1, this.data2.xpNeeded()));
        g.fillStyle(0x1b1622, 1).fillRect(0, GAME_HEIGHT - 3, GAME_WIDTH, 3);
        g.fillStyle(COLORS.shard, 1).fillRect(0, GAME_HEIGHT - 3, Math.round(GAME_WIDTH * ratio), 3);
        // 矿灯充电条：左下角
        const lantern = this.data2.lanternInfo();
        const barX = this.chargeLabel.x + this.chargeLabel.width + 4;
        const barY = GAME_HEIGHT - 15;
        g.fillStyle(0x1b1622, 1).fillRect(barX, barY, 40, 5);
        const charge = lantern.held ? lantern.charge : 0;
        g.fillStyle(charge >= 1 ? COLORS.lantern : 0x8a6a2a, 1).fillRect(barX, barY, Math.round(40 * charge), 5);
        g.lineStyle(1, 0x6b5a4a, 1).strokeRect(barX - 0.5, barY - 0.5, 41, 6);

        this.drawLanternPointer(g, lantern);
        if (time > this.damageUntil) this.damageMarker.clear();
    }

    /**
     * 灯放在场上、且离矿工超过半个屏幕时，在屏幕边缘画出指向灯的箭头（应对“找不到灯”）。
     */
    private drawLanternPointer(g: Phaser.GameObjects.Graphics, lantern: LanternInfo): void {
        if (lantern.held) return;
        const dx = lantern.x - lantern.player.x;
        const dy = lantern.y - lantern.player.y;
        const d = Math.hypot(dx, dy);
        if (d < GAME_HEIGHT / 2) return;
        const angle = Math.atan2(dy, dx);
        // 箭头放在矿工与灯连线上、离矿工 28px 处
        const cx = lantern.player.x + Math.cos(angle) * 28;
        const cy = lantern.player.y - 6 + Math.sin(angle) * 28;
        const pulse = 0.6 + 0.4 * Math.sin(this.time.now / 150);
        g.fillStyle(COLORS.lantern, pulse);
        g.fillTriangle(
            cx + Math.cos(angle) * 6, cy + Math.sin(angle) * 6,
            cx + Math.cos(angle + 2.5) * 5, cy + Math.sin(angle + 2.5) * 5,
            cx + Math.cos(angle - 2.5) * 5, cy + Math.sin(angle - 2.5) * 5
        );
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
        g.fillTriangle(
            cx + Math.cos(angle) * 9, cy + Math.sin(angle) * 9,
            cx + Math.cos(angle + 2.4) * 9, cy + Math.sin(angle + 2.4) * 9,
            cx + Math.cos(angle - 2.4) * 9, cy + Math.sin(angle - 2.4) * 9
        );
        this.damageUntil = this.time.now + 400;
    }

    setHint(hint: HintId | null, pulseCount = this.pulseCount): void {
        this.hint = hint;
        this.pulseCount = pulseCount;
        if (this.hintText) this.refreshTexts();
    }

    private refreshTexts(): void {
        this.chargeLabel.setText(t('hud.charge'));
        if (this.hint) {
            this.hintText.setText(t(HINT_KEYS[this.hint], { count: this.pulseCount })).setVisible(true);
        } else if (this.extracting) {
            this.hintText.setText(t('hud.extract')).setVisible(true);
        } else {
            this.hintText.setVisible(false);
        }
    }

    /**
     * 模态界面（暂停、升级、结算）打开时隐藏底部提示，避免与菜单文字重叠。
     */
    setHintSuppressed(suppressed: boolean): void {
        this.hintText?.setAlpha(suppressed ? 0 : 1);
    }

    hintVisibleText(): string | null {
        return this.hintText?.visible ? this.hintText.text : null;
    }
}
