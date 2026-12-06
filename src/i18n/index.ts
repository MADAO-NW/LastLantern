import { en, type MessageKey } from './en';
import { zhCN } from './zh-CN';

export type Locale = 'en' | 'zh-CN';
export type { MessageKey };

// 支持的语言及其词条表
const TABLES: Record<Locale, Record<MessageKey, string>> = { en, 'zh-CN': zhCN };
// 语言切换顺序
export const LOCALES: readonly Locale[] = ['en', 'zh-CN'];

// 当前语言
let current: Locale = 'en';
// 语言变化监听者
const listeners = new Set<(locale: Locale) => void>();

export function isLocale(value: unknown): value is Locale {
    return value === 'en' || value === 'zh-CN';
}

/**
 * 根据浏览器语言推断默认语言：zh 开头为简体中文，其余为英文。
 */
export function detectLocale(language: string | undefined): Locale {
    return language && language.toLowerCase().startsWith('zh') ? 'zh-CN' : 'en';
}

export function getLocale(): Locale {
    return current;
}

export function setLocale(locale: Locale): void {
    if (locale === current) return;
    current = locale;
    for (const listener of listeners) listener(locale);
}

export function nextLocale(locale: Locale): Locale {
    return LOCALES[(LOCALES.indexOf(locale) + 1) % LOCALES.length];
}

/**
 * 订阅语言变化，返回取消订阅函数（场景在 shutdown 时调用）。
 */
export function onLocaleChange(listener: (locale: Locale) => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

/**
 * 取当前语言的词条并替换 {name} 占位符。
 */
export function t(key: MessageKey, params?: Record<string, string | number>): string {
    const template = TABLES[current][key] ?? key;
    if (!params) return template;
    return template.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));
}

export function tables(): Readonly<Record<Locale, Record<MessageKey, string>>> {
    return TABLES;
}
