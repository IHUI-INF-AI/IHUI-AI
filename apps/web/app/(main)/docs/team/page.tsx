// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata } from 'next'
import Link from 'next/link'
import {
  Bot,
  Building2,
  ClipboardList,
  KeyRound,
  Lightbulb,
  Lock,
  MessageCircle,
  Server,
  User,
  Users,
  Wrench,
} from 'lucide-react'
import { CodeBlock } from '@/components/docs/code-block'
import { jsonLdHtml } from '@/lib/seo/json-ld'

const SITE_URL = 'https://www.aizhs.top'

const teamJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'TechArticle',
      '@id': 'https://www.aizhs.top/docs/team#article',
      headline: '智汇 AI 团队协作完整指南',
      description:
        '智汇 AI 团队协作:RBAC 权限管理、SSO 单点登录、操作审计、积分共享、团队 Agent 共建、API Key 管理。',
      author: { '@id': 'https://www.aizhs.top/#organization' },
      publisher: { '@id': 'https://www.aizhs.top/#organization' },
      datePublished: '2024-01-01',
      dateModified: '2026-08-01',
      proficiencyLevel: 'Beginner',
    },
    {
      '@type': 'BreadcrumbList',
      '@id': 'https://www.aizhs.top/docs/team#breadcrumb',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首页', item: 'https://www.aizhs.top' },
        { '@type': 'ListItem', position: 2, name: '文档', item: 'https://www.aizhs.top/docs' },
        {
          '@type': 'ListItem',
          position: 3,
          name: '团队协作',
          item: 'https://www.aizhs.top/docs/team',
        },
      ],
    },
  ],
}

export const metadata: Metadata = {
  title: '团队协作 — 智汇 AI 文档',
  description:
    '智汇 AI 团队协作完整指南:RBAC 权限管理(7 级角色)、SSO 单点登录(SAML/OIDC)、操作审计、积分共享、团队 Agent 共建、API Key 管理。',
  alternates: {
    canonical: '/docs/team',
    // hreflang 死链已删(2026-11-02 实测):/zh-cn /zh-tw /ko /ja 目录与 /en 子页均 404,只留 canonical + x-default
    languages: {
      'x-default': '/docs/team',
    },
  },
  openGraph: {
    title: '团队协作 — 智汇 AI',
    description: 'RBAC + SSO + 审计 + 积分共享,企业级团队 AI 协作。',
    url: `${SITE_URL}/docs/team`,
    type: 'article',
    images: [
      { url: '/images/logo.png?v=20261021', width: 1200, height: 630, alt: '智汇 AI 团队协作' },
    ],
  },
}

