// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { LocalizedMetaInput } from './localized-meta'

/**
 * 公开页 metadata 的单一真相源（2026-12-11 第二批）。
 *
 * 用途：把「中文 title 硬编码在 page/layout 里」的公开页统一改成五语言服务端输出。
 * 每个页面的 generateMetadata 只取这里的一份，禁止在页面里再写第二份文案。
 * key 与 URL 的对应见每条注释；新增公开页必须同时登记到这里。
 *
 * 判据（与 public-html-cache.ts 的公开页清单同精神）：
 *   - 未登录可访问、无服务端用户态、对搜索引擎有意义；
 *   - 登录后的工作台页（/chat、/assets 等）不在此表，它们不参与 SEO。
 */
export const PUBLIC_PAGE_META = {
  news: {
    title: {
      zh: 'AI 行业资讯 — 最新人工智能新闻动态 | 智汇 AI',
      'zh-TW': 'AI 產業資訊 — 最新人工智慧新聞動態 | 智匯 AI',
      en: 'AI Industry News — Latest AI Updates | IHUI AI',
      ja: 'AI 業界ニュース — 最新 AI 動向 | IHUI AI',
      ko: 'AI 업계 뉴스 — 최신 AI 동향 | IHUI AI',
    },
    description: {
      zh: '智汇 AI 行业资讯：聚焦 AI 大模型、Agent、RAG、MCP、多模态等前沿动态。',
      'zh-TW': '智匯 AI 產業資訊：聚焦 AI 大模型、Agent、RAG、MCP、多模態等前沿動態。',
      en: 'IHUI AI industry news: large models, agents, RAG, MCP and multimodal updates.',
      ja: 'IHUI AI 業界ニュース：大規模モデル、エージェント、RAG、MCP、マルチモーダルの最新動向。',
      ko: 'IHUI AI 업계 뉴스: 대형 모델, 에이전트, RAG, MCP, 멀티모달 최신 동향.',
    },
    canonical: '/news',
  },
  articles: {
    title: {
      zh: 'AI 技术文章 — Agent / LLM / RAG / MCP 深度文章 | 智汇 AI',
      'zh-TW': 'AI 技術文章 — Agent / LLM / RAG / MCP 深度文章 | 智匯 AI',
      en: 'AI Engineering Articles — Agent / LLM / RAG / MCP | IHUI AI',
      ja: 'AI 技術記事 — Agent / LLM / RAG / MCP 解説 | IHUI AI',
      ko: 'AI 기술 아티클 — Agent / LLM / RAG / MCP 심층 | IHUI AI',
    },
    description: {
      zh: 'Agent、LLM、RAG、MCP 与工程实践深度文章，持续更新。',
      'zh-TW': 'Agent、LLM、RAG、MCP 與工程實踐深度文章，持續更新。',
      en: 'In-depth articles on agents, LLMs, RAG, MCP and engineering practice.',
      ja: 'エージェント、LLM、RAG、MCP とエンジニアリング実践の深掘り記事。',
      ko: '에이전트, LLM, RAG, MCP 및 엔지니어링 실무 심층 아티클.',
    },
    canonical: '/news/articles',
  },
  faq: {
    title: {
      zh: '常见问题 — 智汇 AI | 12 个高频问题解答',
      'zh-TW': '常見問題 — 智匯 AI | 12 個高頻問題解答',
      en: 'FAQ — IHUI AI | 12 Common Questions Answered',
      ja: 'よくある質問 — IHUI AI | 12 の頻出質問',
      ko: '자주 묻는 질문 — IHUI AI | 12가지 핵심 질문',
    },
    description: {
      zh: '关于账号、会员、模型调用、数据安全与发票的 12 个高频问题解答。',
      'zh-TW': '關於帳號、會員、模型調用、資料安全與發票的 12 個高頻問題解答。',
      en: 'Answers to 12 common questions about accounts, membership, model access, security and invoices.',
      ja: 'アカウント、会員、モデル利用、データ安全、請求書に関する 12 のよくある質問。',
      ko: '계정, 멤버십, 모델 호출, 데이터 보안, 청구서에 관한 12가지 자주 묻는 질문.',
    },
    canonical: '/faq',
  },
  contact: {
    title: {
      zh: '联系我们 — 智汇 AI',
      'zh-TW': '聯絡我們 — 智匯 AI',
      en: 'Contact Us — IHUI AI',
      ja: 'お問い合わせ — IHUI AI',
      ko: '문의하기 — IHUI AI',
    },
    description: {
      zh: '商务合作、企业采购、技术支持与媒体联络入口。',
      'zh-TW': '商務合作、企業採購、技術支援與媒體聯絡入口。',
      en: 'Business cooperation, enterprise procurement, technical support and media contact.',
      ja: 'ビジネス提携、企業調達、技術サポート、メディア連絡の窓口。',
      ko: '비즈니스 제휴, 기업 구매, 기술 지원 및 미디어 문의 창구.',
    },
    canonical: '/contact',
  },
  useCases: {
    title: {
      zh: 'IHUI AI 用例中心 — 15 个可落地 AI 场景 | 2026',
      'zh-TW': 'IHUI AI 用例中心 — 15 個可落地 AI 場景 | 2026',
      en: 'Use Cases — 15 Practical AI Scenarios | IHUI AI 2026',
      ja: 'ユースケース — 15 の実践的な AI シーン | IHUI AI 2026',
      ko: '사용 사례 — 15가지 실전 AI 시나리오 | IHUI AI 2026',
    },
    description: {
      zh: '覆盖核心业务、岗位提效与行业增强的 15 个 AI 用例:客服、知识库、代码、内容、数据、HR、运维、市场、产品、销售、设计、营销、科研、翻译、教育。',
      'zh-TW':
        '涵蓋核心業務、崗位提效與行業增強的 15 個 AI 用例:客服、知識庫、程式碼、內容、資料、HR、維運、市場、產品、銷售、設計、行銷、科研、翻譯、教育。',
      en: '15 AI use cases across core business, role productivity and industry scenarios, from customer support and knowledge base to design, research, translation and education.',
      ja: 'コア業務、職種の効率化、業界強化をカバーする 15 の AI ユースケース。',
      ko: '핵심 업무, 직무 생산성, 산업 강화를 아우르는 15가지 AI 사용 사례.',
    },
    canonical: '/use-cases',
  },
  compare: {
    title: {
      zh: 'IHUI AI 产品对比 — Dify / FastGPT 深度对比 | 2026',
      'zh-TW': 'IHUI AI 產品對比 — Dify / FastGPT 深度對比 | 2026',
      en: 'Compare — IHUI AI vs Dify / FastGPT | 2026',
      ja: '比較 — IHUI AI 対 Dify / FastGPT | 2026',
      ko: '비교 — IHUI AI vs Dify / FastGPT | 2026',
    },
    description: {
      zh: '从架构、模型接入、Agent 能力、部署方式四维对比 IHUI AI 与 Dify、FastGPT。',
      'zh-TW': '從架構、模型接入、Agent 能力、部署方式四維對比 IHUI AI 與 Dify、FastGPT。',
      en: 'Compare IHUI AI with Dify and FastGPT across architecture, model access, agents and deployment.',
      ja: 'アーキテクチャ、モデル接続、エージェント能力、デプロイ方式の 4 軸で IHUI AI と Dify / FastGPT を比較。',
      ko: '아키텍처, 모델 연동, 에이전트 역량, 배포 방식 4축으로 IHUI AI와 Dify / FastGPT 비교.',
    },
    canonical: '/compare',
  },
  modelsPricing: {
    title: {
      zh: '模型定价 — 智汇 AI | 按量计费透明可查',
      'zh-TW': '模型定價 — 智匯 AI | 按量計費透明可查',
      en: 'Model Pricing — IHUI AI | Transparent Pay-as-You-Go',
      ja: 'モデル料金 — IHUI AI | 従量課金で透明',
      ko: '모델 가격 — IHUI AI | 투명한 종량제',
    },
    description: {
      zh: '176+ 模型按量计费价格表，输入输出分开计价，支持余额与用量提醒。',
      'zh-TW': '176+ 模型按量計費價格表，輸入輸出分開計價，支援餘額與用量提醒。',
      en: 'Pay-as-you-go price list for 176+ models, input/output billed separately with balance alerts.',
      ja: '176+ モデルの従量課金価格表。入力と出力を分けて課金し、残高と利用量の通知に対応。',
      ko: '176+ 모델 종량제 가격표. 입력과 출력을 분리 과금하고 잔액 및 사용량 알림 지원.',
    },
    canonical: '/models/pricing',
  },
  developers: {
    title: {
      zh: '开发者门户 — 智汇 AI | OpenAI 兼容 API',
      'zh-TW': '開發者門戶 — 智匯 AI | OpenAI 相容 API',
      en: 'Developer Portal — IHUI AI | OpenAI-Compatible API',
      ja: '開発者ポータル — IHUI AI | OpenAI 互換 API',
      ko: '개발자 포털 — IHUI AI | OpenAI 호환 API',
    },
    description: {
      zh: 'OpenAI 兼容接口、API Key 管理与用量文档，一次接入调用全部模型。',
      'zh-TW': 'OpenAI 相容介面、API Key 管理與用量文件，一次接入調用全部模型。',
      en: 'OpenAI-compatible endpoints, API key management and usage docs — one integration for every model.',
      ja: 'OpenAI 互換エンドポイント、API キー管理、利用ドキュメント。1 回の接続で全モデルを呼び出し。',
      ko: 'OpenAI 호환 엔드포인트, API 키 관리, 사용량 문서. 한 번 연동으로 모든 모델 호출.',
    },
    canonical: '/developers',
  },
  enterprise: {
    title: {
      zh: '智汇 AI 企业服务 — 私有化部署与定制',
      'zh-TW': '智匯 AI 企業服務 — 私有化部署與定製',
      en: 'Enterprise — IHUI AI | Private Deployment & Customization',
      ja: 'エンタープライズ — IHUI AI | プライベートデプロイとカスタマイズ',
      ko: '엔터프라이즈 — IHUI AI | 프라이빗 배포 및 맞춤화',
    },
    description: {
      zh: '私有化部署、专属模型接入、团队权限与合规支持，免费诊断企业 AI 需求。',
      'zh-TW': '私有化部署、專屬模型接入、團隊權限與合規支援，免費診斷企業 AI 需求。',
      en: 'Private deployment, dedicated model access, team permissions and compliance support.',
      ja: 'プライベートデプロイ、専用モデル接続、チーム権限、コンプライアンス支援。',
      ko: '프라이빗 배포, 전용 모델 연동, 팀 권한 및 컴플라이언스 지원.',
    },
    canonical: '/enterprise',
  },
  freeAi: {
    title: {
      zh: '免费开始使用 AI — 智汇 AI',
      'zh-TW': '免費開始使用 AI — 智匯 AI',
      en: 'Start Using AI for Free — IHUI AI',
      ja: 'AI を無料で始める — IHUI AI',
      ko: 'AI 무료로 시작하기 — IHUI AI',
    },
    description: {
      zh: '注册即用免费额度，覆盖对话、Agent、RAG 与内容创作，零成本上手。',
      'zh-TW': '註冊即用免費額度，覆蓋對話、Agent、RAG 與內容創作，零成本上手。',
      en: 'Free credits on sign-up covering chat, agents, RAG and content creation.',
      ja: '登録するだけで無料クレジットを付与。チャット、エージェント、RAG、コンテンツ制作に対応。',
      ko: '가입 즉시 무료 크레딧 제공. 대화, 에이전트, RAG, 콘텐츠 제작 지원.',
    },
    canonical: '/free-ai',
  },
  agents: {
    title: {
      zh: 'AI Agent 市场 — 200+ 智能 Agent 模板 | 智汇 AI',
      'zh-TW': 'AI Agent 市場 — 200+ 智慧 Agent 範本 | 智匯 AI',
      en: 'AI Agent Marketplace — 200+ Templates | IHUI AI',
      ja: 'AI エージェントマーケット — 200+ テンプレート | IHUI AI',
      ko: 'AI 에이전트 마켓 — 200+ 템플릿 | IHUI AI',
    },
    description: {
      zh: '200+ 可安装的智能 Agent 模板，覆盖办公、研发、内容与数据分析场景。',
      'zh-TW': '200+ 可安裝的智慧 Agent 範本，覆蓋辦公、研發、內容與資料分析場景。',
      en: '200+ installable agent templates for office, engineering, content and data analysis.',
      ja: '200+ のインストール可能なエージェントテンプレート。オフィス、開発、コンテンツ、データ分析に対応。',
      ko: '200+ 설치 가능한 에이전트 템플릿. 사무, 개발, 콘텐츠, 데이터 분석 지원.',
    },
    canonical: '/agents',
  },
  models: {
    title: {
      zh: 'AI 模型市场 — 176+ 模型统一调度 | 智汇 AI',
      'zh-TW': 'AI 模型市場 — 176+ 模型統一調度 | 智匯 AI',
      en: 'AI Model Marketplace — 176+ Models Unified | IHUI AI',
      ja: 'AI モデルマーケット — 176+ モデル統合 | IHUI AI',
      ko: 'AI 모델 마켓 — 176+ 모델 통합 | IHUI AI',
    },
    description: {
      zh: '集成 9 大厂商 176+ 模型，统一 API 调度、自动 fallback、按量计费。',
      'zh-TW': '整合 9 大廠商 176+ 模型，統一 API 調度、自動 fallback、按量計費。',
      en: '176+ models from 9 providers with unified routing, automatic fallback and pay-as-you-go billing.',
      ja: '9 社 176+ モデルを統合。統一 API ルーティング、自動フォールバック、従量課金。',
      ko: '9개 제공사 176+ 모델 통합. 통합 API 라우팅, 자동 폴백, 종량제 과금.',
    },
    canonical: '/models',
  },
  plaza: {
    title: {
      zh: '社区广场 — 圈子 / 问答 / 讨论 | 智汇 AI',
      'zh-TW': '社群廣場 — 圈子 / 問答 / 討論 | 智匯 AI',
      en: 'Community Plaza — Circles / Q&A / Discussions | IHUI AI',
      ja: 'コミュニティ広場 — サークル / Q&A / 議論 | IHUI AI',
      ko: '커뮤니티 광장 — 서클 / Q&A / 토론 | IHUI AI',
    },
    description: {
      zh: 'AI 从业者的圈子、问答与讨论广场，分享 Agent 玩法与实战经验。',
      'zh-TW': 'AI 從業者的圈子、問答與討論廣場，分享 Agent 玩法與實戰經驗。',
      en: 'Circles, Q&A and discussions for AI practitioners sharing agent playbooks and experience.',
      ja: 'AI 実務者のためのサークル、Q&A、ディスカッション。エージェント活用と実践知を共有。',
      ko: 'AI 실무자를 위한 서클, Q&A, 토론. 에이전트 활용과 실전 경험 공유.',
    },
    canonical: '/community/plaza',
  },
  community: {
    title: {
      zh: '智汇 AI 社区 — 智能体推荐与最近使用 | 智汇 AI',
      'zh-TW': '智匯 AI 社群 — 智慧體推薦與最近使用 | 智匯 AI',
      en: 'Community — Agent Picks & Recent | IHUI AI',
      ja: 'コミュニティ — エージェント推薦と最近の利用 | IHUI AI',
      ko: '커뮤니티 — 에이전트 추천 및 최근 사용 | IHUI AI',
    },
    description: {
      zh: '编辑推荐的智能体与最近使用记录，快速找到顺手的 Agent。',
      'zh-TW': '編輯推薦的智慧體與最近使用記錄，快速找到順手的 Agent。',
      en: 'Editor-picked agents and your recent usage, so the right agent is always one click away.',
      ja: '編集部おすすめのエージェントと最近の利用履歴。使いやすいエージェントをすぐに発見。',
      ko: '에디터 추천 에이전트와 최근 사용 기록. 손에 맞는 에이전트를 빠르게 발견.',
    },
    canonical: '/community',
  },
  communityAsks: {
    title: {
      zh: 'AI 问答社区 — 技术问答与经验分享 | 智汇 AI',
      'zh-TW': 'AI 問答社群 — 技術問答與經驗分享 | 智匯 AI',
      en: 'Q&A Community — AI Questions & Experience Sharing | IHUI AI',
      ja: 'Q&A コミュニティ — AI の質問と経験共有 | IHUI AI',
      ko: 'Q&A 커뮤니티 — AI 질문과 경험 공유 | IHUI AI',
    },
    description: {
      zh: '智汇 AI 问答社区：提问 AI 开发、Agent 编排、RAG 部署、MCP 集成等问题，获得社区专家解答。',
      'zh-TW': '智匯 AI 問答社群：提問 AI 開發、Agent 編排、RAG 部署、MCP 整合等問題，獲得社群專家解答。',
      en: 'Ask about AI development, agent orchestration, RAG deployment and MCP integration, and get answers from community experts.',
      ja: 'AI 開発、エージェント編成、RAG 構築、MCP 連携などの質問にコミュニティの専門家が回答します。',
      ko: 'AI 개발, 에이전트 오케스트레이션, RAG 배포, MCP 연동 등에 대해 질문하고 커뮤니티 전문가의 답변을 받아보세요.',
    },
    canonical: '/community/asks',
  },
  communityAskDetail: {
    title: {
      zh: '问答详情 — AI 问答社区 | 智汇 AI',
      'zh-TW': '問答詳情 — AI 問答社群 | 智匯 AI',
      en: 'Question Details — Q&A Community | IHUI AI',
      ja: '質問詳細 — Q&A コミュニティ | IHUI AI',
      ko: '질문 상세 — Q&A 커뮤니티 | IHUI AI',
    },
    description: {
      zh: '查看社区问答详情、专家回答与经验讨论。',
      'zh-TW': '查看社群問答詳情、專家回答與經驗討論。',
      en: 'Read the full question, expert answers and practical discussion from the community.',
      ja: 'コミュニティの質問、専門家の回答、実践的な議論をご覧ください。',
      ko: '커뮤니티 질문과 전문가 답변, 실전 토론을 확인해 보세요.',
    },
  },
  communityCircles: {
    title: {
      zh: '社区圈子 — AI 兴趣小组与主题社区 | 智汇 AI',
      'zh-TW': '社群圈子 — AI 興趣小組與主題社群 | 智匯 AI',
      en: 'Community Circles — AI Interest Groups & Topic Communities | IHUI AI',
      ja: 'コミュニティサークル — AI 関心グループとトピックコミュニティ | IHUI AI',
      ko: '커뮤니티 서클 — AI 관심 그룹과 주제 커뮤니티 | IHUI AI',
    },
    description: {
      zh: '智汇 AI 社区圈子：加入或创建 AI 兴趣小组，交流 RAG、Agent、MCP、多模态等主题，分享帖子，互助成长。',
      'zh-TW': '智匯 AI 社群圈子：加入或建立 AI 興趣小組，交流 RAG、Agent、MCP、多模態等主題，分享貼文，互助成長。',
      en: 'Join or create AI interest groups to discuss RAG, agents, MCP and multimodal topics, share posts and grow together.',
      ja: 'AI 関心グループに参加・作成して、RAG、エージェント、MCP、マルチモーダルなどのテーマで投稿を共有しましょう。',
      ko: 'AI 관심 그룹에 가입하거나 만들어 RAG, 에이전트, MCP, 멀티모달 주제를 논의하고 게시물을 공유하세요.',
    },
    canonical: '/community/circles',
  },
  communityCircleDetail: {
    title: {
      zh: '圈子详情 — 社区圈子 | 智汇 AI',
      'zh-TW': '圈子詳情 — 社群圈子 | 智匯 AI',
      en: 'Circle Details — Community Circles | IHUI AI',
      ja: 'サークル詳細 — コミュニティサークル | IHUI AI',
      ko: '서클 상세 — 커뮤니티 서클 | IHUI AI',
    },
    description: {
      zh: '查看圈子介绍、成员与最新帖子，加入讨论。',
      'zh-TW': '查看圈子介紹、成員與最新貼文，加入討論。',
      en: 'See the circle introduction, members and latest posts, and join the discussion.',
      ja: 'サークルの紹介、メンバー、最新の投稿を確認して議論に参加しましょう。',
      ko: '서클 소개, 멤버, 최신 게시물을 확인하고 토론에 참여하세요.',
    },
  },
  communityPostDetail: {
    title: {
      zh: '帖子详情 — 社区圈子 | 智汇 AI',
      'zh-TW': '貼文詳情 — 社群圈子 | 智匯 AI',
      en: 'Post Details — Community Circles | IHUI AI',
      ja: '投稿詳細 — コミュニティサークル | IHUI AI',
      ko: '게시물 상세 — 커뮤니티 서클 | IHUI AI',
    },
    description: {
      zh: '阅读圈子帖子全文、配图与评论，参与讨论。',
      'zh-TW': '閱讀圈子貼文全文、配圖與留言，參與討論。',
      en: 'Read the full post, images and comments, and join the discussion.',
      ja: 'サークル投稿の全文、画像、コメントを読んで議論に参加しましょう。',
      ko: '서클 게시물 전문과 이미지, 댓글을 읽고 토론에 참여하세요.',
    },
  },
  communityPlazaDetail: {
    title: {
      zh: '需求详情 — AI 需求广场 | 智汇 AI',
      'zh-TW': '需求詳情 — AI 需求廣場 | 智匯 AI',
      en: 'Request Details — AI Request Plaza | IHUI AI',
      ja: 'ニーズ詳細 — AI ニーズ広場 | IHUI AI',
      ko: '요구사항 상세 — AI 요구 광장 | IHUI AI',
    },
    description: {
      zh: '查看 AI 需求详情、预算、周期、发布人与联系方式。',
      'zh-TW': '查看 AI 需求詳情、預算、週期、發布人與聯絡方式。',
      en: 'View AI request details, budget, timeline, publisher and contact information.',
      ja: 'AI ニーズの詳細、予算、期間、投稿者、連絡先をご覧ください。',
      ko: 'AI 요구사항 상세, 예산, 기간, 게시자 및 연락처를 확인하세요.',
    },
  },
  mcpStore: {
    title: {
      zh: '工具扩展 — 按需安装内置工具，扩展对话能力 | IHUI AI',
      'zh-TW': '工具擴充 — 依需安裝內建工具，擴充對話能力 | IHUI AI',
      en: 'Tool Extensions — Install built-in tools for your conversations | IHUI AI',
      ja: 'ツール拡張 — 内蔵ツールをインストールして会話の機能を拡張 | IHUI AI',
      ko: '도구 확장 — 내장 도구를 설치해 대화 기능 확장 | IHUI AI',
    },
    description: {
      zh: '浏览并安装内置工具，填写必要配置后即可在对话中直接使用。',
      'zh-TW': '瀏覽並安裝內建工具，填寫必要設定後即可在對話中直接使用。',
      en: 'Browse and install built-in tools, add any required settings, and use them directly in chat.',
      ja: '内蔵ツールを探してインストールし、必要な設定を入力すると会話ですぐに使えます。',
      ko: '내장 도구를 찾아 설치하고 필요한 설정을 입력하면 대화에서 바로 사용할 수 있습니다.',
    },
    canonical: '/mcp-store',
  },
  capabilityMarket: {
    title: {
      zh: '能力管理 — 按需启用平台能力 | IHUI AI',
      'zh-TW': '能力管理 — 按需啟用平臺能力 | IHUI AI',
      en: 'Capability Management — Enable Platform Capabilities On Demand | IHUI AI',
      ja: '機能管理 — 必要なプラットフォーム機能を有効化 | IHUI AI',
      ko: '기능 관리 — 필요한 플랫폼 기능 활성화 | IHUI AI',
    },
    description: {
      zh: '浏览平台提供的工具、资源与提示词能力，按需启用或停用；启用后所有 AI 助手共享。',
      'zh-TW': '瀏覽平臺提供的工具、資源與提示詞能力，按需啟用或停用；啟用後所有 AI 助手共享。',
      en: "Browse the platform's tools, resources and prompts, and enable or disable them as needed. Enabled capabilities are shared by all AI assistants.",
      ja: 'プラットフォームのツール・リソース・プロンプトを閲覧し、必要に応じて有効化・無効化できます。有効化した機能はすべての AI アシスタントで共有されます。',
      ko: '플랫폼의 도구, 리소스, 프롬프트를 둘러보고 필요에 따라 활성화하거나 비활성화하세요. 활성화한 기능은 모든 AI 어시스턴트가 공유합니다.',
    },
    canonical: '/capability-market',
  },
  about: {
    title: {
      zh: '关于我们 — 智汇 AI | 全栈 AI 操作系统',
      'zh-TW': '關於我們 — 智匯 AI | 全棧 AI 作業系統',
      en: 'About Us — IHUI AI | Full-Stack AI OS',
      ja: '私たちについて — IHUI AI | フルスタック AI OS',
      ko: '회사 소개 — IHUI AI | 풀스택 AI OS',
    },
    description: {
      zh: '智汇 AI 团队与产品理念：一个入口调度模型、Agent、知识与工作流。',
      'zh-TW': '智匯 AI 團隊與產品理念：一個入口調度模型、Agent、知識與工作流。',
      en: 'The IHUI AI team and product philosophy: one entry point for models, agents, knowledge and workflows.',
      ja: 'IHUI AI のチームと製品理念。モデル、エージェント、知識、ワークフローを 1 つの入口で。',
      ko: 'IHUI AI 팀과 제품 철학. 모델, 에이전트, 지식, 워크플로를 하나의 진입점에서.',
    },
    canonical: '/about',
  },
  enterpriseInquiry: {
    title: {
      zh: '企业询价 - IHUI AI 专业服务',
      'zh-TW': '企業詢價 - IHUI AI 專業服務',
      en: 'Enterprise Inquiry — IHUI AI Professional Services',
      ja: '企業お問い合わせ — IHUI AI プロフェッショナルサービス',
      ko: '기업 문의 — IHUI AI 전문 서비스',
    },
    description: {
      zh: '私有化部署、专属模型、培训与定制开发的企业询价入口。',
      'zh-TW': '私有化部署、專屬模型、培訓與定製開發的企業詢價入口。',
      en: 'Request a quote for private deployment, dedicated models, training and custom development.',
      ja: 'プライベートデプロイ、専用モデル、研修、カスタム開発の見積もり窓口。',
      ko: '프라이빗 배포, 전용 모델, 교육, 맞춤 개발 견적 문의 창구.',
    },
    canonical: '/enterprise/inquiry',
  },
  status: {
    title: {
      zh: '系统状态 — IHUI AI',
      'zh-TW': '系統狀態 — IHUI AI',
      en: 'System Status — IHUI AI',
      ja: 'システムステータス — IHUI AI',
      ko: '시스템 상태 — IHUI AI',
    },
    description: {
      zh: 'IHUI-AI 网关公开状态页，展示各模型可用性、系统总览与最近事件。',
      'zh-TW': 'IHUI-AI 網關公開狀態頁，展示各模型可用性、系統總覽與最近事件。',
      en: 'Public status page: model availability, system overview and recent incidents.',
      ja: '公開ステータスページ：モデルの可用性、システム概要、最近のインシデント。',
      ko: '공개 상태 페이지: 모델 가용성, 시스템 개요, 최근 인시던트.',
    },
    canonical: '/status',
  },
  announcements: {
    title: {
      zh: '平台公告',
      'zh-TW': '平台公告',
      en: 'Announcements',
      ja: 'お知らせ',
      ko: '공지사항',
    },
    canonical: '/news/announcements',
  },
  agreement: {
    title: {
      zh: '用户协议',
      'zh-TW': '使用者協議',
      en: 'User Agreement',
      ja: '利用規約',
      ko: '이용약관',
    },
    canonical: '/agreement/user-agreement',
  },
  agreementPrivacy: {
    title: {
      zh: '隐私政策',
      'zh-TW': '隱私政策',
      en: 'Privacy Policy',
      ja: 'プライバシーポリシー',
      ko: '개인정보 처리방침',
    },
    canonical: '/agreement/privacy-policy',
  },
  agreementTerms: {
    title: {
      zh: '服务条款',
      'zh-TW': '服務條款',
      en: 'Terms of Service',
      ja: 'サービス規約',
      ko: '서비스 약관',
    },
    canonical: '/agreement/terms-of-service',
  },
  agreementDisclaimer: {
    title: {
      zh: '免责声明',
      'zh-TW': '免責聲明',
      en: 'Disclaimer',
      ja: '免責事項',
      ko: '면책 조항',
    },
    canonical: '/agreement/disclaimer',
  },
  aiWorld: {
    title: {
      zh: 'AI 世界',
      'zh-TW': 'AI 世界',
      en: 'AI World',
      ja: 'AI ワールド',
      ko: 'AI 월드',
    },
    canonical: '/news/ai-world',
  },
  skillsMarket: {
    title: {
      zh: '技能市场 — 一站式安装技能扩展 | IHUI AI',
      'zh-TW': '技能市場 — 一站式安裝技能擴充 | IHUI AI',
      en: 'Skill Market — Install Skill Extensions in One Click | IHUI AI',
      ja: 'スキルマーケット — スキル拡張をワンクリック導入 | IHUI AI',
      ko: '스킬 마켓 — 스킬 확장 원클릭 설치 | IHUI AI',
    },
    description: {
      zh: '浏览智汇 AI 平台的技能市场：按关键词或标签检索，查看评分与安装量，一键安装并接入你的智能体工作流。',
      'zh-TW':
        '瀏覽智匯 AI 平台的技能市場：按關鍵詞或標籤檢索，查看評分與安裝量，一鍵安裝並接入你的智慧體工作流。',
      en: 'Browse the IHUI AI skill market: search by keyword or tag, check ratings and installs, and add skills to your agent workflow in one click.',
      ja: 'IHUI AI のスキルマーケット。キーワードやタグ検索、評価と導入数を確認し、ワンクリックでエージェントのワークフローに追加できます。',
      ko: 'IHUI AI 스킬 마켓입니다. 키워드나 태그로 검색하고 평점과 설치 수를 확인한 뒤 원클릭으로 에이전트 워크플로에 추가하세요.',
    },
    canonical: '/skills/market',
  },
  docs: {
    title: {
      zh: '文档中心 — 智汇 AI 使用与开发文档',
      'zh-TW': '文件中心 — 智匯 AI 使用與開發文件',
      en: 'Documentation — IHUI AI Guides & API Docs',
      ja: 'ドキュメント — IHUI AI 利用・開発ガイド',
      ko: '문서 — IHUI AI 사용 및 개발 가이드',
    },
    description: {
      zh: '快速开始、自助部署、Agent、RAG、模型、MCP、工作流与 API 文档。',
      'zh-TW': '快速開始、自助部署、Agent、RAG、模型、MCP、工作流與 API 文件。',
      en: 'Quickstart, self-hosting, agents, RAG, models, MCP, workflows and API reference.',
      ja: 'クイックスタート、セルフホスト、エージェント、RAG、モデル、MCP、ワークフロー、API リファレンス。',
      ko: '빠른 시작, 셀프 호스팅, 에이전트, RAG, 모델, MCP, 워크플로, API 레퍼런스.',
    },
    canonical: '/docs',
  },
  download: {
    title: {
      zh: '下载客户端 — IHUI AI',
      'zh-TW': '下載客戶端 — IHUI AI',
      en: 'Download — IHUI AI',
      ja: 'ダウンロード — IHUI AI',
      ko: '다운로드 — IHUI AI',
    },
    description: {
      zh: 'IHUI AI 全平台客户端下载：Web / Desktop（Windows）/ 浏览器扩展 / CLI / iOS / Android / 微信小程序，8 端同源。',
      'zh-TW':
        'IHUI AI 全平台客戶端下載：Web / Desktop（Windows）/ 瀏覽器擴充 / CLI / iOS / Android / 微信小程式，8 端同源。',
      en: 'Download IHUI AI for every platform: Web, Desktop (Windows), browser extension, CLI, iOS, Android.',
      ja: 'IHUI AI の全プラットフォームクライアント：Web / Desktop（Windows）/ ブラウザ拡張 / CLI / iOS / Android。',
      ko: 'IHUI AI 전 플랫폼 클라이언트 다운로드: Web / Desktop(Windows) / 브라우저 확장 / CLI / iOS / Android.',
    },
    canonical: '/download/desktop',
  },
  legalTerms: {
    title: {
      zh: '服务条款 — 智汇 AI',
      'zh-TW': '服務條款 — 智匯 AI',
      en: 'Terms of Service — IHUI AI',
      ja: '利用規約 — IHUI AI',
      ko: '서비스 약관 — IHUI AI',
    },
    canonical: '/legal/terms',
  },
  legalUsagePolicy: {
    title: {
      zh: '使用政策 — 智汇 AI',
      'zh-TW': '使用政策 — 智匯 AI',
      en: 'Usage Policy — IHUI AI',
      ja: '利用ポリシー — IHUI AI',
      ko: '사용 정책 — IHUI AI',
    },
    canonical: '/legal/usage-policy',
  },
  legalSupportedRegions: {
    title: {
      zh: '支持地区 — 智汇 AI',
      'zh-TW': '支援地區 — 智匯 AI',
      en: 'Supported Regions — IHUI AI',
      ja: '対応地域 — IHUI AI',
      ko: '지원 지역 — IHUI AI',
    },
    canonical: '/legal/supported-regions',
  },
  legalServiceSpecificTerms: {
    title: {
      zh: '服务特定条款 — 智汇 AI',
      'zh-TW': '服務特定條款 — 智匯 AI',
      en: 'Service-Specific Terms — IHUI AI',
      ja: 'サービス個別条項 — IHUI AI',
      ko: '서비스별 약관 — IHUI AI',
    },
    canonical: '/legal/service-specific-terms',
  },
} satisfies Record<string, LocalizedMetaInput>

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
