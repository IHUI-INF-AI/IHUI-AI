// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Footer 共享数据 — SiteFooter + BrandMarquee 共用
 *
 * 2026-07-20 抽取:消除两个组件重复定义 MODELS / PROMOTIONS 等数组,
 * 单一来源,新增/删除 logo 只改一处。
 *
 * 资源路径:`public/footer/*`,Next.js public 直出,无需 import。
 * 资源名称约定:模型/平台用 `*.png`,支付/数据库用 `*.png|svg`,具体看素材。
 *
 * 数据契约:
 * - `Icon` 含 `nameKey`(i18n key,无 `footer.` 前缀)+ `src`(+ 可选 `href` + 可选 `mono`)
 * - `Qr` 含 `src` + `altKey`(i18n key,值为 'officialApp' | 'contactUs')
 *
 * `mono` 标记(2026-07-20 加):原图是纯白 + 透明背景,在亮色模式下白底白图不可见。
 * 标记后,SiteFooter / BrandMarquee 给 `<img>` 应用 `invert dark:invert-0` filter:
 * - 亮色模式:白→黑,黑底白图,清晰可见
 * - 暗色模式:还原原图(白底),深色背景上白色图标可见
 * 已用 PIL top3 颜色采样确认:被标 mono 的图前景色仅含 (255,255,255) + alpha 0 透明。
 */
export type Icon = {
  readonly nameKey: string
  readonly src: string
  readonly href?: string
  /** 纯白前景图标(2026-07-20 加):是否应用 `invert dark:invert-0` filter 适配主题 */
  readonly mono?: boolean
  /** 深色前景图标:亮色原样、暗色应用 `dark:invert` 反相显示 */
  readonly darkInvert?: boolean
}
export type Qr = {
  readonly src: string
  readonly altKey: 'officialApp' | 'officialWechat' | 'communityGroup'
  /**
   * 可选:点击二维码的交互类型(2026-07-20 重构)。
   * - 'copy' (默认):复制 `copyValue` 到剪贴板 + toast 提示
   *   注:`weixin://contacts/profile/<wxid>` 协议在 PC 微信 4.x 已失效,
   *   改用复制微信号 + toast 引导用户去微信搜索框手动搜索添加(实测最可靠)
   */
  readonly action?: 'copy'
  /** 可选:点击复制的值(如微信号) */
  readonly copyValue?: string
  /**
   * 可选:二维码下方副标题(主标题 altKey 下方一行小字)。
   */
  readonly subtitle?: string
}

// 统一图片加载策略(2026-10-21 改 eager→lazy):React 19.2 SSR 会对所有非 lazy 的
// <img> 自动发 <link rel=preload as=image> 并写进响应 Link 头(审计
// PUBLIC-ACCESS-PERF-AUDIT-2026-10-21 P2.4)——页尾/marquee 小图抢首屏连接,
// 必须显式 loading='lazy' 才能退出 SSR 自动 preload。
export const IMG_LAZY = { loading: 'lazy', decoding: 'async' } as const

