// 从 assets-src 中的 0x72 DungeonTileset II 原包生成 Phaser JSON Hash 图集
// 用法：npm run atlas（只在素材变更时运行，生成结果提交到 public/assets/）
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// 素材原包路径（不提交到仓库）
const ZIP = 'assets-src/0x72_DungeonTilesetII_v1.7.zip';
// 包内根目录名
const ROOT = '0x72_DungeonTilesetII_v1.7';
// 输出目录
const OUT = 'public/assets';
// 项目实际使用的帧：精确名或前缀（以 * 结尾）
const WHITELIST = [
    'dwarf_m_*',
    'tiny_zombie_*',
    'masked_orc_*',
    'floor_1', 'floor_2', 'floor_3', 'floor_4', 'floor_5', 'floor_6', 'floor_7', 'floor_8',
    'wall_left', 'wall_mid', 'wall_right', 'wall_top_left', 'wall_top_mid', 'wall_top_right',
    'wall_edge_left', 'wall_edge_right', 'wall_edge_bottom_left', 'wall_edge_bottom_right',
    'wall_edge_mid_left', 'wall_edge_mid_right', 'wall_edge_top_left', 'wall_edge_top_right',
    'wall_banner_blue', 'wall_banner_red',
    'column', 'column_wall',
    'doors_*',
    'ui_heart_*',
    'skull',
    'coin_anim_*',
    'flask_yellow', 'flask_big_yellow'
];

if (!fs.existsSync(ZIP)) {
    console.error(`缺少素材原包：${ZIP}`);
    process.exit(1);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'll-atlas-'));
try {
    execFileSync('unzip', ['-q', '-o', ZIP, `${ROOT}/${ROOT}.png`, `${ROOT}/tile_list_v1.7`, `${ROOT}/README`, '-d', tmp]);
    const list = fs.readFileSync(path.join(tmp, ROOT, 'tile_list_v1.7'), 'utf8');
    const frames = {};
    for (const raw of list.split(/\r?\n/)) {
        const line = raw.trim();
        if (!line) continue;
        const parts = line.split(/\s+/);
        if (parts.length !== 5) throw new Error(`tile_list 行格式异常：${line}`);
        const [name, x, y, w, h] = [parts[0], ...parts.slice(1).map(Number)];
        const wanted = WHITELIST.some((p) => (p.endsWith('*') ? name.startsWith(p.slice(0, -1)) : name === p));
        if (!wanted) continue;
        frames[name] = {
            frame: { x, y, w, h },
            rotated: false,
            trimmed: false,
            spriteSourceSize: { x: 0, y: 0, w, h },
            sourceSize: { w, h }
        };
    }
    const missing = WHITELIST.filter((p) => !p.endsWith('*') && !frames[p]);
    if (missing.length) throw new Error(`白名单中的帧不存在：${missing.join(', ')}`);

    fs.mkdirSync(path.join(OUT, 'licenses'), { recursive: true });
    fs.copyFileSync(path.join(tmp, ROOT, `${ROOT}.png`), path.join(OUT, 'atlas.png'));
    fs.copyFileSync(path.join(tmp, ROOT, 'README'), path.join(OUT, 'licenses', '0x72-README.txt'));
    const sorted = Object.fromEntries(Object.keys(frames).sort().map((k) => [k, frames[k]]));
    const atlas = {
        frames: sorted,
        meta: {
            app: 'scripts/build-atlas.mjs',
            image: 'atlas.png',
            size: { w: 512, h: 512 },
            scale: '1',
            source: '0x72 DungeonTileset II v1.7 (CC0) https://0x72.itch.io/dungeontileset-ii'
        }
    };
    fs.writeFileSync(path.join(OUT, 'atlas.json'), JSON.stringify(atlas, null, 1) + '\n');
    console.log(`atlas.json 已生成：${Object.keys(frames).length} 帧`);
} finally {
    fs.rmSync(tmp, { recursive: true, force: true });
}
