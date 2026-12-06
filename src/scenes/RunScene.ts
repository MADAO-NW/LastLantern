import Phaser from 'phaser';
import { TUNING, type Tuning } from '../config/tuning';
import { COLORS, GAME_HEIGHT, GAME_WIDTH, TILE } from '../config/display';
import { ARENA, COLUMNS, directionTo, distance, farSide, normalizeInput, pickEdgePoint } from '../core/geometry';
import { createRng, type Rng } from '../core/rng';
import { createRunState, damagePlayer, extractRun, healPlayer, isLive, tickRun, type RunState } from '../core/runState';
import { createPlanner, stepPlanner, type PlannerState } from '../core/spawnPlanner';
import { SPAWN_SCRIPT } from '../config/spawnScript';
import type { LaunchOptions } from '../core/launchOptions';
import type { LanternEffect } from '../core/lanternState';
import { addXp, allMaxed, applyUpgrades, draftUpgrades, xpToLevel, type EffectiveTuning } from '../core/upgradeDraft';
import { Player } from '../entities/Player';
import { Crawler, resetEnemyIds } from '../entities/Crawler';
import { Spark } from '../entities/Spark';
import { Lantern } from '../entities/Lantern';
import { XpShard } from '../entities/XpShard';
import { InputSystem } from '../systems/InputSystem';
import { TimerRegistry } from '../systems/TimerRegistry';
import { createBlockTextures } from '../ui/blockTextures';
import { registerRunHooks } from '../debug/testHooks';
import type { HudScene } from './HudScene';
import type { LevelUpScene } from './LevelUpScene';
import type { ResultData } from './ResultScene';

