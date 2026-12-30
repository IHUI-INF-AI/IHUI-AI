// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 步骤决策(D55 / G-66)词汇表 —— 跨端单一真相源。
 *
 * 数据来源:`apps/ai-service` 的 `_derive_step_decision()`(从结果可见路径推导)与
 * `_decision_hints`(auto 免审批等不可见路径手工写入)。本表登记后端字面量全集(26 条,
 * 数量随后端增补;新增字面量由用例与守门 57 一起逼齐),不另建第二套枚举。
 * `_decision_hints`(auto 免审批等不可见路径手工写入),两处合计 26 个字面量。
 * 本模块只认**全集**,不另建第二套枚举(后端新增字面量时由用例与守门 57 一起逼齐)。
 *
 * 纪律:
 * - 未知取值一律**原样显示**,绝不编造文案,也绝不把键名喷到界面上;
 * - 状态只归并到 approved / rejected / needsUser / unknown 四类 —— "自动审查中"由
 *   plan-step 的 `status=started` 承载(那是进度不是决策),不在此伪造第五态。
 */

export const STEP_DECISIONS = [
  'plan_blocked',
  'plan_write_requires_approval',
  'security_blocked',
  'role_denied',
  'turn_denied',
  'rejected_by_user',
  'approval_timeout',
  'tool_missing',
  'execute_tool_failed',
  'execute_tool_retried',
  'execute_tool',
  'approval_persist_hit',
  'exec_policy_approved',
  'auto_skip_approval',
  // 网络访问经用户批准(agent_loop_v2 写 _decision_hints)
  'network_approved',
  // 审查模型判定可自动放行(tool_auto_review 出口,agent_loop_v2 写 _decision_hints)
  'auto_review_allow',
  'bypass_skip_approval',
  'mcp_annotations_require_approval',
  'taint_egress_gate',
  // ITCP 工具契约声明了 human_approval_mandated ⇒ 抬升为需人工确认(agent_loop_v2 写 _decision_hints)
  'itcp_contract_requires_approval',
  // ITCP 契约的 permission 面声明必须人工审批:声明面硬约束,会话级授权不能绕过
  'approval_policy_always',
  // 工具级审批策略 deny:本会问人的一律确定性拒绝(agent_loop_v2 写 _decision_hints)
  'approval_policy_deny',
  'approval_policy_never',
  'guardian_review_suggested',
  'guardian_review_alternative_applied',
  // skill 的 allowed-tools 已授权该工具 ⇒ 本次免审批(agent_loop_v2 写 _decision_hints)
  'skill_grant_skip_approval',
  // pre_tool_use 钩子的权限裁决:allow ⇒ 本次免审批;ask ⇒ 抬升为需人工确认(agent_loop_v2 写 _decision_hints)
  'hook_allow_skip_approval',
  'hook_ask_require_approval',
  // 评测影子请求:无真实副作用,人工审批视为已授权(agent_loop_v2 写 _decision_hints)
  'eval_shadow_skip_approval',
  // 工具相关性闸拦下(与任务无关的工具调用)(agent_loop_v2 写 _decision_hints)
  'relevance_blocked',
] as const

type StepDecision = (typeof STEP_DECISIONS)[number]

/** 徽章归并态(配色/语义分组由各端渲染层决定,这里只给事实分类) */
export type StepDecisionState = 'approved' | 'rejected' | 'needsUser' | 'unknown'

const DECISION_SET: ReadonlySet<string> = new Set<string>(STEP_DECISIONS)

const DECISION_WORD_KEY: Record<StepDecision, string> = {
  plan_blocked: 'decision.planBlocked',
  plan_write_requires_approval: 'decision.planWriteRequiresApproval',
  security_blocked: 'decision.securityBlocked',
  role_denied: 'decision.roleDenied',
  turn_denied: 'decision.turnDenied',
  rejected_by_user: 'decision.rejectedByUser',
  approval_timeout: 'decision.approvalTimeout',
  tool_missing: 'decision.toolMissing',
  execute_tool_failed: 'decision.executeFailed',
  execute_tool_retried: 'decision.executeRetried',
  execute_tool: 'decision.executed',
  approval_persist_hit: 'decision.approvalPersistHit',
  exec_policy_approved: 'decision.execPolicyApproved',
  auto_skip_approval: 'decision.autoSkipApproval',
  network_approved: 'decision.networkApproved',
  auto_review_allow: 'decision.autoReviewAllow',
  bypass_skip_approval: 'decision.bypassSkipApproval',
  mcp_annotations_require_approval: 'decision.mcpRequiresApproval',
  taint_egress_gate: 'decision.taintEgressGate',
  itcp_contract_requires_approval: 'decision.itcpContractRequiresApproval',
  approval_policy_always: 'decision.policyRequiresApproval',
  approval_policy_deny: 'decision.approvalPolicyDeny',
  approval_policy_never: 'decision.policySkipsApproval',
  guardian_review_suggested: 'decision.guardianReviewSuggested',
  guardian_review_alternative_applied: 'decision.guardianReviewAlternativeApplied',
  skill_grant_skip_approval: 'decision.skillGrantSkipApproval',
  hook_allow_skip_approval: 'decision.hookAllowSkipApproval',
  hook_ask_require_approval: 'decision.hookAskRequireApproval',
  eval_shadow_skip_approval: 'decision.evalShadowSkipApproval',
  relevance_blocked: 'decision.relevanceBlocked',
}

