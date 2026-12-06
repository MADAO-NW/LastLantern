import Phaser from 'phaser';
import { TUNING, type Tuning } from '../config/tuning';
import { GAME_HEIGHT, GAME_WIDTH, TILE } from '../config/display';
import { SPAWN_SCRIPT } from '../config/spawnScript';
import { ARENA, directionTo, distance, farSide, normalizeInput, pickEdgePoint, type Side, type Vec } from '../core/geometry';
import { createRng, type Rng } from '../core/rng';
import { createRunState, damagePlayer, extractRun, healPlayer, isLive, tickRun, type RunState } from '../core/runState';
import type { LaunchOptions } from '../core/launchOptions';
import type { LanternEffect } from '../core/lanternState';
import { createPlanner, stepPlanner, type PlannerState } from '../core/spawnPlanner';
import { addXp, allMaxed, applyUpgrades, draftUpgrades, xpToLevel, type EffectiveTuning } from '../core/upgradeDraft';
import { Player } from '../entities/Player';
import { Enemy, resetEnemyIds, type EnemyKind } from '../entities/Enemy';
import { Crawler } from '../entities/Crawler';
import { Charger } from '../entities/Charger';
import { Spark } from '../entities/Spark';
import { Lantern } from '../entities/Lantern';
import { XpShard } from '../entities/XpShard';
import { InputSystem } from '../systems/InputSystem';
import { TimerRegistry } from '../systems/TimerRegistry';
import { audioCounts, sfx } from '../systems/AudioSystem';
import { completeHint, currentHint, type HintId } from '../systems/TutorialSystem';
import { createBlockTextures } from '../ui/blockTextures';
import { buildArena, LIFT_X } from '../ui/arena';
import { registerRunHooks } from '../debug/testHooks';
import type { HudScene } from './HudScene';
import type { LevelUpScene } from './LevelUpScene';
import type { ResultData } from './ResultScene';
import type { PauseData } from './PauseScene';

// 一局玩法的编排者：创建地图与实体，驱动射击、矿灯、碰撞、受伤、经验升级、刷怪、撤离、暂停与结算
export class RunScene extends Phaser.Scene {
    private base: Tuning;
    // 叠加升级后的生效数值；每次升级后重新计算
    private tuning: EffectiveTuning;
    private rng: Rng;
    private run: RunState;
    private options: LaunchOptions;
    private input2: InputSystem;
    private timers: TimerRegistry;
    private player: Player;
    private enemies: Phaser.Physics.Arcade.Group;
    private sparks: Phaser.Physics.Arcade.Group;
    private shards: Phaser.Physics.Arcade.Group;
    private lantern: Lantern;
    private planner: PlannerState;
    private liftZone: Phaser.GameObjects.Zone;
    private liftLeaf: Phaser.GameObjects.Image;
    private liftGlow: Phaser.GameObjects.Graphics;
    // 本局矿灯统计：放下次数、取回次数、脉冲次数、脉冲命中与击杀
    private lanternStats = { placed: 0, retrieved: 0, pulses: 0, pulseKills: 0, pulseHits: 0 };
    // 射击累加器：持灯期间累计时间，满一个射击间隔就尝试开火
    private fireAccumulator = 0;
    // 本局局内时间（ms），所有实体计时以此为准；暂停期间不走
    private now = 0;
    // 当前覆盖在局面上的模态界面
    private overlay: 'none' | 'levelup' | 'pause' = 'none';
    // 本局累计移动时长，用于教学提示
    private movedMs = 0;
    // 本局出现过的敌人峰值
    private peakEnemies = 0;
    private hint: HintId | null = null;

    constructor() {
        super('RunScene');
    }

