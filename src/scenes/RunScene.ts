import Phaser from 'phaser';
import { TUNING, type Tuning } from '../config/tuning';
import { COLORS, GAME_HEIGHT, GAME_WIDTH, TILE } from '../config/display';
import { ARENA, COLUMNS, directionTo, distance, normalizeInput, pickEdgePoint } from '../core/geometry';
import { createRng, type Rng } from '../core/rng';
import { createRunState, damagePlayer, tickRun, type RunState } from '../core/runState';
import type { LaunchOptions } from '../core/launchOptions';
import { Player } from '../entities/Player';
import { Crawler, resetEnemyIds } from '../entities/Crawler';
import { Spark } from '../entities/Spark';
import { InputSystem } from '../systems/InputSystem';
import { TimerRegistry } from '../systems/TimerRegistry';
import { createBlockTextures } from '../ui/blockTextures';
import { registerRunHooks } from '../debug/testHooks';
import { HudScene } from './HudScene';

// 一局玩法的编排者：创建地图与实体，驱动射击、碰撞、受伤、刷怪与结束
export class RunScene extends Phaser.Scene {
    private tuning: Tuning;
    private rng: Rng;
    private run: RunState;
    private options: LaunchOptions;
    private input2: InputSystem;
    private timers: TimerRegistry;
    private player: Player;
    private enemies: Phaser.Physics.Arcade.Group;
    private sparks: Phaser.Physics.Arcade.Group;
    private walls: Phaser.Physics.Arcade.StaticGroup;
    // 射击累加器：持灯期间累计时间，满一个射击间隔就尝试开火
    private fireAccumulator = 0;
    // 本局局内时间（ms），所有实体计时以此为准
    private now = 0;

    constructor() {
        super('RunScene');
    }

    create(): void {
        this.options = this.registry.get('options') as LaunchOptions;
        this.tuning = { ...TUNING };
        if (this.options.runSeconds) this.tuning.runSeconds = this.options.runSeconds;
        this.rng = createRng(this.options.seed || `${Date.now()}`);
        this.run = createRunState(this.tuning);
        this.now = 0;
        this.fireAccumulator = 0;
        this.timers = new TimerRegistry(this);
        resetEnemyIds();
        createBlockTextures(this);

        this.physics.world.setBounds(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
        this.buildArena();

        this.input2 = new InputSystem(this);
        this.player = new Player(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 + TILE * 2, 'block-player');
        this.enemies = this.physics.add.group({ runChildUpdate: false });
        this.sparks = this.physics.add.group({ classType: Spark, maxSize: this.tuning.maxSparks, runChildUpdate: false });

        this.physics.add.collider(this.player, this.walls);
        this.physics.add.collider(this.enemies, this.walls);
        this.physics.add.overlap(this.sparks, this.enemies, (s, e) => this.onSparkHit(s as Spark, e as Crawler));
        this.physics.add.overlap(this.player, this.enemies, (_p, e) => this.onPlayerTouched(e as Crawler));

        this.spawnCrawler();

        this.registry.set('phase', 'running');
        this.scene.launch('HudScene', { run: this.run });
        this.scene.bringToTop('HudScene');

        this.input.keyboard!.on('keydown-R', () => {
            if (this.run.phase === 'lost') this.restartRun();
        });

        if (__TEST_HOOKS__) {
            registerRunHooks({
                snapshot: () => this.snapshot(),
                pickUpgrade: () => undefined,
                setPlayerPosition: (x, y) => this.player.setPosition(x, y)
            });
        }
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            this.timers.clear();
            if (__TEST_HOOKS__) registerRunHooks(null);
        });
    }

    update(_time: number, delta: number): void {
        const dt = tickRun(this.run, delta);
        if (this.run.phase === 'lost') {
            this.player.setVelocity(0, 0);
            return;
        }
        this.now += dt;

        const dir = normalizeInput(this.input2.direction().x, this.input2.direction().y);
        this.player.move(dir, this.tuning.playerSpeed);
        this.player.updateBlink(this.now);

        for (const obj of this.enemies.getChildren()) {
            (obj as Crawler).chase(this.player, this.now, this.tuning.crawlerSpeed);
        }

        this.updateFiring(dt);
        this.updateSparks();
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
    }

    private spawnCrawler(): void {
        const p = pickEdgePoint(this.rng, this.player, this.tuning.spawnMinDistance);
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
        spark.fire(this.player, directionTo(this.player, target), this.tuning.sparkSpeed, 0, this.now);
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
     * 击杀：移除敌人并从边缘补一只（M1 灰盒规则）。
     */
    private killEnemy(enemy: Crawler): void {
        this.enemies.remove(enemy, true, true);
        this.run.stats.kills++;
        this.spawnCrawler();
    }

    private onPlayerTouched(enemy: Crawler): void {
        if (this.run.phase !== 'running' || this.player.isInvulnerable(this.now) || this.options.invincible) return;
        const died = damagePlayer(this.run, 1);
        this.player.startInvulnerable(this.now, this.tuning.invulnerableMs);
        this.cameras.main.shake(80, 0.004);
        (this.scene.get('HudScene') as HudScene).showDamageFrom(directionTo(this.player, enemy));
        if (died) this.onLost();
    }

    private onLost(): void {
        this.registry.set('phase', 'lost');
        this.physics.pause();
        (this.scene.get('HudScene') as HudScene).showLost();
    }

    /**
     * 重开唯一入口：关闭并行 HUD 后重启本场景，create 中全部局内对象重新创建。
     */
    restartRun(): void {
        this.scene.stop('HudScene');
        this.scene.restart();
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
            shotsFired: this.run.stats.shotsFired,
            kills: this.run.stats.kills,
            activeTimers: this.timers.count(),
            runSeconds: this.tuning.runSeconds
        };
    }
}
