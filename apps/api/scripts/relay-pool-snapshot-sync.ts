// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * relay:pool-snapshot-sync —— 已退役（2026-12-29 彻底根治）。
 *
 * 原实现把号池 WorkBuddy 的 accessToken/refreshToken 写给
 * `~/.wb-switch/backups/workbuddy-desktop.pool-<uid>.info`，一键切号 / URL handler
 * 再把同一枚轮换刷新票灌给本机客户端；池与客户端共用同一枚票时，一端刷新就会把
 * 另一端顶成 HTTP 401（上游按冲突吊销 grant），且本机残留文件还会被客户端重新加载。
 *
 * 现策略（硬红线）：
 *  - 号池与客户端彻底隔离：号池只由服务端独立续期，客户端只用自己的独立登录；
 *  - 禁止把号池任何凭据写入客户端快照库/本机客户端；本脚本一律硬拒绝（退出码 2），
 *    不连库、不解密、不落盘，避免任何形式的凭据副本再次出现；
 *  - 号池归属读取单源仍归 `scripts/lib/pool-owner.mjs`（本已退役脚本不再解析归属）。
 */
export class WorkbuddyPoolSnapshotIsolationError extends Error {
  constructor() {
    super(
      'WorkBuddy 号池与客户端已彻底隔离，relay:pool-snapshot-sync 已退役：禁止把号池凭据导出到客户端快照库',
    )
    this.name = 'WorkbuddyPoolSnapshotIsolationError'
  }
}

/** 仅保留命名纯函数供清理/识别残留时复用；本脚本绝不调用它写盘。 */
export function poolSnapshotName(uid: string): string {
  return `workbuddy-desktop.pool-${uid.replace(/[^A-Za-z0-9-]/g, '_')}.info`
}

/** 旧导出调用面：一律拒绝（保留导出仅为让既有调用方得到明确错误，不再有写盘实现）。 */
export async function syncPoolSnapshots(_deps: unknown = {}): Promise<never> {
  throw new WorkbuddyPoolSnapshotIsolationError()
}

export async function syncMain(_argv: string[] = [], _deps: unknown = {}): Promise<number> {
  process.stderr.write(
    '❌ [workbuddy-client-isolated] WorkBuddy 号池与客户端已彻底隔离，禁止把号池凭据导出到客户端快照库；客户端请独立登录，号池由服务端独立续期。\n',
  )
  return 2
}

if (process.argv[1] && import.meta.url === new URL(`file:///${process.argv[1].replace(/\\/g, '/')}`).href) {
  syncMain(process.argv.slice(2)).then(
    (rc) => process.exit(rc),
    () => process.exit(2),
  )
}