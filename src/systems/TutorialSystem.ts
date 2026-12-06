import type { MessageKey } from '../i18n';

// 教学提示：每条提示每次页面会话只出现一次（重开不重复显示），按条件出现与消失
export type HintId = 'move' | 'place' | 'pulses' | 'retrieve' | 'levelup' | 'extract';

export const HINT_KEYS: Record<HintId, MessageKey> = {
    move: 'hint.move',
    place: 'hint.place',
    pulses: 'hint.pulses',
    retrieve: 'hint.retrieve',
    levelup: 'hint.levelup',
    extract: 'hint.extract'
};

export interface TutorialInput {
    // 本局累计移动时长（ms）
    movedMs: number;
    // 场上敌人数
    enemies: number;
    lanternMode: 'held_charging' | 'held_full' | 'placed' | 'placed_spent';
    // 玩家与放下的灯的距离（灯在手上时为 0）
    distanceToLantern: number;
    placedCount: number;
    retrievedCount: number;
    levelUpOpen: boolean;
    extracting: boolean;
}

// 本次页面会话中已经展示并完成过的提示
const completed = new Set<HintId>();

export function resetTutorialSession(): void {
    completed.clear();
}

/**
 * 依据当前状态决定应显示哪条提示（同一时刻只显示一条，按优先级）；
 * 满足消失条件的提示标记为已完成，之后不再出现。
 */
export function currentHint(input: TutorialInput): HintId | null {
    // 消失条件
    if (input.movedMs >= 1500) completed.add('move');
    if (input.placedCount > 0) completed.add('place');
    if (input.placedCount > 0 && (input.lanternMode === 'placed_spent' || input.retrievedCount > 0)) completed.add('pulses');
    if (input.retrievedCount > 0) completed.add('retrieve');

    const show = (id: HintId, when: boolean): boolean => when && !completed.has(id);
    if (show('extract', input.extracting)) return 'extract';
    if (show('levelup', input.levelUpOpen)) return 'levelup';
    if (show('move', true)) return 'move';
    if (show('place', input.enemies > 0 && input.lanternMode === 'held_full')) return 'place';
    if (show('pulses', input.lanternMode === 'placed')) return 'pulses';
    if (show('retrieve', !isHeldMode(input.lanternMode) && input.distanceToLantern > 30)) return 'retrieve';
    return null;
}

/**
 * 升级选择完成、撤离结束时由场景调用，标记一次性提示已完成。
 */
export function completeHint(id: HintId): void {
    completed.add(id);
}

function isHeldMode(mode: TutorialInput['lanternMode']): boolean {
    return mode === 'held_charging' || mode === 'held_full';
}
