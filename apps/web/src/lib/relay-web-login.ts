// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 号池「网页一键重登」平台能力注册表(2026-10-27 立,单一源)。
 *
 * ## 立因
 * 号池账号凭据死了,旧出路只有两条:管理员手头有导出 JSON 走后台导入,或回各平台
 * 客户端重新登录靠客户端回灌 —— 前者要人备料、后者要人记得开客户端。桌面端早已有
 * 「停靠浏览器网页登录 → cookie 换票 → 自动入库」的闭环(checkin_trae_web_login.rs,
 * 签到个人池在用);本注册表把这条能力**按平台登记**,供号池管理页「一键重登」复用:
 * 有链的平台点按钮直达,没链的平台明示未判定并点名当下真出路
 * (§0.3 取不到输入不猜;§0.8 不指跑不通的路)。
 *
 * ## 为什么其余平台有/没有链(取证事实,不是没写完)
 * - trae:GetUserToken 是官方 web 端纯 Cookie 换 JWT 的实证端点 ⇒ 有链。
 * - workbuddy:有链(2026-12-22 第 241 批 F-060 收口后恢复)。探测只回账号列表,
 *   凭据 Cookie 不出 Rust;入池/入库由 Rust `magpie_browser_login_import` /
 *   `checkin_workbuddy_web_import` 现读内嵌窗 jar 直投后端(载荷 token=Cookie 串 +
 *   cookies[] 由 Rust 构造),JS 侧再也拿不到整串凭据。
 * - qoder:登录态在客户端 auth.v1.dat,无网页 cookie 换票端点实证 ⇒ 不装。
 * - codearts:STS 凭据必须回华为云控制台取,本产品无法代取 ⇒ 不装。
 * 任何一格取证到落点后,把该项 kind 从 'none' 换成对应链并登记 URL/桥接即完成接入。
 */

import { ACCOUNT_POOL_PROVIDERS, type AccountPoolProviderCode } from '@ihui/types'
import {
  TRAE_WEB_LOGIN_URL,
  WB_WEB_LOGIN_URL,
  checkinTraeWebLoginProbe,
  checkinWorkbuddyWebLoginProbe,
  type DoubaoWebLoginCookie,
  type TraeWebLoginProbe,
  type WorkbuddyWebLoginProbe,
} from '@/lib/tauri-bridge'

/** 号池认的平台统一取自 @ihui/types 的 ACCOUNT_POOL_PROVIDERS(保留原导出名兼容调用方)。 */
export const RELAY_WEB_LOGIN_PROVIDERS = ACCOUNT_POOL_PROVIDERS
export type RelayWebLoginProvider = AccountPoolProviderCode

/** 归一后的探测结果(号池页只认这三态,不直接吃各平台 probe 形状) */
export type RelayWebLoginProbe =
  | { status: 'ok'; account: RelayWebLoginAccount }
  | {
      status: 'waiting'
      /** 原始 no_window:见过窗口之后又没了 = 用户关了登录窗 */ windowGone?: boolean
    }
  | { status: 'error'; message: string }

interface RelayWebLoginAccount {
  providerCode: RelayWebLoginProvider
  uid: string
  name: string
}

interface WebLoginCapable {
  /** ipc-trae = 内嵌浏览器 → Cookie 换 JWT(+ Cookie 入池续期);ipc-workbuddy = 内嵌浏览器 → 网页 Cookie 会话直接入池 */
  kind: 'ipc-trae' | 'ipc-workbuddy'
  /** 导入走的平台(号池页从此取值,不再硬编码 'trae') */
  providerCode: RelayWebLoginProvider
  /** 停靠浏览器打开的登录页 */
  loginUrl: string
  /** 停靠 Tab 标题 */
  tabTitle: string
  /** 平台专属探测 + 注册表内归一(号池页只吃 RelayWebLoginProbe 三态) */
  probe: () => Promise<RelayWebLoginProbe>
}

interface WebLoginUnavailable {
  kind: 'none'
  /** 明示未判定 + 当下真跑得通的出路(§0.3/§0.8) */
  reason: string
}

