// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/** 其他客户端接入说明（现有单源页，覆盖 Cursor / Cline / Windsurf / Codex / 任意 OpenAI 兼容程序）。 */
export const PROMPT_PRESET_OTHER_CLIENTS_HREF = '/docs/manual/developer-access#other-clients'

/** 本机可唤起的桌面程序（自定义协议 + 未安装时的兜底页）。 */
export const PROMPT_PRESET_DESKTOP_APPS = [
  {
    id: 'workbuddy',
    labelKey: 'otherWorkBuddy',
    href: 'workbuddy://home',
    fallbackHref: PROMPT_PRESET_OTHER_CLIENTS_HREF,
  },
  {
    id: 'desktop',
    labelKey: 'otherDesktop',
    href: 'ihui://open',
    fallbackHref: '/download',
  },
] as const
