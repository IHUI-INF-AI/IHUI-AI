// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 总管共享纯逻辑的文案解析器。
 * 各端调用方传入本端 t 时按当前语言渲染；未传时回退中文原文，保持 Web 旧调用与单测兼容。
 */
export type MasterTextFn = (key: string, params?: Record<string, string | number>) => string

const MASTER_SHARED_ZH: Record<string, string> = {
  opsActionCreated: '新增了智能体',
  opsActionUpdated: '修改了智能体',
  opsActionEnabled: '启用了智能体',
  opsActionDisabled: '停用了智能体',
  opsActionDeleteRequested: '发起了删除申请',
  opsActionDeleteRejected: '驳回了删除申请',
  opsActionDeleted: '删除了智能体',
  opsActionPurgeRequested: '发起了彻底清除申请',
  opsActionPurged: '彻底清除了智能体',
  opsActionRestored: '恢复了智能体',
  opsActionRollbackRequested: '发起了回滚申请',
  opsActionRolledBack: '回滚了智能体',
  opsActionUnknown: '操作了智能体',
  opsVersionRange: '第 {from} 版 → 第 {to} 版',
  opsVersion: '第 {version} 版',
  opsExecFailed: '这次没有执行成功',
  'reports.title': '值班汇报',
  reportKindAlwaysOn: '7×24 常驻',
  reportKindSchedule: '定时任务',
  reportKindAutomation: '自动化',
  reportKindTeam: '协作团队',
  reportKindFollowup: '总管跟进',
  reportKindExecution: '总管执行',
  reportKindReport: '值班回报',
  reportStatusOk: '成功',
  reportStatusFailed: '没跑成',
  briefingTitle: '值班简报 · {date}',
  briefingEmpty: '今天还没有新的值班回报。',
  briefingPartial: '（已加载最近 {count} 条，按这部分统计）',
  briefingToday: '今日 {total} 轮：成功 {ok}，没跑成 {failed}{scope}',
  briefingPending: '待处理 {pending} 条 · 累计 {total} 条',
  briefingRemaining: '今日执行剩余 {remaining}/{limit}',
  briefingGroupFailed: '，没跑成 {failed}',
  briefingGroup: '· {title}：今日 {total} 轮{failed}；最新：{summary}',
  shareTitle: '【{status}】{title}',
  reasonNotFound: '这条汇报已不存在或过期',
  reasonNotFollowup: '不是总管跟进建议',
  reasonNotReport: '这条本身就是总管跟进，不需要再支招',
  reasonAlreadyRunning: '总管正在处理这一条',
  reasonAlreadySuggested: '总管已经为这条支过招了',
  reasonOverBudget: '今日总管执行次数已用完',
  reasonRecordFailed: '执行次数没记上，稍后再试',
  reasonQueueFailed: '任务排队失败，稍后再试',
  reasonDefault: '没有排队',
  skippedParen: '（跳过 {count} 条）',
  skippedComma: '，跳过 {count} 条',
  handleExecQueued: '已交给总管执行 {count} 条{skipped}',
  handleExecNone: '这次没有新交给总管的建议{skipped}',
  handleFollowupQueued: '已请总管为 {count} 条汇报支招{skipped}',
  handleFollowupNone: '这次没有新请总管支招{skipped}',
  handleAllNone: '这次没有可一键处理的待办。',
  handleAllDone: '一键处理完成：{parts}。完成后结果会自动刷新到值班汇报里。',
  followupQueued: '已请总管为 {count} 条汇报支招{skipped}；想好后会生成新的「总管跟进」建议。',
  followupNone: '这次没有新请总管支招{skipped}。',
  execQueued: '已交给总管 {count} 条{skipped}',
  execNone: '这次没有新交给总管的建议{skipped}',
  remainingLine: '{base}；今天还能执行 {remaining} 次。',
  reasonUnknown: '原因未记录',
  durLtSecond: '不到 1 秒',
  durSeconds: '{count} 秒',
  durMinSec: '{minutes} 分 {seconds} 秒',
  durMinutes: '{count} 分钟',
  elapsedSeconds: '已用时 {count} 秒',
  elapsedMinutes: '已用时 {count} 分钟',
  metricErrName: '先写清是哪一件在售的产物/智能体',
  metricErrExposure: '曝光量要填 0 或正整数',
  metricErrInquiries: '咨询数要填 0 或正整数',
  metricErrOrders: '成交数要填 0 或正整数',
  metricErrRevenue: '收入要填 0 或非负数字（元）',
  metricEmpty: '还没记过真实数据：上架之后有曝光/咨询/成交就记一笔，总管才有真数可分析。',
  metricSummary:
    '共 {listings} 条在售 · 曝光 {exposure} · 咨询 {inquiries} · 成交 {orders} · 收入 {revenue} · 咨询转成交 {rate}',
  empRecentNone: '近 7 天没派过活（累计 {total} 次）',
  empNever: '还没派过活',
  empLine: '派 {runs} 次 · 成功率 {rate} · 消耗 {cost} 智汇值',
  modeSingle: '单任务',
  modeParallel: '并行',
  modePipeline: '流水线',
  modeDebate: '辩论',
  modeVote: '投票',
  modeCritique: '评审',
  modeTeam: '团队',
  modeHierarchical: '两级编排',
  modeDecomposed: '任务拆解',
  modeRecursive: '递归',
  modeFallback: '任务',
  unnamedAgent: '未命名智能体',
}

function interpolate(template: string, params?: Record<string, string | number>): string {
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match,
  )
}

export function resolveMasterText(t?: MasterTextFn | null): MasterTextFn {
  if (t) return t
  return (key, params) => {
    const bareKey = key.startsWith('master.shared.')
      ? key.slice('master.shared.'.length)
      : key.startsWith('master.')
        ? key.slice('master.'.length)
        : key
    return interpolate(MASTER_SHARED_ZH[bareKey] ?? key, params)
  }
}

/** 翻译器是否真的带这个词条（缺词条/局部词库桩时返回 false，用于回落旧中文）。 */
export function hasMasterText(t: MasterTextFn | null | undefined, probeKey: string): boolean {
  if (!t) return false
  const out = t(probeKey)
  return typeof out === 'string' && out.length > 0 && out !== probeKey
}

/**
 * 带完整命名空间前缀的动态文案：当前语言有词条就用词条，缺词条/没传翻译器回落到旧中文并自行插值。
 * 统一入口，避免各共享模块各写一套“缺键回落”逻辑。
 */
export function masterText(
  t: MasterTextFn | null | undefined,
  prefix: string,
  key: string,
  fallback: string,
  params?: Record<string, string | number>,
): string {
  const fullKey = `${prefix}${key}`
  if (t) {
    const out = t(fullKey, params)
    if (typeof out === 'string' && out.length > 0 && out !== fullKey) return out
  }
  return interpolate(fallback, params)
}
