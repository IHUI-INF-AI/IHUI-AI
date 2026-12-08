// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 国内 AI 应用目录补充；只收录有公开官网、可实际访问的产品。
import type { AiWorldCatalogEntry } from './ai-world-catalog.js'

export const AI_APPS_DOMESTIC: AiWorldCatalogEntry[] = [
  {
    source: 'wenxin-app',
    name: '文心一言',
    url: 'https://yiyan.baidu.com',
    category: 'chat',
    logo: '/brands/ai-world/apps/wenxin.png',
    description: '百度文心大模型对话助手，支持问答、写作、代码、图片理解与多轮对话。',
    content:
      '文心一言是百度面向公众推出的生成式 AI 助手，网页端和 App 都可以直接使用。\n\n核心能力覆盖中文问答、文案写作、代码生成、图片理解与多轮对话，适合学生、职场人和内容创作者日常查资料、写初稿、做总结。\n\n入口为 yiyan.baidu.com；免费额度、会员权益和模型版本以官网当前页面为准。',
  },
  {
    source: 'yuanbao',
    name: '腾讯元宝',
    url: 'https://yuanbao.tencent.com',
    category: 'chat',
    logo: '/brands/ai-world/apps/yuanbao.png',
    description: '腾讯推出的 AI 助手，支持混元与 DeepSeek 模型、文档阅读、图片理解和联网搜索。',
    content:
      '腾讯元宝是腾讯混元大模型面向用户的 AI 助手，提供网页版和 App。\n\n支持混元与 DeepSeek 模型切换，可用于日常问答、长文档总结、图片识别、翻译和创意写作；与腾讯生态内的内容、搜索能力有联动。\n\n适合习惯微信/腾讯系产品、需要中文长文档处理的人；具体模型与会员权益以官网为准。',
  },
  {
    source: 'xinghuo-app',
    name: '讯飞星火',
    url: 'https://xinghuo.xfyun.cn',
    category: 'chat',
    logo: '/brands/ai-world/apps/xinghuo.png',
    description: '科大讯飞认知大模型助手，支持对话、写作、代码、多语种和语音交互。',
    content:
      '讯飞星火是科大讯飞推出的认知大模型产品，提供网页端、App 和 API。\n\n能力覆盖中文问答、写作润色、代码辅助、多语种翻译和语音交互，语音识别与合成是讯飞的强项，适合需要边说边记、会议整理和口语练习的场景。\n\n入口为 xinghuo.xfyun.cn；个人版与开放平台 API 的计费方式不同，以官网为准。',
  },
  {
    source: 'tiangong',
    name: '天工AI',
    url: 'https://www.tiangong.cn',
    category: 'chat',
    logo: '/brands/ai-world/apps/tiangong.png',
    description: '昆仑万维天工大模型应用，支持 AI 搜索、对话、文档分析和音乐生成。',
    content:
      '天工AI 是昆仑万维基于天工大模型推出的 C 端产品，网页和 App 均可访问。\n\n它把 AI 搜索、对话问答、文档分析和音乐生成放在一个入口里，适合需要查资料、读长文、做摘要和尝试 AI 音乐的用户。\n\n入口为 tiangong.cn；部分高级功能需要登录或开通会员，以页面提示为准。',
  },
  {
    source: 'nami',
    name: '纳米AI',
    url: 'https://www.n.cn',
    category: 'search',
    logo: '/brands/ai-world/apps/nami.png',
    description: '360 推出的多模型 AI 搜索产品，支持全网搜索、文档问答和智能体调用。',
    content:
      '纳米AI 是 360 推出的 AI 搜索与助手产品，提供网页端和 App。\n\n支持全网信息检索、网页摘要、文档问答，并可调用多种模型和智能体完成查资料、写报告、做对比等任务。\n\n适合需要中文搜索和资料聚合的用户；入口为 n.cn，具体模型与会员权益以官网为准。',
  },
  {
    source: 'quark',
    name: '夸克AI',
    url: 'https://quark.cn',
    category: 'search',
    logo: '/brands/ai-world/apps/quark.png',
    description: '阿里夸克浏览器内置的 AI 搜索与学习助手，支持搜题、扫描、网盘和文档处理。',
    content:
      '夸克AI 是夸克 App 内的 AI 能力入口，覆盖 AI 搜索、拍照搜题、扫描王、网盘和文档总结。\n\n它更偏向移动端效率工具，适合学生搜题、职场人扫描文件、用网盘资料做问答；搜索结果会给出摘要和来源。\n\n入口为 quark.cn 或夸克 App；部分功能需要登录，权益以 App 内说明为准。',
  },
  {
    source: 'metaso',
    name: '秘塔AI搜索',
    url: 'https://metaso.cn',
    category: 'search',
    logo: '/brands/ai-world/apps/metaso.png',
    description: '无广告中文 AI 搜索引擎，支持全网、学术、文库搜索并生成大纲和思维导图。',
    content:
      '秘塔AI搜索是上海秘塔网络推出的 AI 搜索引擎，主打无广告、直接给答案并标注来源。\n\n支持全网、学术、文库等搜索范围，可以把结果整理成大纲、思维导图和时间线，适合做调研、写论文和快速摸清一个陌生领域。\n\n入口为 metaso.cn；基础搜索免费，部分高级能力需要登录或订阅。',
  },
  {
    source: 'jimeng',
    name: '即梦AI',
    url: 'https://jimeng.jianying.com',
    category: 'image',
    logo: '/brands/ai-world/apps/jimeng.png',
    description: '字节跳动旗下 AI 图像与视频创作平台，支持文生图、图生视频、数字人和智能画布。',
    content:
      '即梦AI 是字节跳动推出的 AI 视觉创作平台，网页端和 App 都可使用。\n\n支持文生图、图生图、图生视频、数字人、智能画布和局部重绘，适合做海报、分镜、短视频素材和电商图。\n\n入口为 jimeng.jianying.com；生成消耗积分，免费额度和会员权益以官网为准。',
  },
  {
    source: 'wanxiang',
    name: '通义万相',
    url: 'https://tongyi.aliyun.com/wanxiang/',
    category: 'image',
    logo: '/brands/ai-world/apps/wanxiang.png',
    description: '阿里通义系列 AI 图像与视频生成工具，支持文生图、图生视频、创意海报和风格化。',
    content:
      '通义万相是阿里通义实验室推出的视觉生成产品，入口在通义官网。\n\n支持文生图、图生图、图生视频、创意海报和多种风格模型，适合电商、营销、设计和个人创作。\n\n入口为 tongyi.aliyun.com/wanxiang；部分模型和高级功能按次或按会员计费，以页面为准。',
  },
  {
    source: 'yige',
    name: '文心一格',
    url: 'https://yige.baidu.com',
    category: 'image',
    logo: '/brands/ai-world/apps/yige.png',
    description: '百度 AI 艺术与创意辅助平台，支持文生图、图生图、风格迁移和图片编辑。',
    content:
      '文心一格是百度依托文心大模型推出的 AI 作画平台，面向创意人和设计需求。\n\n支持文字描述生成插画、油画、水彩等风格图片，也支持图生图、风格转换和图片优化。\n\n入口为 yige.baidu.com；生成按积分计费，免费额度和会员套餐以官网为准。',
  },
  {
    source: 'whee',
    name: '美图WHEE',
    url: 'https://www.whee.com',
    category: 'image',
    logo: '/brands/ai-world/apps/whee.png',
    description: '美图推出的 AI 视觉创作平台，支持文生图、图生图、模型训练和商用素材。',
    content:
      'WHEE 是美图公司推出的 AI 视觉创作平台，网页端可直接使用。\n\n支持文生图、图生图、局部重绘、模型训练和批量生成，偏向人像、电商、社交媒体配图等实用场景。\n\n入口为 whee.com；免费额度与会员权益以官网为准，商用前需确认对应授权。',
  },
  {
    source: 'liblib',
    name: 'LiblibAI',
    url: 'https://www.liblib.art',
    category: 'image',
    logo: '/brands/ai-world/apps/liblib.png',
    description: '国内 AI 图像模型社区与在线生图平台，支持模型/LoRA 托管、在线工作流和作品分享。',
    content:
      'LiblibAI（哩布哩布AI）是国内较大的 AI 图像模型社区，提供在线生图和模型分享。\n\n可以浏览、下载或在线使用 Stable Diffusion 模型和 LoRA，也支持工作流、ControlNet 和作品发布，适合插画、摄影和设计创作者。\n\n入口为 liblib.art；在线生成消耗算力，部分模型和商用授权需单独确认。',
  },
  {
    source: 'vidu',
    name: 'Vidu',
    url: 'https://www.vidu.cn',
    category: 'video',
    logo: '/brands/ai-world/apps/vidu.png',
    description: '生数科技 AI 视频生成平台，支持文生视频、图生视频、参考生视频和首尾帧。',
    content:
      'Vidu 是生数科技推出的 AI 视频生成产品，网页端可使用。\n\n支持文生视频、图生视频、参考生视频、首尾帧控制和多镜头生成，适合短视频、广告分镜和动画素材。\n\n入口为 vidu.cn；生成按积分计费，免费额度和商用授权以官网为准。',
  },
  {
    source: 'pixverse',
    name: 'PixVerse',
    url: 'https://pixverse.ai',
    category: 'video',
    logo: '/brands/ai-world/apps/pixverse.png',
    description: '爱诗科技 AI 视频生成平台，支持文生视频、图生视频、特效模板和角色一致性。',
    content:
      'PixVerse 是爱诗科技推出的 AI 视频生成产品，提供网页和 App。\n\n支持文生视频、图生视频、模板特效、角色一致性和视频延长，适合社交媒体短视频、广告和创意玩法。\n\n入口为 pixverse.ai；生成消耗积分，免费额度和商用条款以官网为准。',
  },
  {
    source: 'tencent-zhijing',
    name: '腾讯智影',
    url: 'https://zenvideo.qq.com',
    category: 'video',
    logo: '/brands/ai-world/apps/tencent-zhijing.png',
    description: '腾讯 AI 视频创作工具，支持数字人播报、文本配音、视频剪辑和在线素材。',
    content:
      '腾讯智影是腾讯推出的在线 AI 视频创作平台。\n\n支持数字人播报、文本转配音、视频剪辑、字幕和模板，适合做企业宣传、课程讲解和口播视频。\n\n入口为 zenvideo.qq.com；部分数字人形象和高级素材需要付费，具体以页面为准。',
  },
  {
    source: 'xunfei-zhizuo',
    name: '讯飞智作',
    url: 'https://peiyin.xunfei.cn',
    category: 'audio',
    logo: '/brands/ai-world/apps/xunfei-zhizuo.png',
    description: '科大讯飞 AI 配音与虚拟人视频制作平台，支持多音色配音、声音克隆和数字人播报。',
    content:
      '讯飞智作是科大讯飞面向配音和视频制作的在线工具。\n\n提供多音色文本配音、声音克隆、虚拟人播报和字幕，适合短视频口播、课程录音、企业宣传片。\n\n入口为 peiyin.xunfei.cn；免费音色与付费音色并存，商用授权和计费以官网为准。',
  },
  {
    source: 'wps-ai',
    name: 'WPS AI',
    url: 'https://ai.wps.cn',
    category: 'productivity',
    logo: '/brands/ai-world/apps/wps-ai.png',
    description: '金山办公 AI 助手，覆盖文档写作、表格分析、PPT 生成和 PDF 处理。',
    content:
      'WPS AI 是金山办公在 WPS Office 内集成的 AI 能力。\n\n可在文档、表格、演示和 PDF 中做写作润色、数据洞察、PPT 大纲与排版、长文档总结，适合日常办公和团队协作。\n\n入口为 ai.wps.cn 或 WPS 客户端内 AI 按钮；会员权益和可用模型以 WPS 当前版本为准。',
  },
  {
    source: 'xunfei-zhiwen',
    name: '讯飞智文',
    url: 'https://zhiwen.xfyun.cn',
    category: 'productivity',
    logo: '/brands/ai-world/apps/xunfei-zhiwen.png',
    description: '科大讯飞 AI PPT 与文档生成工具，支持主题生成、文档转 PPT 和智能排版。',
    content:
      '讯飞智文是科大讯飞推出的 AI 文档与演示文稿生成工具。\n\n输入主题或上传文档，可生成 PPT 大纲、逐页内容和排版，也支持 Word 转 PPT、演讲稿和配图建议。\n\n入口为 zhiwen.xfyun.cn；免费导出和会员模板有区别，以官网为准。',
  },
  {
    source: 'aippt',
    name: '博思AIPPT',
    url: 'https://www.aippt.cn',
    category: 'productivity',
    logo: '/brands/ai-world/apps/aippt.png',
    description: '国内 AI PPT 生成工具，支持主题生成大纲、文档转 PPT、模板套用和在线编辑。',
    content:
      '博思AIPPT 是国内的 AI 演示文稿生成工具，网页端使用。\n\n输入主题、粘贴文本或上传 Word/PDF，可自动生成大纲和幻灯片，并套用模板、替换配图、在线编辑。\n\n入口为 aippt.cn；免费版有页数和导出限制，会员权益以官网为准。',
  },
  {
    source: 'coze',
    name: '扣子',
    url: 'https://www.coze.cn',
    category: 'platform',
    logo: '/brands/ai-world/apps/coze.png',
    description: '字节跳动 AI Agent 开发平台，支持 Bot、工作流、插件、知识库和多渠道发布。',
    content:
      '扣子（Coze）是字节跳动推出的 AI Agent 开发平台，国内版入口为 coze.cn。\n\n可以用可视化编排创建 Bot、工作流和插件，接入知识库，并发布到飞书、微信、网页等渠道，适合个人做助手和企业做客服/内容工具。\n\n基础功能可免费试用，模型调用和高级资源按平台计费，以官网为准。',
  },
  {
    source: 'yuanqi',
    name: '腾讯元器',
    url: 'https://yuanqi.tencent.com',
    category: 'platform',
    logo: '/brands/ai-world/apps/yuanqi.png',
    description: '腾讯 AI 智能体开发平台，支持知识库、工作流、插件和微信生态分发。',
    content:
      '腾讯元器是腾讯推出的智能体开发平台。\n\n支持提示词编排、知识库、工作流、插件和多轮对话，可把智能体接入公众号、微信客服等腾讯生态场景。\n\n入口为 yuanqi.tencent.com；创建和调用按平台规则计费，具体额度以官网为准。',
  },
  {
    source: 'wenxin-agents',
    name: '文心智能体平台',
    url: 'https://agents.baidu.com',
    category: 'platform',
    logo: '/brands/ai-world/apps/wenxin-agents.png',
    description: '百度智能体开发与分发平台，支持零代码创建、知识库、工具调用和搜索分发。',
    content:
      '文心智能体平台是百度面向开发者和创作者的 Agent 平台。\n\n支持零代码/低代码创建智能体，配置人设、知识库、工具和开场白，并分发到百度搜索等入口。\n\n入口为 agents.baidu.com；适合做品牌助手、内容问答和垂直领域工具，具体审核与计费规则以平台为准。',
  },
  {
    source: 'lingma',
    name: '通义灵码',
    url: 'https://lingma.aliyun.com',
    category: 'code',
    logo: '/brands/ai-world/apps/lingma.png',
    description: '阿里云 AI 编码助手，提供 IDE 插件、代码补全、问答、Agent 和单元测试生成。',
    content:
      '通义灵码是阿里云推出的 AI 编码助手，提供 JetBrains、VS Code 等 IDE 插件。\n\n支持代码补全、自然语言生成代码、代码解释、单元测试、异常排查和 Agent 模式，适合 Java、Python、Go、前端等日常开发。\n\n入口为 lingma.aliyun.com；个人版有免费额度，企业版按席位计费，以官网为准。',
  },
  {
    source: 'comate',
    name: '文心快码',
    url: 'https://comate.baidu.com',
    category: 'code',
    logo: '/brands/ai-world/apps/comate.png',
    description: '百度 AI 编码助手，提供 IDE 插件、代码补全、代码问答和研发智能体。',
    content:
      '文心快码（Comate）是百度推出的 AI 编程助手。\n\n支持 IDE 内的代码补全、注释生成、代码解释、单测生成和研发问答，也提供 Zulu 等 Agent 能力，适合企业研发和独立开发者。\n\n入口为 comate.baidu.com；个人版与企业版的额度和部署方式不同，以官网为准。',
  },
  {
    source: 'codegeex',
    name: 'CodeGeeX',
    url: 'https://codegeex.cn',
    category: 'code',
    logo: '/brands/ai-world/apps/codegeex.png',
    description: '智谱 AI 代码助手，支持 IDE 插件、代码生成、补全、翻译和代码审查。',
    content:
      'CodeGeeX 是智谱 AI 推出的 AI 编程助手，提供主流 IDE 插件。\n\n支持代码生成与补全、自然语言注释、代码翻译、代码审查和问答，覆盖 Python、Java、C++、前端等语言。\n\n入口为 codegeex.cn；个人版可免费使用，团队版和企业私有化以官网为准。',
  },
  {
    source: 'marscode',
    name: '豆包MarsCode',
    url: 'https://www.marscode.cn',
    category: 'code',
    logo: '/brands/ai-world/apps/marscode.png',
    description: '字节跳动 AI 编程助手与云端 IDE，支持代码补全、问答、调试和项目生成。',
    content:
      '豆包MarsCode 是字节跳动推出的 AI 编程工具，提供 IDE 插件和云端 IDE。\n\n支持代码补全、自然语言问答、错误修复、单测生成和从零搭建项目，适合快速原型、刷题和日常开发。\n\n入口为 marscode.cn；个人开发者有免费额度，团队和企业方案以官网为准。',
  },
  {
    source: 'codebuddy',
    name: '腾讯云CodeBuddy',
    url: 'https://www.codebuddy.cn',
    category: 'code',
    logo: '/brands/ai-world/apps/codebuddy.png',
    description: '腾讯云 AI 编码助手，支持 IDE 插件、代码补全、Craft 智能体和云端开发。',
    content:
      '腾讯云 CodeBuddy 是腾讯云推出的 AI 编程助手。\n\n提供 IDE 插件和独立开发环境，支持代码补全、自然语言生成、代码审查、Craft Agent 和云端项目运行，适合企业研发与个人开发者。\n\n入口为 codebuddy.cn；个人版、团队版和私有化部署的权益不同，以官网为准。',
  },
  {
    source: 'xiaohuanyou',
    name: '商汤小浣熊',
    url: 'https://xiaohuanyou.sensetime.com',
    category: 'code',
    logo: '/brands/ai-world/apps/xiaohuanyou.png',
    description: '商汤科技 AI 代码助手与数据分析工具，支持代码生成、解释、调试和表格分析。',
    content:
      '小浣熊是商汤科技推出的 AI 代码与数据分析助手。\n\n支持代码生成、代码解释、Bug 排查、单元测试，也能读取表格做数据分析和可视化，适合编程学习和办公数据处理。\n\n入口为 xiaohuanyou.sensetime.com；免费额度和企业版能力以官网为准。',
  },
  {
    source: 'modelscope',
    name: '魔搭ModelScope',
    url: 'https://modelscope.cn',
    category: 'platform',
    logo: '/brands/ai-world/apps/modelscope.png',
    description: '阿里魔搭模型社区，提供模型托管、下载、在线推理、数据集和创空间。',
    content:
      '魔搭 ModelScope 是阿里巴巴发起的 AI 模型社区。\n\n提供模型与数据集托管、在线推理、Notebook 环境和创空间应用，覆盖通义、Qwen、语音、视觉等大量开源模型，适合开发者选模型、做实验和部署。\n\n入口为 modelscope.cn；免费算力和付费资源按平台规则提供。',
  },
  {
    source: 'siliconflow',
    name: '硅基流动',
    url: 'https://siliconflow.cn',
    category: 'platform',
    logo: '/brands/ai-world/apps/siliconflow.png',
    description: '国内大模型 API 与推理平台，提供模型托管、Serverless API、微调和私有化部署。',
    content:
      '硅基流动（SiliconFlow）是国内的大模型推理与 API 平台。\n\n提供 OpenAI 兼容的 Serverless API、模型托管、微调和私有化部署，覆盖 Qwen、DeepSeek、GLM、Llama 等模型，适合开发者快速接入和成本控制。\n\n入口为 siliconflow.cn；按 token 或算力计费，注册赠送额度以官网为准。',
  },
]
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
