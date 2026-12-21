// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

export type NewsFallbackLocale = 'zh-CN' | 'zh-TW' | 'en' | 'ja' | 'ko'

export function normalizeNewsFallbackLocale(locale: string): NewsFallbackLocale {
  if (locale === 'zh' || locale === 'zh-CN') return 'zh-CN'
  if (locale === 'zh-TW') return 'zh-TW'
  if (locale === 'en') return 'en'
  if (locale === 'ja') return 'ja'
  if (locale === 'ko') return 'ko'
  return 'zh-CN'
}

export const LIVE_FALLBACK_TEXT: Record<
  NewsFallbackLocale,
  Array<{ title: string; intro: string; lecturerName: string }>
> = {
  "zh-CN": [
    {
      "title": "GPT-5.6 Sol 首发深度解读:三档分层如何重塑 AI 编程?",
      "intro": "OpenAI 于 7 月 9 日发布 GPT-5.6 系列,本场拆解 Sol 在 Coding Agent Index 上 80 分的实测表现。",
      "lecturerName": "AI 前沿观察"
    },
    {
      "title": "Claude Sonnet 5 智能体能力实战:从 0 到 1 搭建 Agent 工作流",
      "intro": "本场演示 Sonnet 5 在 BrowseComp、OSWorld-Verified 等智能体评测中的突破。",
      "lecturerName": "王立铭"
    },
    {
      "title": "Kimi K3 2.8 万亿参数开源大模型深度拆解",
      "intro": "月之暗面 7 月 17 日发布 Kimi K3,本场剖析它在编程、视觉、长程任务上的综合表现。",
      "lecturerName": "AI 前沿观察"
    },
    {
      "title": "WAIC 2026 主论坛现场直播:理查德·萨顿强化学习主旨演讲",
      "intro": "强化学习之父理查德·萨顿主旨演讲,凯文·凯利、约书亚·本吉奥、姚期智同台。",
      "lecturerName": "AI 前沿观察"
    }
  ],
  "en": [
    {
      "title": "GPT-5.6 Sol deep dive: How three tiers reshape AI coding",
      "intro": "OpenAI released GPT-5.6 on July 9. We break down Sol's 80-point result on the Coding Agent Index.",
      "lecturerName": "AI Frontier Watch"
    },
    {
      "title": "Claude Sonnet 5 agents in practice: Build an agent workflow from 0 to 1",
      "intro": "A live walkthrough of Sonnet 5 breakthroughs on BrowseComp, OSWorld-Verified and other agent benchmarks.",
      "lecturerName": "Liming Wang"
    },
    {
      "title": "Kimi K3: Inside the 2.8T open-source model",
      "intro": "Moonshot AI released Kimi K3 on July 17. We analyze its coding, vision and long-horizon task performance.",
      "lecturerName": "AI Frontier Watch"
    },
    {
      "title": "WAIC 2026 main forum live: Richard Sutton on reinforcement learning",
      "intro": "RL pioneer Richard Sutton speaks alongside Kevin Kelly, Yoshua Bengio and Andrew Yao.",
      "lecturerName": "AI Frontier Watch"
    }
  ],
  "ja": [
    {
      "title": "GPT-5.6 Sol 初公開解説：3段階構成がAIコーディングをどう変えるか",
      "intro": "OpenAIは7月9日にGPT-5.6シリーズを公開。Coding Agent Indexで80点を記録したSolの実測を解説します。",
      "lecturerName": "AIフロンティア観察"
    },
    {
      "title": "Claude Sonnet 5 エージェント実践：0から1へAgentワークフロー構築",
      "intro": "BrowseCompやOSWorld-Verifiedなどエージェント評価でのSonnet 5の成果を実演します。",
      "lecturerName": "王立銘"
    },
    {
      "title": "Kimi K3 2.8兆パラメータのオープンソースモデルを徹底解剖",
      "intro": "Moonshot AIが7月17日にKimi K3を公開。コーディング・視覚・長距離タスクでの総合性能を分析します。",
      "lecturerName": "AIフロンティア観察"
    },
    {
      "title": "WAIC 2026 メインフォーラム中継：リチャード・サットンの強化学習基調講演",
      "intro": "強化学習の父リチャード・サットン氏が講演。ケビン・ケリー、ヨシュア・ベンジオ、姚期智氏も登壇。",
      "lecturerName": "AIフロンティア観察"
    }
  ],
  "ko": [
    {
      "title": "GPT-5.6 Sol 심층 분석: 3단계 구성이 AI 코딩을 바꾸는 방식",
      "intro": "OpenAI는 7월 9일 GPT-5.6 시리즈를 발표했습니다. Coding Agent Index에서 80점을 기록한 Sol의 실측을 해설합니다.",
      "lecturerName": "AI 프런티어 관찰"
    },
    {
      "title": "Claude Sonnet 5 에이전트 실전: 0에서 1까지 Agent 워크플로 구축",
      "intro": "BrowseComp, OSWorld-Verified 등 에이전트 평가에서 Sonnet 5의 성과를 시연합니다.",
      "lecturerName": "왕리밍"
    },
    {
      "title": "Kimi K3 2.8조 파라미터 오픈소스 모델 심층 해부",
      "intro": "Moonshot AI는 7월 17일 Kimi K3를 공개했습니다. 코딩·비전·장기 작업 성능을 분석합니다.",
      "lecturerName": "AI 프런티어 관찰"
    },
    {
      "title": "WAIC 2026 메인 포럼 생중계: 리처드 서튼 강화학습 기조연설",
      "intro": "강화학습의 아버지 리처드 서튼이 연설하고 케빈 켈리, 요슈아 벤지오, 야오치즈가 함께합니다.",
      "lecturerName": "AI 프런티어 관찰"
    }
  ],
  "zh-TW": [
    {
      "title": "GPT-5.6 Sol 首發深度解讀:三檔分層如何重塑 AI 程式設計?",
      "intro": "OpenAI 於 7 月 9 日釋出 GPT-5.6 系列,本場拆解 Sol 在 Coding Agent Index 上 80 分的實測表現。",
      "lecturerName": "AI 前沿觀察"
    },
    {
      "title": "Claude Sonnet 5 智慧體能力實戰:從 0 到 1 搭建 Agent 工作流",
      "intro": "本場演示 Sonnet 5 在 BrowseComp、OSWorld-Verified 等智慧體評測中的突破。",
      "lecturerName": "王立銘"
    },
    {
      "title": "Kimi K3 2.8 萬億引數開源大模型深度拆解",
      "intro": "月之暗面 7 月 17 日釋出 Kimi K3,本場剖析它在程式設計、視覺、長程任務上的綜合表現。",
      "lecturerName": "AI 前沿觀察"
    },
    {
      "title": "WAIC 2026 主論壇現場直播:理查德·薩頓強化學習主旨演講",
      "intro": "強化學習之父理查德·薩頓主旨演講,凱文·凱利、約書亞·本吉奧、姚期智同臺。",
      "lecturerName": "AI 前沿觀察"
    }
  ]
}

