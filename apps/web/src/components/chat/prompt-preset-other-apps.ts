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

/** 下拉菜单的一项：本机可唤起桌面程序，或需要查看接入说明的网关客户端。 */
export type PromptPresetClientChoice =
  | {
      id: string
      kind: 'launch'
      labelKey: 'clientWorkBuddy' | 'clientDesktop'
      actionKey: 'otherWorkBuddy' | 'otherDesktop'
      href: string
      fallbackHref: string
    }
  | {
      id: string
      kind: 'guide'
      label: string
      href: string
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
    })
  }
  return [...local, ...remote]
}