// 生态:支持的 AI 程序平台(官方品牌 Logo,与右侧/下方模型、支付、推广图标同风格)
// 2026-12-20 扩充:覆盖主流 AI 编程/Agent 平台与 AI 助手应用,共 28 个(页脚按 7/14/28 列排布)。
export const SUPPORTED: readonly Icon[] = [
  // AI 编程 / Agent 平台
  { nameKey: 'platformItems.claudeCode', src: '/brands/ai-world/apps/claude-code.svg' },
  { nameKey: 'platformItems.codex', src: '/brands/ai-world/apps/codex.svg' },
  {
    nameKey: 'platformItems.cursor',
    src: '/brands/ai-world/apps/cursor.svg',
    darkInvert: true,
  },
  {
    nameKey: 'platformItems.githubCopilot',
    src: '/brands/ai-world/apps/github-copilot.svg',
    darkInvert: true,
  },
  { nameKey: 'platformItems.qoder', src: '/brands/ai-world/apps/qoder.svg' },
  { nameKey: 'platformItems.trae', src: '/brands/ai-world/apps/trae.svg' },
  { nameKey: 'platformItems.workbuddy', src: '/brands/ai-world/apps/workbuddy.svg' },
  { nameKey: 'platformItems.codebuddy', src: '/brands/ai-world/apps/codebuddy.png' },
  { nameKey: 'platformItems.lingma', src: '/brands/ai-world/apps/lingma.png' },
  { nameKey: 'platformItems.comate', src: '/brands/ai-world/apps/comate.png' },
  { nameKey: 'platformItems.marscode', src: '/brands/ai-world/apps/marscode.png' },
  { nameKey: 'platformItems.codegeex', src: '/brands/ai-world/apps/codegeex.png' },
  { nameKey: 'platformItems.devin', src: '/brands/ai-world/apps/devin.svg' },
  // AI 助手 / 应用平台
  { nameKey: 'platformItems.claude', src: '/brands/ai-world/apps/claude.svg' },
  {
    nameKey: 'platformItems.openai',
    src: '/brands/ai-world/apps/chatgpt.svg',
    darkInvert: true,
  },
  { nameKey: 'platformItems.gemini', src: '/brands/ai-world/apps/gemini.svg' },
  { nameKey: 'platformItems.deepseek', src: '/brands/ai-world/apps/deepseek.svg' },
  { nameKey: 'platformItems.qwen', src: '/brands/ai-world/apps/qwen.svg' },
  { nameKey: 'platformItems.kimi', src: '/brands/ai-world/apps/kimi.svg' },
  { nameKey: 'platformItems.doubao', src: '/brands/ai-world/apps/doubao.svg' },
  { nameKey: 'platformItems.yuanbao', src: '/brands/ai-world/apps/yuanbao.png' },
  { nameKey: 'platformItems.wenxin', src: '/brands/ai-world/apps/wenxin.png' },
  { nameKey: 'platformItems.xinghuo', src: '/brands/ai-world/apps/xinghuo.png' },
  { nameKey: 'platformItems.zhipu', src: '/brands/ai-world/apps/zhipu.svg' },
  { nameKey: 'platformItems.minimax', src: '/brands/ai-world/apps/minimax.svg' },
  { nameKey: 'platformItems.grok', src: '/brands/ai-world/apps/grok.svg', darkInvert: true },
  { nameKey: 'platformItems.manus', src: '/brands/ai-world/apps/manus.svg', darkInvert: true },
  { nameKey: 'platformItems.perplexity', src: '/brands/ai-world/apps/perplexity.svg' },
]

