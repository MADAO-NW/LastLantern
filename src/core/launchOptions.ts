import { isLocale, type Locale } from '../i18n';

// 只在测试构建中生效的 URL 参数
export interface LaunchOptions {
    seed: string;
    runSeconds: number | null;
    invincible: boolean;
    locale: Locale | null;
    skipTitle: boolean;
}

/**
 * 解析 URL 参数；正式构建（testHooks=false）一律返回默认值，玩家无法通过 URL 改变玩法。
 */
export function parseLaunchOptions(search: string, testHooks: boolean): LaunchOptions {
    const defaults: LaunchOptions = { seed: '', runSeconds: null, invincible: false, locale: null, skipTitle: false };
    if (!testHooks) return defaults;
    const params = new URLSearchParams(search);
    const runSeconds = Number(params.get('runSeconds'));
    const locale = params.get('locale');
    return {
        seed: params.get('seed') ?? '',
        runSeconds: Number.isFinite(runSeconds) && runSeconds > 0 ? runSeconds : null,
        invincible: params.get('invincible') === '1',
        locale: isLocale(locale) ? locale : null,
        skipTitle: params.get('skipTitle') === '1'
    };
}
