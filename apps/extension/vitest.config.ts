// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import path from 'node:path'
import { createRequire } from 'node:module'
import { defineConfig } from 'vitest/config'

// 2026-12-18 搜索框统一:@ihui/ui-react 转出共享 SearchInput(react-native-web 承载),
// 单测加载它时与 wxt.config.ts 同源别名,把 react-native / lucide-react-native 换到 DOM 实现。
const extRequire = createRequire(import.meta.url)
const rnWebEntry = extRequire.resolve('react-native-web/dist/index.js')
const lucideReactDir = path.dirname(extRequire.resolve('lucide-react/package.json'))
const lucideReactEntry = path.join(lucideReactDir, 'dist/esm/lucide-react.mjs')

export default defineConfig({
  // pnpm workspace 下 @ihui/shared 与扩展各自解析 react,测试里会出现双 React 实例 ⇒
  // useStore 的 dispatcher 为 null(useCallback 读空)。dedupe 把两者钉回同一份。
  resolve: {
    alias: [
      { find: /^react-native$/, replacement: rnWebEntry },
      { find: /^lucide-react-native$/, replacement: lucideReactEntry },
    ],
    dedupe: ['react', 'react-dom'],
  },
  test: {
    // 2026-10-05:CI 的 Test 步是 `pnpm turbo run test` 并行跑所有包,runner 争用下 vitest 默认 5000ms
    // 会把纯 I/O 用例判成超时(required 检查 run 37294883676 实测 "Test timed out in 5000ms")。
    // 取与 apps/api / apps/cli 已有的 15_000 同档 —— 这是**资源预算**,不改任何判据与用例内容。
    // 2026-11-22:全仓 `turbo run test` 冷跑(27 包并发、无缓存)实测两条纯 import 用例超时
    // (background.test.ts 20s / session-expired-exit.test.ts 30s);同包单跑均数秒全绿
    // ⇒ 纯资源争用(该包 transform 917s / import 967s,与其余 26 包抢同一个 CPU/磁盘)。
    // 抬到 45_000 并同抬 hookTimeout,与 apps/api 30_000 档同性质(预算,不改判据)。
    testTimeout: 45_000,
    hookTimeout: 45_000,
    environment: 'node',
    // 逐档 `@vitest-environment happy-dom` 只带进 window,不复制 window.localStorage 到 globalThis
    // (实测:同包用 document/render 的用例全绿,只有裸读 localStorage 的两枚红在 undefined)。
    // 只补介质,不改包级默认 —— 成因与取证见 tests/setup/happy-dom-storage.ts 头注。
    setupFiles: ['tests/setup/happy-dom-storage.ts', 'tests/setup/chrome-stub.ts'],
    include: [
      'tests/**/*.test.ts',
      'tests/**/*.test.tsx',
      'lib/**/*.test.ts',
      'entrypoints/**/*.test.ts',
      'entrypoints/**/*.test.tsx',
      'src/stores/__tests__/**/*.test.ts',
    ],
    passWithNoTests: true,
    // 2026-10-03(G-1018201)'**/.ihui-agent/**':挡掉 .ihui-agent/tmp/ 里他人留下的 HEAD 整仓副本
    // ——vitest 4.1.10 收集面显式 `dot: true`,点目录被主动穿透,副本里同形的用例会被收进当次
    // 运行(apps/web 实测 484 → 687 份)。`.gitignore` 只管 git,拦不住文件系统 glob。
    // `**/` 前缀不可省:实测 `.ihui-agent/**` 会放过 `src/x/.ihui-agent/**` 这类嵌套落点。
    exclude: ['**/.ihui-agent/**'],
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
