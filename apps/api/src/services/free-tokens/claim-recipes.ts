// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 代领配方库（2026-12-01 立）——「让 AI 帮我去点」这一步到底点什么。
 *
 * ## 为什么配方写在代码里，而不是让模型现编
 *
 * 让模型针对任意厂商现场生成点击脚本，等于把「点到别人的付款按钮」这种事故留给运气。
 * 配方是白名单：只有这里显式登记过的厂商才出现「让 AI 帮我领」按钮，
 * 只有这里写死的域名与选择器才会被执行。没登记的厂商一律退回「去官方页领」。
 *
 * ## 三条硬约束（单测里逐条钉住）
 *
 * 1. 入口地址必须落在 `OFFICIAL_VENDOR_HOSTS` 的官方域名上——不允许把用户带去仿冒站；
 * 2. 每一步都必须写清「找不到怎么办」：`optional` 的跳过继续，非 optional 的直接失败收尾，
 *    绝不允许「点了没反应还硬往下走」；
 * 3. 撞上验证码 / 实名 / 绑卡一律停在 `needs_human` 等人，**不存在绕过分支**。
 *
 * ## 配方分两档
 *
 * - `guided`：只负责把页面开到位、盯住登录墙、把用户送到能点的位置，不代点。
 * - `auto`：会代点。每一档都必须给出 `success` 判据，否则「点完了」无从判定，
 *   前端就只能瞎报成功。
 *
 * 选择器一律用 Playwright 的文本选择器（`text=...`）而不是脆弱的 class：
 * 厂商改版时 class 天天变，按钮上的中文字反倒稳定得多。每步给多个候选，
 * 执行器按顺序试第一个命中的——这是「不必猜准一个文案」的工程解法。
 */

import { isOfficialHost } from './rules.js'

/** 一步能做的动作。刻意只留四种：多一种就多一类点错的可能。 */
export type ClaimStepAction = 'navigate' | 'click' | 'fill' | 'wait'

export interface ClaimStep {
  action: ClaimStepAction
  /** 展示给用户的一句话，进度条上直接显示这句 */
  label: string
  /** navigate 专用：绝对地址，必须过官方域名校验 */
  url?: string
  /** click / wait 用：候选选择器，按顺序试第一个命中的 */
  candidates?: string[]
  /** fill 用：要填进输入框的文字 */
  value?: string
  /** 等待时长（wait 动作，或 click 前等元素出现） */
  timeoutMs?: number
  /** 找不到就跳过，不算失败。用于「可能存在的引导弹窗」这类可选项 */
  optional?: boolean
}

/** 登录墙判据：URL 命中或页面出现某元素，任一成立即视为被挡住。 */
export interface LoginWallProbe {
  /** URL 里出现这些片段就算登录页（三家实测都带 login，最稳） */
  urlIncludes: string[]
  /** 页面上出现这些文本也算（兜底，防某些站不跳 URL 只弹窗） */
  candidates?: string[]
  /** 给用户看的一句话，例如「在弹出的窗口里扫码登录」 */
  hint: string
}

/** 成功判据：URL 命中，或页面出现某元素。 */
export interface SuccessProbe {
  urlIncludes?: string[]
  candidates?: string[]
  /** 成功时给用户的一句话，例如「密钥已建好，回控制台就能复制」 */
  hint: string
}

export interface ClaimRecipe {
  key: string
  /** 展示名 */
  provider: string
  /** 与 offer.provider 的匹配关键词（小写包含匹配） */
  matchKeywords: string[]
  entryUrl: string
  level: 'guided' | 'auto'
  loginWall: LoginWallProbe
  success: SuccessProbe
  /** 人工墙关键词：页面正文命中即暂停等人（验证码/实名/绑卡…） */
  humanWalls: string[]
  steps: ClaimStep[]
  /** 这一档配方能替用户做到哪一步，如实写，前端原样展示 */
  capability: string
}

