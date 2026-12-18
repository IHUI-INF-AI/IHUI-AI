// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata } from 'next'
import { Megaphone, MessageSquare, GraduationCap, Palette, Globe } from 'lucide-react'
import { RichUseCasePage } from '../../../use-cases/RichUseCasePage'

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebPage',
      '@id': 'https://www.aizhs.top/ja/use-cases/ai-marketing#webpage',
      url: 'https://www.aizhs.top/ja/use-cases/ai-marketing',
      name: 'AI マーケティングコンテンツ生成 Agent ユースケース — IHUI AI',
      description:
        'IHUI AI フルスタック AI OS を基盤に構築する AI マーケティングコンテンツ生成 Agent:マルチプラットフォームコピー (XHS / Douyin / Weibo / WeChat / LinkedIn)、SEO ブログ、ブランドトーン統一、A/B テスト、ペルソナ駆動。30 分で導入、8 エンドポイント配信。',
      inLanguage: ['ja', 'zh-CN', 'zh-TW', 'en', 'ko'],
      isPartOf: { '@id': 'https://www.aizhs.top/#website' },
      about: { '@id': 'https://www.aizhs.top/#organization' },
    },
    {
      '@type': 'BreadcrumbList',
      '@id': 'https://www.aizhs.top/ja/use-cases/ai-marketing#breadcrumb',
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
          name: 'AI マーケティング',
          item: 'https://www.aizhs.top/ja/use-cases/ai-marketing',
        },
      ],
    },
    {
      '@type': 'HowTo',
      '@id': 'https://www.aizhs.top/ja/use-cases/ai-marketing#howto',
      name: '30 分で AI マーケティングコンテンツ生成 Agent を構築',
      description:
        'IHUI AI フルスタック AI OS を基盤に AI マーケティングコンテンツ生成 Agent を構築する 6 ステップ:ブランドガイドアップロード → トーン学習 → マルチプラットフォーム API 接続 → A/B テスト設定 → ペルソナインポート → データフィードバックループ有効化。コンテンツ産出 10 倍。',
      inLanguage: ['ja', 'zh-CN', 'zh-TW', 'en', 'ko'],
      totalTime: 'PT30M',
      estimatedCost: { '@type': 'MonetaryAmount', currency: 'CNY', value: '0' },
      supply: [
        {
          '@type': 'HowToSupply',
          name: 'ブランドガイド / 過去ヒット記事 / 製品マニュアル / ターゲットペルソナ',
        },
      ],
      tool: [
        { '@type': 'HowToTool', name: 'IHUI AI マルチプラットフォームコピーエンジン' },
        { '@type': 'HowToTool', name: 'IHUI AI ブランドトーンモジュール' },
      ],
      step: [
        {
          '@type': 'HowToStep',
          position: 1,
          name: 'ブランドガイドアップロード',
          text: 'ブランドストーリー / トーン文書 / 過去ヒットをアップロード、AI が語調と禁忌表現を学習。',
        },
        {
          '@type': 'HowToStep',
          position: 2,
          name: 'トーンモデル学習',
          text: 'LLM をブランド過去コンテンツで微調整、手動レビュー工数を 80% 削減しつつブランドペルソナを保持。',
        },
        {
          '@type': 'HowToStep',
          position: 3,
          name: 'マルチプラットフォーム API 接続',
          text: 'XHS / Douyin / Weibo / WeChat / LinkedIn / Twitter の Open API をワンクリック接続、ツール切替不要。',
        },
        {
          '@type': 'HowToStep',
          position: 4,
          name: 'A/B テスト設定',
          text: '选题ごとに 3-5 のタイトルとカバー案を自動生成、Agent が A/B テストを実行、72 時間以内に高 CTR 版を特定。',
        },
        {
          '@type': 'HowToStep',
          position: 5,
          name: 'ペルソナインポート',
          text: 'CRM のペルソナ (年齢・地域・消費力・興味) をインポート、Agent が自動的に語調・角度・CTA をマッチング、転換率 35% 向上。',
        },
        {
          '@type': 'HowToStep',
          position: 6,
          name: 'データフィードバック',
          text: 'プラットフォーム指標 (閲覧・いいね・転換) を取得、AI が高パフォーマンスパターンをレビューし次回生成に反映。',
        },
      ],
    },
  ],
}

