// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { LocaleKey } from '@/lib/localized-meta'

type DeskMetaKey =
  | 'hot'
  | 'topics'
  | 'daily'
  | 'subscriptions'
  | 'sources'
  | 'stories'
  | 'story'
  | 'leaderboard'
  | 'reset'

interface DeskMetaEntry {
  title: string
  description: string
}

/**
 * 资讯子频道 metadata 五语言表。
 * 服务端 i18n 固定 zh-CN，子频道标题必须按 cookie 里的用户语言直出，
 * 因此与 AIR_NEWS_META 一样用独立的轻量静态表，避免服务端加载整套五语词库。
 */
export const NEWS_DESK_META: Record<LocaleKey, Record<DeskMetaKey, DeskMetaEntry>> = {
  zh: {
    hot: {
      title: 'AI 热点事件榜 — 智汇 AI',
      description: '过去 48 小时 AI 圈讨论最多的事件排行、多源报道与完整事件脉络。',
    },
    topics: {
      title: 'AI 主题总览 — 智汇 AI',
      description:
        '按 AI 公司、技术方向与内容类型浏览 44 个主题，查看近 30 天资讯量、升温趋势与最新文章。',
    },
    daily: {
      title: 'AI 日报 · 周报 · 月报 — 智汇 AI',
      description: 'AI 自动汇总每日、每周、每月重要情报，支持往期归档查阅与全文复制。',
    },
    subscriptions: {
      title: 'AI 订阅中心 — 多格式订阅与 OPML 2.0 一键导入 | 智汇 AI',
      description:
        '6 个内容流与 44 个主题流全部支持 Atom、RSS 与 JSON Feed，附 OPML 2.0 全量包一次导入任意阅读器。',
    },
    sources: {
      title: '自有信源雷达 — 透明评分与事件聚簇 | 智汇 AI',
      description:
        '公开信源直连采集、透明规则评分、事件聚簇与独立来源热度，全部由自有引擎实时计算。',
    },
    stories: {
      title: 'AI 事件库 — 全量事件档案检索 | 智汇 AI',
      description:
        '全量 AI 事件档案，支持按发酵中/观察中/已平息、主题与关键词检索，按报道量与信源量排序。',
    },
    story: {
      title: 'AI 热点事件脉络 — 智汇 AI',
      description: '同一事件的 AI 综述、多源报道时间线与站内相关文章。',
    },
    leaderboard: {
      title: 'AI 模型榜 — 站内综合榜与九家权威榜 | 智汇 AI',
      description:
        '一个入口查看两套模型排名：站内综合榜看 Arena 评分、API 价格与五维能力；全球权威榜聚合 AA、LMArena、OpenRouter 等九家官方榜单，保留各自量纲。',
    },
    reset: {
      title: 'AI 额度重置监控 — Codex / Antigravity / Claude / Grok Bot / MiniMax 日历 | 智汇 AI',
      description:
        '五家 AI 编程与对话服务的额度重置与重置卡动态：90 天统计、月历、待生效预告、按历史间隔推算的下次窗口、原帖与 Agent 接口 / Atom 订阅。',
    },
  },
  'zh-TW': {
    hot: {
      title: 'AI 熱點事件榜 — 智匯 AI',
      description: '過去 48 小時 AI 圈討論最多的事件排行、多源報導與完整事件脈絡。',
    },
    topics: {
      title: 'AI 主題總覽 — 智匯 AI',
      description:
        '按 AI 公司、技術方向與內容類型瀏覽 44 個主題，查看近 30 天資訊量、升溫趨勢與最新文章。',
    },
    daily: {
      title: 'AI 日報 · 週報 · 月報 — 智匯 AI',
      description: 'AI 自動彙總每日、每週、每月重要情報，支援往期歸檔查閱與全文複製。',
    },
    subscriptions: {
      title: 'AI 訂閱中心 — 多格式訂閱與 OPML 2.0 一鍵匯入 | 智匯 AI',
      description:
        '6 個內容流與 44 個主題流全部支援 Atom、RSS 與 JSON Feed，附 OPML 2.0 全量包一次匯入任意閱讀器。',
    },
    sources: {
      title: '自有信源雷達 — 透明評分與事件聚簇 | 智匯 AI',
      description:
        '公開信源直連採集、透明規則評分、事件聚簇與獨立來源熱度，全部由自有引擎即時計算。',
    },
    stories: {
      title: 'AI 事件庫 — 全量事件檔案檢索 | 智匯 AI',
      description:
        '全量 AI 事件檔案，支援按發酵中/觀察中/已平息、主題與關鍵詞檢索，按報導量與信源量排序。',
    },
    story: {
      title: 'AI 熱點事件脈絡 — 智匯 AI',
      description: '同一事件的 AI 綜述、多源報導時間線與站內相關文章。',
    },
    leaderboard: {
      title: 'AI 模型榜 — 站內綜合榜與九家權威榜 | 智匯 AI',
      description:
        '一個入口查看兩套模型排名：站內綜合榜看 Arena 評分、API 價格與五維能力；全球權威榜聚合 AA、LMArena、OpenRouter 等九家官方榜單，保留各自量綱。',
    },
    reset: {
      title: 'AI 額度重置監控 — Codex / Antigravity / Claude / Grok Bot / MiniMax 日曆 | 智匯 AI',
      description:
        '五家 AI 編程與對話服務的額度重置與重置卡動態：90 天統計、月曆、待生效預告、按歷史間隔推算的下次窗口、原帖與 Agent 介面 / Atom 訂閱。',
    },
  },
  en: {
    hot: {
      title: 'AI Hot Stories — IHUI AI',
      description:
        'The most discussed AI stories of the past 48 hours, with multi-source coverage and full timelines.',
    },
    topics: {
      title: 'AI Topics — IHUI AI',
      description:
        'Browse 44 topics by AI company, technology direction and content type, with 30-day volume, momentum and latest articles.',
    },
    daily: {
      title: 'AI Daily · Weekly · Monthly — IHUI AI',
      description:
        'AI-summarized daily, weekly and monthly intelligence with archives and full-text copy.',
    },
    subscriptions: {
      title: 'AI Subscription Center — Multi-format feeds and OPML 2.0 import | IHUI AI',
      description:
        'All 6 content streams and 44 topic streams support Atom, RSS and JSON Feed, plus a full OPML 2.0 bundle for any reader.',
    },
    sources: {
      title: 'Source Radar — Transparent scoring and event clustering | IHUI AI',
      description:
        'Direct public-source collection, transparent rule-based scoring, event clustering and independent source heat, computed live by our own engine.',
    },
    stories: {
      title: 'AI Story Archive — Full story archive search | IHUI AI',
      description:
        'Full AI story archive with status, topic and keyword filters, sortable by report count and source count.',
    },
    story: {
      title: 'AI Story Timeline — IHUI AI',
      description: 'AI summaries, multi-source timelines and related coverage for the same story.',
    },
    leaderboard: {
      title: 'AI Model Leaderboard — In-site ranking and nine-source authority board | IHUI AI',
      description:
        'Two ranking views in one place: Arena scores, API pricing and five capability dimensions from the in-site ranking, plus nine official boards aggregated without rewriting their metrics.',
    },
    reset: {
      title:
        'AI Quota Reset Monitor — Codex / Antigravity / Claude / Grok Bot / MiniMax calendar | IHUI AI',
      description:
        'Quota resets and reset cards for five AI coding and chat services: 90-day stats, calendar, upcoming notices, projected next windows, original posts and Agent API / Atom feeds.',
    },
  },
  ja: {
    hot: {
      title: 'AI ホットイベントランキング — IHUI AI',
      description:
        '過去 48 時間で最も議論された AI イベントのランキング、複数ソースの報道と完全な年表。',
    },
    topics: {
      title: 'AI トピック総覧 — IHUI AI',
      description:
        'AI 企業・技術領域・コンテンツ種別で 44 トピックを閲覧し、直近 30 日の記事量、上昇傾向、最新記事を確認。',
    },
    daily: {
      title: 'AI デイリー・ウィークリー・マンスリー — IHUI AI',
      description:
        'AI が毎日・毎週・毎月の重要情報を自動要約し、過去アーカイブと全文コピーに対応。',
    },
    subscriptions: {
      title: 'AI 購読センター — 多形式購読と OPML 2.0 インポート | IHUI AI',
      description:
        '6 本のコンテンツストリームと 44 本のトピックストリームが Atom・RSS・JSON Feed に対応し、OPML 2.0 一式で一括インポートできます。',
    },
    sources: {
      title: '自社ソースレーダー — 透明なスコアとイベントクラスタリング | IHUI AI',
      description:
        '公開ソースの直接収集、透明なルール採点、イベントクラスタリング、独立ソースのヒートを自社エンジンでリアルタイム計算。',
    },
    stories: {
      title: 'AI イベントアーカイブ — 全イベント検索 | IHUI AI',
      description:
        'すべての AI イベントを進行中・注目中・沈静化、トピック、キーワードで検索でき、報道数とソース数で並べ替え可能。',
    },
    story: {
      title: 'AI ホットイベント年表 — IHUI AI',
      description: '同じイベントの AI 総括、複数ソースの報道タイムライン、関連記事。',
    },
    leaderboard: {
      title: 'AI モデルランキング — サイト内総合榜と9社の権威榜 | IHUI AI',
      description:
        '2つのランキングを1つの入口で：Arena スコア・API 料金・5軸能力のサイト内総合ランキングと、AA・LMArena・OpenRouter など9社の公式榜を集約した世界権威ランキング。',
    },
    reset: {
      title:
        'AI クォータリセット監視 — Codex / Antigravity / Claude / Grok Bot / MiniMax カレンダー | IHUI AI',
      description:
        '5 つの AI コーディング・対話サービスのクォータリセットとリセットカード動向：90 日統計、カレンダー、予告、次回予測、原文、Agent API / Atom 購読。',
    },
  },
  ko: {
    hot: {
      title: 'AI 핫 이벤트 랭킹 — IHUI AI',
      description:
        '지난 48시간 AI 업계에서 가장 많이 논의된 이벤트 순위, 멀티 소스 보도와 전체 타임라인.',
    },
    topics: {
      title: 'AI 주제 총람 — IHUI AI',
      description:
        'AI 기업, 기술 방향, 콘텐츠 유형별 44개 주제를 보고 최근 30일 뉴스량, 상승 추세, 최신 기사를 확인.',
    },
    daily: {
      title: 'AI 데일리 · 위클리 · 먼슬리 — IHUI AI',
      description:
        'AI가 일간, 주간, 월간 주요 정보를 자동 요약하고 지난 아카이브 열람과 전문 복사를 지원.',
    },
    subscriptions: {
      title: 'AI 구독 센터 — 다중 형식 구독 및 OPML 2.0 가져오기 | IHUI AI',
      description:
        '6개 콘텐츠 스트림과 44개 주제 스트림이 모두 Atom, RSS, JSON Feed를 지원하며 OPML 2.0 전체 패키지로 한 번에 가져올 수 있습니다.',
    },
    sources: {
      title: '자체 소스 레이더 — 투명한 점수와 이벤트 클러스터링 | IHUI AI',
      description:
        '공개 소스 직접 수집, 투명한 규칙 점수, 이벤트 클러스터링, 독립 소스 히트를 자체 엔진이 실시간 계산.',
    },
    stories: {
      title: 'AI 이벤트 아카이브 — 전체 이벤트 검색 | IHUI AI',
      description:
        '전체 AI 이벤트 아카이브를 진행 중/관찰 중/진정됨, 주제, 키워드로 검색하고 보도 수와 소스 수로 정렬.',
    },
    story: {
      title: 'AI 핫 이벤트 타임라인 — IHUI AI',
      description: '같은 이벤트의 AI 요약, 멀티 소스 타임라인과 관련 기사.',
    },
    leaderboard: {
      title: 'AI 모델 랭킹 — 사이트 내 종합 순위와 9개 권위 순위 | IHUI AI',
      description:
        '두 순위를 한 곳에서: Arena 점수·API 가격·5개 역량의 사이트 내 종합 순위와 AA·LMArena·OpenRouter 등 9개 공식 리더보드를 집계한 글로벌 권위 순위.',
    },
    reset: {
      title:
        'AI 쿼터 리셋 모니터 — Codex / Antigravity / Claude / Grok Bot / MiniMax 캘린더 | IHUI AI',
      description:
        '5개 AI 코딩·대화 서비스의 쿼터 리셋과 리셋 카드 동향: 90일 통계, 캘린더, 예고, 다음 예상 창, 원문, Agent API / Atom 구독.',
    },
  },
}

export function getNewsDeskMeta(locale: LocaleKey, desk: string): DeskMetaEntry | null {
  if (!(desk in NEWS_DESK_META[locale])) return null
  return NEWS_DESK_META[locale][desk as DeskMetaKey]
}
