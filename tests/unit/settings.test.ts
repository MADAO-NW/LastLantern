import { describe, expect, it } from 'vitest';
import { clampVolume, loadSettings, saveSettings, SETTINGS_KEY, type KeyValueStore } from '../../src/core/settings';

const memoryStore = (initial: Record<string, string> = {}): KeyValueStore & { data: Record<string, string> } => {
    const data = { ...initial };
    return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
};

describe('settings', () => {
    it('无存储时使用默认值并按浏览器语言选择', () => {
        expect(loadSettings(undefined, 'zh-CN')).toEqual({ volume: 7, locale: 'zh-CN' });
        expect(loadSettings(memoryStore(), 'en-GB')).toEqual({ volume: 7, locale: 'en' });
    });

    it('读写往返', () => {
        const store = memoryStore();
        saveSettings(store, { volume: 3, locale: 'zh-CN' });
        expect(loadSettings(store, 'en')).toEqual({ volume: 3, locale: 'zh-CN' });
    });

    it('内容损坏或字段非法时回落默认值', () => {
        expect(loadSettings(memoryStore({ [SETTINGS_KEY]: '{bad json' }), 'en')).toEqual({ volume: 7, locale: 'en' });
        expect(loadSettings(memoryStore({ [SETTINGS_KEY]: '{"volume":99,"locale":"fr"}' }), 'en')).toEqual({ volume: 7, locale: 'en' });
    });

    it('存储抛异常时不影响游戏', () => {
        const broken: KeyValueStore = {
            getItem: () => { throw new Error('denied'); },
            setItem: () => { throw new Error('quota'); }
        };
        expect(loadSettings(broken, 'en')).toEqual({ volume: 7, locale: 'en' });
        expect(() => saveSettings(broken, { volume: 1, locale: 'en' })).not.toThrow();
    });

    it('音量限制在 0–10 的整数', () => {
        expect(clampVolume(-3)).toBe(0);
        expect(clampVolume(4.6)).toBe(5);
        expect(clampVolume(42)).toBe(10);
    });
});
