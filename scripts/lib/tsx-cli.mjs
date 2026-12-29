// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * tsx CLI 的定位(2026-10-29 收口为单源)。
 *
 * 三条客户端会话回灌腿(qoder/trae/workbuddy)都要以 `node <tsx cli> <script.ts>` 起一个
 * 被 tsx 转译的落库脚本。此前这份取值在两个编排器里各抄了一遍(§0.6 禁止),第三个消费者
 * 一来必然出现第三份漂移。候选序固定:包内 → 仓根。取不到返回 null,由调用方按「未判定」
 * 处理(exit 2),绝不静默回落到别的解释器。
 */
import fs from 'node:fs'
import { spawn } from 'node:child_process'
import path from 'node:path'

/**
 * @param {string} root 仓根(绝对路径)
 * @returns {string | null} tsx CLI 的绝对路径,找不到即 null
 */
export function resolveTsxCli(root) {
  const apiDir = path.join(root, 'apps', 'api')
  for (const candidate of [
    path.join(apiDir, 'node_modules', 'tsx', 'dist', 'cli.mjs'),
    path.join(root, 'node_modules', 'tsx', 'dist', 'cli.mjs'),
  ]) {
    if (fs.existsSync(candidate)) return candidate
  }
  return null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 用 tsx 派发落库脚本并透传退出码:空参/--help 打印用法,找不到 tsx 或子进程异常按未判定返回 2。
 */
export async function runTsxCliScript({
  argv,
  usage,
  root,
  scriptPath,
  apiDir = path.join(root, 'apps', 'api'),
}) {
  if (argv.length === 0 || argv.includes('--help') || argv.includes('-h')) {
    process.stdout.write(usage)
    return argv.length === 0 ? 2 : 0
  }
  const tsx = resolveTsxCli(root)
  if (!tsx) {
    process.stderr.write('❌ 未找到 tsx(apps/api/node_modules/tsx);先在仓根 pnpm install\n')
    return 2
  }
  return await new Promise((resolve) => {
    const child = spawn(process.execPath, [tsx, scriptPath, ...argv], {
      cwd: apiDir,
      windowsHide: true,
      stdio: 'inherit',
    })
    child.on('error', (e) => {
      process.stderr.write(`❌ 派发失败(未判定): ${e.message}\n`)
      resolve(2)
    })
    child.on('exit', (code, signal) => resolve(signal ? 2 : (code ?? 2)))
  })
}

/** 构造以固定元信息调用 TS CLI 脚本的运行器。 */
export function makeTsxCliRunner(meta) {
  return (argv) => runTsxCliScript({ argv, ...meta })
}