export const RELAY_WEB_LOGIN: Record<RelayWebLoginProvider, WebLoginCapable | WebLoginUnavailable> =
  {
    trae: {
      kind: 'ipc-trae',
      providerCode: 'trae',
      loginUrl: TRAE_WEB_LOGIN_URL,
      tabTitle: 'Trae 网页登录(号池重登)',
      probe: async () => normalizeTraeProbe(await checkinTraeWebLoginProbe()),
    },
    workbuddy: {
      kind: 'ipc-workbuddy',
      providerCode: 'workbuddy',
      loginUrl: WB_WEB_LOGIN_URL,
      tabTitle: 'WorkBuddy 网页登录(号池重登)',
      // 2026-12-22 第 241 批(F-060 收口):探针只回账号列表(不带 cookie),
      // 入池由 Rust `magpieBrowserLoginImport` 读 jar 直投;前端不再拿凭据。
      probe: async () => normalizeWorkbuddyProbe(await checkinWorkbuddyWebLoginProbe()),
    },
    qoder: {
      kind: 'none',
      reason:
        'Qoder 登录态在客户端 auth.v1.dat,无网页 cookie 换票端点实证(未判定,不猜)。' +
        '当下真出路:后台「导入账号」粘/拖导出 JSON,或 node scripts/relay-account-pool.mjs --file <json> --provider qoder',
    },
    codearts: {
      kind: 'none',
      reason:
        'CodeArts 是华为云 STS 凭据,必须回华为云控制台重新取(本产品无法代取;网页换票端点未判定,不猜)。' +
        '当下真出路:取到新 STS 凭据后走后台导入账号 JSON;该平台无签到引擎,只做转发',
    },
  }

/** probe 归一(trae):no_window/no_cookie/not_logged_in 都是「还没登完」(waiting);ok 才出货。 */
export function normalizeTraeProbe(probe: TraeWebLoginProbe): RelayWebLoginProbe {
  if (probe.status === 'ok') {
    return {
      status: 'ok',
      account: {
        providerCode: 'trae',
        uid: probe.uid,
        name: probe.nickname || probe.uid,
      },
    }
  }
  if (probe.status === 'error') return { status: 'error', message: probe.message }
  return { status: 'waiting', ...(probe.status === 'no_window' ? { windowGone: true } : {}) }
}

/**
 * probe 归一(workbuddy):ok 且探到账号才出货(只带 uid/展示名,凭据留在 Rust 直投);
 * ok 但 accounts 为空 = 登录态验证过了却没取到账号,仍算「还没登完」;
 * no_window/no_cookie/not_logged_in → waiting;error → error。
 */
export function normalizeWorkbuddyProbe(probe: WorkbuddyWebLoginProbe): RelayWebLoginProbe {
  if (probe.status === 'ok') {
    const first = probe.accounts[0]
    if (!first) return { status: 'waiting' }
    return {
      status: 'ok',
      account: {
        providerCode: 'workbuddy',
        uid: first.uid,
        name: first.nickname || first.uid,
      },
    }
  }
  if (probe.status === 'error') return { status: 'error', message: probe.message }
  return { status: 'waiting', ...(probe.status === 'no_window' ? { windowGone: true } : {}) }
}

/**
 * 「豆包网页加号」导入载荷构造(2026-11-17 立,纯函数可单测)。
 *
 * 手机号由用户**在本项目页里填一次**(doubao probe 已拿它和上游掩码做过前3后2
 * 一致性校验);uid 不在这造 —— 服务端 mapDoubaoImport 从 cookies 里的 uid_tt 派生
 * 稳定 uid(§0.6 单一真相源),前端造第二份判据必然漂移。
 * keepAliveForever 显式置真:豆包凭据不可续期,永久保活 = 只告警不摘除。
 * token 取 sessionid 族里第一枚非空值(与提取器主票口径一致);整包 cookies 落
 * cookiesEnc(转发面 buildCookieHeader 只消费 name/value,host 透传仅作留痕)。
 */
export function doubaoProbeToImportAccount(
  phone: string,
  cookies: readonly DoubaoWebLoginCookie[],
): Record<string, unknown> {
  const pick = (name: string) => cookies.find((c) => c.name === name && c.value)?.value ?? ''
  const token = pick('sessionid') || pick('sessionid_ss') || pick('sid_tt')
  return {
    name: phone,
    phone,
    token,
    enabled: true,
    keepAliveForever: true,
    cookies: cookies.map((c) => ({
      source: 'cookies',
      key: c.name,
      name: c.name,
      host: c.domain ?? '',
      value: c.value,
    })),
  }
}