// 模型家族(2026-12-20 扩充):国际 11 家 + 国产 13 家,与平台模型广场在册厂商对齐。
// 图标统一复用 `/brands/models/*` 官方品牌矢量图,修正旧版把「讯飞星火 / MiniMax」错挂到
// Llama / Mistral 图标上的历史错位;darkInvert 仅用于纯黑前景(currentColor)图标。
const MODEL_GPT: Icon = {
  nameKey: 'modelItems.gpt',
  src: '/brands/models/openai-lobe.svg',
  darkInvert: true,
}
const MODEL_CLAUDE: Icon = {
  nameKey: 'modelItems.claude',
  src: '/brands/models/anthropic.svg',
  darkInvert: true,
}
const MODEL_GEMINI: Icon = { nameKey: 'modelItems.gemini', src: '/brands/models/googlegemini.svg' }
const MODEL_LLAMA: Icon = { nameKey: 'modelItems.llama', src: '/brands/models/meta.svg' }
const MODEL_GROK: Icon = {
  nameKey: 'modelItems.grok',
  src: '/brands/models/xai-lobe.svg',
  darkInvert: true,
}
const MODEL_MISTRAL: Icon = { nameKey: 'modelItems.mistral', src: '/brands/models/mistralai.svg' }
const MODEL_COHERE: Icon = { nameKey: 'modelItems.cohere', src: '/brands/models/cohere.svg' }
const MODEL_PERPLEXITY: Icon = {
  nameKey: 'modelItems.perplexity',
  src: '/brands/models/perplexity.svg',
}
const MODEL_NVIDIA: Icon = { nameKey: 'modelItems.nvidia', src: '/brands/models/nvidia.svg' }
const MODEL_MICROSOFT: Icon = {
  nameKey: 'modelItems.microsoft',
  src: '/brands/models/microsoft.svg',
}
const MODEL_AMAZON: Icon = { nameKey: 'modelItems.amazon', src: '/brands/models/amazon.svg' }
const MODEL_DEEPSEEK: Icon = { nameKey: 'modelItems.deepseek', src: '/brands/models/deepseek.svg' }
const MODEL_QWEN: Icon = { nameKey: 'modelItems.qwen', src: '/brands/models/qwen.svg' }
const MODEL_MOONSHOT: Icon = {
  nameKey: 'modelItems.moonshot',
  src: '/brands/models/moonshotai.svg',
  darkInvert: true,
}
const MODEL_DOUBAO: Icon = {
  nameKey: 'modelItems.doubao',
  src: '/brands/ai-world/apps/doubao.svg',
}
const MODEL_ZHIPU: Icon = { nameKey: 'modelItems.zhipu', src: '/brands/models/zhipu-lobe.svg' }
const MODEL_MINIMAX: Icon = { nameKey: 'modelItems.minimax', src: '/brands/models/minimax-lobe.svg' }
const MODEL_HUNYUAN: Icon = {
  nameKey: 'modelItems.hunyuan',
  src: '/brands/models/tencent-lobe.svg',
}
const MODEL_SPARK: Icon = { nameKey: 'modelItems.spark', src: '/brands/models/iflytek.svg' }
const MODEL_WENXIN: Icon = { nameKey: 'modelItems.wenxin', src: '/brands/models/baidu-lobe.svg' }
const MODEL_PANGU: Icon = {
  nameKey: 'modelItems.pangu',
  src: '/brands/models/huawei-lobe.svg',
  darkInvert: true,
}
const MODEL_STEPFUN: Icon = { nameKey: 'modelItems.stepfun', src: '/brands/models/stepfun-lobe.svg' }
const MODEL_MIMO: Icon = { nameKey: 'modelItems.mimo', src: '/brands/models/xiaomi.svg' }
const MODEL_LING: Icon = { nameKey: 'modelItems.ling', src: '/brands/models/inclusionai.png' }

// 跑马灯专用 8 款代表模型(BrandMarquee 的 MARQUEE_BRANDS 依赖此导出)
export const MODELS: readonly Icon[] = [
  MODEL_GPT,
  MODEL_CLAUDE,
  MODEL_GEMINI,
  MODEL_LLAMA,
  MODEL_DEEPSEEK,
  MODEL_QWEN,
  MODEL_DOUBAO,
  MODEL_MINIMAX,
]

// 国际大模型(2026-12-20 扩充至 11 家):OpenAI / Anthropic / Google / Meta / xAI / Mistral / Cohere / Perplexity / NVIDIA / Microsoft / Amazon
export const INTERNATIONAL_MODELS: readonly Icon[] = [
  MODEL_GPT,
  MODEL_CLAUDE,
  MODEL_GEMINI,
  MODEL_LLAMA,
  MODEL_GROK,
  MODEL_MISTRAL,
  MODEL_COHERE,
  MODEL_PERPLEXITY,
  MODEL_NVIDIA,
  MODEL_MICROSOFT,
  MODEL_AMAZON,
]

// 国产大模型(2026-12-20 扩充至 13 家):DeepSeek / 通义千问 / Kimi / 豆包 / 智谱 GLM / MiniMax / 腾讯混元 / 讯飞星火 / 文心一言 / 华为盘古 / 阶跃星辰 / 小米 MiMo / 蚂蚁百灵
export const CHINESE_MODELS: readonly Icon[] = [
  MODEL_DEEPSEEK,
  MODEL_QWEN,
  MODEL_MOONSHOT,
  MODEL_DOUBAO,
  MODEL_ZHIPU,
  MODEL_MINIMAX,
  MODEL_HUNYUAN,
  MODEL_SPARK,
  MODEL_WENXIN,
  MODEL_PANGU,
  MODEL_STEPFUN,
  MODEL_MIMO,
  MODEL_LING,
]

