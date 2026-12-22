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
 * - workbuddy:有链(O69 增补 2026-10-29)。网页登录换到的是 Cookie,而号池服务端
 *   凭据闸门要求 `token` 非空(relay-account-pool-service 归一后为空即拒),且签到引擎
 *   web 模式本就以「jwt 字段 = Cookie 串」为落库形态(checkin_workbuddy.py
 *   workbuddy_web_cookie / login_type=web)。故导入载荷 token=Cookie 串,**并同步投影
 *   一份 cookies[]**(Chrome 导出口径 {name,value})——服务端把 cookies 落 cookiesEnc
 *   (导入服务 :792),调度器视 cookiesEnc 为可续期凭据(:223)。号池→签到推送面
 *   带 device_map.login_type=web 的识别属签到侧扩点,此处不冒认已完成。
 * - qoder:登录态在客户端 auth.v1.dat,无网页 cookie 换票端点实证 ⇒ 不装。
 * - codearts:STS 凭据必须回华为云控制台取,本产品无法代取 ⇒ 不装。
 * 任何一格取证到落点后,把该项 kind 从 'none' 换成对应链并登记 URL/桥接即完成接入。
 */

import { ACCOUNT_POOL_PROVIDERS, type AccountPoolProviderCode } from '@ihui/types'
import {
  TRAE_WEB_LOGIN_URL,
  checkinTraeWebLoginProbe,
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
  /** 重登换到的凭据(trae=JWT;workbuddy=网页 Cookie 串);导入必须配 preserveMissingRefresh,否则毁旧 refreshToken */
  token: string
  /** token 到期 epoch 秒;上游没给则 null */
  expiresAt: number | null
  /**
   * 网页 Cookie 会话凭据(workbuddy 网页登录 / trae 网页换票后的续期 Cookie):额外投影一份
   * cookies[] 进导入载荷 ⇒ 服务端落 cookiesEnc(trae 到期靠它走 GetUserToken 自续,
   * workbuddy 直接作为会话凭据)。
   */
  webCookie?: string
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
      kind: 'none',
      /*
       * F-060(在册,P3):会话 Cookie 整串经 IPC 回传前端是缺陷本体的**上游**——
       * 只要 Rust 的 `WebLoginProbe::Ok` 还带 `cookie` 字段(checkin_web_login.rs:225/297/324),
       * 前端拿到它再入池,就等于把凭据在 JS 侧多留一份,线上一处 XSS 即可取走。
       * 2026-11-12 的裁决是「cookie 不出 Rust,入库改 Rust 现读 jar 直投后端」;
       * 2026-11-14 只做了单侧复位(Rust 又回传 cookie)⇒ 本条目按当时的裁决降 none,
       * **不冒认半截链**:池内 token 此刻无源,一键重登不做,如实给出行得通的出路。
       *
       * 收口条件(前后端必须同批,缺一即写出空 jwt):Rust 删 Ok.cookie 字段 +
       * 签到页 jar 路径改 invoke `checkin_workbuddy_web_import`(该命令已在 Rust 侧注册)。
       * 收口后本条目应换成 ipc-workbuddy 并恢复 WB_WEB_LOGIN_URL 与探针。
       */
      reason:
        'F-060:cookie 经 IPC 回传前端后入池,凭据在 JS 侧多留一份(线上一处 XSS 即可取走),' +
        '按 F-060 裁决降 none —— 池内 token 此刻无源,不冒认半截链。' +
        '当下真出路:后台「导入账号」粘/拖导出 JSON,或 node scripts/relay-account-pool.mjs --file <json> --provider workbuddy' +
        '。收口需 Rust 删 WebLoginProbe::Ok.cookie 与签到页 jar 直投同批改。',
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
        token: probe.token,
        expiresAt: probe.expires_at ?? null,
        ...(probe.cookie ? { webCookie: probe.cookie } : {}),
      },
    }
  }
  if (probe.status === 'error') return { status: 'error', message: probe.message }
  return { status: 'waiting', ...(probe.status === 'no_window' ? { windowGone: true } : {}) }
}

/**
 * probe 归一(workbuddy):ok 且服务端探到账号才出货(token/webCookie = Cookie 串,
 * uid/昵称来自 /console/accounts 实测回包,到期时刻 Cookie 形态无声明 ⇒ null 不伪造);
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
        token: probe.cookie,
        expiresAt: null,
        webCookie: probe.cookie,
      },
    }
  }
  if (probe.status === 'error') return { status: 'error', message: probe.message }
  return { status: 'waiting', ...(probe.status === 'no_window' ? { windowGone: true } : {}) }
}

/**
 * "k1=v1; k2=v2" → Chrome 导出口径的 cookies 条目({name,value})。
 * 非 name=value 形态的段直接丢(服务端校验对缺 name/value 的条目只告警并忽略,
 * 与其落一条被忽略的坏形,不如不落);不伪造 domain/expires_utc。
 */
export function webCookieHeaderToEntries(header: string): Array<{ name: string; value: string }> {
  const out: Array<{ name: string; value: string }> = []
  for (const part of header.split(';')) {
    const eq = part.indexOf('=')
    if (eq <= 0) continue
    const name = part.slice(0, eq).trim()
    const value = part.slice(eq + 1).trim()
    if (!name || !value) continue
    out.push({ name, value })
  }
  return out
}

/**
 * 归一账号 → 号池导入 payload(走同一条 /admin/relay/accounts/import 通道,不另起导入判据)。
 * 刻意不带 refreshToken:重登只换得到 access;调用方必须带 preserveMissingRefresh=true,
 * 否则导入服务按存量语义把库内旧票写 NULL(把能自续的号抹成待重登死号)。
 * webCookie(workbuddy 网页会话)额外投影 cookies[] ⇒ 服务端落 cookiesEnc。
 */
export function relayWebLoginAccountToImport(
  account: RelayWebLoginAccount,
): Record<string, unknown> {
  return {
    name: account.name,
    token: account.token,
    uid: account.uid,
    enabled: true,
    ...(account.webCookie ? { cookies: webCookieHeaderToEntries(account.webCookie) } : {}),
    ...(account.expiresAt !== null
      ? { expiresAt: new Date(account.expiresAt * 1000).toISOString() }
      : {}),
  }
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
