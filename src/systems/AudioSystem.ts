import Phaser from 'phaser';
import { MAX_VOLUME } from '../core/settings';

export type Sfx =
    | 'spark' | 'hit' | 'enemyDie' | 'playerHurt' | 'placeLantern' | 'pulse' | 'retrieve'
    | 'noCharge' | 'pickup' | 'levelUp' | 'bell' | 'win' | 'lose' | 'charge' | 'ui';

// 同一音效的最短触发间隔（ms）：怪多时合并重复触发，防止爆音
const MIN_GAP_MS = 50;

/**
 * 程序合成音效：复用 Phaser 的 WebAudio 上下文，所有音效走一个主音量节点。
 * 浏览器在首次用户输入前不允许发声，Phaser 会在首次输入时自动解锁上下文。
 */
export class AudioSystem {
    private readonly ctx: AudioContext | null;
    private readonly master: GainNode | null;
    private noise: AudioBuffer | null = null;
    private readonly lastPlayed = new Map<Sfx, number>();
    // 测试与调试统计：每种音效实际播放次数
    readonly counts: Partial<Record<Sfx, number>> = {};

    constructor(game: Phaser.Game) {
        const manager = game.sound as Phaser.Sound.WebAudioSoundManager;
        this.ctx = 'context' in manager && manager.context ? manager.context : null;
        if (this.ctx) {
            this.master = this.ctx.createGain();
            this.master.connect(manager.destination ?? this.ctx.destination);
        } else {
            this.master = null;
        }
    }

    setVolume(level: number): void {
        if (!this.master || !this.ctx) return;
        const v = Math.max(0, Math.min(MAX_VOLUME, level)) / MAX_VOLUME;
        // 平方曲线更接近人耳感知
        this.master.gain.setValueAtTime(v * v * 0.6, this.ctx.currentTime);
    }

    play(name: Sfx): void {
        const ctx = this.ctx;
        const now = performance.now();
        const last = this.lastPlayed.get(name) ?? -Infinity;
        if (now - last < MIN_GAP_MS) return;
        this.lastPlayed.set(name, now);
        this.counts[name] = (this.counts[name] ?? 0) + 1;
        if (!ctx || !this.master || ctx.state !== 'running') return;
        const t = ctx.currentTime;
        switch (name) {
            case 'spark': return this.tone('square', 880, 1320, 0.05, 0.08, t);
            case 'hit': return this.burst(0.04, 1800, 0.12, t);
            case 'enemyDie': this.tone('square', 300, 90, 0.12, 0.12, t); return this.burst(0.08, 900, 0.1, t);
            case 'playerHurt': this.tone('sawtooth', 220, 110, 0.18, 0.2, t); return this.burst(0.1, 600, 0.12, t);
            case 'placeLantern': return this.tone('triangle', 330, 520, 0.12, 0.18, t);
            case 'pulse': this.tone('sine', 140, 60, 0.3, 0.3, t); return this.burst(0.15, 400, 0.08, t);
            case 'retrieve': return this.tone('triangle', 520, 780, 0.1, 0.16, t);
            case 'noCharge': return this.tone('square', 160, 150, 0.08, 0.08, t);
            case 'pickup': return this.tone('sine', 1200, 1600, 0.05, 0.06, t);
            case 'levelUp': [523, 659, 784].forEach((f, i) => this.tone('triangle', f, f, 0.12, 0.14, t + i * 0.08)); return;
            case 'bell': [0, 0.5, 1].forEach((d) => { this.tone('sine', 880, 870, 1.2, 0.22, t + d); this.tone('sine', 1320, 1300, 0.8, 0.08, t + d); }); return;
            case 'win': [523, 659, 784, 1047].forEach((f, i) => this.tone('triangle', f, f, 0.2, 0.16, t + i * 0.12)); return;
            case 'lose': [392, 330, 262, 196].forEach((f, i) => this.tone('sawtooth', f, f * 0.98, 0.25, 0.12, t + i * 0.16)); return;
            case 'charge': return this.tone('sawtooth', 120, 260, 0.25, 0.12, t);
            case 'ui': return this.tone('square', 660, 660, 0.03, 0.06, t);
        }
    }

    /**
     * 单个振荡器：频率从 from 滑到 to，指数衰减包络。
     */
    private tone(type: OscillatorType, from: number, to: number, duration: number, gain: number, at: number): void {
        const ctx = this.ctx!;
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(from, at);
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + duration);
        env.gain.setValueAtTime(0.0001, at);
        env.gain.exponentialRampToValueAtTime(gain, at + 0.005);
        env.gain.exponentialRampToValueAtTime(0.0001, at + duration);
        osc.connect(env).connect(this.master!);
        osc.start(at);
        osc.stop(at + duration + 0.02);
    }

    /**
     * 噪声爆破：白噪声经低通滤波，用于打击与冲击声。
     */
    private burst(duration: number, cutoff: number, gain: number, at: number): void {
        const ctx = this.ctx!;
        if (!this.noise) {
            const length = Math.floor(ctx.sampleRate * 0.5);
            this.noise = ctx.createBuffer(1, length, ctx.sampleRate);
            const data = this.noise.getChannelData(0);
            // 固定伪随机序列，保证每次生成的噪声一致
            let seed = 1;
            for (let i = 0; i < length; i++) {
                seed = (seed * 16807) % 2147483647;
                data[i] = (seed / 2147483647) * 2 - 1;
            }
        }
        const src = ctx.createBufferSource();
        src.buffer = this.noise;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(cutoff, at);
        const env = ctx.createGain();
        env.gain.setValueAtTime(gain, at);
        env.gain.exponentialRampToValueAtTime(0.0001, at + duration);
        src.connect(filter).connect(env).connect(this.master!);
        src.start(at);
        src.stop(at + duration + 0.02);
    }
}

// 全局唯一音频系统（由 main.ts 创建）
let instance: AudioSystem | null = null;

export function initAudio(game: Phaser.Game, volume: number): AudioSystem {
    instance = new AudioSystem(game);
    instance.setVolume(volume);
    return instance;
}

export function sfx(name: Sfx): void {
    instance?.play(name);
}

export function setMasterVolume(level: number): void {
    instance?.setVolume(level);
}

export function audioCounts(): Partial<Record<Sfx, number>> {
    return instance ? { ...instance.counts } : {};
}