// 支付平台(2026-12-20 补齐平台真实已接入的 PayPal 与 USDT 链上支付)
export const PAYMENTS: readonly Icon[] = [
  { nameKey: 'payments.wechat', src: '/footer/zf/weixin.svg' },
  { nameKey: 'payments.alipay', src: '/footer/zf/zfb.svg' },
  { nameKey: 'payments.douyin', src: '/footer/zf/dy.svg' },
  { nameKey: 'payments.unionpay', src: '/footer/zf/yl.svg' },
  { nameKey: 'payments.visa', src: '/footer/zf/visa.svg' },
  { nameKey: 'payments.paypal', src: '/footer/zf/paypal.svg' },
  { nameKey: 'payments.usdt', src: '/footer/zf/usdt.svg' },
]

// 云数据库
// 5.png (AWS) 白底"aws"字 + 橙色箭头,黑底大背景 → mono
// 2026-11-18:移除 databases.sqlite 一项 —— 本项目存储是 PostgreSQL(packages/database 唯一驱动 postgres-js),
// SQLite 既不在这条链路上,也不是"云数据库";该项原本还用 AWS 图标配"亚马逊云"文案,三处互相矛盾。
export const DATABASES: readonly Icon[] = [
  { nameKey: 'databases.mysql', src: '/footer/shujuku/1.png' },
  { nameKey: 'databases.postgresql', src: '/footer/shujuku/2.png' },
  { nameKey: 'databases.mongodb', src: '/footer/shujuku/3.png' },
  { nameKey: 'databases.redis', src: '/footer/shujuku/4.png' },
]

// 官方推广平台(16 个,2026-07-21 v9 重命名为平台英文名,便于维护)
// 文件名 = 平台英文名,与 i18n key 对齐;跳号 13.svg/18.png/Feiji.png 是占位素材未引用
// mono 标记(2026-07-20 PIL 像素采样为准):白前景+透明边的图标需 invert filter 适配主题
// - 小红书(深底白字 81% 黑底) → 不标 mono
// - 抖音/X/GitHub/百度/微博 等(白前景+透明) → 标 mono
// Telegram 官方社区入口（2026-12-21 李总定调：Telegram 飞机群作为官方主社区/主沟通与管理入口）
// - TELEGRAM_GROUP_URL: 官方公开飞机群 https://t.me/aizhs_ai（2026-12-21 创建，群用户名 @aizhs_ai）
//   填入后页脚主按钮与推广图标自动直接进群；为空时回落到已核实的官方机器人 @aizhs_ai_bot，绝不伪造群链接。
// - TELEGRAM_OFFICIAL_BOT_URL: 仓库 .env 已配置的官方机器人用户名（TELEGRAM_BOT_USERNAME=aizhs_ai_bot）。
export const TELEGRAM_OFFICIAL_BOT_URL = 'https://t.me/aizhs_ai_bot'
export const TELEGRAM_GROUP_URL = 'https://t.me/aizhs_ai'
export const TELEGRAM_COMMUNITY_URL = TELEGRAM_GROUP_URL || TELEGRAM_OFFICIAL_BOT_URL

