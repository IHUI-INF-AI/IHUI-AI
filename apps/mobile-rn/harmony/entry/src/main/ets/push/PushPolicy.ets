// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// 通知点击跳转只允许进入智汇AI 自有站点，避免外部链接直接落入应用 WebView。
const ALLOWED_PUSH_ORIGINS: string[] = ['https://www.aizhs.top', 'https://fast.aizhs.top:8443'];

export function isAllowedPushUrl(rawUrl: string): boolean {
  for (const origin of ALLOWED_PUSH_ORIGINS) {
    if (rawUrl === origin || rawUrl.startsWith(`${origin}/`) || rawUrl.startsWith(`${origin}?`) ||
      rawUrl.startsWith(`${origin}#`)) {
      return true;
    }
  }
  return false;
}
