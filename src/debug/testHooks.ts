import type Phaser from 'phaser';
import { getLocale } from '../i18n';
import { FONT_FAMILY } from '../config/display';

// 测试构建暴露给 Playwright 的只读接口；正式构建中不会被引用，整个模块被 tree-shaking 去除
export interface TestHooks {
    ready: boolean;
    scene(): string[];
    snapshot(): Record<string, unknown>;
    renderer(): 'WEBGL' | 'CANVAS';
    fontReady(): boolean;
    pickUpgrade(index: number): void;
    setPlayerPosition(x: number, y: number): void;
}

declare global {
    interface Window {
        __LL__?: TestHooks;
    }
}

// RunScene 注册的快照与指令提供者
export interface RunHooks {
    snapshot(): Record<string, unknown>;
    pickUpgrade(index: number): void;
    setPlayerPosition(x: number, y: number): void;
}

// 当前局的提供者（RunScene create 时注册、shutdown 时清除）
let runHooks: RunHooks | null = null;

export function registerRunHooks(hooks: RunHooks | null): void {
    runHooks = hooks;
}

export function installTestHooks(game: Phaser.Game): void {
    const hooks: TestHooks = {
        ready: false,
        scene: () => game.scene.getScenes(true).map((s) => s.sys.settings.key),
        snapshot: () => ({
            phase: game.registry.get('phase') ?? 'boot',
            locale: getLocale(),
            volume: game.registry.get('volume'),
            ...(runHooks ? runHooks.snapshot() : {})
        }),
        renderer: () => (game.renderer.type === 2 ? 'WEBGL' : 'CANVAS'),
        fontReady: () => document.fonts.check(`12px ${FONT_FAMILY}`, '矿灯'),
        pickUpgrade: (index) => {
            runHooks?.pickUpgrade(index);
        },
        setPlayerPosition: (x, y) => {
            runHooks?.setPlayerPosition(x, y);
        }
    };
    window.__LL__ = hooks;
    // BootScene 完成字体与图集加载后写入 booted，此时测试才能开始断言
    game.registry.events.on('setdata', (_parent: unknown, key: string) => {
        if (key === 'booted') hooks.ready = true;
    });
}
