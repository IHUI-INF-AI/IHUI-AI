// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata } from 'next'
import { GraduationCap, MessageSquare, Lightbulb, Palette, Globe } from 'lucide-react'
import { RichUseCasePage } from '../../../use-cases/RichUseCasePage'

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebPage',
      '@id': 'https://www.aizhs.top/ja/use-cases/ai-edu#webpage',
      url: 'https://www.aizhs.top/ja/use-cases/ai-edu',
      name: 'AI スマート教育 Agent ユースケース — IHUI AI',
      description:
        'IHUI AI フルスタック AI OS を基盤に構築する AI スマート教育 Agent:パーソナライズ学習パス、知能答疑、テスト自動生成・採点、学習データ分析、教研協業、家庭・学校連絡。30 分で導入、8 エンドポイント配信。',
      inLanguage: ['ja', 'zh-CN', 'zh-TW', 'en', 'ko'],
      isPartOf: { '@id': 'https://www.aizhs.top/#website' },
      about: { '@id': 'https://www.aizhs.top/#organization' },
    },
    {
      '@type': 'BreadcrumbList',
      '@id': 'https://www.aizhs.top/ja/use-cases/ai-edu#breadcrumb',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'ホーム', item: 'https://www.aizhs.top' },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'ユースケース',
          item: 'https://www.aizhs.top/use-cases',
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: 'AI 教育',
          item: 'https://www.aizhs.top/ja/use-cases/ai-edu',
        },
      ],
    },
    {
      '@type': 'HowTo',
      '@id': 'https://www.aizhs.top/ja/use-cases/ai-edu#howto',
      name: '30 分で AI スマート教育 Agent を構築',
      description:
        'IHUI AI フルスタック AI OS を基盤に AI スマート教育 Agent を構築する 6 ステップ:生徒データ設定 → 学習パスト レーニング → 問題集連携 → 採点ルール設定 → データ分析有効化 → 家庭・学校連絡接続。100% パーソナライズ対応。',
      inLanguage: ['ja', 'zh-CN', 'zh-TW', 'en', 'ko'],
      totalTime: 'PT30M',
      estimatedCost: { '@type': 'MonetaryAmount', currency: 'CNY', value: '0' },
      supply: [{ '@type': 'HowToSupply', name: '生徒データ / 問題集 / 教科書 / 教研資料' }],
      tool: [
        { '@type': 'HowToTool', name: 'IHUI AI パーソナライズ学習エンジン' },
        { '@type': 'HowToTool', name: 'IHUI AI スマート問題集モジュール' },
      ],
      step: [
        {
          '@type': 'HowToStep',
          position: 1,
          name: '生徒データ設定',
          text: '過去の成績・宿題・学習行動をインポート、AI が生徒プロファイルと弱点強みを特定します。',
        },
        {
          '@type': 'HowToStep',
          position: 2,
          name: '学習パストレーニング',
          text: 'ナレッジグラフと過去データでパーソナライズパスを学習、生徒ごとの日次・週次プランを自動生成。',
        },
        {
          '@type': 'HowToStep',
          position: 3,
          name: '問題集連携',
          text: '学校・地区・第三者問題集 (K12・語学・職業訓練) を連携、AI がレベル適合テストを自動生成。',
        },
        {
          '@type': 'HowToStep',
          position: 4,
          name: '採点ルール設定',
          text: '客観式・主観式 (作文・自由記述) のルール設定、Agent が 24 時間採点、主観式 85% 以上の精度。',
        },
        {
          '@type': 'HowToStep',
          position: 5,
          name: 'データ分析',
          text: 'クラス・学年・科目データを統合、学習レポート自動生成、共通弱点を発見し教研を支援。',
        },
        {
          '@type': 'HowToStep',
          position: 6,
          name: '家庭・学校連絡',
          text: 'WeChat / DingTalk / WeCom の保護者アプリを連携、週次レポート / 宿題 / 進捗ハイライトを自動配信。',
        },
      ],
    },
  ],
}

export const metadata: Metadata = {
  title: 'AI スマート教育 — パーソナライズ / 答疑 / 採点 / 家庭連絡 | IHUI AI',
  description:
    'IHUI AI で AI スマート教育 Agent を構築:パーソナライズ学習パス + 24 時間答疑 + テスト自動生成採点 + 学習分析 + 教研協業 + 家庭連絡。30 分導入、8 エンドポイント配信。',
  alternates: { canonical: '/ja/use-cases/ai-edu' },
  openGraph: {
    title: 'AI スマート教育 Agent — IHUI AI',
    description: 'パーソナライズ学習 + 答疑 + 採点、30 分導入。',
    url: 'https://www.aizhs.top/ja/use-cases/ai-edu',
    type: 'article',
  },
}

const problems = [
  '大人数クラス (40-60 名) で個別最適化が困難、進度速い生徒が伸び悩み、遅い生徒が取り残される',
  '課後答疑が教師のオンライン時間に依存、夕方や週末に質問が集中し学習継続性が損なわれる',
  '採点 (特に作文・主観式) に教師工数がかかり、フィードバック遅延で誤り修正効果が弱い',
  '生徒データ (成績・宿題・授業態度) がシステムごとに散在、総合分析困難で教研が遅い',
  '教研協業 (教案・スライド・問題) に統一プラットフォームがなく、質の高い資源の共有が進まない',
  '家庭・学校連絡は面談と WeChat グループに依存、情報非対称で保護者が生徒状況をタイムリーに把握できない',
]

