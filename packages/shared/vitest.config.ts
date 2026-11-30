// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { defineConfig } from 'vitest/config'

/**
 * 收集面 = 本包测试文件仅有的两棵子树(实测 2026-09-25:`npx vitest list --filesOnly` = 55 份
 * = src 39 + tests 16,磁盘上不存在第三种落点)。与下面的装载不变量共用同一份常量,不另立第二份真相。
 */
const COLLECT_INCLUDE = [
  'src/**/*.{test,spec}.?(c|m)[jt]s?(x)',
  'tests/**/*.{test,spec}.?(c|m)[jt]s?(x)',
]

/**
 * 装载不变量:src/** 与 tests/** 缺一棵就是"静默丢整批用例"。为什么要把断言写在配置里、而不是只写
 * 在测试里:证明本身躺在 tests/** 下 —— 谁把 include 收成 src/**,它就跟着不再执行,而 `vitest run`
 * 仍然 exit 0(实测:收窄后 39 份全绿、830 例,16 份 tests/ 用例连同证明一起消失)。配置在收集**之前**
 * 被加载,这里抛错 = 整包直接红,把"静默"换成"响亮"。删掉这段同样要付 visible diff 的代价,而收窄
 * include 原本零成本 —— 这正是本包注释谎话能活到今天的机制。
 */
function assertCollectionSurface(patterns: readonly string[]): void {
  const missing = ['src', 'tests'].filter((root) => !patterns.some((p) => p.startsWith(`${root}/`)))
  if (missing.length > 0) {
    throw new Error(
      `[packages/shared/vitest.config] 收集面缺少子树: ${missing.join(', ')}。` +
        `现值: ${patterns.join(' | ') || '(空)'}。` +
        `tests/** 必须在面内 —— tests/chat/waiting-keys-in-end-packages.test.ts 是从 packages/i18n/tests/ ` +
        `搬进来的(架构契约门 103 判 D2 只看层序 rank),漏掉即整批静默不执行。` +
        `确要新增第三棵子树,请连同 COLLECT_INCLUDE、本断言与 tests/chat/waiting-keys-collection.test.ts 一起改。`,
    )
  }
}

assertCollectionSurface(COLLECT_INCLUDE)

