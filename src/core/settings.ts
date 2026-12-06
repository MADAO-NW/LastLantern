import { detectLocale, isLocale, type Locale } from '../i18n';

// localStorage 中保存设置的 key
export const SETTINGS_KEY = 'lastLantern.settings.v1';
// 音量档位上限（0–10）
export const MAX_VOLUME = 10;

export interface Settings {
    volume: number;
    locale: Locale;
}

// 可注入的存储接口，便于单测
export interface KeyValueStore {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
}

export function defaultSettings(browserLanguage: string | undefined): Settings {
    return { volume: 7, locale: detectLocale(browserLanguage) };
}

/**
 * 读取设置；存储不可用、内容损坏或字段非法时回落到默认值。
 */
export function loadSettings(store: KeyValueStore | undefined, browserLanguage: string | undefined): Settings {
    const fallback = defaultSettings(browserLanguage);
    if (!store) return fallback;
    try {
        const raw = store.getItem(SETTINGS_KEY);
        if (!raw) return fallback;
        const parsed = JSON.parse(raw) as Partial<Settings>;
        const volume = typeof parsed.volume === 'number' && Number.isInteger(parsed.volume) && parsed.volume >= 0 && parsed.volume <= MAX_VOLUME
            ? parsed.volume
            : fallback.volume;
        const locale = isLocale(parsed.locale) ? parsed.locale : fallback.locale;
        return { volume, locale };
    } catch {
        return fallback;
    }
}

/**
 * 保存设置；存储写入失败（隐私模式、配额）时静默忽略，不影响游戏。
 */
export function saveSettings(store: KeyValueStore | undefined, settings: Settings): void {
    if (!store) return;
    try {
        store.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
        // 存储不可用时只在本次会话内生效
    }
}

export function clampVolume(volume: number): number {
    return Math.max(0, Math.min(MAX_VOLUME, Math.round(volume)));
}
