// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/** 其他客户端接入说明（现有单源页，覆盖 Cursor / Cline / Windsurf / Codex / 任意 OpenAI 兼容程序）。 */
export const PROMPT_PRESET_OTHER_CLIENTS_HREF = '/docs/manual/developer-access#other-clients'

/** 本机可唤起的桌面程序（自定义协议 + 未安装时的兜底页）。 */
export const PROMPT_PRESET_DESKTOP_APPS = [
  {
    id: 'workbuddy',
    labelKey: 'clientWorkBuddy',
    actionKey: 'otherWorkBuddy',
    href: 'workbuddy://home',
    fallbackHref: PROMPT_PRESET_OTHER_CLIENTS_HREF,
  },
  {
    id: 'desktop',
    labelKey: 'clientDesktop',
    actionKey: 'otherDesktop',
    href: 'ihui://open',
    fallbackHref: '/download',
  },
] as const

/** 网关状态接口返回的一个客户端（来自唯一清单 scripts/lib/relay-agent-config/agents.mjs）。 */
export interface PromptPresetGatewayAgent {
  agent: string
  label: string
}

/** 下拉项图标：复用现有品牌图、品牌图标组件或首字母兜底，不允许出现无图标的干文字。 */
export type PromptPresetIconSpec =
  | { kind: 'asset'; src: string }
  | { kind: 'brand'; vendor: string }
  | { kind: 'monogram'; text: string }

/** 客户端标识 → 现有品牌图（全部复用 apps/web/public/brands 下已落盘资产，不新增素材）。 */
const CLIENT_ASSET_ICONS: Readonly<Record<string, string>> = {
  workbuddy: '/brands/ai-world/apps/workbuddy.svg',
  desktop: '/brands/ai-world/apps/ihui-ai.svg',
  'workbuddy-ai': '/brands/ai-world/apps/workbuddy.svg',
  'claude-code': '/brands/ai-world/apps/claude-code.svg',
  'claude-desktop': '/brands/ai-world/apps/claude.svg',
  'claude-science': '/brands/ai-world/apps/claude.svg',
  codex: '/brands/ai-world/apps/codex.svg',
  'gemini-cli': '/brands/ai-world/apps/gemini.svg',
  'antigravity-cli': '/brands/ai-world/apps/gemini.svg',
  agy: '/brands/ai-world/apps/gemini.svg',
  'qwen-code': '/brands/ai-world/apps/qwen.svg',
  qwenpaw: '/brands/ai-world/apps/qwen.svg',
  'kimi-cli': '/brands/ai-world/apps/kimi.svg',
  'kimi-code': '/brands/ai-world/apps/kimi.svg',
  codebuddy: '/brands/ai-world/apps/codebuddy.png',
  'minimax-code': '/brands/ai-world/apps/minimax.svg',
  'deepseek-harness': '/brands/ai-world/apps/deepseek.svg',
  qoder: '/brands/ai-world/apps/qoder.svg',
  'qoder-cn': '/brands/ai-world/apps/qoder.svg',
  zcode: '/brands/ai-world/apps/zhipu.svg',
  'grok-build': '/brands/ai-world/apps/grok.svg',
  'grok-app': '/brands/ai-world/apps/grok.svg',
  'mistral-vibe': '/brands/ai-world/apps/mistral.svg',
  'cursor-cli': '/brands/ai-world/apps/cursor.svg',
  'cursor-local': '/brands/ai-world/apps/cursor.svg',
  'copilot-cli': '/brands/ai-world/apps/github-copilot.svg',
  'copilot-jetbrains': '/brands/ai-world/apps/github-copilot.svg',
  'copilot-app': '/brands/ai-world/apps/github-copilot.svg',
  devin: '/brands/ai-world/apps/devin.svg',
  cline: '/brands/ai-world/tools/cline.svg',
  'cline-cli': '/brands/ai-world/tools/cline.svg',
  mimocode: '/brands/models/xiaomi.svg',
  stepcode: '/brands/models/stepfun-lobe.svg',
}

/** 已有 @lobehub/icons 映射、但没有独立品牌图的客户端，复用统一品牌图标组件。 */
const CLIENT_BRAND_ICONS: Readonly<Record<string, string>> = {
  opencode: 'opencode',
}

function clientMonogram(label: string): string {
  const trimmed = label.trim()
  const latin = trimmed.match(/[A-Za-z0-9]/)
  return (latin ? latin[0] : trimmed.slice(0, 1) || '?').toUpperCase()
}

export function resolvePromptPresetClientIcon(
  agentId: string,
  label: string,
): PromptPresetIconSpec {
  const asset = CLIENT_ASSET_ICONS[agentId]
  if (asset) return { kind: 'asset', src: asset }
  const vendor = CLIENT_BRAND_ICONS[agentId]
  if (vendor) return { kind: 'brand', vendor }
  return { kind: 'monogram', text: clientMonogram(label) }
}

/** 下拉菜单的一项：本机可唤起桌面程序，或需要查看接入说明的网关客户端。 */
export type PromptPresetClientChoice =
  | {
      id: string
      kind: 'launch'
      labelKey: 'clientWorkBuddy' | 'clientDesktop'
      actionKey: 'otherWorkBuddy' | 'otherDesktop'
      href: string
      fallbackHref: string
      icon: PromptPresetIconSpec
    }
  | {
      id: string
      kind: 'guide'
      label: string
      href: string
      icon: PromptPresetIconSpec
    }

/**
 * 生成「去其他程序使用」下拉菜单项。
 * 本机桌面程序排在最前；网关状态接口返回的全部客户端按原顺序跟上，并按 id 去重，
 * 避免 WorkBuddy 同时出现两次，也保证 112 个客户端一个不少。
 */
export function buildPromptPresetClientChoices(
  agents: readonly PromptPresetGatewayAgent[],
): PromptPresetClientChoice[] {
  const local: PromptPresetClientChoice[] = PROMPT_PRESET_DESKTOP_APPS.map((app) => ({
    id: app.id,
    kind: 'launch',
    labelKey: app.labelKey,
    actionKey: app.actionKey,
    href: app.href,
    fallbackHref: app.fallbackHref,
    icon: resolvePromptPresetClientIcon(app.id, app.id),
  }))
  const seen = new Set(local.map((item) => item.id))
  const remote: PromptPresetClientChoice[] = []
  for (const agent of agents) {
    if (!agent.agent || !agent.label || seen.has(agent.agent)) continue
    seen.add(agent.agent)
    remote.push({
      id: agent.agent,
      kind: 'guide',
      label: agent.label,
      href: PROMPT_PRESET_OTHER_CLIENTS_HREF,
      icon: resolvePromptPresetClientIcon(agent.agent, agent.label),
    })
  }
  return [...local, ...remote]
}