export const FUNDING_FALLBACK_TEXT: Record<
  Exclude<NewsFallbackLocale, 'zh-CN'>,
  Array<{ title: string; amount: string; source: string; summary: string }>
> = {
  "zh-TW": [
    {
      "title": "SpaceX 600 億美元收購 Cursor",
      "amount": "600 億美元",
      "source": "ZDNnet",
      "summary": "馬斯克旗下 SpaceX 宣佈以 600 億美元收購 AI 程式設計工具 Cursor,xAI 將與之深度整合。"
    },
    {
      "title": "DeepSeek 完成 500 億元融資",
      "amount": "500 億元",
      "source": "觀察者網",
      "summary": "DeepSeek 7 月完成 500 億元融資,首次對外發布開源技術成果,估值進入獨角獸俱樂部。"
    },
    {
      "title": "SK hynix 265 億美元 IPO",
      "amount": "265 億美元",
      "source": "TechCrunch",
      "summary": "SK hynix 美國 IPO 募資 265 億美元,首日上漲 13%,HBM4 4 個月賣了 10 億美元。"
    }
  ],
  "en": [
    {
      "title": "SpaceX acquires Cursor for $60B",
      "amount": "$60B",
      "source": "ZDNnet",
      "summary": "Elon Musk's SpaceX will acquire AI coding tool Cursor for $60B, with xAI deeply integrated."
    },
    {
      "title": "DeepSeek raises ¥50B",
      "amount": "¥50B",
      "source": "Guancha",
      "summary": "DeepSeek closed a ¥50B round in July, unveiled open-source tech for the first time and joined the unicorn club."
    },
    {
      "title": "SK hynix raises $26.5B in IPO",
      "amount": "$26.5B",
      "source": "TechCrunch",
      "summary": "SK hynix raised $26.5B in its U.S. IPO, rose 13% on day one, and sold $1B of HBM4 in four months."
    }
  ],
  "ja": [
    {
      "title": "SpaceXがCursorを600億ドルで買収",
      "amount": "600億ドル",
      "source": "ZDNnet",
      "summary": "イーロン・マスク氏傘下のSpaceXがAIコーディングツールCursorを600億ドルで買収すると発表。xAIとの統合を進めます。"
    },
    {
      "title": "DeepSeekが500億元を調達",
      "amount": "500億元",
      "source": "観察者網",
      "summary": "DeepSeekは7月に500億元を調達し、初めてオープンソース技術成果を公開。ユニコーン入りを果たしました。"
    },
    {
      "title": "SK hynixが265億ドル規模のIPO",
      "amount": "265億ドル",
      "source": "TechCrunch",
      "summary": "SK hynixは米国IPOで265億ドルを調達し、初日13%上昇。HBM4は4か月で10億ドルを販売しました。"
    }
  ],
  "ko": [
    {
      "title": "SpaceX, 600억 달러에 Cursor 인수",
      "amount": "600억 달러",
      "source": "ZDNnet",
      "summary": "일론 머스크의 SpaceX가 AI 코딩 도구 Cursor를 600억 달러에 인수한다고 발표했습니다. xAI와 긴밀히 통합합니다."
    },
    {
      "title": "DeepSeek, 500억 위안 투자 유치",
      "amount": "500억 위안",
      "source": "관찰자망",
      "summary": "DeepSeek는 7월 500억 위안 투자를 유치하고 첫 오픈소스 기술 성과를 공개하며 유니콘에 합류했습니다."
    },
    {
      "title": "SK hynix, 265억 달러 IPO",
      "amount": "265억 달러",
      "source": "TechCrunch",
      "summary": "SK hynix는 미국 IPO에서 265억 달러를 조달하고 첫날 13% 상승했으며 HBM4는 4개월 만에 10억 달러를 팔았습니다."
    }
  ]
}