export const metadata: Metadata = {
  title:
    'AI マーケティングコンテンツ生成 — マルチプラットフォーム / SEO / ブランドトーン | IHUI AI',
  description:
    'IHUI AI で AI マーケティングコンテンツ生成 Agent を構築:マルチプラットフォームコピー + SEO ブログ + ブランドトーン統一 + A/B テスト + ペルソナ駆動。30 分導入、8 エンドポイント配信。',
  alternates: { canonical: '/ja/use-cases/ai-marketing' },
  openGraph: {
    title: 'AI マーケティングコンテンツ生成 Agent — IHUI AI',
    description:
      'マルチプラットフォーム一括リライト + ブランドトーン統一 + A/B テスト、30 分導入。',
    url: 'https://www.aizhs.top/ja/use-cases/ai-marketing',
    type: 'article',
  },
}

const problems = [
  'WeChat / Zhihu / XHS / Douyin / LinkedIn の運用で各プラットフォームのトーンが異なり、手作業のリライトで生産性が低下',
  'マーケティングコピーは SEO キーワード + ブランドトーン + プラットフォームアルゴリズムの嗜好を同時に満たす必要があり、手作業では効率と一貫性が低い',
  '选题企画が少数のシニア編集者に依存し、新人のアウトプットが不安定、ブランドトーンがブレやすい',
  'A/B テストには大量の素材が必要で手作業の生産が追いつかず、最適化判断が遅延',
  '多言語版 (中・英・日・韓・繁体) に別言語の編集者が必要で翻訳外注コストが高くサイクルも長い',
  'マーケティング効果データが各プラットフォーム管理画面に散在、手動週報・月報に時間がかかりコンテンツ戦略へのフィードバックが遅れる',
]

const capabilities = [
  {
    title: 'ワンクリック マルチプラットフォーム リライト',
    desc: '3,000 字の深掘り記事を XHS 短文 / Douyin スクリプト / Zhihu 回答 / LinkedIn 長文 / Weibo 投稿へ自動変換、各プラットフォームのトーンに合わせて手動微調整のみで配信可能。',
  },
  {
    title: 'スマート SEO 最適化',
    desc: 'ターゲットキーワードを入力すると AI が SEO フレンドリーなタイトル・メタ・本文を自動生成、Google / Bing / Baidu の主要 SEO ルールを内蔵。',
  },
  {
    title: 'ブランドトーン統一',
    desc: 'ブランドガイドと過去ヒットをアップロード、AI がトーンを学習し 100% ブランド準拠のアウトプットを実現。',
  },
  {
    title: 'A/B テストコピー',
    desc: '选题ごとに 3-5 のタイトルとカバー案を自動生成、Agent が A/B テストを実行し 72 時間以内に高 CTR 版を特定、転換率 35% 向上。',
  },
  {
    title: 'ペルソナ駆動コンテンツ',
    desc: 'CRM のペルソナをインポートし、Agent が語調・コンテンツ角度・CTA 文言をマッチング、千人千面のコンテンツを生成。',
  },
  {
    title: 'データフィードバックループ',
    desc: 'プラットフォーム指標を取り込み、AI が高パフォーマンスパターンをレビュー、次回制作に反映して継続最適化。',
  },
]

