#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 生成式 UI 一键演示（第二十七轮）。
 *
 * 做的事：
 * 1. 若提供 DATABASE_URL（且不是生产库），先重置 ihui_e2e 的种子与生成式 UI 配置；
 * 2. 检查本地 web:3000 与 API:8899 是否在线；
 * 3. 用固定 E2E 环境变量跑 5 个真实浏览器场景，并输出截图路径。
 *
 * 用法（在仓库根目录）：
 *   DATABASE_URL=postgresql://.../ihui_e2e pnpm --filter @ihui/web run demo:gen-ui
 *   pnpm --filter @ihui/web run demo:gen-ui            # 只演示，不重置
 *
 * 安全：reset 脚本自身会拒绝非 ihui_e2e 库；本脚本不会启动/重启生产 8801/8802。
 */
import { spawnSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const webDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const repoRoot = resolve(webDir, '..', '..')
const isWindows = process.platform === 'win32'
const pnpm = isWindows ? 'pnpm.cmd' : 'pnpm'

const baseUrl = process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000'
const apiUrl = process.env.IHUI_API_URL ?? 'http://127.0.0.1:8899'
const databaseUrl = process.env.DATABASE_URL ?? ''
const skipReset = process.env.GEN_UI_DEMO_SKIP_RESET === '1'

function run(command, args, options = {}) {
  console.info(`\n$ ${command} ${args.join(' ')}`)
  const result = spawnSync(command, args, {
    stdio: 'inherit',
    shell: isWindows,
    windowsHide: true,
    ...options,
  })
  if (result.status !== 0) {
    process.exit(result.status ?? 1)
  }
}

async function probe(name, url, acceptStatuses) {
  try {
    const response = await fetch(url, {
      redirect: 'manual',
      signal: AbortSignal.timeout(5000),
    })
    if (!acceptStatuses.includes(response.status)) {
      console.error(`[demo] ${name} 返回 ${response.status}，预期 ${acceptStatuses.join('/')}：${url}`)
      return false
    }
    console.info(`[demo] ${name} 在线（${response.status}）：${url}`)
    return true
  } catch (error) {
    console.error(`[demo] ${name} 不可达：${url}（${error.message}）`)
    return false
  }
}

const apiReady = await probe('API', `${apiUrl}/api/gen-ui/spec-events?specId=demo-probe`, [200, 401])
const webReady = await probe('Web', `${baseUrl}/admin/gen-ui`, [200, 302, 307, 308])

if (!apiReady || !webReady) {
  console.error(
    '\n[demo] 请先启动本地 web:3000 与 API:8899（不要动生产 8801/8802），再重跑本命令。',
  )
  process.exit(1)
}

if (skipReset) {
  console.info('[demo] GEN_UI_DEMO_SKIP_RESET=1，跳过种子重置。')
} else if (databaseUrl) {
  run(pnpm, ['--filter', '@ihui/api', 'run', 'reset:gen-ui-e2e'], {
    cwd: repoRoot,
    env: { ...process.env, DATABASE_URL: databaseUrl },
  })
} else {
  console.info(
    '[demo] 未提供 DATABASE_URL，跳过种子重置。要完整演练请加：' +
      ' DATABASE_URL=postgresql://.../ihui_e2e',
  )
}

run(pnpm, ['exec', 'playwright', 'test', 'e2e/gen-ui-spec-page.spec.ts', '--reporter=line'], {
  cwd: webDir,
  env: {
    ...process.env,
    E2E_ADMIN_PASSWORD: process.env.E2E_ADMIN_PASSWORD ?? 'GenUiE2E-2026-1127',
    E2E_USER_PASSWORD: process.env.E2E_USER_PASSWORD ?? 'GenUiE2E-User-2026',
    E2E_SKIP_SEED: '1',
    E2E_AUTO_CLEANUP: '0',
    IHUI_E2E_EXTERNAL_SERVER: '1',
    PLAYWRIGHT_BASE_URL: baseUrl,
    PLAYWRIGHT_WORKERS: '1',
    E2E_GEN_UI_AI: '1',
    E2E_GEN_UI_SHOT: '1',
  },
})

console.info(
  '\n[demo] 完成。截图目录：apps/web/.gen-ui-preview' +
    '\n[demo] 最近结果：apps/web/test-results/.last-run.json',
)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
