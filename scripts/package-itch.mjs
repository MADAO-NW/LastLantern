// 打包 itch.io HTML5 上传包：把 dist/ 里的内容（不含 dist 目录本身）压成 ZIP，使 index.html 位于 ZIP 根目录，
// 并按 itch.io 的 ZIP 要求与“文件名区分大小写”的常见坑做校验。用法：npm run package:itch
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

// 正式构建输出目录
const DIST = 'dist';
// 上传包输出目录（已在 .gitignore 中）
const OUT_DIR = 'artifacts/itch';
// itch.io ZIP 限制：https://itch.io/docs/creators/html5#zip-file-requirements
const LIMITS = { files: 1000, pathLength: 240, totalBytes: 500 * 1024 * 1024, fileBytes: 200 * 1024 * 1024 };

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    console.error('dist/index.html 不存在，请先运行 npm run build');
    process.exit(1);
}

const { version } = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const zipPath = path.resolve(OUT_DIR, `last-lantern-v${version}-html5.zip`);
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.rmSync(zipPath, { force: true });
// -X 不写入 macOS 扩展属性；排除隐藏文件（如 .DS_Store）
execFileSync('zip', ['-r', '-X', '-q', zipPath, '.', '-x', '.*', '*/.*'], { cwd: DIST });

const problems = [];
const entries = execFileSync('unzip', ['-Z1', zipPath], { encoding: 'utf8' }).split('\n').filter((e) => e && !e.endsWith('/'));
if (!entries.includes('index.html')) problems.push('ZIP 根目录缺少 index.html');
if (entries.length > LIMITS.files) problems.push(`文件数 ${entries.length} 超过 ${LIMITS.files}`);
let total = 0;
for (const entry of entries) {
    if (entry.length > LIMITS.pathLength) problems.push(`路径过长（${entry.length}）：${entry}`);
    const size = fs.statSync(path.join(DIST, entry)).size;
    total += size;
    if (size > LIMITS.fileBytes) problems.push(`单文件超过 200 MB：${entry}`);
}
if (total > LIMITS.totalBytes) problems.push(`解压后总大小超过 500 MB`);

// itch 的文件服务器区分大小写：index.html 与 JS 中引用的每个相对资源路径都必须与 ZIP 内文件名逐字一致
const entrySet = new Set(entries);
const html = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
const refs = new Set([...html.matchAll(/(?:src|href)="\.\/([^"]+)"/g)].map((m) => m[1]));
for (const entry of entries.filter((e) => e.endsWith('.js'))) {
    const js = fs.readFileSync(path.join(DIST, entry), 'utf8');
    for (const m of js.matchAll(/["'`](assets\/[\w./-]+\.(?:png|json|woff2|js|css))["'`]/g)) refs.add(m[1]);
}
for (const ref of refs) {
    if (!entrySet.has(ref)) problems.push(`引用的资源不在 ZIP 中（或大小写不一致）：${ref}`);
}

if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
}
const zipBytes = fs.statSync(zipPath).size;
console.log(`itch 上传包已生成：${path.relative(process.cwd(), zipPath)}`);
console.log(`  ${entries.length} 个文件，解压后 ${(total / 1048576).toFixed(2)} MB，ZIP ${(zipBytes / 1048576).toFixed(2)} MB；校验 ${refs.size} 个资源引用通过`);
