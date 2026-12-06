// 把正式构建 dist/ 复制到 dist-test/prod/，让 E2E 在同一个预览服务器上验证正式产物的运行时行为
import fs from 'node:fs';

if (!fs.existsSync('dist/index.html')) {
    console.error('dist/index.html 不存在，请先运行 npm run build');
    process.exit(1);
}
if (!fs.existsSync('dist-test/index.html')) {
    console.error('dist-test/index.html 不存在，请先运行 npm run build:test');
    process.exit(1);
}
fs.rmSync('dist-test/prod', { recursive: true, force: true });
fs.cpSync('dist', 'dist-test/prod', { recursive: true });
console.log('已复制 dist/ → dist-test/prod/');
