// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top

import { WEB_BASE_URL } from '../lib/webview-portal-config'
import { WebViewScreen } from './WebViewScreen'

/**
 * 「公司」一级入口（2026-12-09 李总定稿）。
 *
 * 不另做一份部门/能力副本：直接承载真实 Web `/company` 页，SSO 会话由 WebViewScreen
 * 统一打通。这样 RN 与 Web 看到的是同一份 10 部门 / 100 能力 / 559 页面目录，
 * 不存在“手机端另一套公司数据”漂移。
 */
export function CompanyMainScreen() {
  return <WebViewScreen fixedUrl={`${WEB_BASE_URL}/company`} fixedTitle="我的公司" />
}