export default function TeamDocsPage() {
  return (
    <main className="px-4 mx-auto w-full max-w-5xl py-4">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(teamJsonLd) }}
      />

      {/* Hero */}
      <header className="space-y-4 text-center">
        <div className="inline-flex items-center gap-2 rounded border border-stroke-default bg-card px-3 py-1 text-label font-medium text-muted-foreground">
          <Users className="h-3.5 w-3.5" />
          团队协作
        </div>
        <h1 className="text-display min-[768px]:text-4xl min-[1024px]:text-5xl font-bold tracking-tight">
          团队协作完整指南
        </h1>
        <p className="mx-auto max-w-3xl text-base text-muted-foreground min-[768px]:text-lg">
          RBAC 7 级角色权限 + SSO 单点登录 + 操作审计 + 积分共享 + Agent 共建。 从 3 人小团队到
          1000+ 人企业,智汇 AI 全覆盖。
        </p>
      </header>

      {/* 团队 vs 个人 */}
      <section id="team-vs-personal" className="mt-16 space-y-6">
        <h2 className="page-title">为什么需要团队版?</h2>
        <div className="grid grid-cols-1 gap-4 min-[768px]:grid-cols-2">
          <div className="rounded-lg border border-stroke-default bg-card p-3">
            <p className="flex items-center section-title-sm">
              <User className="mr-1.5 inline h-4 w-4" />
              个人版
            </p>
            <ul className="font-[weight:inherit] mt-2 ml-4 list-disc space-y-1 text-body text-muted-foreground">
              <li>独立 Agent / 知识库</li>
              <li>独立积分账户</li>
              <li>独立 API Key</li>
              <li>无协作,无审计</li>
              <li>适合个人开发者</li>
            </ul>
          </div>
          <div className="rounded-lg border border-stroke-default bg-card p-3">
            <p className="flex items-center section-title-sm">
              <Users className="mr-1.5 inline h-4 w-4" />
              团队版
            </p>
            <ul className="font-[weight:inherit] mt-2 ml-4 list-disc space-y-1 text-body text-muted-foreground">
              <li>共享 Agent / 知识库(权限管控)</li>
              <li>共享积分池(Admin 统一充值)</li>
              <li>统一 API Key 管理 + 配额</li>
              <li>SSO 单点登录 + 操作审计</li>
              <li>适合企业 / 团队 / 教育机构</li>
            </ul>
          </div>
        </div>
      </section>

      {/* RBAC 权限 */}
      <section id="rbac" className="mt-16 space-y-6">
        <h2 className="page-title">RBAC 权限管理(7 级角色)</h2>
        <div className="rounded-lg border border-stroke-default bg-card p-3 space-y-3">
          <p className="font-[weight:inherit] text-body text-muted-foreground">
            基于角色的权限控制(Role-Based Access Control),7 级角色覆盖企业全部场景:
          </p>
          <div className="table-shell">
            <table className="font-[weight:inherit] w-full text-body">
              <thead>
                <tr className="bg-muted/60 text-left text-label font-semibold">
                  <th scope="col" className="p-3">
                    角色
                  </th>
                  <th scope="col" className="p-3">
                    level
                  </th>
                  <th scope="col" className="p-3">
                    定位
                  </th>
                  <th scope="col" className="p-3">
                    权限范围
                  </th>
                </tr>
              </thead>
              <tbody>
                {[
                  [
                    'Super Admin',
                    '99',
                    '系统超级管理员(唯一,不可删除/修改)',
                    '运维 / 安全 / 全部权限',
                  ],
                  ['Admin', '10', '团队管理员', '成员管理 + 积分充值 + Agent 审计 + 全部团队资源'],
                  ['Manager', '5', '项目负责人', '本组 Agent / 知识库 + 组员管理(无积分权限)'],
                  ['Developer', '3', '开发者', '创建 / 编辑 / 发布 Agent + 知识库读写'],
                  ['Editor', '2', '内容编辑', '编辑 Agent 提示词 + 知识库上传(不能发布)'],
                  ['Viewer', '1', '只读成员', '查看 Agent / 知识库 / 对话记录(不能修改)'],
                  ['Guest', '0', '访客', '仅能使用已发布的 Agent(不能看后台)'],
                ].map(([role, level, scope, perms], i) => (
                  <tr key={role} className={i % 2 === 0 ? 'bg-background' : 'bg-muted/40'}>
                    <td className="p-3 font-medium whitespace-nowrap">{role}</td>
                    <td className="font-[weight:inherit] p-3 font-mono text-label">{level}</td>
                    <td className="font-[weight:inherit] p-3 text-label text-muted-foreground">
                      {scope}
                    </td>
                    <td className="font-[weight:inherit] p-3 text-label text-muted-foreground">
                      {perms}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="font-[weight:inherit] text-label text-muted-foreground">
            <Lightbulb className="mr-1 inline h-3.5 w-3.5 align-text-bottom" aria-hidden />
            <strong>资源级权限</strong>:每个 Agent / 知识库 / 工作流可单独设权限(Public / Team /
            Private), 精确到"谁能看 / 谁能改 / 谁能删"。
          </p>
        </div>
      </section>

      {/* SSO */}
      <section id="sso" className="mt-16 space-y-6">
        <h2 className="page-title">SSO 单点登录</h2>
        <div className="rounded-lg border border-stroke-default bg-card p-3 space-y-4">
          <p className="font-[weight:inherit] text-body text-muted-foreground">
            企业员工用现有身份系统(AD / LDAP / 飞书 / 钉钉 / 钉钉 /
            企业微信)直接登录,无需注册新账号:
          </p>
          <div className="grid grid-cols-1 gap-3 min-[768px]:grid-cols-2">
            <div className="rounded-lg border border-stroke-default bg-background p-3">
              <p className="flex items-center section-title-sm">
                <Lock className="mr-1.5 inline h-4 w-4" />
                SAML 2.0
              </p>
              <p className="font-[weight:inherit] mt-1 text-label text-muted-foreground">
                企业级标准,支持 Azure AD / Okta / OneLogin / ADFS / 飞书 / 钉钉
              </p>
            </div>
            <div className="rounded-lg border border-stroke-default bg-background p-3">
              <p className="flex items-center section-title-sm">
                <KeyRound className="mr-1.5 inline h-4 w-4" />
                OIDC
              </p>
              <p className="font-[weight:inherit] mt-1 text-label text-muted-foreground">
                OpenID Connect,支持 Google / GitHub / Keycloak / Auth0 / Authing
              </p>
            </div>
            <div className="rounded-lg border border-stroke-default bg-background p-3">
              <p className="flex items-center section-title-sm">
                <ClipboardList className="mr-1.5 inline h-4 w-4" />
                LDAP
              </p>
              <p className="font-[weight:inherit] mt-1 text-label text-muted-foreground">
                直接对接 Active Directory / OpenLDAP,自动同步组织架构
              </p>
            </div>
            <div className="rounded-lg border border-stroke-default bg-background p-3">
              <p className="flex items-center section-title-sm">
                <MessageCircle className="mr-1.5 inline h-4 w-4" />
                扫码登录
              </p>
              <p className="font-[weight:inherit] mt-1 text-label text-muted-foreground">
                飞书 / 钉钉 / 企业微信 扫码直接登录,移动端友好
              </p>
            </div>
          </div>
          <CodeBlock
            language="text"
            code={`# Admin 配置 SSO
设置 → 团队 → SSO 配置
  - 协议: SAML 2.0
  - IdP Metadata URL: https://your-idp/metadata
  - 自动配置角色: 是(根据 IdP 返回的 group 映射角色)
  - 自动激活: 是(首次登录自动加入团队)`}
          />
        </div>
      </section>

      {/* 审计日志 */}
      <section id="audit" className="mt-16 space-y-6">
        <h2 className="page-title">操作审计</h2>
        <div className="rounded-lg border border-stroke-default bg-card p-3 space-y-3">
          <p className="font-[weight:inherit] text-body text-muted-foreground">
            所有关键操作自动记录,满足等保 2.0 / GDPR / SOX 合规要求:
          </p>
          <ul className="font-[weight:inherit] ml-4 list-disc space-y-1 text-body text-muted-foreground">
            <li>
              <strong>登录日志</strong>:谁 / 何时 / 何 IP / 何设备 登录
            </li>
            <li>
              <strong>资源操作</strong>:Agent / 知识库 / 工作流的 创建 / 修改 / 删除 / 发布
            </li>
            <li>
              <strong>权限变更</strong>:角色分配 / 移除 / 资源权限调整
            </li>
            <li>
              <strong>积分消耗</strong>:每笔 Token 消耗(谁 / 哪个 Agent / 多少积分)
            </li>
            <li>
              <strong>API 调用</strong>:API Key 调用记录(哪个 Key / 调用哪个接口 / 耗时)
            </li>
            <li>
              <strong>数据导出</strong>:知识库导出 / 对话记录导出
            </li>
            <li>
              <strong>导出报表</strong>:CSV / JSON,可对接 SIEM(Splunk / ELK)
            </li>
          </ul>
          <p className="font-[weight:inherit] text-label text-muted-foreground">
            日志默认保留 180 天,企业版可配置保留 3 年,支持归档到对象存储。
          </p>
        </div>
      </section>

      {/* 积分共享 */}
      <section id="shared-credits" className="mt-16 space-y-6">
        <h2 className="page-title">积分共享池</h2>
        <div className="rounded-lg border border-stroke-default bg-card p-3 space-y-3">
          <p className="font-[weight:inherit] text-body text-muted-foreground">
            Admin 统一充值,团队成员共享消耗,告别"每个员工单独报销 OpenAI 账单":
          </p>
          <ul className="font-[weight:inherit] ml-4 list-disc space-y-1 text-body text-muted-foreground">
            <li>
              <strong>统一充值</strong>:Admin 一次充值 100 万积分,全团队可用
            </li>
            <li>
              <strong>配额管控</strong>:可给每个成员 / 部门设月度配额(超限禁用 / 告警)
            </li>
            <li>
              <strong>成本分摊</strong>:按实际消耗自动出账,可导出 CSV 报销
            </li>
            <li>
              <strong>预警机制</strong>:余额低于阈值自动邮件 / 飞书通知 Admin
            </li>
            <li>
              <strong>多支付方式</strong>:支付宝 / 微信 / PayPal / USDT / 公对公转账
            </li>
          </ul>
          <CodeBlock
            language="json"
            code={`# Admin 配额配置示例
{
  "team_quota_monthly": 100000,        // 团队月度 10 万积分
  "member_quotas": {
    "dev_lead@corp.com": 30000,        // 开发组长 3 万
    "dev_001@corp.com": 10000,         // 开发 1 万
    "editor_001@corp.com": 5000,       // 编辑 5 千
    "viewer_*": 1000                   // 只读成员 1 千
  },
  "over_limit_action": "warn",         // 超限仅告警(可选 block)
  "alert_threshold": 0.2               // 余额 < 20% 预警
}`}
          />
        </div>
      </section>

      {/* API Key 管理 */}
      <section id="api-keys" className="mt-16 space-y-6">
        <h2 className="page-title">API Key 管理</h2>
        <div className="rounded-lg border border-stroke-default bg-card p-3 space-y-3">
          <ul className="font-[weight:inherit] ml-4 list-disc space-y-1 text-body text-muted-foreground">
            <li>
              <strong>团队 Key</strong>:Admin 创建团队级 Key,成员可用(权限可控)
            </li>
            <li>
              <strong>个人 Key</strong>:成员可创建个人 Key(消耗个人配额)
            </li>
            <li>
              <strong>配额限制</strong>:每个 Key 可设月度调用次数 / Token 上限
            </li>
            <li>
              <strong>IP 白名单</strong>:限制 Key 只能从指定 IP 调用
            </li>
            <li>
              <strong>过期时间</strong>:Key 可设过期时间(7/30/90 天 / 永不过期)
            </li>
            <li>
              <strong>一键吊销</strong>:泄漏后立即吊销,所有调用立即失效
            </li>
            <li>
              <strong>调用日志</strong>:每次调用记录 IP / 耗时 / 状态 / Token 数
            </li>
          </ul>
        </div>
      </section>

      {/* 套餐 */}
      <section id="plans" className="mt-16 space-y-6">
        <h2 className="page-title">团队版套餐</h2>
        <div className="grid grid-cols-1 gap-4 min-[768px]:grid-cols-3">
          <div className="rounded-lg border border-stroke-default bg-card p-3">
            <p className="section-title-sm"> Starter</p>
            <p className="mt-2 text-display font-bold">¥299/月</p>
            <p className="font-[weight:inherit] text-label text-muted-foreground">/ 5 人</p>
            <ul className="font-[weight:inherit] mt-3 ml-4 list-disc space-y-1 text-body text-muted-foreground">
              <li>5 个成员席位</li>
              <li>共享 5 万积分 / 月</li>
              <li>基础 RBAC(Admin / Member)</li>
              <li>基础审计日志(30 天)</li>
              <li>邮件支持</li>
            </ul>
          </div>
          <div className="rounded-lg border border-stroke-default bg-primary/5 p-3 ring-1 ring-stroke-selected/30">
            <p className="section-title-sm"> Business</p>
            <p className="mt-2 text-display font-bold">¥1299/月</p>
            <p className="font-[weight:inherit] text-label text-muted-foreground">/ 20 人</p>
            <ul className="font-[weight:inherit] mt-3 ml-4 list-disc space-y-1 text-body text-muted-foreground">
              <li>20 个成员席位</li>
              <li>共享 30 万积分 / 月</li>
              <li>完整 7 级 RBAC</li>
              <li>SSO 单点登录</li>
              <li>审计日志 180 天</li>
              <li>API Key 管理 + IP 白名单</li>
              <li>飞书群支持</li>
            </ul>
          </div>
          <div className="rounded-lg border border-stroke-default bg-card p-3">
            <p className="flex items-center section-title-sm">
              <Building2 className="mr-1.5 inline h-4 w-4" />
              Enterprise
            </p>
            <p className="mt-2 text-display font-bold">定制报价</p>
            <p className="font-[weight:inherit] text-label text-muted-foreground">/ 不限人数</p>
            <ul className="font-[weight:inherit] mt-3 ml-4 list-disc space-y-1 text-body text-muted-foreground">
              <li>不限席位</li>
              <li>不限积分(按需购买)</li>
              <li>私有化部署</li>
              <li>SSO + LDAP / AD 同步</li>
              <li>审计日志 3 年 + SIEM 对接</li>
              <li>专属客户成功经理</li>
              <li>7×24 电话支持</li>
              <li>SLA 99.95%</li>
            </ul>
          </div>
        </div>
      </section>

      {/* 下一步 */}
      <section className="mt-16 rounded-lg border border-stroke-default bg-gradient-to-br from-primary/5 to-primary/10 p-3">
        <h2 className="section-title">下一步</h2>
        <div className="mt-3 grid grid-cols-1 gap-3 min-[768px]:grid-cols-3">
          <Link
            href="/docs/agent"
            className="font-[weight:inherit] rounded-lg border border-stroke-default bg-card p-3 text-body hover:bg-accent"
          >
            <Bot className="mr-1 inline h-4 w-4" aria-hidden />
            <span>Agent 开发 →</span>
            <br />
            <span className="font-[weight:inherit] text-label text-muted-foreground">
              团队共建 Agent
            </span>
          </Link>
          <Link
            href="/docs/api"
            className="font-[weight:inherit] rounded-lg border border-stroke-default bg-card p-3 text-body hover:bg-accent"
          >
            <Wrench className="mr-1 inline h-4 w-4" aria-hidden />
            <span>API 参考 →</span>
            <br />
            <span className="font-[weight:inherit] text-label text-muted-foreground">
              团队 API Key 调用
            </span>
          </Link>
          <Link
            href="/docs/self-host"
            className="font-[weight:inherit] rounded-lg border border-stroke-default bg-card p-3 text-body hover:bg-accent"
          >
            <Server className="mr-1 inline h-4 w-4" aria-hidden />
            <span>自托管部署 →</span>
            <br />
            <span className="font-[weight:inherit] text-label text-muted-foreground">
              企业版私有化部署
            </span>
          </Link>
        </div>
      </section>
    </main>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
