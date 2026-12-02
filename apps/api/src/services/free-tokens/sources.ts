// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 免费额度雷达 —— 默认信源种子（2026-11-30 实测校准版）。
 *
 * 信源分两档：tier=1 是厂商自己的公开页，单独一条就能上架；tier 2/3 是垂类媒体与社区，
 * 只当线索——要么有第二个独立来源印证，要么帖子里直链了官方活动页，否则永远不上架。
 * 不拿别人的信源名单，也不把可靠性押在二手搬运上。
 *
 * 为什么这份清单看起来「不像官网首页」：2026-11-30 实测过一轮，
 * 智谱、火山、ModelScope、讯飞、MonkeyCode 的首页是纯前端渲染的空壳（SSR 正文 0 字），
 * 抓回来一无所有；真正写着「免费额度 / 赠金 / 代金券」的是定价页与文档页。
 * 所以信源一律指向「静态可读、且实测有正文」的页面，宁可少而准，不要多而空。
 *
 * 维护约定：
 * - 官方活动页改版很频繁，url 失效属于常态，换了直接改这里，别在库里手改（ensureSeedSources 会同步）
 * - tier 1 官方 / 2 垂类媒体 / 3 社区线索；2 和 3 都不会单独上架，别指望它们救场
 * - 需要登录才能看到的活动页不要放进来，抓取端没有登录态，放进来只会天天失败
 * - 新增信源前先跑 `syncFreeTokenRadar({ limit: 1, dry: true })` 验一遍，别拿生产库试
 */

/** 种子信源定义。 */
export interface SeedSource {
  slug: string
  name: string
  sourceType: 'official_page' | 'official_account' | 'blogger' | 'community'
  url: string
  homepageUrl: string
  vendorName: string
  tier: 1 | 2 | 3
  fetchIntervalMinutes: number
}

/**
 * 默认信源清单（14 个，全部厂商官方域名，URL 均经实测）。
 * 这份清单只做「入口」，具体活动由抓取端从页面里扫关键词得出，
 * 所以页面改版不会立刻断供，除非整个域名变了。
 */
