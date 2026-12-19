// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 增强型用例落地页数据（2026-12-14 从 `apps/web/app/(main)/use-cases/{ai-design,ai-marketing}/page.tsx`
 * 下沉）：web 用 `RichUseCasePage` 渲染，App 用同一份数据渲染原生屏。
 * 图标一律以 iconName 表示，两端各自映射。
 */

export interface RichUseCaseContactEntry {
  iconName: string
  label: string
}

export interface RichUseCaseConfig {
  iconName: string
  heroBadge: string
  title: string
  subtitle: string
  capabilitiesTitle?: string
  casesTitle?: string
  toolchainTitle?: string
  metrics: Array<{ value: string; label: string }>
  problemTitle?: string
  problems?: string[]
  capabilities?: Array<{ title: string; desc: string }>
  cases?: Array<{ title: string; desc: string }>
  toolchainDescription?: string
  toolchain?: Array<{ name: string; purpose: string }>
  ctaTitle?: string
  ctaDescription?: string
  contacts?: RichUseCaseContactEntry[]
}

export const RICH_USE_CASES: Record<string, RichUseCaseConfig> = {
  'ai-design': {
    iconName: 'PaintBucket',
    heroBadge: '设计协作',
    title: 'AI 设计协作:草图转代码 + 品牌资产统一管理',
    subtitle:
      '基于 IHUI AI 全栈 AI 操作系统搭建,8 端分发,Apache 2.0 开源,支持私有化部署,Figma/即时设计深度集成。',
    metrics: [
      { value: '60%', label: '设计周期缩短' },
      { value: '85%', label: '草图转代码准确率' },
      { value: '5×', label: '品牌资产复用' },
      { value: '30min', label: '上线时间' },
    ],
    problemTitle: '设计团队的协作痛点',
    problems: [
      '海报/Logo/落地页设计需求集中在资深设计师,新人难以独立产出,产能受限',
      '手绘 UI 草图到代码实现需要反复沟通,平均 1 张草图转代码耗时 2-3 天',
      '品牌资产(Logo/字体/色板/版式)散落在多个云盘与本地,新人入职需要 1-2 周熟悉',
      '设计稿评审依赖资深设计师,反馈周期长,设计规范一致性难以保障',
      '设计系统(Figma Tokens)更新后,历史设计稿未同步,设计资产复用率低',
      '营销活动临时设计需求多,排期冲突严重,紧急需求需设计师加班赶工',
    ],
    capabilities: [
      {
        title: '海报/Logo 概念生成',
        desc: '输入品牌关键词与目标受众,AI 自动生成 3-5 个创意方向(配色/版式/字体),设计师挑选后深化,概念阶段时间从 1 天压缩到 1 小时。',
      },
      {
        title: 'UI 草图转代码',
        desc: '上传手绘 UI 草图(白板/纸笔图片),Agent 自动识别组件结构并生成 React + Tailwind 代码,准确率 85%+,代码可读性符合团队规范。',
      },
      {
        title: '品牌资产管理',
        desc: '统一管理 Logo/字体/色板/版式/图标,新人 5 分钟内熟悉品牌,品牌资产复用率从 30% 提升到 80%。',
      },
      {
        title: '设计稿智能评审',
        desc: '配置可访问性(a11y)/品牌一致性/响应式/对比度等规则,Agent 自动评审设计稿,标记需修改项,反馈时间从 1 天缩到 10 分钟。',
      },
      {
        title: '设计系统检索',
        desc: '自然语言查询(如"找一个 12px 圆角的卡片组件"),Agent 从设计系统库返回最匹配的历史组件,设计师无需翻 Figma 文件。',
      },
      {
        title: '协作工具集成',
        desc: '对接 Figma/Sketch/即时设计/蓝湖/Notion,设计师无需切换工具,AI 嵌入现有工作流,学习成本接近 0。',
      },
    ],
    cases: [
      {
        title: '互联网公司 UGC 活动:H5 上线周期 7 天 → 1.5 天',
        desc: '某头部互联网公司 UGC 营销活动使用 AI 设计协作 Agent,设计师手绘草图后 1 小时内生成可上线 H5 代码,设计+开发总周期从 7 天压缩到 1.5 天,人力成本下降 70%。',
      },
      {
        title: '新消费品牌:VI 落地效率提升 5 倍',
        desc: '某新茶饮品牌门店扩张期需快速生成 200+ 物料(海报/外卖包装/菜单),使用 AI 设计协作 Agent 后,基于品牌 VI 库自动生成 80% 初稿,设计师只需微调,落地效率提升 5 倍。',
      },
      {
        title: 'B 端 SaaS:设计系统一致性达 98%',
        desc: '某企业级 SaaS 公司 30 人设计团队接入 AI 设计评审,设计稿通过率从 65% 提升到 98%,前端还原度从 75% 提升到 95%,版本迭代效率提升 60%。',
      },
    ],
    toolchainDescription:
      '基于 IHUI AI 全栈 AI 操作系统,8 端同源,核心组件全部开源,Figma/即时设计深度集成。',
    toolchain: [
      { name: 'Next.js 16 + React 19', purpose: 'Web 端设计协作工作台与设计系统管理' },
      { name: 'Fastify 5 + Drizzle ORM', purpose: 'API 端设计资产存储与版本管理' },
      { name: 'FastAPI + LangGraph + LiteLLM', purpose: '草图识别 + 代码生成 + 设计评审' },
      { name: 'MCP 工具协议', purpose: '对接 Figma/Sketch/即时设计/蓝湖设计工具' },
      { name: 'Tauri 2 桌面端', purpose: '本地设计资产缓存 + 离线标注' },
      { name: 'WXT 浏览器插件', purpose: '在 Figma/网页一键采集参考素材' },
      { name: 'Taro 4 小程序', purpose: '移动端设计稿审阅与评论' },
      { name: 'CLI 命令行', purpose: '批量设计资产处理与导出' },
    ],
    ctaTitle: '开始搭建你的 AI 设计协作助手',
    ctaDescription: '注册后每天可领免费智汇值,从设计协作场景模板一键 fork,30 分钟体验草图转代码。',
    contacts: [
      { iconName: 'MessageSquare', label: '设计咨询 8801' },
      { iconName: 'GraduationCap', label: '设计学院 8805' },
      { iconName: 'Palette', label: '品牌定制 8806' },
      { iconName: 'Globe', label: 'Figma 插件 8809' },
    ],
  },
  'ai-marketing': {
    iconName: 'Megaphone',
    heroBadge: '营销内容',
    title: 'AI 营销内容生成:多平台一键产出,产能提升 10 倍',
    subtitle:
      '基于 IHUI AI 全栈 AI 操作系统搭建,8 端分发,Apache 2.0 开源,支持私有化部署,品牌语调统一保障。',
    metrics: [
      { value: '×10', label: '内容产能' },
      { value: '80%', label: '多语言成本降低' },
      { value: '35%', label: '转化率提升' },
      { value: '30min', label: '上线时间' },
    ],
    problemTitle: '营销团队的产能瓶颈',
    problems: [
      '公众号/知乎/小红书/抖音/LinkedIn 多平台运营,每个平台调性不同,人工重复改写产能低下',
      '营销文案需同时满足 SEO 关键词 + 品牌调性 + 平台算法偏好,人工写效率低且不一致',
      '选题策划依赖少数资深编辑,新人产出不稳定,品牌调性容易跑偏',
      'A/B 测试需要大量素材,人工生产跟不上,优化决策延迟',
      '多语言版本(中/英/日/韩/繁体)需不同语种编辑,翻译外包成本高且周期长',
      '营销效果数据分散在各平台后台,人工汇总周报/月报耗时,无法及时反哺内容策略',
    ],
    capabilities: [
      {
        title: '一键多平台改写',
        desc: '一篇 3000 字深度文章,AI 自动改写为小红书短文/抖音脚本/知乎回答/LinkedIn 长文/微博推文,各平台调性匹配,人工微调即可发布。',
      },
      {
        title: 'SEO 智能优化',
        desc: '输入目标关键词,AI 自动生成 SEO 友好的标题/Meta/正文结构,内置 Google/Bing/百度主流 SEO 规则,自然排名提升。',
      },
      {
        title: '品牌语调统一',
        desc: '上传品牌指南 + 历史爆款,AI 学习调性后所有产出 100% 符合品牌,避免不同编辑产出风格不一。',
      },
      {
        title: 'A/B 测试文案',
        desc: '同一选题自动生成 3-5 个标题与封面变体,Agent 自动跑 A/B 测试,72 小时内识别高 CTR 版本,转化率提升 35%。',
      },
      {
        title: '用户画像驱动',
        desc: '导入 CRM 用户画像(年龄/地域/消费力/兴趣),Agent 自动匹配调性/内容角度/CTA 措辞,千人千面内容生成。',
      },
      {
        title: '数据反馈闭环',
        desc: '接入各平台数据(阅读/点赞/转化),AI 自动复盘高表现内容模式,反哺下一轮创作,持续优化。',
      },
    ],
    cases: [
      {
        title: 'DTC 新消费品牌:内容产能 ×10',
        desc: '某新茶饮品牌接入 AI 营销 Agent 后,1 名运营可同时维护 5 个平台账号(小红书/抖音/微博/公众号/B 站),月均产出内容从 80 篇提升到 850 篇,粉丝增长 3.2 倍,获客成本下降 40%。',
      },
      {
        title: 'B2B SaaS:SEO 自然流量 +220%',
        desc: '某企业级 SaaS 公司用 AI 营销 Agent 自动生成 SEO 博客,6 个月内发布 240 篇高质量英文博客,Google 自然流量增长 220%,MQL(营销合格线索)增长 85%。',
      },
      {
        title: '跨境电商:多语言本地化成本 -80%',
        desc: '某跨境电商品牌使用 AI 多语言改写功能,5 个语种(日/韩/英/德/法语)版本内容本地化外包成本降低 80%,上新周期从 14 天压缩到 3 天。',
      },
    ],
    toolchainDescription:
      '基于 IHUI AI 全栈 AI 操作系统,8 端同源,核心组件全部开源,无缝对接 5 大主流社媒平台。',
    toolchain: [
      { name: 'Next.js 16 + React 19', purpose: 'Web 端营销工作台与品牌指南管理' },
      { name: 'Fastify 5 + Drizzle ORM', purpose: 'API 端多平台账号授权与发布队列' },
      {
        name: 'FastAPI + LangGraph + LiteLLM',
        purpose: '多平台文案改写 + SEO 优化 + 品牌语调微调',
      },
      { name: 'MCP 工具协议', purpose: '对接小红书/抖音/微博/公众号/LinkedIn 平台适配器' },
      { name: 'Tauri 2 桌面端', purpose: '本地品牌素材库与离线文案工作台' },
      { name: 'WXT 浏览器插件', purpose: '在任意网页一键采集素材/抓取竞品文案' },
      { name: 'Taro 4 小程序', purpose: '移动端营销数据看板与即时审稿' },
      { name: 'CLI 命令行', purpose: '批量内容生成与发布流水线自动化' },
    ],
    ctaTitle: '开始搭建你的 AI 营销内容助手',
    ctaDescription: '注册后每天可领免费智汇值,从营销内容场景模板一键 fork,30 分钟体验多平台一键产出。',
    contacts: [
      { iconName: 'MessageSquare', label: '商务咨询 8804' },
      { iconName: 'GraduationCap', label: '营销学院 8805' },
      { iconName: 'Palette', label: '品牌定制 8806' },
      { iconName: 'Globe', label: '平台镜像 8809' },
    ],
  },
  'ai-edu': {
    iconName: 'GraduationCap',
    heroBadge: 'AI 教育',
    title: 'AI 教育 Agent:课程编排/智能答疑/学习推荐',
    subtitle:
      '基于 IHUI AI 全栈 AI 操作系统搭建,8 端同源分发,Apache 2.0 开源,支持私有化部署。课程结构化编排 + 智能答疑 + 作业批改 + 学习数据看板,30 分钟上线。',
    metrics: [
      { value: '60%', label: '教师辅导工作量降低' },
      { value: '25%', label: '学员留存率提升' },
      { value: '8 端', label: '同步分发' },
      { value: '30min', label: '上线时间' },
    ],
    capabilities: [
      {
        title: '课程结构化编排',
        desc: '从大纲到课件到作业,AI Agent 协助教师拆分知识点,自动生成配套练习与项目任务,大幅减少备课时间。',
      },
      {
        title: '个性化学习路径',
        desc: '基于学员答题数据与学习节奏,AI 自动调整后续内容难度与推荐方向,因材施教规模化。',
      },
      {
        title: '智能答疑与作业批改',
        desc: '7×24 在线答疑,代码/数学/作文多模态批改,教师只需复核高价值样本,日常辅导工作量降低 60%。',
      },
      {
        title: '学习数据看板',
        desc: '实时汇总学员完成率/正确率/学习时长,自动识别掉队学员并提醒助教介入,留存率提升 25%。',
      },
    ],
    toolchain: [
      { name: 'Next.js 16 + React 19', purpose: 'Web 端课程工作台与学员门户' },
      { name: 'Fastify 5 + Drizzle ORM', purpose: 'API 端课程/作业/成绩数据' },
      { name: 'FastAPI + LangGraph + LiteLLM', purpose: '智能答疑/作业批改/学习推荐引擎' },
      { name: 'MCP 工具协议', purpose: '对接 LMS/Notion/Zoom 直播/题库系统' },
      { name: 'Tauri 2 桌面端', purpose: '离线课程缓存 + 本地题库练习' },
      { name: 'WXT 浏览器插件', purpose: '网页端视频课一键收藏与笔记' },
      { name: 'Taro 4 小程序', purpose: '移动端刷题 + 碎片化学习' },
      { name: 'CLI 命令行', purpose: '批量导入题库与课程脚本化处理' },
    ],
  },
  'ai-research': {
    iconName: 'BookOpen',
    heroBadge: '学术研究',
    title: 'AI 学术研究助手:让文献调研效率提升 8 倍',
    subtitle:
      '基于 IHUI AI 全栈 AI 操作系统搭建,8端分发(Web/桌面/小程序/浏览器插件/RN/CLI/API/AI-Service),Apache 2.0开源,支持私有化部署。',
    metrics: [
      { value: '30+', label: '学术数据库' },
      { value: '8×', label: '文献调研提速' },
      { value: '20+', label: '引用样式' },
      { value: '30min', label: '上线时间' },
    ],
    problems: [
      'arXiv/PubMed/知网/万方/Google Scholar 跨库检索耗时,新人需要 2-3 个月才能熟悉本领域核心文献',
      'PDF 文献堆积,人工阅读 100 篇论文平均要 40 小时,信息提取效率极低',
      '参考文献格式(APA/MLA/Chicago/GB/T 7714)人工整理易出错,影响投稿',
      '文献综述写作依赖个人经验,跨学科关联难以发现,创新点挖掘受限',
      '研究热点快速变化,人工追踪周报/月报产出滞后,容易错过合作机会',
      '课题组成员文献库各自维护,知识资产无法在团队内沉淀与复用',
    ],
    capabilities: [
      {
        title: '30+ 数据库跨库检索',
        desc: '对接 arXiv/PubMed/IEEE/知网/万方/Springer/Elsevier 等学术数据库,统一检索入口,新论文每日自动入库。',
      },
      {
        title: 'PDF 智能解析',
        desc: '批量解析 PDF 提取标题/作者/摘要/图表/公式/参考文献,100 篇文献解析时间从 40 小时缩短到 20 分钟。',
      },
      {
        title: '引用样式自动生成',
        desc: '支持 APA/MLA/Chicago/GB/T 7714/IEEE Vancouver 等 20+ 引用样式,Agent 自动按期刊要求格式化参考文献。',
      },
      {
        title: '文献综述生成',
        desc: 'Agent 学习团队既往综述写作风格,基于本地文献库生成结构化综述,人工只需润色,周期从 2 周缩到 2 天。',
      },
      {
        title: '跨学科知识图谱',
        desc: '抽取论文中的实体(作者/机构/方法/数据集)与关系,生成可视化知识图谱,支持探索性查询与潜在合作者发现。',
      },
      {
        title: '研究趋势分析',
        desc: '基于时间序列与主题模型,追踪研究热点/新兴方法/高被引论文,每周输出趋势报告,辅助选题决策。',
      },
    ],
    cases: [
      {
        title: '高校实验室:博士生调研周期从 2 个月缩到 1 周',
        desc: '某 985 高校计算机系 12 名博士生接入 AI 研究助手,文献阅读效率提升 8 倍,综述写作时间从平均 14 天压缩到 2.5 天,SCI 论文产出量同比提升 35%。',
      },
      {
        title: '研究院:跨学科课题立项周期缩短 60%',
        desc: '中国某新型研究院使用 AI 研究助手的知识图谱,自动发现生物信息学与材料学的交叉点,辅助立项 8 个跨学科课题,平均立项周期从 6 个月压缩到 2.4 个月。',
      },
      {
        title: '企业研发:技术情报周报自动化',
        desc: '某 AI 大模型公司接入 AI 研究助手,自动监控全球 30+ 顶会(NeurIPS/ICML/CVPR/ACL)新论文,每周一自动生成技术情报周报,研发团队对前沿动态的反应速度提升 5 倍。',
      },
    ],
    toolchain: [
      { name: 'Next.js 16 + React 19', purpose: 'Web 端文献检索/阅读/写作工作台' },
      { name: 'Fastify 5 + Drizzle ORM', purpose: 'API 端文献元数据管理与权限控制' },
      { name: 'FastAPI + LangGraph + LiteLLM', purpose: 'PDF 解析 + 综述生成 + 知识图谱抽取' },
      { name: 'MCP 工具协议', purpose: '对接 arXiv/PubMed/知网/万方等数据源适配器' },
      { name: 'Tauri 2 桌面端', purpose: '离线文献库 + 本地 PDF 标注' },
      { name: 'WXT 浏览器插件', purpose: '在 Google Scholar/PubMed 网页一键入库文献' },
      { name: 'Taro 4 小程序', purpose: '移动端文献速读 + 速记' },
      { name: 'CLI 命令行', purpose: '批量文献管理与 BibTeX 导出' },
    ],
  },
  'ai-translation': {
    iconName: 'Languages',
    heroBadge: '多语翻译',
    title: 'AI 多语翻译:50+ 语种本地化,成本降低 70%',
    subtitle:
      '基于 IHUI AI 全栈 AI 操作系统搭建,8 端分发,Apache 2.0 开源,支持私有化部署,术语库 +文化适配双引擎保障译文质量。',
    metrics: [
      { value: '50+', label: '支持语种' },
      { value: '6×', label: '翻译效率' },
      { value: '70%', label: '成本降低' },
      { value: '30min', label: '上线时间' },
    ],
    problems: [
      '出海产品需 10+ 语种本地化,人工翻译外包成本高(每千字 0.3-1.5 元 × 10 语种成本激增)',
      '产品术语/品牌名在不同语种版本中翻译不一致,导致用户认知混乱',
      '文档(API 文档/帮助中心/产品手册)更新后翻译版本滞后,用户体验割裂',
      '营销文案翻译缺乏文化适配,直译引发目标市场用户反感(文化冒犯事件频发)',
      '字幕/UI 文案/PDF/Word/Markdown/JSON 多格式翻译,人工切换工具繁琐',
      '翻译质量依赖少数资深译者,产能受限且人员变动风险高',
    ],
    capabilities: [
      {
        title: '50+ 语种文档翻译',
        desc: '支持 50+ 主流语种(中/英/日/韩/法/德/西/俄/阿拉伯/葡/意/繁简等),批量翻译 Word/PDF/Markdown/JSON/CSV 等格式,术语一致性 99%。',
      },
      {
        title: '本地化工作流',
        desc: '对接 Git/CMS/Confluence/Notion 等内容源,源文档更新后自动触发翻译,译文同步推送,人工只需终审关键内容。',
      },
      {
        title: '术语库管理',
        desc: '建立多语种术语库,AI 严格遵循术语一致性,品牌名/产品名/技术术语 0 误译,翻译记忆(TM)跨项目复用。',
      },
      {
        title: '译文智能审校',
        desc: '配置术语一致性/数字格式/日期格式/单位换算/敏感词等审校规则,Agent 自动标记可疑译文,人工审校工作量减少 75%。',
      },
      {
        title: '文化适配',
        desc: '基于目标市场文化习惯自动调整表达(日语敬语分级/阿拉伯语 RTL/西语拉美 vs 西班牙变体),避免文化冒犯,提升本地化质量。',
      },
      {
        title: '字幕翻译',
        desc: '支持视频字幕 SRT/VTT 文件解析与翻译,自动对齐时间轴,导出多语种字幕版本,字幕翻译效率提升 8 倍。',
      },
    ],
    cases: [
      {
        title: '出海 SaaS:本地化成本 -70%',
        desc: '某中国 SaaS 出海至 12 国(美/日/韩/德/法/西/俄/阿拉伯等),使用 AI 翻译 Agent 后,本地化年度成本从 240 万元降至 72 万元,翻译更新周期从 2 周压缩到 2 天。',
      },
      {
        title: '跨境电商:商品多语上架提速 6 倍',
        desc: '某跨境电商平台接入 AI 翻译 Agent,商品信息(标题/详情/规格) 10 语种批量翻译,新商品上架时间从 1.5 天缩到 6 小时,GMV 提升 38%。',
      },
      {
        title: '在线教育:字幕本地化 1 天覆盖 8 语种',
        desc: '某在线教育平台 1000+ 课程视频接入 AI 字幕翻译,8 语种(日/韩/英/西/葡/俄/阿/法)字幕本地化周期从 30 天压缩到 1 天,海外用户付费转化率提升 52%。',
      },
    ],
    toolchain: [
      { name: 'Next.js 16 + React 19', purpose: 'Web 端翻译工作台与术语库管理' },
      { name: 'Fastify 5 + Drizzle ORM', purpose: 'API 端翻译记忆(TM)与项目版本管理' },
      { name: 'FastAPI + LangGraph + LiteLLM', purpose: '多语种翻译 + 文化适配 + 审校规则引擎' },
      { name: 'MCP 工具协议', purpose: '对接 Git/CMS/Confluence/Notion/Figma 等内容源' },
      { name: 'Tauri 2 桌面端', purpose: '本地文档翻译 + 离线术语库' },
      { name: 'WXT 浏览器插件', purpose: '网页一键翻译 + 术语标注' },
      { name: 'Taro 4 小程序', purpose: '移动端文档拍照翻译' },
      { name: 'CLI 命令行', purpose: '批量文档翻译 + CI/CD 集成' },
    ],
  },
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
