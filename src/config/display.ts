// 画面与渲染常量：逻辑分辨率与瓦片尺寸
export const GAME_WIDTH = 480;
// 逻辑分辨率高度
export const GAME_HEIGHT = 270;
// 瓦片边长（px）
export const TILE = 16;
// 字体族名（与 BootScene 加载的字体 key 一致）
export const FONT_FAMILY = 'FusionPixel';
// 字体文件相对路径
export const FONT_URL = 'assets/fonts/fusion-pixel-12px-proportional-zh_hans.otf.woff2';
// 文字基础字号（点阵字体只用整数倍）
export const FONT_SIZE = 12;

// 调色板
export const COLORS = {
    background: 0x14101a,
    text: '#f4e9d0',
    textDim: '#9c8f7a',
    accent: '#ffcc55',
    danger: '#ff5a4f',
    lantern: 0xffcc55,
    lanternGlow: 0xffaa33,
    player: 0x6fc3ff,
    crawler: 0x7ac46a,
    charger: 0xd0553f,
    wall: 0x3a3045,
    floor: 0x241d2c,
    spark: 0xffe08a,
    shard: 0x8ff0ff
} as const;