// 一局玩法的编排者：创建地图与实体，驱动射击、矿灯、碰撞、受伤、经验升级、刷怪与结束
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
    private walls: Phaser.Physics.Arcade.StaticGroup;
    private lantern: Lantern;
    // 本局矿灯统计：放下次数、取回次数、脉冲次数、脉冲命中与击杀
    private lanternStats = { placed: 0, retrieved: 0, pulses: 0, pulseKills: 0, pulseHits: 0 };
    // 射击累加器：持灯期间累计时间，满一个射击间隔就尝试开火
    private fireAccumulator = 0;
    // 本局局内时间（ms），所有实体计时以此为准；暂停期间不走
    private now = 0;
    // 正在等待玩家选择升级
    private levelUpOpen = false;
    private planner: PlannerState;
    // 升降梯门的撤离触发区（上墙中央）
    private liftZone: Phaser.GameObjects.Zone;
    private liftGlow: Phaser.GameObjects.Graphics;
    private liftDoor: Phaser.GameObjects.Rectangle;

    constructor() {
        super('RunScene');
    }

    create(): void {
        this.options = this.registry.get('options') as LaunchOptions;
        this.base = { ...TUNING };
        if (this.options.runSeconds) this.base.runSeconds = this.options.runSeconds;
        this.rng = createRng(this.options.seed || `${Date.now()}`);
        this.run = createRunState(this.base);
        this.tuning = applyUpgrades(this.base, this.run.levels);
        this.now = 0;
        this.fireAccumulator = 0;
        this.levelUpOpen = false;
        this.planner = createPlanner(SPAWN_SCRIPT);
        this.lanternStats = { placed: 0, retrieved: 0, pulses: 0, pulseKills: 0, pulseHits: 0 };
        this.timers = new TimerRegistry(this);
        resetEnemyIds();
        createBlockTextures(this);

        this.physics.world.setBounds(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
        this.physics.resume();
        this.buildArena();

        this.input2 = new InputSystem(this);
        this.player = new Player(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 + TILE * 2, 'block-player');
        this.lantern = new Lantern(this, 'block-lantern');
        this.enemies = this.physics.add.group({ runChildUpdate: false });
        this.sparks = this.physics.add.group({ classType: Spark, maxSize: this.base.maxSparks, runChildUpdate: false });
        this.shards = this.physics.add.group({ classType: XpShard, maxSize: this.base.maxShards, runChildUpdate: false });

        this.physics.add.collider(this.player, this.walls);
        this.physics.add.collider(this.enemies, this.walls);
        this.physics.add.overlap(this.sparks, this.enemies, (s, e) => this.onSparkHit(s as Spark, e as Crawler));
        this.physics.add.overlap(this.player, this.enemies, (_p, e) => this.onPlayerTouched(e as Crawler));
        this.physics.add.overlap(this.player, this.shards, (_p, s) => this.onShardPicked(s as XpShard));
        this.physics.add.overlap(this.player, this.liftZone, () => this.onReachLift());

        this.registry.set('phase', 'running');
        this.scene.launch('HudScene', { run: this.run, xpNeeded: () => this.xpNeeded(), runSeconds: this.base.runSeconds });
        this.scene.bringToTop('HudScene');


        if (__TEST_HOOKS__) {
            registerRunHooks({
                snapshot: () => this.snapshot(),
                pickUpgrade: (index) => (this.scene.get('LevelUpScene') as LevelUpScene).pick(index),
                setPlayerPosition: (x, y) => this.player.setPosition(x, y)
            });
        }
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            this.timers.clear();
            this.scene.stop('LevelUpScene');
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
        this.player.move(normalizeInput(input.x, input.y), this.tuning.playerSpeed);
        this.player.updateBlink(this.now);

        for (const obj of this.enemies.getChildren()) {
            (obj as Crawler).chase(this.player, this.now, this.tuning.crawlerSpeed);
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
        this.maybeOpenLevelUp();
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
                break;
            case 'pulse':
                this.firePulse();
                break;
            case 'retrieved':
                this.lanternStats.retrieved++;
                break;
            case 'noCharge':
                this.lantern.flashNoCharge();
                break;
            case 'spent':
            case 'charged':
            case 'tooFar':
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
        const center = this.lantern.pos;
        const victims = this.enemies.getChildren().map((o) => o as Crawler).filter((e) => distance(e, center) <= radius);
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
     * 外圈墙与四根立柱：灰盒阶段用色块绘制，碰撞体为静态 body。
     */
    private buildArena(): void {
        this.add.rectangle(ARENA.x, ARENA.y, ARENA.w, ARENA.h, COLORS.floor).setOrigin(0);
        this.walls = this.physics.add.staticGroup();
        for (const c of COLUMNS) {
            const col = this.walls.create(c.x + c.w / 2, c.y + c.h / 2, 'block-wall') as Phaser.Physics.Arcade.Image;
            col.setDisplaySize(c.w, c.h).refreshBody();
        }
        this.add.rectangle(0, 0, GAME_WIDTH, ARENA.y, COLORS.wall).setOrigin(0);
        this.add.rectangle(0, ARENA.y + ARENA.h, GAME_WIDTH, GAME_HEIGHT - ARENA.y - ARENA.h, COLORS.wall).setOrigin(0);
        this.add.rectangle(0, 0, ARENA.x, GAME_HEIGHT, COLORS.wall).setOrigin(0);
        this.add.rectangle(ARENA.x + ARENA.w, 0, GAME_WIDTH - ARENA.x - ARENA.w, GAME_HEIGHT, COLORS.wall).setOrigin(0);

        // 升降梯门：上墙中央，撤离阶段开门亮起；触发区为门前 24×16
        const gateX = GAME_WIDTH / 2;
        this.liftGlow = this.add.graphics().setDepth(1).setVisible(false).setBlendMode(Phaser.BlendModes.ADD);
        this.liftGlow.fillStyle(0xffd27a, 0.5).fillCircle(gateX, ARENA.y + 2, 30);
        this.liftDoor = this.add.rectangle(gateX, ARENA.y - 8, 24, 14, 0x15121b).setStrokeStyle(1, 0x8a7a5a).setDepth(1);
        this.liftZone = this.add.zone(gateX, ARENA.y + 8, 24, 16);
        this.physics.add.existing(this.liftZone, true);
    }

    /**
     * 按固定时间表刷怪；同侧刷新集中在离玩家较远的一边。
     */
    private updateSpawning(dt: number): void {
        const alive = { crawler: this.enemies.countActive(true), charger: 0 };
        const result = stepPlanner(this.planner, SPAWN_SCRIPT, this.run.elapsedMs, dt, alive, {
            runSeconds: this.base.runSeconds,
            maxEnemies: this.base.maxEnemies,
            chargers: false
        });
        this.planner = result.state;
        for (const order of result.orders) {
            const side = order.side === 'same' ? farSide(this.player) : undefined;
            for (let i = 0; i < order.count; i++) this.spawnCrawler(side);
        }
    }

    private spawnCrawler(side?: ReturnType<typeof farSide>): void {
        const p = pickEdgePoint(this.rng, this.player, this.tuning.spawnMinDistance, side);
        this.enemies.add(new Crawler(this, p.x, p.y, 'block-crawler', this.tuning.crawlerHp));
    }

    /**
     * 持灯射击：累加器满一个间隔后，向射程内最近的敌人发射一枚火星；没有目标时累加器停在间隔值，不会囤积多发。
     */
    private updateFiring(dt: number): void {
        this.fireAccumulator = Math.min(this.fireAccumulator + dt, this.tuning.fireIntervalMs);
        if (this.fireAccumulator < this.tuning.fireIntervalMs) return;
        const target = this.nearestEnemy(this.tuning.fireRange);
        if (!target) return;
        const spark = this.sparks.get(this.player.x, this.player.y, 'block-spark') as Spark | null;
        if (!spark) return;
        spark.fire(this.player, directionTo(this.player, target), this.tuning.sparkSpeed, this.tuning.pierce, this.now);
        this.fireAccumulator = 0;
        this.run.stats.shotsFired++;
    }

    private nearestEnemy(range: number): Crawler | null {
        let best: Crawler | null = null;
        let bestDist = range;
        for (const obj of this.enemies.getChildren()) {
            const e = obj as Crawler;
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
            const out = s.x < ARENA.x || s.x > ARENA.x + ARENA.w || s.y < ARENA.y || s.y > ARENA.y + ARENA.h;
            if (out || this.now - s.bornAt > this.tuning.sparkLifetimeMs) s.release();
        }
    }

    private onSparkHit(spark: Spark, enemy: Crawler): void {
        if (!spark.active || !enemy.active || spark.hitIds.has(enemy.enemyId)) return;
        spark.hitIds.add(enemy.enemyId);
        const dead = enemy.hit(this.tuning.sparkDamage, spark, 60, this.now);
        spark.pierceLeft--;
        if (spark.pierceLeft < 0) spark.release();
        if (dead) this.killEnemy(enemy);
    }

    /**
     * 击杀：掉落经验晶片并移除敌人（补怪由时间表负责）。
     */
    private killEnemy(enemy: Crawler): void {
        const shard = this.shards.get(enemy.x, enemy.y, 'block-shard') as XpShard | null;
        shard?.drop(enemy.x, enemy.y, 1);
        this.enemies.remove(enemy, true, true);
        this.run.stats.kills++;
    }

    private onShardPicked(shard: XpShard): void {
        if (!shard.active || !isLive(this.run)) return;
        shard.release();
        this.run.xp = addXp(this.run.xp, shard.value, this.base.xpBase, this.base.xpGrowth);
    }

    private xpNeeded(): number {
        return xpToLevel(this.run.xp.level, this.base.xpBase, this.base.xpGrowth);
    }

    /**
     * 有待选升级时暂停本局并打开三选一；全部满级时改为回 1 点生命、不暂停。
     */
    private maybeOpenLevelUp(): void {
        if (this.levelUpOpen || this.run.xp.pendingLevelUps <= 0 || !isLive(this.run)) return;
        if (allMaxed(this.run.levels)) {
            this.run.xp = { ...this.run.xp, pendingLevelUps: this.run.xp.pendingLevelUps - 1 };
            healPlayer(this.run, 1);
            return;
        }
        const choices = draftUpgrades(this.rng, this.run.levels);
        const phaseBefore = this.run.phase;
        this.levelUpOpen = true;
        this.registry.set('phase', 'levelup');
        this.scene.pause();
        this.scene.launch('LevelUpScene', {
            choices,
            levels: { ...this.run.levels },
            onPick: (index: number) => {
                const pick = choices[index];
                this.run.levels[pick.id]++;
                this.tuning = applyUpgrades(this.base, this.run.levels);
                this.run.xp = { ...this.run.xp, pendingLevelUps: this.run.xp.pendingLevelUps - 1 };
                this.levelUpOpen = false;
                this.registry.set('phase', phaseBefore);
                this.scene.stop('LevelUpScene');
                this.scene.resume();
            }
        });
        this.scene.bringToTop('LevelUpScene');
    }

    private onPlayerTouched(enemy: Crawler): void {
        if (!isLive(this.run) || this.player.isInvulnerable(this.now) || this.options.invincible) return;
        const died = damagePlayer(this.run, 1);
        this.player.startInvulnerable(this.now, this.tuning.invulnerableMs);
        this.cameras.main.shake(80, 0.004);
        (this.scene.get('HudScene') as HudScene).showDamageFrom(directionTo(this.player, enemy));
        if (died) this.onLost();
    }

    /**
     * 计时到点：铃声提示、升降梯门打开并亮起，怪物继续追击。
     */
    private onExtractStarted(): void {
        this.registry.set('phase', 'extract');
        this.liftDoor.setFillStyle(0xffe9a8);
        this.liftGlow.setVisible(true);
        this.tweens.add({ targets: this.liftGlow, alpha: 0.35, duration: 500, yoyo: true, repeat: -1 });
        this.cameras.main.flash(250, 255, 230, 160);
        (this.scene.get('HudScene') as HudScene).showExtract();
    }

    private onReachLift(): void {
        if (!extractRun(this.run)) return;
        this.finishRun(true);
    }

    private onLost(): void {
        this.finishRun(false);
    }

    /**
     * 结束一局：停住物理，打开结算页；结算页上的重开 / 回标题都走统一入口。
     */
    private finishRun(won: boolean): void {
        this.registry.set('phase', won ? 'won' : 'lost');
        this.physics.pause();
        this.player.setVelocity(0, 0);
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
     * 重开唯一入口：关闭所有并行场景后重启本场景，create 中全部局内对象重新创建。
     */
    restartRun(): void {
        this.scene.stop('ResultScene');
        this.scene.stop('LevelUpScene');
        this.scene.stop('HudScene');
        this.scene.restart();
    }

    quitToTitle(): void {
        this.scene.stop('ResultScene');
        this.scene.stop('LevelUpScene');
        this.scene.stop('HudScene');
        this.scene.start('TitleScene');
    }

    private snapshot(): Record<string, unknown> {
        const enemies = this.enemies.getChildren().map((obj) => {
            const e = obj as Crawler;
            return { id: e.enemyId, kind: e.kind, x: Math.round(e.x), y: Math.round(e.y), state: e.aiState() };
        });
        return {
            elapsedMs: Math.round(this.run.elapsedMs),
            hp: this.run.hp,
            maxHp: this.run.maxHp,
            player: { x: this.player.x, y: this.player.y, vx: this.player.body.velocity.x, vy: this.player.body.velocity.y, invulnerable: this.player.isInvulnerable(this.now) },
            players: this.children.list.filter((c) => c.name === 'player').length,
            enemies,
            sparks: this.sparks.countActive(true),
            shards: this.shards.countActive(true),
            shardList: this.shards.getChildren().filter((o) => o.active).map((o) => {
                const sh = o as XpShard;
                return { x: Math.round(sh.x), y: Math.round(sh.y) };
            }),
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
            runSeconds: this.base.runSeconds,
            lift: { x: GAME_WIDTH / 2, y: ARENA.y + 8 }
        };
    }
}
