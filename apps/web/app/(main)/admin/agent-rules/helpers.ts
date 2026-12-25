// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { apiOrThrow } from '@/lib/api'
import { cn } from '@/lib/utils'
import type { AgentRule, ListData, RuleParam, RuleForm } from './types'

export const PAGE_SIZE = 20

export { apiOrThrow as api }

export function fetchRules(page: number): Promise<ListData<AgentRule>> {
  const qs = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
  return apiOrThrow<ListData<AgentRule>>(`/api/agent-ext/rules/list?${qs.toString()}`)
}

export function fetchRuleParams(page: number): Promise<ListData<RuleParam>> {
  const qs = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
  return apiOrThrow<ListData<RuleParam>>(`/api/agent-ext/rule-params/list?${qs.toString()}`)
}

export const EMPTY_FORM: RuleForm = {
  agentId: '',
  ruleName: '',
  ruleCode: '',
  ruleType: 'text',
  priority: '0',
  status: true,
  description: '',
}

export function badgeCls(enabled: boolean) {
  return cn(
    'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium',
    enabled
      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500'
      : 'bg-muted text-muted-foreground',
  )
}

export function dotCls(enabled: boolean) {
  return cn('h-1.5 w-1.5 rounded-md', enabled ? 'bg-emerald-500' : 'bg-muted-foreground')
}

export function buildRulesExportCols(t: (key: string) => string) {
  return [
    { key: 'id', title: 'ID' },
    { key: 'agentId', title: 'Agent ID' },
    { key: 'ruleName', title: t('colName') },
    { key: 'ruleCode', title: t('colCode') },
    { key: 'ruleType', title: t('colType') },
    { key: 'priority', title: t('colPriority') },
    { key: 'status', title: t('colStatus') },
  ]
}

export function buildParamsExportCols(t: (key: string) => string) {
  return [
    { key: 'id', title: 'ID' },
    { key: 'ruleId', title: 'Rule ID' },
    { key: 'name', title: t('colName') },
    { key: 'paramKey', title: 'Key' },
    { key: 'paramValue', title: 'Value' },
    { key: 'paramType', title: t('colType') },
  ]
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