const capabilities = [
  {
    title: 'パーソナライズ学習パス',
    desc: 'ナレッジグラフと生徒プロファイルで日次・週次計画を動的生成、進度の速い生徒は発展問題、遅い生徒は重点補強、個性別指導をスケール化。',
  },
  {
    title: '24 時間スマート答疑',
    desc: 'AI 答疑 Agent が教科ナレッジグラフと過去問答で常時応答、30 秒以内回答、K12 92% 精度で主要科目をカバー。',
  },
  {
    title: 'スマート問題生成・採点',
    desc: '問題集連携で生徒レベル適合テスト自動生成、客観式は即時採点、主観式 (作文・記述) は 85% 以上の精度で採点、教师工数 70% 削減。',
  },
  {
    title: '学習データ分析',
    desc: 'クラス・学年・科目データを集約、学習レポート自動生成、共通弱点を発見しデータ駆動の教研を支援。',
  },
  {
    title: '教研協業',
    desc: '教案・スライド・問題・振り返りを一元管理、学校・地区間共有で質の高い資源の再利用率を 30% から 75% に向上。',
  },
  {
    title: '家庭・学校連絡',
    desc: 'WeChat / DingTalk / WeCom の保護者アプリを連携、週次レポート / 宿題 / 進捗を自動配信、保護者満足度 60% 向上。',
  },
]

const cases = [
  {
    title: '地区教育局:3 万名生徒へのパーソナライズ学習',
    desc: '中国某市の地区教育局が 32 校 3 万名生徒に AI スマート教育 Agent を導入、月間 280 万件の答疑に対応、採点効率 8 倍向上、教師の個別添削時間 35% 増加。',
  },
  {
    title: 'K12 研修機関:継続率 +25%',
    desc: '某大手 K12 研修機関が AI スマート教育 Agent を活用、週次学習レポートで保護者が進捗を実感、継続率を 62% から 87% に引き上げ、保護者クレーム 70% 削減。',
  },
  {
    title: '大学:基幹科目の 24 時間答疑カバレッジ',
    desc: '某 985 大学が一般教養科目 (微積分・英語・情報基礎) に AI 答疑 Agent を活用、学生質問は 30 秒以内に回答、教師は反復答疑から解放され授業設計に集中、合格率 18% 向上。',
  },
]

const toolchain = [
  { name: 'Next.js 16 + React 19', purpose: 'Web エンドの教学管理コンソールと学習ダッシュボード' },
  { name: 'Fastify 5 + Drizzle ORM', purpose: 'API エンドの生徒データ保管と権限隔離' },
  { name: 'FastAPI + LangGraph + LiteLLM', purpose: 'パーソナライズ + 答疑 + 主観式採点エンジン' },
  {
    name: 'MCP ツールプロトコル',
    purpose: '問題集・教科書・学習システム・家校連絡プラットフォームのアダプタ',
  },
  { name: 'Tauri 2 デスクトップ', purpose: '教師オフライン教案準備とローカル問題集' },
  { name: 'WXT ブラウザ拡張', purpose: '教研サイト・問題集のワンクリック収集' },
  { name: 'Taro 4 ミニプログラム', purpose: '学生写真問題検索と保護者学習レポート' },
  { name: 'CLI コマンドライン', purpose: '問題集一括インポートと生徒データエクスポート' },
]

const metrics = [
  { value: '100%', label: 'パーソナライズ対応' },
  { value: '70%', label: '教師工数削減' },
  { value: '92%', label: '答疑精度' },
  { value: '30min', label: '導入時間' },
]

export default function AiEduPage() {
  return (
    <RichUseCasePage
      jsonLd={jsonLd}
      backButton={false}
      icon={GraduationCap}
      heroBadge="スマート教育"
      title="AI スマート教育:全生徒にパーソナライズ学習パスを"
      subtitle="IHUI AI フルスタック AI OS 上で構築、8 エンドポイント配信、Apache 2.0 オープンソース、オンプレ対応。K12・高等教育・職業訓練を網羅。"
      metrics={metrics}
      problemTitle="教育現場が直面する課題"
      problems={problems}
      capabilitiesTitle="6 つのコア能力"
      capabilities={capabilities}
      casesTitle="導入事例"
      cases={cases}
      toolchainTitle="技術スタックとツールチェーン"
      toolchainDescription="IHUI AI フルスタック AI OS 上で構築、8 エンドポイントでソース統一、核心コンポーネントはすべてオープンソース。K12・高等教育・職業訓練のシナリオを網羅。"
      toolchain={toolchain}
      ctaTitle="AI スマート教育アシスタントの構築を始めましょう"
      ctaDescription="登録で 1000 クレジット進呈、スマート教育シナリオテンプレートからワンクリック fork、30 分でパーソナライズ学習を体験。"
      ctaPrimaryLabel="無料登録"
      ctaSecondaryLabel="他のユースケースを見る"
      contacts={[
        { icon: MessageSquare, label: "教育相談 8801" },
        { icon: Lightbulb, label: "教研 8805" },
        { icon: Palette, label: "校内導入 8806" },
        { icon: Globe, label: "地区ソリューション 8809" },
      ]}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
