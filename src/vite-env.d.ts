/// <reference types="vite/client" />

// 由 vite.config.ts 的 define 注入：测试构建为 true，正式构建为 false
declare const __TEST_HOOKS__: boolean;
