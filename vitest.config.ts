import { defineConfig } from 'vitest/config'

/**
 * 仓库根 vitest 配置 —— **只做防御，不定义工程**。
 *
 * 事实：scripts/tests 的正确跑法是 `node --test <file>`（node:test 框架），
 * 各 app（apps/web 等）各有自己的 vitest 配置，根目录此前没有 vitest 配置。
 *
 * 事故（2026-12-15）：有人在根目录跑 `npx vitest run scripts/tests/<x>.test.mjs`，
 * vitest 无根配置时按默认 include 把 **整个仓库**（含 `.DevEnv/Temp/**` 下的旧检出副本）
 * 扫进去执行；旧副本的 spawn 用例探测到本机 8801 真 CDN，用测试夹具
 * `0.0.9/26102816` 真登记了生产库，把 89 秒前刚发布的 1.33.2/26160177 降级。
 *
 * 本文件的唯一作用：把历史检出副本与留档目录排除在默认扫描面之外。
 * 不改各 app 自己的 vitest 工程（它们从各自目录找配置，不受本文件影响）。
 */
export default defineConfig({
  test: {
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/cypress/**',
      '**/.{idea,git,cache,output,temp}/**',
      '**/{karma,rollup,webpack,vite,vitest,jest,ava,babel,nyc,cypress,tsup,build,eslint,prettier}.config.*',
      // —— 以下为 IHUI-AI 独有防御 ——
      '.DevEnv/**', // 历史检出副本（head-verify / ihui-scratch / gate-foreign-* ...）
      'rescue/**', // 生产外来改动快照归档（AGENTS §14），不是可执行测试面
      '**/.ihui-agent/**', // 代理运行态与临时脚本
      'scripts/tests/**', // 这些是 node:test 用例，唯一跑法 `node --test <file>`（见 test:scripts）
    ],
  },
})