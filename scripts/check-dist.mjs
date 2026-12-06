// 正式构建产物清洁检查：不得包含测试钩子与模板上报地址，体积不超过预算
import fs from 'node:fs';
import path from 'node:path';

// 正式构建输出目录
const DIST = 'dist';
// 禁止出现在正式产物中的字符串
const FORBIDDEN = ['__LL__', 'gryzor'];
// dist 总体积上限（字节）
const MAX_BYTES = 4 * 1024 * 1024;

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    console.error('dist/index.html 不存在，请先运行 npm run build');
    process.exit(1);
}

const files = [];
const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else files.push(full);
    }
};
walk(DIST);

let total = 0;
const problems = [];
for (const file of files) {
    const size = fs.statSync(file).size;
    total += size;
    if (/\.(js|html|css|json)$/.test(file)) {
        const text = fs.readFileSync(file, 'utf8');
        for (const word of FORBIDDEN) {
            if (text.includes(word)) problems.push(`${file} 包含 ${word}`);
        }
    }
}
const html = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
if (/(src|href)="\/(?!\/)/.test(html)) problems.push('dist/index.html 存在绝对路径资源引用');
if (total > MAX_BYTES) problems.push(`dist 体积 ${(total / 1048576).toFixed(2)} MB 超过 4 MB`);

if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
}
console.log(`dist 检查通过：${files.length} 个文件，${(total / 1048576).toFixed(2)} MB`);