/**
 * 硅基流动：登录后进控制台建一把 API 密钥。
 *
 * 为什么是「建密钥」而不是「点领取」：硅基流动的新人额度是注册即到账、
 * 绑在账号上，用户真正缺的是「能用的那把 key」。代点建密钥比代点一个不存在的
 * 「领取」按钮更接近用户的目的，也更容易判定成功（密钥列表里多出一行）。
 *
 * ## 2026-12-01 真机走完一遍后的三条事实（不要再按想象改）
 *
 * 1. 登录后落地页是模型广场 `https://cloud.siliconflow.cn/me/models`，不是控制台首页；
 * 2. 左侧是「模型 / 体验中心 / 账户管理」三组，`API 密钥` 与 `实名认证` 同在账户管理组；
 * 3. **没实名的账号，`API 密钥` 是灰色禁用项，点不动**——这是站方规则，不是选择器写错。
 *    所以未实名用户必然走到「点不动 → 转人工」，这不是误判，正是应该给出的结果。
 *
 * `humanWalls` 因此不能写裸的「实名认证」：这四个字是左侧菜单的常驻项，
 * 一进控制台就命中，会把"还没开始点"当成"撞墙了"。要匹配的是拦截性文案。
 */
const SILICONFLOW: ClaimRecipe = {
  key: 'siliconflow-console',
  provider: '硅基流动 SiliconFlow',
  matchKeywords: ['硅基流动', 'siliconflow'],
  entryUrl: 'https://cloud.siliconflow.cn/',
  level: 'auto',
  loginWall: {
    urlIncludes: ['login', 'account.siliconflow'],
    // 2026-12-01 真机探测：登录页实际可见「微信登录」「邮箱登录」「注册 / 登录」，三条都已核。
    candidates: ['text=微信登录', 'text=邮箱登录', 'text=注册 / 登录'],
    hint: '在刚弹出的窗口里扫码或收验证码登录硅基流动，登录完它会自己往下走',
  },
  success: {
    // 只认「新建」这类动作元素，不认『API 密钥』：那是左侧菜单的常驻项，
    // 未实名时也是灰的但文本照样在，认它等于一进控制台就报成功。
    candidates: ['text=新建 API 密钥', 'text=创建 API 密钥', 'text=添加密钥'],
    hint: '已进控制台，密钥就在这一页，复制走就能用',
  },
  humanWalls: [
    // 只认拦截句，不认菜单项：左侧「实名认证」四个字常驻，写裸词会一进页面就误判
    '请先完成实名认证',
    '完成实名认证后',
    '未实名认证',
    '实名认证后才能',
    '人脸识别',
    '绑定银行卡',
    '验证码',
  ],
  steps: [
    {
      action: 'click',
      label: '打开左侧「API 密钥」',
      candidates: ['text=API 密钥', 'text=密钥管理', 'a[href*="key"]'],
      timeoutMs: 15000,
    },
    {
      action: 'click',
      label: '点「新建 API 密钥」',
      candidates: ['text=新建 API 密钥', 'text=新建密钥', 'text=创建密钥', 'text=添加密钥'],
      timeoutMs: 15000,
    },
    {
      action: 'fill',
      label: '给密钥起个名字',
      candidates: [
        'input[placeholder*="名称"]',
        'input[placeholder*="密钥"]',
        'input[type="text"]',
      ],
      value: 'ihui-free-token',
      optional: true,
    },
    {
      action: 'click',
      label: '确认新建',
      candidates: ['text=确定', 'text=确认', 'text=创建', 'button[type="submit"]'],
      optional: true,
    },
  ],
  capability:
    '会替你打开控制台、点进密钥页、建一把名为 ihui-free-token 的密钥；注意硅基流动没实名时「API 密钥」是灰的，会停在实名这一步等你自己认证',
}