export const DEFAULT_FREE_TOKEN_SOURCES: readonly SeedSource[] = [
  {
    slug: 'siliconflow',
    name: '硅基流动 定价与免费档',
    sourceType: 'official_page',
    url: 'https://siliconflow.cn/pricing',
    homepageUrl: 'https://www.siliconflow.cn/',
    vendorName: '硅基流动',
    tier: 1,
    fetchIntervalMinutes: 60,
  },
  {
    slug: 'siliconflow-news',
    name: '硅基流动 官方动态',
    sourceType: 'official_page',
    url: 'https://siliconflow.cn/news',
    homepageUrl: 'https://www.siliconflow.cn/',
    vendorName: '硅基流动',
    tier: 1,
    fetchIntervalMinutes: 180,
  },
  {
    slug: 'siliconflow-docs',
    name: '硅基流动 快速开始文档',
    sourceType: 'official_page',
    url: 'https://docs.siliconflow.cn/cn/userguide/quickstart',
    homepageUrl: 'https://docs.siliconflow.cn/',
    vendorName: '硅基流动',
    tier: 1,
    fetchIntervalMinutes: 360,
  },
  {
    slug: 'tencent-hunyuan-docs',
    name: '腾讯混元 计费与免费额度',
    sourceType: 'official_page',
    url: 'https://cloud.tencent.com/document/product/1729/97731',
    homepageUrl: 'https://cloud.tencent.com/product/hunyuan',
    vendorName: '腾讯混元',
    tier: 1,
    fetchIntervalMinutes: 90,
  },
  {
    slug: 'tencent-hunyuan',
    name: '腾讯混元 产品与活动',
    sourceType: 'official_page',
    url: 'https://cloud.tencent.com/product/hunyuan',
    homepageUrl: 'https://cloud.tencent.com/',
    vendorName: '腾讯混元',
    tier: 1,
    fetchIntervalMinutes: 180,
  },
  {
    slug: 'moonshot-platform',
    name: '月之暗面 定价说明',
    sourceType: 'official_page',
    url: 'https://platform.moonshot.cn/docs/pricing',
    homepageUrl: 'https://www.moonshot.cn/',
    vendorName: '月之暗面',
    tier: 1,
    fetchIntervalMinutes: 90,
  },
  {
    slug: 'minimax-platform',
    name: 'MiniMax 定价说明',
    sourceType: 'official_page',
    url: 'https://platform.minimaxi.com/document/price',
    homepageUrl: 'https://www.minimaxi.com/',
    vendorName: 'MiniMax',
    tier: 1,
    fetchIntervalMinutes: 90,
  },
  {
    slug: 'openrouter-free',
    name: 'OpenRouter 定价与免费模型',
    sourceType: 'official_page',
    url: 'https://openrouter.ai/pricing',
    homepageUrl: 'https://openrouter.ai/',
    vendorName: 'OpenRouter',
    tier: 1,
    fetchIntervalMinutes: 60,
  },
  {
    slug: 'openrouter-faq',
    name: 'OpenRouter 免费额度 FAQ',
    sourceType: 'official_page',
    url: 'https://openrouter.ai/docs/faq',
    homepageUrl: 'https://openrouter.ai/',
    vendorName: 'OpenRouter',
    tier: 1,
    fetchIntervalMinutes: 180,
  },
  {
    slug: 'baidu-qianfan',
    name: '百度千帆 计费文档',
    sourceType: 'official_page',
    url: 'https://cloud.baidu.com/doc/WENXINWORKSHOP/s/hlrk4akp7',
    homepageUrl: 'https://qianfan.cloud.baidu.com/',
    vendorName: '百度千帆',
    tier: 1,
    fetchIntervalMinutes: 90,
  },
  {
    slug: 'aliyun-bailian',
    name: '阿里百炼 模型与免费额度',
    sourceType: 'official_page',
    url: 'https://help.aliyun.com/zh/model-studio/models',
    homepageUrl: 'https://bailian.console.aliyun.com/',
    vendorName: '阿里云百炼',
    tier: 1,
    fetchIntervalMinutes: 90,
  },
  {
    slug: 'stepfun-platform',
    name: '阶跃星辰 开放平台',
    sourceType: 'official_page',
    url: 'https://platform.stepfun.com/',
    homepageUrl: 'https://www.stepfun.com/',
    vendorName: '阶跃星辰',
    tier: 1,
    fetchIntervalMinutes: 90,
  },
  {
    slug: 'volcengine-ark-docs',
    name: '火山方舟 文档（待验证）',
    sourceType: 'official_page',
    url: 'https://www.volcengine.com/docs/82379',
    homepageUrl: 'https://www.volcengine.com/product/ark',
    vendorName: '火山引擎方舟',
    tier: 1,
    fetchIntervalMinutes: 180,
  },
  {
    slug: 'zhipu-docs',
    name: '智谱 模型概览文档（待验证）',
    sourceType: 'official_page',
    url: 'https://docs.bigmodel.cn/cn/guide/start/model-overview',
    homepageUrl: 'https://open.bigmodel.cn/',
    vendorName: '智谱 AI',
    tier: 1,
    fetchIntervalMinutes: 180,
  },
  // ---- 社区与垂类（tier 2/3）：只当线索，绝不单独上架 ----
  //
  // 这四条都是实测能抓到可读正文的。linux.do / V2EX / Hacker News / Reddit 在境内直接
  // fetch 全部超时（25 秒后失败），收了只是每轮空转，不如先不收——真能连通那天再加也不迟。
  {
    slug: 'ithome-news',
    name: 'IT之家 首页',
    sourceType: 'blogger',
    url: 'https://www.ithome.com/',
    homepageUrl: 'https://www.ithome.com/',
    vendorName: 'IT之家',
    tier: 2,
    fetchIntervalMinutes: 120,
  },
  {
    slug: 'qbitai-news',
    name: '量子位 首页',
    sourceType: 'blogger',
    url: 'https://www.qbitai.com/',
    homepageUrl: 'https://www.qbitai.com/',
    vendorName: '量子位',
    tier: 2,
    fetchIntervalMinutes: 120,
  },
  {
    slug: 'smzdm-free',
    name: '什么值得买 首页',
    sourceType: 'community',
    url: 'https://www.smzdm.com/',
    homepageUrl: 'https://www.smzdm.com/',
    vendorName: '什么值得买',
    tier: 3,
    fetchIntervalMinutes: 180,
  },
  {
    slug: 'sspai-news',
    name: '少数派 首页',
    sourceType: 'community',
    url: 'https://sspai.com/',
    homepageUrl: 'https://sspai.com/',
    vendorName: '少数派',
    tier: 3,
    fetchIntervalMinutes: 180,
  },
  // ---- 活动中心（2026-12-01 加）：新闻首页抓了 44 条最后全判 not_wool，
  // 因为首页抽出来的是资讯列表，本来就"没有可领的活动"。真活动躺在各家活动中心里，
  // 这四个 URL 实测 200 且正文含「免费」，比新闻首页有用得多。
  {
    slug: 'tencent-cloud-act',
    name: '腾讯云 活动中心',
    sourceType: 'official_page',
    url: 'https://cloud.tencent.com/act',
    homepageUrl: 'https://cloud.tencent.com/',
    vendorName: '腾讯云',
    tier: 1,
    fetchIntervalMinutes: 120,
  },
  {
    slug: 'aliyun-activity',
    name: '阿里云 活动中心',
    sourceType: 'official_page',
    url: 'https://www.aliyun.com/activity',
    homepageUrl: 'https://www.aliyun.com/',
    vendorName: '阿里云',
    tier: 1,
    fetchIntervalMinutes: 120,
  },
  {
    slug: 'siliconflow-activity',
    name: '硅基流动 活动页',
    sourceType: 'official_page',
    url: 'https://siliconflow.cn/activity',
    homepageUrl: 'https://www.siliconflow.cn/',
    vendorName: '硅基流动',
    tier: 1,
    fetchIntervalMinutes: 120,
  },
  {
    slug: 'volcengine-activity',
    name: '火山引擎 活动中心',
    sourceType: 'official_page',
    url: 'https://www.volcengine.com/activity',
    homepageUrl: 'https://www.volcengine.com/',
    vendorName: '火山引擎',
    tier: 1,
    fetchIntervalMinutes: 180,
  },
  // ---- 第二批（2026-12-01 补）：门户首页与厂商主站，实测 200 且正文含免费/额度 ----
  {
    slug: 'baidu-cloud',
    name: '百度智能云 首页',
    sourceType: 'official_page',
    url: 'https://cloud.baidu.com/',
    homepageUrl: 'https://cloud.baidu.com/',
    vendorName: '百度智能云',
    tier: 1,
    fetchIntervalMinutes: 120,
  },
  {
    slug: 'sensetime-sensenova',
    name: '商汤 日日新',
    sourceType: 'official_page',
    url: 'https://www.sensenova.cn/',
    homepageUrl: 'https://www.sensenova.cn/',
    vendorName: '商汤日日新',
    tier: 1,
    fetchIntervalMinutes: 180,
  },
  {
    slug: 'xfyun-open',
    name: '讯飞开放平台 首页',
    sourceType: 'official_page',
    url: 'https://www.xfyun.cn/',
    homepageUrl: 'https://www.xfyun.cn/',
    vendorName: '讯飞星火',
    tier: 1,
    fetchIntervalMinutes: 180,
  },
  {
    slug: 'volcengine-home',
    name: '火山引擎 首页',
    sourceType: 'official_page',
    url: 'https://www.volcengine.com/',
    homepageUrl: 'https://www.volcengine.com/',
    vendorName: '火山引擎',
    tier: 1,
    fetchIntervalMinutes: 180,
  },
  {
    slug: 'tiangong',
    name: '昆仑万维 天工',
    sourceType: 'official_page',
    url: 'https://www.tiangong.cn/',
    homepageUrl: 'https://www.tiangong.cn/',
    vendorName: '昆仑万维天工',
    tier: 1,
    fetchIntervalMinutes: 180,
  },
  // ---- RSS 源（2026-12-01）：媒体首页抽不出文章，feed 里每条都是完整标题+摘要 ----
  {
    slug: 'ithome-rss',
    name: 'IT之家 RSS',
    sourceType: 'blogger',
    url: 'https://www.ithome.com/rss/',
    homepageUrl: 'https://www.ithome.com/',
    vendorName: 'IT之家',
    tier: 2,
    fetchIntervalMinutes: 120,
  },
  {
    slug: 'qbitai-rss',
    name: '量子位 RSS',
    sourceType: 'blogger',
    url: 'https://www.qbitai.com/feed',
    homepageUrl: 'https://www.qbitai.com/',
    vendorName: '量子位',
    tier: 2,
    fetchIntervalMinutes: 120,
  },
  {
    slug: 'sspai-rss',
    name: '少数派 RSS',
    sourceType: 'community',
    url: 'https://sspai.com/feed',
    homepageUrl: 'https://sspai.com/',
    vendorName: '少数派',
    tier: 3,
    fetchIntervalMinutes: 180,
  },
  // ---- 搜索发现（2026-12-01）：百度结果页实测可直抓，能抽出标题与摘要。
  // DuckDuckGo Lite 与 Bing 都已上挑战页（202 空壳），GitHub raw 清单仓库也已 404，
  // 这三类都不接，避免每轮空转占配额。
  {
    slug: 'baidu-search-free-api',
    name: '搜索发现 免费 API 额度',
    sourceType: 'community',
    url: 'https://www.baidu.com/s?wd=免费大模型API额度活动',
    homepageUrl: 'https://www.baidu.com/',
    vendorName: '搜索发现',
    tier: 3,
    fetchIntervalMinutes: 240,
  },
  {
    slug: 'baidu-search-free-token',
    name: '搜索发现 注册送 token',
    sourceType: 'community',
    url: 'https://www.baidu.com/s?wd=AI平台注册送token免费额度',
    homepageUrl: 'https://www.baidu.com/',
    vendorName: '搜索发现',
    tier: 3,
    fetchIntervalMinutes: 240,
  },
  {
    slug: 'baidu-search-free-model',
    name: '搜索发现 免费模型白嫖',
    sourceType: 'community',
    url: 'https://www.baidu.com/s?wd=免费AI模型API白嫖教程',
    homepageUrl: 'https://www.baidu.com/',
    vendorName: '搜索发现',
    tier: 3,
    fetchIntervalMinutes: 240,
  },
  // ---- 境外官方文档页（2026-12-01 实测）。
  // 只保留静态直连真能拿到正文的两家：Anthropic 文档页 200 且有正文；
  // OpenAI 定价页与 Groq 速率页在 Cloudflare 后面，Node 的 TLS 指纹一律 403，
  // 放进清单只会每轮刷失败计数，等浏览器渲染通道上线再收回来。
  {
    slug: 'gemini-pricing',
    name: 'Google Gemini API 定价与免费层',
    sourceType: 'official_page',
    url: 'https://ai.google.dev/gemini-api/docs/pricing',
    homepageUrl: 'https://ai.google.dev/',
    vendorName: 'Google Gemini',
    tier: 1,
    fetchIntervalMinutes: 240,
  },
  {
    slug: 'anthropic-rate-limits',
    name: 'Anthropic API 速率与免费额度',
    sourceType: 'official_page',
    url: 'https://docs.anthropic.com/en/api/rate-limits',
    homepageUrl: 'https://www.anthropic.com/',
    vendorName: 'Anthropic',
    tier: 1,
    fetchIntervalMinutes: 240,
  },
  // ---- 内置浏览器渲染源（2026-12-01 实测：静态拿不到正文，渲染后正常）。
  // 这三条在 RENDER_SOURCE_SLUGS 里登记，雷达会走真浏览器抓取；没登记的源仍走静态直连。
  {
    slug: 'zhipu-pricing',
    name: '智谱 AI 定价与免费档',
    sourceType: 'official_page',
    url: 'https://bigmodel.cn/pricing',
    homepageUrl: 'https://bigmodel.cn/',
    vendorName: '智谱 AI',
    tier: 1,
    fetchIntervalMinutes: 240,
  },
  {
    slug: 'openai-pricing',
    name: 'OpenAI 定价与免费额度',
    sourceType: 'official_page',
    url: 'https://platform.openai.com/docs/pricing',
    homepageUrl: 'https://openai.com/',
    vendorName: 'OpenAI',
    tier: 1,
    fetchIntervalMinutes: 240,
  },
  {
    slug: 'groq-rate-limits',
    name: 'Groq 速率限制与免费档',
    sourceType: 'official_page',
    url: 'https://console.groq.com/docs/rate-limits',
    homepageUrl: 'https://groq.com/',
    vendorName: 'Groq',
    tier: 1,
    fetchIntervalMinutes: 240,
  },
] as const
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
