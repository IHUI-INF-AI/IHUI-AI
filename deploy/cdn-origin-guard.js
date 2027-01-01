'use strict'
/**
 * 图片 CDN 端口 80 单所有者守卫(2027-01-01)。
 *
 * 立因:2026-12-16 起有人把 cdn-server 挂成每分钟重复触发的开机计划任务并直接跑
 * `node22\node.exe cdn-server.js ...`(BelowNormal)。部署构建一抬高优先级它就被饿死,
 * API 的 ops-watch 连续探测超时 → 「图片 CDN 无应答」天天告警。
 * Windows 上 :80 由 nssm 服务 IHUI-IMAGE-CDN 托管;只要该服务存在,cdn-server 只允许
 * 「该服务宿主进程(nssm.exe)直接拉起的子进程」启动。任何计划任务/手工/脚本直接
 * `node deploy\cdn-server.js --http-port 80` 都会被这里拒绝退出(非 80 端口与无服务时不受限,
 * 本地开发/测试照常)。
 */

const { execFileSync } = require('child_process')
const path = require('path')

const CDN_SERVICE_NAME = 'IHUI-IMAGE-CDN'
const CDN_SERVICE_PORT = 80

/** 从 `sc.exe queryex IHUI-IMAGE-CDN` 输出里取服务宿主 PID(不依赖中英文界面文案)。 */
function parseServicePid(text) {
  const m = String(text || '').match(/^\s*PID\s*:\s*(\d+)\s*$/im)
  return m ? Number(m[1]) : 0
}

/**
 * 查询 IHUI-IMAGE-CDN 服务是否存在及宿主 PID。
 * 取不到(非 1060 错误/超时/权限)时返回 unknown=true,由判据侧 fail-open 放行 ——
 * 宁可让服务子进程照常启动,也不能因探测设施本身把线上服务卡死。
 */
function queryCdnService(options = {}) {
  const platform = options.platform ?? process.platform
  if (platform !== 'win32') return { exists: false, pid: 0, unknown: false }
  const exec = options.execFileSync ?? execFileSync
  const scExe = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'sc.exe')
  try {
    const out = exec(scExe, ['queryex', CDN_SERVICE_NAME], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 5000,
    })
    return { exists: true, pid: parseServicePid(out), unknown: false }
  } catch (e) {
    const out = `${e && e.stdout ? e.stdout : ''}\n${e && e.stderr ? e.stderr : ''}`
    if (/(1060|does not exist|not exist|指定的服务|不存在)/i.test(out)) {
      return { exists: false, pid: 0, unknown: false }
    }
    return { exists: false, pid: 0, unknown: true }
  }
}

/**
 * 纯判据:给定平台/端口/服务现状/父进程号,是否拒绝本次启动。
 * @returns {{ refuse: boolean, reason: string, message?: string }}
 */
function decideCdnStartGuard(input = {}) {
  const platform = input.platform ?? process.platform
  const port = Number(input.port)
  const service = input.service ?? { exists: false, pid: 0, unknown: false }
  if (platform !== 'win32') return { refuse: false, reason: 'not-win32' }
  if (port !== CDN_SERVICE_PORT) return { refuse: false, reason: 'not-service-port' }
  if (service.unknown) return { refuse: false, reason: 'service-state-unknown' }
  if (!service.exists) return { refuse: false, reason: 'service-absent' }
  if (service.pid > 0 && Number(input.ppid) === Number(service.pid)) {
    return { refuse: false, reason: 'service-child' }
  }
  return {
    refuse: true,
    reason: 'foreign-owner',
    message:
      `[拒绝启动] Windows 服务 ${CDN_SERVICE_NAME} 已存在:端口 ${CDN_SERVICE_PORT} 只能由该 nssm 服务托管` +
      '(High 优先级、自动重启、SCM 故障恢复)。计划任务/手工直接跑 cdn-server 会抢 :80 并在构建期被饿死,' +
      '正是「图片 CDN 无应答」误报的来源。请用 `nssm restart IHUI-IMAGE-CDN` 或运行 ' +
      'deploy\\win\\install-image-cdn-service.ps1(幂等)。',
  }
}

/** 入口调用:查询服务后判定(测试可注入 platform/execFileSync/service)。 */
function checkCdnStartGuard(options = {}) {
  const platform = options.platform ?? process.platform
  const port = Number(options.port)
  if (platform !== 'win32' || port !== CDN_SERVICE_PORT) {
    return { refuse: false, reason: platform !== 'win32' ? 'not-win32' : 'not-service-port' }
  }
  const service =
    options.service ?? queryCdnService({ platform, execFileSync: options.execFileSync })
  return decideCdnStartGuard({
    platform,
    port,
    ppid: options.ppid ?? process.ppid,
    service,
  })
}

module.exports = {
  CDN_SERVICE_NAME,
  CDN_SERVICE_PORT,
  decideCdnStartGuard,
  checkCdnStartGuard,
  parseServicePid,
  queryCdnService,
}
