import type Phaser from 'phaser';
import { getLocale } from '../i18n';
import { clampVolume, saveSettings } from '../core/settings';

/**
 * 把注册表中的音量与当前语言写入 localStorage，并同步主音量。
 */
export function persistSettings(registry: Phaser.Data.DataManager): void {
    const volume = clampVolume(Number(registry.get('volume') ?? 7));
    saveSettings(safeLocalStorage(), { volume, locale: getLocale() });
}

/**
 * 读取 localStorage；部分浏览器隐私模式下访问会抛异常，此时返回 undefined。
 */
export function safeLocalStorage(): Storage | undefined {
    try {
        return window.localStorage;
    } catch {
        return undefined;
    }
}
