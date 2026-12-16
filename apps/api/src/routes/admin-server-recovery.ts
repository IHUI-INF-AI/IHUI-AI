// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 服务器运维 / 恢复中心巡检端点（2026-12-16 立）。
 *
 * GET /api/admin/server-recovery/inspect
 * 只读执行 deploy/machine/install-machine.ps1 -Json（吃清单自检结果），
 * 返回 summary / services / tasks / install + App 通用列表可渲染的 rows。
 * 不执行 -Apply、不改本机任何文件；取不到 PowerShell 或超时一律如实回「未判定」。
 */
import type { FastifyPluginAsync } from 'fastify'
import { requireAdmin } from '../plugins/require-permission.js'
import { success, error } from '../utils/response.js'
import { runMachineInspect } from '../services/machine-recovery.js'

export const adminServerRecoveryRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdmin)

  server.get('/server-recovery/inspect', async (_request, reply) => {
    const result = await runMachineInspect()
    if (!result.ok || !result.report) {
      // 503：巡检器没跑起来/超时/输出不是合法 JSON，状态未判定，不冒充健康
      return reply.status(503).send(error(503, result.error || '巡检未执行（未判定）'))
    }
    const report = result.report
    const services = Array.isArray(report.services) ? report.services : []
    const tasks = Array.isArray(report.tasks) ? report.tasks : []
    const s = report.summary.services ?? {}
    const t = report.summary.tasks ?? {}
    const rows = [
      {
        name: '服务与任务总览',
        status: (s.missingFile ?? 0) + (t.missingFile ?? 0) > 0 ? 'attention' : 'ready',
        type: `服务 ${s.ready ?? 0}/${s.total ?? 0} · 任务 ${t.ready ?? 0}/${t.total ?? 0}`,
      },
      ...services.map((x) => ({
        name: `服务 · ${x.name}`,
        status: x.status,
        type: x.missing.length
          ? x.missing.join(' ; ')
          : x.registered === true
            ? '已注册'
            : x.registered === false
              ? '文件在位未注册'
              : '未判定',
      })),
      ...tasks.map((x) => ({
        name: `任务 · ${x.name}`,
        status: x.status,
        type: x.missing.length
          ? x.missing.join(' ; ')
          : x.registered === true
            ? '已注册'
            : x.registered === false
              ? '文件在位未注册'
              : '未判定',
      })),
    ]
    return success({ ok: true, shell: result.shell ?? '', ...report, rows })
  })
}