const DECISION_STATE: Record<StepDecision, StepDecisionState> = {
  plan_blocked: 'rejected',
  plan_write_requires_approval: 'needsUser',
  security_blocked: 'rejected',
  role_denied: 'rejected',
  // 轮次负向面拦截(turn-scoped denylist,如 automation 轮禁自我续排)⇒ 工具本轮被禁用,同拒绝面
  turn_denied: 'rejected',
  rejected_by_user: 'rejected',
  approval_timeout: 'needsUser',
  tool_missing: 'rejected',
  execute_tool_failed: 'rejected',
  execute_tool_retried: 'approved',
  execute_tool: 'approved',
  approval_persist_hit: 'approved',
  exec_policy_approved: 'approved',
  auto_skip_approval: 'approved',
  network_approved: 'approved',
  auto_review_allow: 'approved',
  bypass_skip_approval: 'approved',
  mcp_annotations_require_approval: 'needsUser',
  // 会话级污点闸门把出网工具抬升为需人工审批(agent_loop_v2 在此置 needs_approval=True 后走审批),
  // 与 mcp_annotations_require_approval 同属"还没跑,在等人点头" ⇒ needsUser
  taint_egress_gate: 'needsUser',
  // ITCP 契约强制人批:后端置 needs_approval=True 后走审批 ⇒ 同属"还没跑,在等人点头"
  itcp_contract_requires_approval: 'needsUser',
  approval_policy_always: 'needsUser',
  // 与 never 反向:本会问人的一律确定性拒绝 ⇒ 工具未执行,同拒绝面
  approval_policy_deny: 'rejected',
  // 后端 `never` 指的是"永不弹窗"(agent_loop_v2.py 置 needs_approval=False 后照常执行),
  // 不是"永不允许"。曾按字面把它归进 rejected + 「策略禁止执行」,于是界面在工具真的
  // 跑完之后告诉用户"被拒绝了" —— 改回来之前先读那两行。
  approval_policy_never: 'approved',
  // 建议是在弹窗**之前**落账的留痕,此刻用户尚未表态 ⇒ needsUser;
  // 而 alternative_applied 只在用户勾选"改用更安全等价路径"且参数真被替换后置位 ⇒ approved。
  guardian_review_suggested: 'needsUser',
  guardian_review_alternative_applied: 'approved',
  // skill allowed-tools 授权后免审批 ⇒ 工具照常执行,同 auto_skip_approval 的"已放行"面。
  skill_grant_skip_approval: 'approved',
  // 钩子 allow 与 auto/skill_grant 同属「已放行」面;钩子 ask 在等人点头 ⇒ needsUser
  hook_allow_skip_approval: 'approved',
  hook_ask_require_approval: 'needsUser',
  // 评测影子请求无真实副作用,后端直接放行 ⇒ approved
  eval_shadow_skip_approval: 'approved',
  // 工具相关性闸拦下(与当前任务无关)⇒ 工具未执行,同拒绝面
  relevance_blocked: 'rejected',
}

export function isStepDecision(value: unknown): value is StepDecision {
  return typeof value === 'string' && DECISION_SET.has(value)
}

/** 决策 → 归并态;认不出(含缺失)一律 unknown,不猜 */
export function stepDecisionState(value: unknown): StepDecisionState {
  return isStepDecision(value) ? DECISION_STATE[value] : 'unknown'
}

/** 取词函数由各端注入(组件内不 useTranslations,保证跨端可复用) */
type StepDecisionTranslate = (key: string) => string

/**
 * 决策徽章文案。三类返回值:
 * ① 已知枚举且词包命中 → 本地化文案;
 * ② 已知枚举但词包缺键 → 退回原始码(绝不喷 `decision.xxx` 这种键名);
 * ③ 未知取值 → 原样显示,态归 unknown。
 */
export function stepDecisionLabel(
  value: unknown,
  t: StepDecisionTranslate,
): { text: string; state: StepDecisionState } {
  const state = stepDecisionState(value)
  if (state === 'unknown') {
    return {
      text: typeof value === 'string' && value !== '' ? value : stateLabel('unknown', t),
      state,
    }
  }
  const key = DECISION_WORD_KEY[value as StepDecision]
  const word = t(key)
  return { text: word === key ? String(value) : word, state }
}

/** 归并态标题(四态卡的分组标签) */
export function stateLabel(state: StepDecisionState, t: StepDecisionTranslate): string {
  const key = `state.${state}`
  const word = t(key)
  return word === key ? state : word
}

/**
 * `/agent-runtime` 通道的 permission 决策矩阵取值(producer 是
 * `apps/ai-service/app/routers/agent_runtime.py::_check_permission`,与上面 21 值**不同源**)。
 * 只登记已核实字面量 —— 审批语境下把 deny 误译成"已放行"会直接误导用户的授权决定。
 */
const PERMISSION_DECISION_KEY: Readonly<Record<string, string>> = {
  allow: 'perm.allow',
  ask: 'perm.ask',
  deny: 'perm.deny',
}

/**
 * 运行时权限决策的**唯一**取词入口(4 端共用):先认 20 值步骤决策集,再认 allow/ask/deny
 * 权限矩阵,两条都不中 → 原样返回(不猜语义、不喷键名)。
 */
export function permissionDecisionWord(value: unknown, t: StepDecisionTranslate): string {
  if (isStepDecision(value)) return stepDecisionLabel(value, t).text
  if (typeof value === 'string' && value !== '') {
    const key = PERMISSION_DECISION_KEY[value]
    if (key !== undefined) {
      const word = t(key)
      return word === key ? value : word
    }
  }
  return typeof value === 'string' ? value : ''
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