/**
 * 腾讯混元 / TokenHub：进控制台开通服务。
 *
 * 注意入口是 `console.cloud.tencent.com/tokenhub` 而不是产品页：
 * 产品页 `cloud.tencent.com/product/hunyuan` 现在会重定向到 tclm，
 * 上面那个「立即开通」按钮的 href 才是真正的开通落点（实测抓到的）。
 */
const TENCENT_HUNYUAN: ClaimRecipe = {
  key: 'tencent-tokenhub',
  provider: '腾讯混元',
  matchKeywords: ['腾讯混元', 'hunyuan', 'tokenhub', '腾讯云'],
  entryUrl: 'https://console.cloud.tencent.com/tokenhub',
  level: 'auto',
  loginWall: {
    urlIncludes: ['/login', 'cloud.tencent.com/login'],
    // 2026-12-01 真机探测：真实登录页上是「微信登录」「邮箱登录」，QQ 是独立按钮（
    // 左侧写的是「其他登录方式」），原来的「text=QQ登录」一个字都匹配不到，已换成 QQ。
    candidates: ['text=微信登录', 'text=邮箱登录', 'text=QQ'],
    hint: '在刚弹出的窗口里登录腾讯云（扫码或账号密码），登录完它会自己往下走',
  },
  success: {
    // 认控制台本体而不是裸域名：`console.cloud.tencent.com` 这个域下面还有文档、
    // 工单、账号设置等一堆页，光看域名会把「随便落到一页」也算成到了 TokenHub。
    urlIncludes: ['/tokenhub'],
    candidates: ['text=创建 API Key', 'text=创建 API KEY', 'text=立即开通', 'text=TokenHub'],
    hint: '已进 TokenHub 控制台。开通与建密钥要先做腾讯云实名认证，没实名的账号点开通会跳到文档引导页',
  },
  // 腾讯云控制台里「实名认证」同样常驻菜单，只认拦截句
  humanWalls: [
    '请先完成实名认证',
    '完成实名认证后',
    '未实名认证',
    '实名认证后才能',
    '请先实名',
    '人脸识别',
    '绑定银行卡',
    '短信验证',
  ],
  steps: [
    {
      action: 'click',
      label: '点「立即开通」或「免费开通」',
      candidates: [
        'text=立即开通',
        'text=免费开通',
        'text=开通服务',
        'text=创建 API KEY',
        'text=创建API KEY',
      ],
      timeoutMs: 15000,
    },
    {
      action: 'click',
      label: '确认开通',
      candidates: ['text=确认', 'text=确定', 'text=立即开通', 'button[type="submit"]'],
      optional: true,
    },
  ],
  capability:
    '会替你打开 TokenHub 控制台并点开通入口；腾讯云开通前必须实名认证（官方文档已写明），实名这一步停给你',
}

/**
 * MiniMax：进控制台建接口密钥。
 *
 * 域名踩过一次坑：`platform.minimaxi.com` 会跳到境外站，国内账号在
 * `platform.minimax.cn`。这里直连国内域名，避免用户被甩到一个要重新注册的站。
 */
