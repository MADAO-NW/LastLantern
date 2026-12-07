// 生成 itch.io 商店封面 docs/itch/cover.png（630×500，itch 推荐的 315:250 比例）。
// 只用游戏自带的 CC0 图集与 OFL 点阵字体，在 Playwright Chromium 的 canvas 中按固定坐标绘制后截图，结果可重复生成。
// 构图：矿工在左下回头看着落在怪群里的矿灯，冲锋怪的红色轨迹指向矿工，上方留出标题。用法：npm run cover
import fs from 'node:fs';
import { chromium } from '@playwright/test';

// 输出路径
const OUT = 'docs/itch/cover.png';
// 封面像素尺寸（逻辑画布 315×250 按 2 倍最近邻放大）
const WIDTH = 630;
const HEIGHT = 500;

const atlasPng = fs.readFileSync('public/assets/atlas.png').toString('base64');
const atlasJson = fs.readFileSync('public/assets/atlas.json', 'utf8');
const font = fs.readFileSync('public/assets/fonts/fusion-pixel-12px-proportional-zh_hans.otf.woff2').toString('base64');

const html = `<!doctype html>
<html><head><meta charset="UTF-8" />
<style>
    @font-face { font-family: FusionPixel; src: url(data:font/woff2;base64,${font}) format('woff2'); }
    html, body { margin: 0; background: #000; }
    canvas { display: block; }
</style></head>
<body><canvas id="cover" width="${WIDTH}" height="${HEIGHT}"></canvas>
<script>
(async () => {
    const FRAMES = ${atlasJson}.frames;
    const atlas = new Image();
    atlas.src = 'data:image/png;base64,${atlasPng}';
    await atlas.decode();
    await document.fonts.load('48px FusionPixel');
    await document.fonts.load('36px FusionPixel', '矿灯未熄');

    // 逻辑画布：与游戏同样的 16px 瓦片像素密度
    const W = 315, H = 250;
    const low = document.createElement('canvas');
    low.width = W; low.height = H;
    const g = low.getContext('2d');
    g.imageSmoothingEnabled = false;

    // 固定种子的线性同余随机数：地砖花纹每次生成一致
    let seed = 20261207;
    const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

    const sprite = (name, x, y, flip = false) => {
        const f = FRAMES[name].frame;
        const dx = Math.round(x - f.w / 2), dy = Math.round(y - f.h);
        if (!flip) { g.drawImage(atlas, f.x, f.y, f.w, f.h, dx, dy, f.w, f.h); return; }
        g.save(); g.translate(dx + f.w, dy); g.scale(-1, 1);
        g.drawImage(atlas, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h);
        g.restore();
    };
    const tile = (name, x, y) => {
        const f = FRAMES[name].frame;
        g.drawImage(atlas, f.x, f.y, f.w, f.h, x, y, f.w, f.h);
    };

    // 1. 矿厅：顶部留黑作标题区，墙在 y=64..96，下方铺地砖
    g.fillStyle = '#0b090e';
    g.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 16) {
        tile('wall_top_mid', x, 64);
        tile('wall_mid', x, 80);
    }
    tile('wall_banner_red', 48, 80);
    tile('wall_banner_red', 256, 80);
    for (let y = 96; y < H; y += 16) {
        for (let x = 0; x < W; x += 16) {
            const r = rand();
            tile(r < 0.85 ? 'floor_1' : 'floor_' + (2 + Math.floor(rand() * 7)), x, y);
        }
    }
    sprite('column', 296, 214);
    sprite('column', 22, 150);

    // 2. 角色：灯在右侧怪群中，矿工在左下朝右回望，冲锋怪在右上蓄力
    const lantern = { x: 196, y: 170 };
    const miner = { x: 74, y: 206 };
    const charger = { x: 268, y: 122 };
    const zombies = [
        [150, 150], [160, 196], [176, 128], [214, 122], [244, 158],
        [238, 204], [206, 222], [140, 176], [258, 186], [180, 238]
    ];
    zombies.forEach(([x, y], i) => sprite('tiny_zombie_run_anim_f' + (i % 4), x, y, x > lantern.x));
    [[186, 182], [214, 160], [204, 190], [172, 166]].forEach(([x, y], i) => sprite('coin_anim_f' + i, x, y));
    sprite('masked_orc_idle_anim_f0', charger.x, charger.y, true);
    sprite('dwarf_m_run_anim_f1', miner.x, miner.y);
    sprite('flask_yellow', lantern.x, lantern.y + 6);

    // 3. 黑暗遮罩：只在矿灯、矿工与冲锋怪周围透光（冲锋怪要看得清，才读得出威胁）
    const dark = document.createElement('canvas');
    dark.width = W; dark.height = H;
    const d = dark.getContext('2d');
    d.fillStyle = 'rgba(6, 4, 10, 0.82)';
    d.fillRect(0, 0, W, H);
    d.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r) => {
        const grad = d.createRadialGradient(x, y, r * 0.35, x, y, r);
        grad.addColorStop(0, 'rgba(0,0,0,1)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        d.fillStyle = grad;
        d.fillRect(x - r, y - r, r * 2, r * 2);
    };
    hole(lantern.x, lantern.y, 96);
    hole(miner.x, miner.y - 12, 34);
    hole(charger.x, charger.y - 12, 30);
    g.drawImage(dark, 0, 0);

    // 4. 光与信号：与游戏同色的叠加光圈、脉冲环、余量格，冲锋怪的红色轨迹与感叹号
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = 'rgba(255, 170, 51, 0.12)';
    g.beginPath(); g.arc(lantern.x, lantern.y, 64, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255, 170, 51, 0.10)';
    g.beginPath(); g.arc(lantern.x, lantern.y, 35, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'source-over';
    g.lineWidth = 1;
    g.strokeStyle = 'rgba(255, 204, 85, 0.85)';
    g.beginPath(); g.arc(lantern.x + 0.5, lantern.y + 0.5, 46, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(255, 204, 85, 0.35)';
    g.beginPath(); g.arc(lantern.x + 0.5, lantern.y + 0.5, 64, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 3; i++) {
        g.fillStyle = i < 2 ? '#ffcc55' : '#4a4038';
        g.fillRect(lantern.x - 6 + i * 4, lantern.y - 18, 3, 3);
    }
    const dx = miner.x - charger.x, dy = miner.y - 6 - charger.y;
    const len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
    const sx = charger.x, sy = charger.y - 4, ex = sx + ux * 150, ey = sy + uy * 150;
    const nx = -uy * 6, ny = ux * 6;
    g.fillStyle = 'rgba(255, 59, 48, 0.38)';
    g.beginPath();
    g.moveTo(sx + nx, sy + ny); g.lineTo(ex + nx, ey + ny); g.lineTo(ex - nx, ey - ny); g.lineTo(sx - nx, sy - ny);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255, 107, 90, 1)';
    g.beginPath(); g.arc(Math.round(ex) + 0.5, Math.round(ey) + 0.5, 5, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#ffe08a';
    g.fillRect(charger.x - 1, charger.y - 33, 2, 5);
    g.fillRect(charger.x - 1, charger.y - 26, 2, 2);

    // 5. 放大到最终尺寸，再以整数倍字号绘制标题，保证点阵字体清晰
    const canvas = document.getElementById('cover');
    const c = canvas.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.drawImage(low, 0, 0, ${WIDTH}, ${HEIGHT});
    c.textAlign = 'center';
    c.textBaseline = 'top';
    const title = (text, size, y, color) => {
        c.font = size + 'px FusionPixel';
        c.fillStyle = '#000000';
        c.fillText(text, ${WIDTH / 2} + size / 12, y + size / 12);
        c.fillStyle = color;
        c.fillText(text, ${WIDTH / 2}, y);
    };
    title('LAST LANTERN', 48, 14, '#ffcc55');
    title('矿灯未熄', 36, 72, '#f4e9d0');
    window.coverDone = true;
})().catch((e) => { window.coverError = String(e); });
</script></body></html>`;

const browser = await chromium.launch();
try {
    const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 });
    await page.setContent(html);
    await page.waitForFunction(() => window.coverDone === true || typeof window.coverError === 'string');
    const error = await page.evaluate(() => window.coverError);
    if (error) throw new Error(error);
    fs.mkdirSync('docs/itch', { recursive: true });
    await page.locator('#cover').screenshot({ path: OUT });
    console.log(`封面已生成：${OUT}（${WIDTH}×${HEIGHT}）`);
} finally {
    await browser.close();
}
