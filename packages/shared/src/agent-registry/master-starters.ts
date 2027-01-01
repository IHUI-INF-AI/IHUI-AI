// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 总管空态「开口示例」三条（2027-01-01 Y1-Q3-03 场景化）。
 *
 * 组成 = 按角色取两条（开发者 / 运营 / 财务）+ 按时段取一条（早上 / 傍晚），
 * 三个按钮仍是同一条「点一下只预填、不自动发送」的交互。角色和时段都从
 * 这里取，Web / RN / 小程序共用一份；任何语言都由宿主翻译器按当前语言取词。
 */
export const MASTER_STARTER_ROLES = ['developer', 'operations', 'finance'] as const
export type MasterStarterRole = (typeof MASTER_STARTER_ROLES)[number]
export const DEFAULT_MASTER_STARTER_ROLE: MasterStarterRole = 'developer'

export const MASTER_STARTER_SLOTS = ['morning', 'evening'] as const
export type MasterStarterSlot = (typeof MASTER_STARTER_SLOTS)[number]

export const MASTER_STARTER_ROLE_LABEL_KEYS: Record<MasterStarterRole, string> = {
  developer: 'master.starters.roleDeveloper',
  operations: 'master.starters.roleOperations',
  finance: 'master.starters.roleFinance',
}

export interface MasterStarterSpec {
  promptKey: string
  labelKey: string
}

export const MASTER_STARTER_ROLE_SPECS: Record<MasterStarterRole, readonly MasterStarterSpec[]> = {
  developer: [
    {
      promptKey: 'master.starters.developerFirst',
      labelKey: 'master.starters.developerFirstLabel',
    },
    {
      promptKey: 'master.starters.developerSecond',
      labelKey: 'master.starters.developerSecondLabel',
    },
  ],
  operations: [
    {
      promptKey: 'master.starters.operationsFirst',
      labelKey: 'master.starters.operationsFirstLabel',
    },
    {
      promptKey: 'master.starters.operationsSecond',
      labelKey: 'master.starters.operationsSecondLabel',
    },
  ],
  finance: [
    {
      promptKey: 'master.starters.financeFirst',
      labelKey: 'master.starters.financeFirstLabel',
    },
    {
      promptKey: 'master.starters.financeSecond',
      labelKey: 'master.starters.financeSecondLabel',
    },
  ],
}

export const MASTER_STARTER_SLOT_SPECS: Record<MasterStarterSlot, MasterStarterSpec> = {
  morning: { promptKey: 'master.starters.morning', labelKey: 'master.starters.morningLabel' },
  evening: { promptKey: 'master.starters.evening', labelKey: 'master.starters.eveningLabel' },
}

/** 所有会被取到的词条键（测试与翻译器覆盖检查用同一份清单）。 */
export const MASTER_STARTER_PROMPT_KEYS: readonly string[] = [
  ...MASTER_STARTER_ROLES.flatMap((role) =>
    MASTER_STARTER_ROLE_SPECS[role].map((item) => item.promptKey),
  ),
  ...MASTER_STARTER_SLOTS.map((slot) => MASTER_STARTER_SLOT_SPECS[slot].promptKey),
]

export const MASTER_STARTER_ALL_SPECS: readonly MasterStarterSpec[] = [
  ...MASTER_STARTER_ROLES.flatMap((role) => MASTER_STARTER_ROLE_SPECS[role]),
  ...MASTER_STARTER_SLOTS.map((slot) => MASTER_STARTER_SLOT_SPECS[slot]),
]

export function normalizeMasterStarterRole(value: unknown): MasterStarterRole {
  return (MASTER_STARTER_ROLES as readonly string[]).includes(String(value))
    ? (value as MasterStarterRole)
    : DEFAULT_MASTER_STARTER_ROLE
}

/** 05:00–11:59 算早上，其余时段（含中午以后与深夜）算傍晚，只分两档。 */
export function resolveMasterStarterSlot(hour: number): MasterStarterSlot {
  const h = Number.isFinite(hour) ? Math.trunc(hour) : new Date().getHours()
  return h >= 5 && h < 12 ? 'morning' : 'evening'
}

export interface MasterStarterPromptItem {
  /** 按钮上看得到的 2-3 字短标签，不要让用户先读完整句话。 */
  label: string
  /** 点一下真正预填进输入框的完整示例。 */
  prompt: string
}

export interface MasterStarterOptions {
  /** 用户角色；缺省或脏值回落到开发者。 */
  role?: MasterStarterRole | string | null
  /** 本地小时（0-23）；不传按当前时间判断时段。 */
  hour?: number
}

function pickStarterSpecs(options?: MasterStarterOptions): readonly MasterStarterSpec[] {
  const role = normalizeMasterStarterRole(options?.role)
  const slot = resolveMasterStarterSlot(options?.hour ?? new Date().getHours())
  return [...MASTER_STARTER_ROLE_SPECS[role], MASTER_STARTER_SLOT_SPECS[slot]]
}

/** 按当前语言、角色与时段取三条空态开口示例（短标签 + 完整示例）；翻译器由宿主注入。 */
export function getMasterStarterPromptItems(
  t: (key: string) => string,
  options?: MasterStarterOptions,
): readonly MasterStarterPromptItem[] {
  return pickStarterSpecs(options).map(({ labelKey, promptKey }) => ({
    label: t(labelKey),
    prompt: t(promptKey),
  }))
}

/** 兼容旧调用：只取当前三条完整示例文本。 */
export function getMasterStarterPrompts(
  t: (key: string) => string,
  options?: MasterStarterOptions,
): readonly string[] {
  return pickStarterSpecs(options).map(({ promptKey }) => t(promptKey))
}
