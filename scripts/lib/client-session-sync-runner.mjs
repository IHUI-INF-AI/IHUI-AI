/**
 * 客户端会话回灌腿共用的 tsx 同步执行器。
 * 平台依赖（spawn / tsx 解析器 / 超时与失败文案）由各调用腿注入，保持各腿原有超时与错误口径一致。
 */
export function runSyncTs(
  { root, apiDir, syncTs, spawn, resolveTsxCli, timeoutMs, failureText },
  payloadText,
  dryRun,
) {
  const tsx = resolveTsxCli(root)
  if (!tsx) {
    return Promise.resolve({
      code: 2,
      json: null,
      error: '未找到 tsx(apps/api/node_modules/tsx);先在仓根 pnpm install',
    })
  }
  const args = [tsx, syncTs, '--stdin', '--json']
  if (dryRun) args.push('--dry-run')
  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, {
      cwd: apiDir,
      windowsHide: true,
      // 带输入必须三段全接管(AGENTS §12g)
      stdio: ['pipe', 'pipe', 'pipe'],
    })
    let stdout = ''
    let stderr = ''
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      child.kill()
    }, timeoutMs)
    child.stdout.on('data', (d) => (stdout += d))
    child.stderr.on('data', (d) => (stderr += d))
    child.on('error', (e) => {
      clearTimeout(timer)
      resolve({ code: 2, json: null, error: e.message })
    })
    child.on('exit', (code, signal) => {
      clearTimeout(timer)
      // stdout 可能混有 db 连接等噪音行 ⇒ 逐行找可解析的 JSON 汇总
      let json = null
      for (const line of stdout.split(/\r?\n/)) {
        const t = line.trim()
        if (!t.startsWith('{')) continue
        try {
          json = JSON.parse(t)
        } catch {
          /* 不是汇总行,继续找 */
        }
      }
      resolve({
        code: signal ? 2 : (code ?? 2),
        json,
        // 超时是一等读数:旧形态 `stderr || 退出码/信号` 会被 ts 脚本常态打的 db 噪音顶掉,
        // 于是「本方等死它」与「它自己崩了」在账面上是同一句话(§0.3 两桶必须分开)。
        error: json
          ? null
          : failureText({
              timedOut,
              signal,
              code,
              stderr,
              limitMs: timeoutMs,
            }).slice(0, 300),
      })
    })
    child.stdin.write(payloadText)
    child.stdin.end()
  })
}