    create(): void {
        this.options = this.registry.get('options') as LaunchOptions;
        this.base = { ...TUNING };
        if (this.options.runSeconds) this.base.runSeconds = this.options.runSeconds;
        // 正式版每局使用新种子；测试构建可通过 ?seed= 固定
        const seed = this.options.seed || `${Date.now()}`;
        this.rng = createRng(seed);
        this.run = createRunState(this.base);
        this.tuning = applyUpgrades(this.base, this.run.levels);
        this.now = 0;
        this.fireAccumulator = 0;
        this.movedMs = 0;
        this.peakEnemies = 0;
        this.overlay = 'none';
        this.hint = null;
        this.planner = createPlanner(SPAWN_SCRIPT);
        this.lanternStats = { placed: 0, retrieved: 0, pulses: 0, pulseKills: 0, pulseHits: 0 };
        this.timers = new TimerRegistry(this);
        resetEnemyIds();
        createBlockTextures(this);

        this.physics.world.setBounds(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
        this.physics.resume();
        // 地图使用独立的随机源，保证刷怪随机序列不受地砖数量影响
        const arena = buildArena(this, createRng(`${seed}-map`));
        this.liftZone = arena.liftZone;
        this.liftLeaf = arena.liftLeaf;
        this.liftGlow = arena.liftGlow;

        this.input2 = new InputSystem(this);
        this.player = new Player(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 + TILE * 2);
        this.lantern = new Lantern(this, 'atlas', 'flask_yellow');
        // collideWorldBounds 必须写在组配置里：加入物理组时会用组默认值覆盖成员 body 的设置
        this.enemies = this.physics.add.group({ runChildUpdate: false, collideWorldBounds: true });
        this.sparks = this.physics.add.group({ classType: Spark, maxSize: this.base.maxSparks, runChildUpdate: false });
        this.shards = this.physics.add.group({ classType: XpShard, maxSize: this.base.maxShards, runChildUpdate: false });

        this.physics.add.collider(this.player, arena.walls);
        this.physics.add.collider(this.enemies, arena.walls);
        this.physics.add.overlap(this.sparks, this.enemies, (s, e) => this.onSparkHit(s as Spark, e as Enemy));
        this.physics.add.overlap(this.player, this.enemies, (_p, e) => this.onPlayerTouched(e as Enemy));
        this.physics.add.overlap(this.player, this.shards, (_p, s) => this.onShardPicked(s as XpShard));
        this.physics.add.overlap(this.player, this.liftZone, () => this.onReachLift());

        this.registry.set('phase', 'running');
        this.scene.launch('HudScene', {
            run: this.run,
            xpNeeded: () => this.xpNeeded(),
            runSeconds: this.base.runSeconds,
            lanternInfo: () => this.lanternInfo()
        });
        this.scene.bringToTop('HudScene');

        // 暂停：Esc / P；标签页隐藏或窗口失焦时自动暂停
        const kb = this.input.keyboard!;
        // 忽略按住不放产生的自动重复，避免暂停菜单反复开关
        kb.on('keydown-ESC', (event: KeyboardEvent) => !event.repeat && this.openPause());
        kb.on('keydown-P', (event: KeyboardEvent) => !event.repeat && this.openPause());
        const autoPause = () => this.openPause();
        this.game.events.on(Phaser.Core.Events.HIDDEN, autoPause);
        this.game.events.on(Phaser.Core.Events.BLUR, autoPause);

        if (__TEST_HOOKS__) {
            registerRunHooks({
                snapshot: () => this.snapshot(),
                pickUpgrade: (index) => (this.scene.get('LevelUpScene') as LevelUpScene).pick(index),
                // 用花括号丢弃 setPosition 的返回值（精灵对象），否则 Playwright 会尝试序列化整个对象图
                setPlayerPosition: (x, y) => {
                    this.player.setPosition(x, y);
                }
            });
        }
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            this.timers.clear();
            this.game.events.off(Phaser.Core.Events.HIDDEN, autoPause);
            this.game.events.off(Phaser.Core.Events.BLUR, autoPause);
            this.scene.stop('LevelUpScene');
            this.scene.stop('PauseScene');
            if (__TEST_HOOKS__) registerRunHooks(null);
        });
    }

    update(_time: number, delta: number): void {
        const { dt, extractStarted } = tickRun(this.run, delta, this.base.runSeconds);
        if (!isLive(this.run)) {
            this.player.setVelocity(0, 0);
            return;
        }
        this.now += dt;
        if (extractStarted) this.onExtractStarted();
        this.updateSpawning(dt);

        const input = this.input2.direction();
        const dir = normalizeInput(input.x, input.y);
        if (dir.x !== 0 || dir.y !== 0) this.movedMs += dt;
        this.player.move(dir, this.tuning.playerSpeed, this.now);
        this.player.updateBlink(this.now);
        this.player.setDepth(this.player.y + 14);

        const list = this.enemies.getChildren() as Enemy[];
        for (const enemy of list) {
            enemy.think(this.player, this.now, dt, this.separationFor(enemy, list));
            enemy.setDepth(enemy.y + 8);
        }

        this.updateLantern(dt);
        if (this.lantern.held) this.updateFiring(dt);
        else this.fireAccumulator = 0;
        this.updateSparks();
        for (const obj of this.shards.getChildren()) {
            const shard = obj as XpShard;
            if (shard.active) shard.attract(this.player, this.tuning.magnetRadius);
        }
        this.lantern.render(this.player, this.tuning.pulseRadius, this.now, this.tuning.pulseCount);
        this.updateHint();
        this.maybeOpenLevelUp();
    }

    /**
     * 邻近同伴的分离向量：只看 12px 内的同伴，避免怪群完全叠成一个点。
     */
    private separationFor(enemy: Enemy, list: Enemy[]): Vec {
        let sx = 0;
        let sy = 0;
        for (const other of list) {
            if (other === enemy) continue;
            const dx = enemy.x - other.x;
            const dy = enemy.y - other.y;
            const d2 = dx * dx + dy * dy;
            if (d2 > 0 && d2 < 144) {
                const d = Math.sqrt(d2);
                sx += (dx / d) * (1 - d / 12);
                sy += (dy / d) * (1 - d / 12);
            }
        }
        return { x: sx, y: sy };
    }

    /**
     * 推进矿灯状态机：先处理本帧的空格，再推进计时；把状态机产出的效果落到场景上。
     */
    private updateLantern(dt: number): void {
        const effects: LanternEffect[] = [];
        if (this.input2.spacePressed()) {
            const dist = distance(this.player, this.lantern.pos);
            effects.push(...this.lantern.step({ type: 'space', distanceToLantern: dist }, this.tuning, this.player));
        }
        effects.push(...this.lantern.step({ type: 'tick', dtMs: dt }, this.tuning, this.player));
        for (const effect of effects) this.applyLanternEffect(effect);
    }

    private applyLanternEffect(effect: LanternEffect): void {
        switch (effect.type) {
            case 'placed':
                this.lanternStats.placed++;
                sfx('placeLantern');
                break;
            case 'pulse':
                this.firePulse();
                break;
            case 'retrieved':
                this.lanternStats.retrieved++;
                sfx('retrieve');
                break;
            case 'noCharge':
                this.lantern.flashNoCharge();
                sfx('noCharge');
                break;
            case 'tooFar':
                sfx('noCharge');
                break;
            case 'spent':
            case 'charged':
                break;
        }
    }

    /**
     * 一圈击退波：半径内每个敌人受到伤害并被沿背离灯的方向推开；同一圈对同一敌人只结算一次。
     */
    private firePulse(): void {
        this.lanternStats.pulses++;
        const radius = this.tuning.pulseRadius;
        this.lantern.showPulse(radius);
        sfx('pulse');
        this.cameras.main.shake(60, 0.002);
        const center = this.lantern.pos;
        const victims = (this.enemies.getChildren() as Enemy[]).filter((e) => distance(e, center) <= radius);
        for (const enemy of victims) {
            this.lanternStats.pulseHits++;
            const dead = enemy.hit(this.tuning.pulseDamage, center, this.tuning.pulseKnockback, this.now);
            if (dead) {
                this.lanternStats.pulseKills++;
                this.killEnemy(enemy);
            }
        }
    }

    /**
     * 按固定时间表刷怪；同侧刷新集中在离玩家较远的一边。
     */
    private updateSpawning(dt: number): void {
        const alive: Record<EnemyKind, number> = { crawler: 0, charger: 0 };
        for (const obj of this.enemies.getChildren()) alive[(obj as Enemy).kind]++;
        const result = stepPlanner(this.planner, SPAWN_SCRIPT, this.run.elapsedMs, dt, alive, {
            runSeconds: this.base.runSeconds,
            maxEnemies: this.base.maxEnemies,
            chargers: true
        });
        this.planner = result.state;
        for (const order of result.orders) {
            const side = order.side === 'same' ? farSide(this.player) : undefined;
            for (let i = 0; i < order.count; i++) this.spawnEnemy(order.kind, side);
        }
        this.peakEnemies = Math.max(this.peakEnemies, this.enemies.getLength());
    }

    private spawnEnemy(kind: EnemyKind, side?: Side): void {
        const p = pickEdgePoint(this.rng, this.player, this.tuning.spawnMinDistance, side);
        const enemy = kind === 'crawler'
            ? new Crawler(this, p.x, p.y, this.tuning.crawlerHp, () => this.tuning.crawlerSpeed)
            : new Charger(this, p.x, p.y, this.tuning.chargerHp, () => this.tuning);
        this.enemies.add(enemy);
        // 刷出时短暂淡入，避免凭空出现
        enemy.setAlpha(0);
        this.tweens.add({ targets: enemy, alpha: 1, duration: 250 });
    }

    /**
     * 持灯射击：累加器满一个间隔后，向射程内最近的敌人发射一枚火星；没有目标时累加器停在间隔值，不会囤积多发。
     */
    private updateFiring(dt: number): void {
        this.fireAccumulator = Math.min(this.fireAccumulator + dt, this.tuning.fireIntervalMs);
        if (this.fireAccumulator < this.tuning.fireIntervalMs) return;
        const target = this.nearestEnemy(this.tuning.fireRange);
        if (!target) return;
        const origin = { x: this.player.x + 6, y: this.player.y - 2 };
        const spark = this.sparks.get(origin.x, origin.y, 'block-spark') as Spark | null;
        if (!spark) return;
        spark.fire(origin, directionTo(origin, target), this.tuning.sparkSpeed, this.tuning.pierce, this.now);
        this.fireAccumulator = 0;
        this.run.stats.shotsFired++;
        sfx('spark');
    }

    private nearestEnemy(range: number): Enemy | null {
        let best: Enemy | null = null;
        let bestDist = range;
        for (const obj of this.enemies.getChildren()) {
            const e = obj as Enemy;
            const d = distance(e, this.player);
            if (d <= bestDist) {
                best = e;
                bestDist = d;
            }
        }
        return best;
    }

    private updateSparks(): void {
        for (const obj of this.sparks.getChildren()) {
            const s = obj as Spark;
            if (!s.active) continue;
            const out = s.x < ARENA.x || s.x > ARENA.x + ARENA.w || s.y < ARENA.y - 8 || s.y > ARENA.y + ARENA.h;
            if (out || this.now - s.bornAt > this.tuning.sparkLifetimeMs) s.release();
        }
    }

    private onSparkHit(spark: Spark, enemy: Enemy): void {
        if (!spark.active || !enemy.active || spark.hitIds.has(enemy.enemyId)) return;
        spark.hitIds.add(enemy.enemyId);
        const dead = enemy.hit(this.tuning.sparkDamage, spark, 60, this.now);
        spark.pierceLeft--;
        if (spark.pierceLeft < 0) spark.release();
        if (dead) this.killEnemy(enemy);
        else sfx('hit');
    }

    /**
     * 击杀：掉落经验晶片并移除敌人（补怪由时间表负责）；冲锋怪掉 3 个。
     */
    private killEnemy(enemy: Enemy): void {
        for (let i = 0; i < enemy.shardDrop; i++) {
            const x = enemy.x + (i === 0 ? 0 : this.rng.range(-6, 6));
            const y = enemy.y + (i === 0 ? 0 : this.rng.range(-6, 6));
            const shard = this.shards.get(x, y, 'atlas', 'coin_anim_f0') as XpShard | null;
            shard?.drop(x, y, 1);
        }
        const skull = this.add.image(enemy.x, enemy.y, 'atlas', 'skull').setDepth(enemy.y).setScale(0.75);
        this.tweens.add({ targets: skull, alpha: 0, y: enemy.y - 6, duration: 450, onComplete: () => skull.destroy() });
        enemy.cleanup();
        this.enemies.remove(enemy, true, true);
        this.run.stats.kills++;
        sfx('enemyDie');
    }

    private onShardPicked(shard: XpShard): void {
        if (!shard.active || !isLive(this.run)) return;
        shard.release();
        this.run.xp = addXp(this.run.xp, shard.value, this.base.xpBase, this.base.xpGrowth);
        sfx('pickup');
    }

    private xpNeeded(): number {
        return xpToLevel(this.run.xp.level, this.base.xpBase, this.base.xpGrowth);
    }

    /**
     * 有待选升级时暂停本局并打开三选一；全部满级时改为回 1 点生命、不暂停。
     */
    private maybeOpenLevelUp(): void {
        if (this.overlay !== 'none' || this.run.xp.pendingLevelUps <= 0 || !isLive(this.run)) return;
        if (allMaxed(this.run.levels)) {
            this.run.xp = { ...this.run.xp, pendingLevelUps: this.run.xp.pendingLevelUps - 1 };
            healPlayer(this.run, 1);
            return;
        }
        const choices = draftUpgrades(this.rng, this.run.levels);
        const phaseBefore = this.run.phase;
        this.overlay = 'levelup';
        this.registry.set('phase', 'levelup');
        sfx('levelUp');
        this.updateHint(true);
        this.hud().setHintSuppressed(true);
        this.scene.pause();
        this.scene.launch('LevelUpScene', {
            choices,
            levels: { ...this.run.levels },
            onPick: (index: number) => {
                const pick = choices[index];
                this.run.levels[pick.id]++;
                this.tuning = applyUpgrades(this.base, this.run.levels);
                this.run.xp = { ...this.run.xp, pendingLevelUps: this.run.xp.pendingLevelUps - 1 };
                this.overlay = 'none';
                completeHint('levelup');
                this.registry.set('phase', phaseBefore);
                sfx('ui');
                this.hud().setHintSuppressed(false);
                this.scene.stop('LevelUpScene');
                this.scene.resume();
            }
        });
        this.scene.bringToTop('LevelUpScene');
    }

    /**
     * 打开暂停菜单：只在局面进行中且没有其它模态界面时生效。暂停后不会自动继续，需玩家选择。
     */
    private openPause(): void {
        if (this.overlay !== 'none' || !isLive(this.run) || !this.scene.isActive()) return;
        const phaseBefore = this.run.phase;
        this.overlay = 'pause';
        this.registry.set('phase', 'paused');
        this.scene.pause();
        this.scene.pause('HudScene');
        this.hud().setHintSuppressed(true);
        const data: PauseData = {
            onResume: () => {
                this.overlay = 'none';
                this.registry.set('phase', phaseBefore);
                this.hud().setHintSuppressed(false);
                this.scene.stop('PauseScene');
                this.scene.resume('HudScene');
                this.scene.resume();
            },
            onRestart: () => this.restartRun(),
            onQuit: () => this.quitToTitle()
        };
        this.scene.launch('PauseScene', data);
        this.scene.bringToTop('PauseScene');
    }

    private onPlayerTouched(enemy: Enemy): void {
        if (!isLive(this.run) || this.player.isInvulnerable(this.now) || this.options.invincible) return;
        const died = damagePlayer(this.run, 1);
        this.player.startInvulnerable(this.now, this.tuning.invulnerableMs);
        this.cameras.main.shake(90, 0.005);
        sfx('playerHurt');
        (this.scene.get('HudScene') as HudScene).showDamageFrom(directionTo(this.player, enemy));
        if (died) this.finishRun(false);
    }

    /**
     * 计时到点：铃声、升降梯开门亮起，怪物继续追击。
     */
    private onExtractStarted(): void {
        this.registry.set('phase', 'extract');
        this.liftLeaf.setFrame('doors_leaf_open');
        this.liftGlow.setVisible(true).setAlpha(1);
        this.tweens.add({ targets: this.liftGlow, alpha: 0.35, duration: 500, yoyo: true, repeat: -1 });
        this.cameras.main.flash(250, 255, 230, 160);
        sfx('bell');
    }

    private onReachLift(): void {
        if (!extractRun(this.run)) return;
        completeHint('extract');
        this.finishRun(true);
    }

    /**
     * 结束一局：停住物理，打开结算页；结算页上的重开 / 回标题都走统一入口。
     */
    private finishRun(won: boolean): void {
        this.registry.set('phase', won ? 'won' : 'lost');
        this.physics.pause();
        this.player.setVelocity(0, 0);
        this.hint = null;
        (this.scene.get('HudScene') as HudScene).setHint(null);
        sfx(won ? 'win' : 'lose');
        const data: ResultData = {
            won,
            elapsedMs: this.run.elapsedMs,
            level: this.run.xp.level,
            kills: this.run.stats.kills,
            placed: this.lanternStats.placed,
            retrieved: this.lanternStats.retrieved,
            pulseKills: this.lanternStats.pulseKills,
            onRetry: () => this.restartRun(),
            onQuit: () => this.quitToTitle()
        };
        this.scene.launch('ResultScene', data);
        this.scene.bringToTop('ResultScene');
    }

    /**
     * 每帧刷新教学提示；levelUpOpen 时由升级流程强制刷新一次。
     */
    private updateHint(levelUpOpen = false): void {
        const hint = currentHint({
            movedMs: this.movedMs,
            enemies: this.enemies.getLength(),
            lanternMode: this.lantern.state.mode,
            distanceToLantern: this.lantern.held ? 0 : distance(this.player, this.lantern.pos),
            placedCount: this.lanternStats.placed,
            retrievedCount: this.lanternStats.retrieved,
            levelUpOpen,
            extracting: this.run.phase === 'extract'
        });
        if (hint !== this.hint) {
            this.hint = hint;
            (this.scene.get('HudScene') as HudScene).setHint(hint, this.base.pulseCount);
        }
    }

    private hud(): HudScene {
        return this.scene.get('HudScene') as HudScene;
    }

    private lanternInfo(): { held: boolean; x: number; y: number; charge: number; player: Vec } {
        return {
            held: this.lantern.held,
            x: this.lantern.pos.x,
            y: this.lantern.pos.y,
            charge: this.lantern.state.charge,
            player: { x: this.player.x, y: this.player.y }
        };
    }

    private stopOverlays(): void {
        this.scene.stop('ResultScene');
        this.scene.stop('LevelUpScene');
        this.scene.stop('PauseScene');
        this.scene.stop('HudScene');
    }

    /**
     * 重开唯一入口：关闭所有并行场景后重启本场景，create 中全部局内对象重新创建。
     */
    restartRun(): void {
        this.stopOverlays();
        this.scene.restart();
    }

    quitToTitle(): void {
        this.stopOverlays();
        this.scene.start('TitleScene');
    }

    private snapshot(): Record<string, unknown> {
        const enemies = (this.enemies.getChildren() as Enemy[]).map((e) => ({
            id: e.enemyId,
            kind: e.kind,
            x: Math.round(e.x),
            y: Math.round(e.y),
            state: e.aiState(),
            hp: e.hp,
            bounded: e.body.collideWorldBounds
        }));
        return {
            elapsedMs: Math.round(this.run.elapsedMs),
            hp: this.run.hp,
            maxHp: this.run.maxHp,
            player: { x: this.player.x, y: this.player.y, vx: this.player.body.velocity.x, vy: this.player.body.velocity.y, invulnerable: this.player.isInvulnerable(this.now), body: { x: this.player.body.x, y: this.player.body.y, w: this.player.body.width, h: this.player.body.height } },
            players: this.children.list.filter((c) => c.name === 'player').length,
            enemies,
            peakEnemies: this.peakEnemies,
            sparks: this.sparks.countActive(true),
            shards: this.shards.countActive(true),
            shardList: (this.shards.getChildren() as XpShard[]).filter((o) => o.active).map((sh) => ({ x: Math.round(sh.x), y: Math.round(sh.y) })),
            shotsFired: this.run.stats.shotsFired,
            kills: this.run.stats.kills,
            level: this.run.xp.level,
            xp: this.run.xp.xp,
            xpNeeded: this.xpNeeded(),
            pendingLevelUps: this.run.xp.pendingLevelUps,
            upgrades: { ...this.run.levels },
            effective: {
                fireIntervalMs: this.tuning.fireIntervalMs,
                pulseRadius: this.tuning.pulseRadius,
                rechargeMs: this.tuning.rechargeMs,
                magnetRadius: this.tuning.magnetRadius,
                pierce: this.tuning.pierce
            },
            physicsPaused: this.physics.world.isPaused,
            activeTimers: this.timers.count(),
            lantern: {
                state: this.lantern.state.mode,
                x: Math.round(this.lantern.held ? this.player.x : this.lantern.pos.x),
                y: Math.round(this.lantern.held ? this.player.y : this.lantern.pos.y),
                pulsesLeft: this.lantern.state.pulsesLeft,
                charge: Number(this.lantern.state.charge.toFixed(3))
            },
            lanternStats: { ...this.lanternStats },
            hint: this.hint,
            hintText: (this.scene.get('HudScene') as HudScene).hintVisibleText(),
            audio: audioCounts(),
            runSeconds: this.base.runSeconds,
            lift: { x: LIFT_X, y: ARENA.y + 8 }
        };
    }
}
