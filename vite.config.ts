import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
    // 相对路径，构建产物可直接放进任意子目录或打包上传 itch.io
    base: './',
    logLevel: 'warn',
    define: {
        // 测试钩子开关：只有 --mode test（dev 与 build:test）开启，正式构建为 false 并被 tree-shaking 去除
        __TEST_HOOKS__: JSON.stringify(mode === 'test')
    },
    build: {
        assetsInlineLimit: 0,
        chunkSizeWarningLimit: 2000,
        rollupOptions: {
            output: {
                manualChunks: {
                    phaser: ['phaser']
                }
            }
        },
        minify: 'terser',
        terserOptions: {
            compress: { passes: 2 },
            mangle: true,
            format: { comments: false }
        }
    },
    server: {
        port: 8080
    },
    preview: {
        port: 4173,
        strictPort: true
    }
}));