const cases = [
  {
    title: 'DTC 新消費ブランド:コンテンツ産出 ×10',
    desc: '某新茶飲ブランドが AI マーケティング Agent を導入、1 名の運用担当で 5 プラットフォーム (XHS / Douyin / Weibo / WeChat / Bilibili) を同時運営、月間コンテンツ産出が 80 本から 850 本に増加、フォロワー 3.2 倍、CAC 40% 削減。',
  },
  {
    title: 'B2B SaaS:SEO 自然流入 +220%',
    desc: '某 B2B SaaS 企業が AI マーケティング Agent で SEO ブログを自動生成、6 ヶ月で 240 本の高品質英語ブログを公開し Google 自然流入 220% 増、MQL 85% 増。',
  },
  {
    title: '越境 EC:多言語ローカライズコスト -80%',
    desc: '某越境 EC ブランドが AI 多言語リライト機能で 5 言語 (日 / 韓 / 英 / 独 / 仏) ローカライズ外注コストを 80% 削減、商品サイクルを 14 日から 3 日に短縮。',
  },
]

const toolchain = [
  {
    name: 'Next.js 16 + React 19',
    purpose: 'Web エンドのマーケティングワークベンチとブランドガイド管理',
  },
  {
    name: 'Fastify 5 + Drizzle ORM',
    purpose: 'API エンドのマルチプラットフォームアカウント認可と配信キュー',
  },
  {
    name: 'FastAPI + LangGraph + LiteLLM',
    purpose: 'マルチプラットフォームリライト + SEO 最適化 + ブランドトーン微調整',
  },
  {
    name: 'MCP ツールプロトコル',
    purpose: 'XHS / Douyin / Weibo / WeChat / LinkedIn のプラットフォームアダプタ',
  },
  {
    name: 'Tauri 2 デスクトップ',
    purpose: 'ローカルブランド素材庫 + オフラインコピーワークベンチ',
  },
  { name: 'WXT ブラウザ拡張', purpose: '任意のページで素材や競合コピーをワンクリック取得' },
  {
    name: 'Taro 4 ミニプログラム',
    purpose: 'モバイルのマーケティングデータダッシュボードと即時レビュー',
  },
  { name: 'CLI コマンドライン', purpose: 'コンテンツ一括生成と配信パイプラインの自動化' },
]

const metrics = [
  { value: '×10', label: 'コンテンツ産出' },
  { value: '80%', label: '多言語コスト削減' },
  { value: '35%', label: '転換率向上' },
  { value: '30min', label: '導入時間' },
]

export default function AiMarketingPage() {
  return (
    <RichUseCasePage
      jsonLd={jsonLd}
      backButton={false}
      icon={Megaphone}
      heroBadge="マーケティングコンテンツ"
      title="AI マーケティングコンテンツ生成:マルチプラットフォーム一括産出、10 倍の産出"
      subtitle="IHUI AI フルスタック AI OS 上で構築、8 エンドポイント配信、Apache 2.0 オープンソース、オンプレ対応、ブランドトーン統一を保証。"
      metrics={metrics}
      problemTitle="マーケティングチームの生産性ボトルネック"
      problems={problems}
      capabilitiesTitle="6 つのコア能力"
      capabilities={capabilities}
      casesTitle="導入事例"
      cases={cases}
      toolchainTitle="技術スタックとツールチェーン"
      toolchainDescription="IHUI AI フルスタック AI OS 上で構築、8 エンドポイントでソース統一、核心コンポーネントはすべてオープンソース、5 大手 SNS とシームレス連携。"
      toolchain={toolchain}
      ctaTitle="AI マーケティングコンテンツアシスタントの構築を始めましょう"
      ctaDescription="登録で 1000 クレジット進呈、マーケティングシナリオテンプレートからワンクリック fork、30 分でマルチプラットフォーム一括産出を体験。"
      ctaPrimaryLabel="無料登録"
      ctaSecondaryLabel="他のユースケースを見る"
      contacts={[
        { icon: MessageSquare, label: "ビジネス相談 8804" },
        { icon: GraduationCap, label: "マーケアカデミー 8805" },
        { icon: Palette, label: "ブランドカスタム 8806" },
        { icon: Globe, label: "プラットフォームミラー 8809" },
      ]}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