const MINIMAX: ClaimRecipe = {
  key: 'minimax-console',
  provider: 'MiniMax',
  matchKeywords: ['minimax', '海螺'],
  entryUrl: 'https://platform.minimax.cn/console/home',
  level: 'auto',
  loginWall: {
    urlIncludes: ['login', 'account.minimax'],
    // 2026-12-01 真机探测：入口会跳到 account.minimax.cn/unified-login，
    // 页面实际有「微信扫码登录」「手机号登录」「账号密码登录」三种。
    candidates: ['text=微信扫码登录', 'text=手机号登录', 'text=账号密码登录'],
    hint: '在刚弹出的窗口里扫码或手机号登录 MiniMax，登录完它会自己往下走',
  },
  success: {
    // 认密钥列表本身（表头「API Key ID」），不认"创建"按钮：
    // 真机上这个账号早就有一把 ihui-ai 的 key，代领不该再建第二把，
    // 把人送到这一页、他自己点开复制就够了。
    candidates: ['text=API Key ID', 'text=创建 API Key'],
    hint: '已进 API Key 页：列表里已有的那把直接可用，点右侧图标复制即可',
  },
  // 只认拦截句：页面上还有一条「实名认证功能升级公告」的常驻通知，
  // 写裸词「实名认证」会在进入页面的一瞬间就被判成撞墙（实测踩过）。
  humanWalls: [
    '请先完成实名认证',
    '完成实名认证后',
    '未实名认证',
    '实名认证后才能',
    '请先实名',
    '人脸识别',
    '绑定银行卡',
    '短信验证',
  ],
  steps: [
    {
      action: 'click',
      label: '打开「API Key」',
      // 真机看到的菜单是英文 `API Key`（不是「接口密钥」），中文候选只作兜底
      candidates: ['text=API Key', 'text=接口密钥', 'text=API 密钥', 'text=密钥管理'],
      timeoutMs: 15000,
    },
  ],
  capability:
    '会替你打开 MiniMax 控制台并进到 API Key 页；已有密钥直接复制，需要新建再点「创建 API Key」',
}

/** 全部配方。顺序即匹配优先级（越具体的厂商越靠前）。 */
export const CLAIM_RECIPES: readonly ClaimRecipe[] = [SILICONFLOW, TENCENT_HUNYUAN, MINIMAX]

/** 配方键 → 配方，供执行器按 run 里存的键取回真实定义（不接受前端传步骤）。 */
export function recipeByKey(key: string): ClaimRecipe | null {
  return CLAIM_RECIPES.find((r) => r.key === key) ?? null
}

/**
 * 按厂商名找配方。
 *
 * 只做包含匹配，不做模糊语义匹配：宁可没有按钮（退回官方页），
 * 也不要因为「腾讯」两个字把用户带去一个不相干的活动页。
 */
export function matchRecipe(provider: string, title = ''): ClaimRecipe | null {
  const hay = `${provider} ${title}`.toLowerCase()
  for (const recipe of CLAIM_RECIPES) {
    if (recipe.matchKeywords.some((k) => hay.includes(k.toLowerCase()))) return recipe
  }
  return null
}

/** 配方自检：单测与启动自检共用一份判据，避免两处判断漂移。 */
export function validateRecipe(recipe: ClaimRecipe): string[] {
  const problems: string[] = []
  if (!recipe.key.trim()) problems.push('配方缺少 key')
  if (!recipe.steps.length) problems.push(`${recipe.key}: 没有任何步骤`)
  if (!isOfficialHost(recipe.entryUrl)) {
    problems.push(`${recipe.key}: 入口地址不在官方域名白名单内（${recipe.entryUrl}）`)
  }
  for (const step of recipe.steps) {
    if (step.action === 'navigate') {
      if (!step.url) problems.push(`${recipe.key}: navigate 步骤缺少 url`)
      else if (!isOfficialHost(step.url)) {
        problems.push(`${recipe.key}: navigate 目标不在官方域名白名单内（${step.url}）`)
      }
    }
    if ((step.action === 'click' || step.action === 'wait') && !step.candidates?.length) {
      problems.push(`${recipe.key}: ${step.action} 步骤「${step.label}」没有候选选择器`)
    }
    if (step.action === 'fill' && !step.candidates?.length) {
      problems.push(`${recipe.key}: fill 步骤「${step.label}」没有候选输入框`)
    }
  }
  if (!recipe.success.candidates?.length && !recipe.success.urlIncludes?.length) {
    problems.push(`${recipe.key}: 缺少成功判据，点完无法判断是否真的成了`)
  }
  if (!recipe.loginWall.urlIncludes.length && !recipe.loginWall.candidates?.length) {
    problems.push(`${recipe.key}: 缺少登录墙判据，未登录会一路点空`)
  }
  return problems
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