export default defineConfig({
  test: {
    // 2026-10-05:CI 的 Test 步是 `pnpm turbo run test` 并行跑所有包,runner 争用下 vitest 默认 5000ms
    // 会把纯 I/O 用例判成超时(required 检查 run 37294883676 实测 "Test timed out in 5000ms")。
    // 取与 apps/api / apps/cli 已有的 15_000 同档 —— 这是**资源预算**,不改任何判据与用例内容。
    // 2026-11-22:15_000 → 30_000。src/sse/__tests__/contract.test.ts 的「② 反向锁」用例
    // walkSourceFiles 全仓枚举 TS/TSX(apps+packages)逐文件读内容找 partialText,耗时随仓库
    // 文件数线性涨 —— 本轮号池决策腿新增 3 文件 + send-message.ts 增行后,turbo 档实测 16.7s
    // 恰好翻过 15s 线(单文件直跑恒绿)。判据与取值面一字不改,只抬预算(§6 提速定稿同型)。
    // 2026-11-28(出包门链实测):pnpm 并行拉起 10 个 workspace 测试时,同一条「② 反向锁」
    // 在不同进程争用磁盘下实测 38.6s 翻过 30s 线(单文件直跑恒绿)。再抬到 60s,仍属资源预算。
    testTimeout: 60_000,
    // 2026-11-18(出包门链实测):application 上偶发 `[vitest-pool] Timeout terminating forks worker`
    // ⇒ 2 个文件被判 failed ⇒ rn-tests 门红 ⇒ 整轮不出包(本轮唯一拿到的那份门链落盘日志就是这条)。
    // 成因是 worker 退出收尾超默认 10s(本机常驻 gradle daemon + dev-stack + 类型检查并发),不是用例失败。
    // 与上面的 testTimeout 同属**资源预算**,不改任何判据与用例内容;给 teardown 放到 30s。
    teardownTimeout: 30_000,
    // 收集面显式写死,且 **src/** 与 tests/** 两棵子树都必须在面内**(实测 2026-09-25:
    // `npx vitest list --filesOnly` = 55 份 = src 39 + tests 16,磁盘上不存在第三种落点)。
    // 为什么单独补这一行 include:此前这里只有 exclude,收集全靠 vitest 默认 glob,而紧邻的注释
    // 却写着"只跑 src 下的测试" —— 注释与实际行为**相反**。下一个人若相信那句去把 include 真收成
    // src/**,tests/ 下那 16 份用例会**静默不再执行**:文件还在仓库里、全链照样绿,只是没人跑它
    // (本仓称之为"造好没装车")。而 tests/** 必须在面内是有具体原因的 ——
    // `tests/chat/waiting-keys-in-end-packages.test.ts`(D79 等待态词包防回潮,12 例)今天刚从
    // `packages/i18n/tests/` 搬来:架构契约门(103)判 D2 依赖方向只看层序 rank,i18n(20) 反向
    // 依赖 shared(30) 即红,搬进 shared 同包则零跨模块边;它读各端词包用 readFileSync,不构成
    // import 边。装载正确性现由两把尺子钉死:本文件的 assertCollectionSurface(收集前就判,收窄即整包红)
    // + `tests/chat/waiting-keys-collection.test.ts`(派生 `vitest list` 真实收集结果并与磁盘全集对账),
    // 不得只靠本注释。新增用例只能落 src/** 或 tests/**;落到别处 = 那枚证明判红,要么搬回,要么加一档 glob。
    include: [...COLLECT_INCLUDE],
    // `dist/` 是 tsc 产物,里面也躺着 31 份编译后的 .test.js
    // (实测 vitest 4.1.10 会把它们一并收集 —— 默认 exclude 未覆盖本包的 dist 布局)。
    // 危害不是"多跑一遍":本包有 D75 纪律的**源码级结构断言**(test 里 readFileSync 自己的
    // 被测模块,如 `../input-sources.ts`),编译产物旁边根本没有 .ts 可读 ⇒ 必然 ENOENT,
    // 且栈帧被 sourcemap 映射回 src,报错看起来像 src 的测试坏了。2026-09-24 就是这么红了一次。
    // 显式 exclude 会**替换**默认值,故把默认项一并写全。
    //
    // 2026-10-03(G-1018201)'**/.ihui-agent/**':上面那行 `**/.{idea,git,cache,output,temp}/**`
    // 看着已经"点了名的点目录都排掉了",但 `.ihui-agent` 不在那份花括号枚举里 —— 枚举是
    // 白名单,不是通配。.ihui-agent/tmp/ 里存着他人留下的 HEAD 整仓副本,而 vitest 4.1.10
    // 收集面显式 `dot: true` ⇒ 点目录被主动穿透,副本里与本包同形的 *.test.ts 会被收进当次运行。
    // `.gitignore` 的 `.ihui-agent/*` 只管 git,拦不住文件系统 glob。带 `**/` 前缀才覆盖任意
    // 嵌套落点(实测 picomatch 下 `.ihui-agent/**` 放过 `src/x/.ihui-agent/**`)。
    // 本包另有一把尺子会因此变红:tests/chat/waiting-keys-collection.test.ts 拿 `vitest list`
    // 的真实收集结果与磁盘全集对账,副本一旦混进面内就对不上。
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/cypress/**',
      '**/.{idea,git,cache,output,temp}/**',
      '**/{karma,rollup,webpack,vite,vitest,jest,ava,babel,nyc,postcss,css}.config.*',
      '**/.ihui-agent/**',
    ],
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