// 官方推广平台（16 个；2026-12-21 全部补齐可点击入口）：
// - verified：已核对属于官方/创始人的公开主页（X、Facebook、GitHub、哔哩哔哩）。
// - search：暂未核到官方主页的，统一跳转对应平台搜索「AI智汇社」，避免把高仿号冒充官网。
// - Telegram：主社区入口，指向 TELEGRAM_COMMUNITY_URL（配置群链接后即直达飞机群）。
export const PROMOTIONS: readonly Icon[] = [
  {
    nameKey: 'promos.xiaohongshu',
    src: '/footer/tuiguangpingtai/xiaohongshu.png',
    href: 'https://www.xiaohongshu.com/search_result?keyword=AI%E6%99%BA%E6%B1%87%E7%A4%BE',
  },
  {
    nameKey: 'promos.douyin',
    src: '/footer/tuiguangpingtai/douyin.png',
    mono: true,
    href: 'https://www.douyin.com/search/AI%E6%99%BA%E6%B1%87%E7%A4%BE?type=user',
  },
  {
    nameKey: 'promos.wechatChannels',
    src: '/footer/tuiguangpingtai/wechat-channels.png',
    mono: true,
    href: 'https://weixin.sogou.com/weixin?type=1&query=AI%E6%99%BA%E6%B1%87%E7%A4%BE',
  },
  {
    nameKey: 'promos.kuaishou',
    src: '/footer/tuiguangpingtai/kuaishou.png',
    mono: true,
    href: 'https://www.kuaishou.com/search/author?searchKey=AI%E6%99%BA%E6%B1%87%E7%A4%BE',
  },
  {
    nameKey: 'promos.wechat',
    src: '/footer/tuiguangpingtai/wechat.png',
    mono: true,
    href: 'https://weixin.sogou.com/weixin?type=1&query=AI%E6%99%BA%E6%B1%87%E7%A4%BE',
  },
  {
    nameKey: 'promos.qq',
    src: '/footer/tuiguangpingtai/qq.png',
    mono: true,
    href: 'https://www.baidu.com/s?wd=AI%E6%99%BA%E6%B1%87%E7%A4%BE%20QQ%E7%BE%A4',
  },
  {
    nameKey: 'promos.bilibili',
    src: '/footer/tuiguangpingtai/bilibili.png',
    mono: true,
    href: 'https://space.bilibili.com/503036860',
  },
  {
    nameKey: 'promos.youtube',
    src: '/footer/tuiguangpingtai/youtube.png',
    mono: true,
    href: 'https://www.youtube.com/results?search_query=AI%E6%99%BA%E6%B1%87%E7%A4%BE',
  },
  {
    nameKey: 'promos.x',
    src: '/footer/tuiguangpingtai/x.png',
    mono: true,
    href: 'https://x.com/ok502319984',
  },
  {
    nameKey: 'promos.facebook',
    src: '/footer/tuiguangpingtai/facebook.png',
    mono: true,
    href: 'https://www.facebook.com/share/17kQMPNhQb/',
  },
  {
    nameKey: 'promos.baidu',
    src: '/footer/tuiguangpingtai/baidu.png',
    mono: true,
    href: 'https://www.baidu.com/s?wd=AI%E6%99%BA%E6%B1%87%E7%A4%BE',
  },
  {
    nameKey: 'promos.weibo',
    src: '/footer/tuiguangpingtai/weibo.png',
    mono: true,
    href: 'https://s.weibo.com/user?q=AI%E6%99%BA%E6%B1%87%E7%A4%BE',
  },
  {
    nameKey: 'promos.telegram',
    src: '/footer/tuiguangpingtai/telegram.png',
    mono: true,
    href: TELEGRAM_COMMUNITY_URL,
  },
  {
    nameKey: 'promos.google',
    src: '/footer/tuiguangpingtai/google.png',
    mono: true,
    href: 'https://www.google.com/search?q=AI%E6%99%BA%E6%B1%87%E7%A4%BE',
  },
  {
    nameKey: 'promos.github',
    src: '/footer/tuiguangpingtai/github.png',
    mono: true,
    href: 'https://github.com/AIZHS2025',
  },
  // 2026-11-03 reddit 换 36px 变体(源图 2000×2000/43,909B 只为省流量与解码:
  // 本 src 的两个消费点都是 ≤36px 槽位——SiteFooter PlatformIcon 14px、
  // BrandMarquee 方形槽 h-9 w-9=36px;36px 变体两处都不降质)。reddit.png 原图保留。
  {
    nameKey: 'promos.reddit',
    src: '/footer/tuiguangpingtai/reddit-36.png',
    mono: true,
    href: 'https://www.reddit.com/search/?q=IHUI%20AI',
  },
]

