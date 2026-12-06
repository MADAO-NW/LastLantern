// 种子随机数：mulberry32，整局唯一随机源，保证固定种子下行为可复现
export interface Rng {
    next(): number;
    int(min: number, max: number): number;
    range(min: number, max: number): number;
    pick<T>(items: readonly T[]): T;
}

/**
 * 把任意字符串种子散列为 32 位整数（FNV-1a）。
 */
export function hashSeed(seed: string): number {
    let h = 0x811c9dc5;
    for (let i = 0; i < seed.length; i++) {
        h ^= seed.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
}

export function createRng(seed: string): Rng {
    let state = hashSeed(seed);
    const next = (): number => {
        state = (state + 0x6d2b79f5) >>> 0;
        let r = state;
        r = Math.imul(r ^ (r >>> 15), r | 1);
        r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
        return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
    return {
        next,
        int: (min, max) => min + Math.floor(next() * (max - min + 1)),
        range: (min, max) => min + next() * (max - min),
        pick: (items) => {
            if (items.length === 0) throw new Error('pick 不能用于空数组');
            return items[Math.floor(next() * items.length)];
        }
    };
}
