export interface RelaySessionSyncArgs {
  stdin: boolean
  dryRun: boolean
  json: boolean
  error: string | null
}

/** 解析中继会话同步脚本通用参数（--stdin/--dry-run/--json/--）。 */
export function parseArgs(argv: string[]): RelaySessionSyncArgs {
  const options: RelaySessionSyncArgs = {
    stdin: false,
    dryRun: false,
    json: false,
    error: null,
  }
  for (const a of argv) {
    if (a === '--stdin') options.stdin = true
    else if (a === '--dry-run') options.dryRun = true
    else if (a === '--json') options.json = true
    else if (a === '--')
      continue // pnpm 透传的裸分隔符,不是参数
    else options.error = `未知参数: ${a}`
  }
  if (!options.stdin && !options.error) options.error = '必须 --stdin(凭据经标准输入,不落盘)'
  return options
}
