// 准备 E2E 预览服务器的附加内容：
// 1. 把正式构建 dist/ 复制到 dist-test/prod/，让 E2E 在同一个预览服务器上验证正式产物的运行时行为；
// 2. 写入模拟 itch.io 外层页面 dist-test/itch-parent.html，供 itch-embed.spec.ts 做跨站 iframe 嵌入测试
import fs from 'node:fs';

// 模拟 itch.io 外层页面：可滚动的长页面 + 960×540 跨站 iframe。
// 通过 localhost 打开本页，iframe 指向同端口的 127.0.0.1（不同站点），查询参数原样透传给游戏
const ITCH_PARENT_HTML = `<!doctype html>
<html>
<head><meta charset="UTF-8" /><title>itch embed mock</title></head>
<body style="margin:0;height:3000px;background:#222">
    <div style="height:120px"></div>
    <iframe id="game" width="960" height="540" frameborder="0" scrolling="no"
        allow="autoplay; fullscreen *; gamepad" allowfullscreen></iframe>
    <script>
        document.getElementById('game').src = 'http://127.0.0.1:' + location.port + '/index.html' + location.search;
    </script>
</body>
</html>
`;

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
fs.writeFileSync('dist-test/itch-parent.html', ITCH_PARENT_HTML);
console.log('已复制 dist/ → dist-test/prod/，并写入 dist-test/itch-parent.html');
