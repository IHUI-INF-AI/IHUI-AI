// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 总管空态「开口示例」三句（2026-12-17 上收，Web 空态与移动端总管共用一份）。
 *
 * 卡住人的常常不是不会点，是不知道怎么开口；三句都写成一件具体、当轮就能交结果的活。
 * 点击只预填进输入框、不自动发送，用户还能改。
 *
 * 2026-12-29：此前三句硬编码中文，RN/小程序切到英日韩繁仍是中文；改为从共享词库
 * `master.starters.*` 按当前语言读取，五个语言包各有一份真文案。
 */
export const MASTER_STARTER_SPECS = [
  {
    promptKey: 'master.starters.watchCompetitor',
    labelKey: 'master.starters.watchCompetitorLabel',
  },
  {
    promptKey: 'master.starters.failureTriage',
    labelKey: 'master.starters.failureTriageLabel',
  },
  {
    promptKey: 'master.starters.weeklyReview',
    labelKey: 'master.starters.weeklyReviewLabel',
  },
] as const

export const MASTER_STARTER_PROMPT_KEYS = MASTER_STARTER_SPECS.map(
  (item) => item.promptKey,
) as readonly (typeof MASTER_STARTER_SPECS)[number]['promptKey'][]

export interface MasterStarterPromptItem {
  /** 按钮上看得到的 2-3 字短标签，不要让用户先读完整句话。 */
  label: string
  /** 点一下真正预填进输入框的完整示例。 */
  prompt: string
}

/** 按当前语言取三条空态开口示例（短标签 + 完整示例）；翻译器由宿主注入。 */
export function getMasterStarterPromptItems(
  t: (key: string) => string,
): readonly MasterStarterPromptItem[] {
  return MASTER_STARTER_SPECS.map(({ labelKey, promptKey }) => ({
    label: t(labelKey),
    prompt: t(promptKey),
  }))
}

/** 兼容旧调用：只取三条完整示例文本。 */
export function getMasterStarterPrompts(t: (key: string) => string): readonly string[] {
  return MASTER_STARTER_PROMPT_KEYS.map((key) => t(key))
}
