import { describe, expect, it } from 'vitest';
import { en } from '../../src/i18n/en';
import { zhCN } from '../../src/i18n/zh-CN';
import { detectLocale, nextLocale, onLocaleChange, setLocale, t } from '../../src/i18n';
import { readWoff2Codepoints } from '../../scripts/font-coverage.mjs';

const FONT = 'public/assets/fonts/fusion-pixel-12px-proportional-zh_hans.otf.woff2';
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('i18n 词条', () => {
    it('中英文 key 集合完全一致', () => {
        expect(Object.keys(zhCN).sort()).toEqual(Object.keys(en).sort());
    });

    it('占位符在两种语言中一致', () => {
        for (const key of Object.keys(en) as (keyof typeof en)[]) {
            expect(placeholders(zhCN[key]), key).toEqual(placeholders(en[key]));
        }
    });

    it('没有空字符串', () => {
        for (const table of [en, zhCN]) {
            for (const [key, value] of Object.entries(table)) expect(value.trim(), key).not.toBe('');
        }
    });

    it('字体覆盖全部词条字符', () => {
        const codepoints: Set<number> = readWoff2Codepoints(FONT);
        expect(codepoints.size).toBeGreaterThan(20000);
        const missing = new Set<string>();
        for (const table of [en, zhCN]) {
            for (const value of Object.values(table)) {
                for (const ch of value) if (!codepoints.has(ch.codePointAt(0)!)) missing.add(ch);
            }
        }
        expect([...missing]).toEqual([]);
    });
});

describe('i18n 运行时', () => {
    it('按浏览器语言推断默认语言', () => {
        expect(detectLocale('zh-CN')).toBe('zh-CN');
        expect(detectLocale('zh-TW')).toBe('zh-CN');
        expect(detectLocale('en-US')).toBe('en');
        expect(detectLocale(undefined)).toBe('en');
    });

    it('切换语言并通知订阅者，占位符被替换', () => {
        setLocale('en');
        const seen: string[] = [];
        const off = onLocaleChange((l) => seen.push(l));
        setLocale(nextLocale('en'));
        expect(seen).toEqual(['zh-CN']);
        expect(t('result.kills', { kills: 7 })).toBe('击败敌人：7');
        off();
        setLocale('en');
        expect(seen).toEqual(['zh-CN']);
        expect(t('result.kills', { kills: 7 })).toBe('Enemies defeated: 7');
    });
});