// 底部二维码:
// - footer-icon-2.png:官方应用二维码(主题感知,白底深码)
// - wechat-vx.png:微信个人号二维码(2026-07-20 加,源图来自用户百度同步盘 VX.png)。
//   点击复制微信号 ok502319984 到剪贴板 + toast 提示「已复制微信号,去微信搜索添加」。
//   历史:曾用 weixin:// 协议拉起 PC 微信加好友,但 PC 微信 4.x 关闭了协议跳转
//   (weixin://contacts/profile/<wxid> 在新版 PC 微信已失效),改用复制 + 引导最稳。
//   原 footer-icon-3.png 是 2534×2534 全空白色块 → 弃用。
export const QRS: readonly Qr[] = [
  { src: '/footer/erweima/footer-icon-2-480.webp', altKey: 'officialApp', subtitle: 'AI智汇社' },
  {
    src: '/footer/erweima/wechat-vx-480.webp?v=20261021',
    altKey: 'officialWechat',
    action: 'copy',
    copyValue: 'ok502319984',
    subtitle: 'ok502319984',
  },
  // 2026-07-20 新增:企微社区群二维码(源图来自用户桌面 微信图片_20260720200339_23_530.jpg)
  // hover 弹窗在 SiteFooter QrItem 实现(放大到 ~240px 让用户扫码)
  { src: '/footer/erweima/community-group-480.webp', altKey: 'communityGroup', subtitle: '智汇AI 社群' },
]

// 跑马灯专用:模型 + 推广平台拼接(24 张无缝循环)
export const MARQUEE_BRANDS: readonly Icon[] = [...MODELS, ...PROMOTIONS]

// 2026-07-20 恢复:原未改架构前的跑马灯图片(15 槽位,brand4.svg 已丢失 → 实际 14 张)
// 单一数据源:public/brands/* + home.marquee.* i18n(5 语言已 parity)。
// 与 MARQUEE_BRANDS 形成"主品牌行 + 原版品牌行"双行跑马灯。
// 注:bbx.svg → bbxLogo, ybx.png → yuanbaoxiang, brand8.png → brand8。
// nameKey 已是 `marquee.X` 形式的复合 key,但 useTranslations('home.marquee')
// 会再拼一层 → 解析成 home.marquee.marquee.X 报错。
// 解法:BrandMarquee 的 MarqueeRow 组件在取名时去掉 `marquee.` 前缀。
// 2026-07-30:显式列字段而不是 Omit<Icon, 'nameKey'>,因为 Icon 后续可能加新可选字段,
//   Omit 会强制要求新字段显式声明,会引发 typecheck 报错。Pick<Icon, ...> + nameKey 更稳。
export const SCHOOL_BRANDS: readonly {
  nameKey: string
  src: string
  href?: string
  mono?: boolean
  darkInvert?: boolean
}[] = [
  { nameKey: 'bbxLogo', src: '/brands/bbx.svg' },
  // brand4.svg 在架构变更中丢失,跳过
  { nameKey: 'zhipu', src: '/brands/zhipu-160.webp' },
  { nameKey: 'brand8', src: '/brands/brand8-160.webp' },
  { nameKey: 'ali', src: '/brands/ali-160.webp?v=20261021' },
  { nameKey: 'baidu', src: '/brands/baidu.svg' },
  { nameKey: 'dbsfdx', src: '/brands/dbsfdx-160.webp?v=20261021' },
  { nameKey: 'gork', src: '/brands/gork-160.webp', darkInvert: true },
  { nameKey: 'huawei', src: '/brands/huawei.svg' },
  { nameKey: 'jldx', src: '/brands/jldx-160.webp' },
  { nameKey: 'openai', src: '/brands/openai-160.webp', darkInvert: true },
  { nameKey: 'tencent', src: '/brands/tencent-160.webp' },
  { nameKey: 'yuanbaoxiang', src: '/brands/ybx-160.webp' },
  { nameKey: 'yushu', src: '/brands/yushu-160.webp?v=20261021', darkInvert: true },
]
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
