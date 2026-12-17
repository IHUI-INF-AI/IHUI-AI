// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata } from 'next'
import Link from 'next/link'
import { CodeBlock } from '@/components/docs/code-block'
import { jsonLdHtml } from '@/lib/seo/json-ld'

const SITE_URL = 'https://www.aizhs.top'

const apiJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'TechArticle',
      '@id': 'https://www.aizhs.top/docs/api#article',
      headline: '智汇 AI REST API 参考',
      description: 'REST API + Webhook + OpenAPI 3.1 规范完整参考,含认证、速率限制、错误码、SDK。',
      author: { '@id': 'https://www.aizhs.top/#organization' },
      publisher: { '@id': 'https://www.aizhs.top/#organization' },
      datePublished: '2024-01-01',
      dateModified: '2026-08-01',
      proficiencyLevel: 'Expert',
    },
    {
      '@type': 'BreadcrumbList',
      '@id': 'https://www.aizhs.top/docs/api#breadcrumb',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首页', item: 'https://www.aizhs.top' },
        { '@type': 'ListItem', position: 2, name: '文档', item: 'https://www.aizhs.top/docs' },
        {
          '@type': 'ListItem',
          position: 3,
          name: 'API 参考',
          item: 'https://www.aizhs.top/docs/api',
        },
      ],
    },
  ],
}

export const metadata: Metadata = {
  title: 'API 参考 — 智汇 AI 全栈 AI 操作系统',
  description:
    'REST API + Webhook + OpenAPI 3.1 规范。含认证(JWT + API Key)、速率限制、错误码、分页、流式响应、SDK(JavaScript/Python/Go)。',
  alternates: {
    canonical: '/docs/api',
    // hreflang 死链已删(2026-11-02 实测):/zh-cn /zh-tw /ko /ja 目录与 /en 子页均 404,只留 canonical + x-default
    languages: {
      'x-default': '/docs/api',
    },
  },
  openGraph: {
    title: 'API 参考 — 智汇 AI',
    description: 'REST API + Webhook + OpenAPI 3.1,SDK 全语言覆盖。',
    url: `${SITE_URL}/docs/api`,
    type: 'article',
  },
}

export default function ApiDocsPage() {
  return (
    <div className="px-4 space-y-4 py-4">
      <h1 className="sr-only">API 参考</h1>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(apiJsonLd) }}
      />

      {/* Base URL + 认证 */}
      <section id="auth" className="space-y-6">
        <h2 className="page-title">基础信息</h2>
        <div className="rounded-lg border border-stroke-default bg-card p-3 space-y-4">
          <div>
            <p className="section-title-sm">Base URL</p>
            <CodeBlock
              language="text"
              code={`https://api.aizhs.top/v1          # 生产
https://api-staging.aizhs.top/v1  # 预发
http://localhost:8802/v1          # 自托管`}
            />
          </div>
          <div>
            <p className="section-title-sm">认证方式</p>
            <ul className="font-[weight:inherit] ml-4 mt-2 list-disc space-y-1 text-body text-muted-foreground">
              <li>
                <strong>JWT</strong>:用户登录态,
                <code className="rounded bg-muted px-1">Authorization: Bearer &lt;jwt&gt;</code>
              </li>
              <li>
                <strong>API Key</strong>:服务端调用,
                <code className="rounded bg-muted px-1">X-API-Key: &lt;key&gt;</code>,在
                /settings/api-keys 生成
              </li>
              <li>
                <strong>Webhook 签名</strong>:HMAC-SHA256,
                <code className="rounded bg-muted px-1">X-Webhook-Signature: &lt;hmac&gt;</code>
              </li>
            </ul>
          </div>
          <div>
            <p className="section-title-sm">速率限制</p>
            <p className="font-[weight:inherit] text-body text-muted-foreground">
              默认 60 req/min,Pro 200/min,Team 500/min。超限返回{' '}
              <code className="rounded bg-muted px-1">429</code>,响应头含:
            </p>
            <CodeBlock
              language="text"
              code={`X-RateLimit-Limit: 60
X-RateLimit-Remaining: 0
X-RateLimit-Reset: 1699900000`}
            />
          </div>
        </div>
      </section>

      {/* 对话 API */}
      <section id="chat" className="mt-16 space-y-6">
        <h2 className="page-title">AI 对话 API</h2>
        <div className="rounded-lg border border-stroke-default bg-card p-3 space-y-4">
          <h3 className="section-title">POST /v1/chat/completions</h3>
          <p className="font-[weight:inherit] text-body text-muted-foreground">
            OpenAI 兼容接口,支持流式(SSE)和非流式。
          </p>
          <CodeBlock
            language="bash"
            code={`curl -X POST https://api.aizhs.top/v1/chat/completions \\
  -H "Authorization: Bearer <jwt>" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "gpt-4o",
    "messages": [
      {"role": "user", "content": "你好"}
    ],
    "stream": true,
    "temperature": 0.7
  }'

# 流式响应(SSE)
data: {"id":"...","choices":[{"delta":{"content":"你"},"index":0}]}
data: {"id":"...","choices":[{"delta":{"content":"好"},"index":0}]}
data: [DONE]`}
          />

          <h3 className="section-title pt-4">POST /v1/chat/agents/:agentId</h3>
          <p className="font-[weight:inherit] text-body text-muted-foreground">
            调用指定 Agent(带知识库 + MCP 工具 + 工作流)。
          </p>
          <CodeBlock
            language="bash"
            code={`curl -X POST https://api.aizhs.top/v1/chat/agents/agent_abc123 \\
  -H "X-API-Key: <key>" \\
  -H "Content-Type: application/json" \\
  -d '{
    "message": "帮我分析这份简历",
    "files": ["file_xyz"],
    "context": { "userId": "u_123" }
  }'`}
          />
        </div>
      </section>

      {/* Agent API */}
      <section id="agent-api" className="mt-16 space-y-6">
        <h2 className="page-title">Agent 管理 API</h2>
        <div className="table-shell bg-card">
          <table className="font-[weight:inherit] w-full text-body">
            <thead>
              <tr className="bg-muted/60 text-left text-label font-semibold">
                <th scope="col" className="p-3">
                  方法
                </th>
                <th scope="col" className="p-3">
                  路径
                </th>
                <th scope="col" className="p-3">
                  说明
                </th>
              </tr>
            </thead>
            <tbody>
              {[
                ['GET', '/v1/agents', '列表(分页 + 筛选)'],
                ['POST', '/v1/agents', '创建 Agent'],
                ['GET', '/v1/agents/:id', '详情'],
                ['PATCH', '/v1/agents/:id', '更新'],
                ['POST', '/v1/agents/:id/publish', '发布到市场'],
                ['DELETE', '/v1/agents/:id', '删除'],
              ].map(([method, path, desc], i) => (
                <tr key={`${method}-${path}`} className={i % 2 === 0 ? 'bg-card' : 'bg-muted/40'}>
                  <td className="font-[weight:inherit] p-3 font-mono text-label whitespace-nowrap">
                    {method}
                  </td>
                  <td className="font-[weight:inherit] p-3 font-mono text-label whitespace-nowrap">
                    {path}
                  </td>
                  <td className="p-3 text-muted-foreground">{desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 错误码 */}
      <section id="errors" className="mt-16 space-y-6">
        <h2 className="page-title">错误码</h2>
        <div className="rounded-lg border border-stroke-default bg-card p-3">
          <p className="font-[weight:inherit] text-body text-muted-foreground">统一响应格式:</p>
          <CodeBlock
            language="json"
            code={`{
  "code": 0,          // 0=成功, 非 0=失败
  "message": "ok",
  "data": { ... }     // 成功时的数据
}`}
          />
          <div className="mt-4 table-shell">
            <table className="font-[weight:inherit] w-full text-body">
              <thead>
                <tr className="bg-muted/60 text-left text-label font-semibold">
                  <th scope="col" className="p-3">
                    HTTP
                  </th>
                  <th scope="col" className="p-3">
                    code
                  </th>
                  <th scope="col" className="p-3">
                    说明
                  </th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['200', '0', '成功'],
                  ['400', '1001', '参数错误'],
                  ['401', '1002', '未认证'],
                  ['403', '1003', '无权限'],
                  ['404', '1004', '资源不存在'],
                  ['429', '1005', '速率超限'],
                  ['500', '5000', '服务器错误'],
                ].map(([http, code, desc], i) => (
                  <tr key={`${http}-${code}`} className={i % 2 === 0 ? 'bg-card' : 'bg-muted/40'}>
                    <td className="font-[weight:inherit] p-3 font-mono text-label whitespace-nowrap">
                      {http}
                    </td>
                    <td className="font-[weight:inherit] p-3 font-mono text-label text-muted-foreground">
                      {code}
                    </td>
                    <td className="p-3 text-muted-foreground">{desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* SDK */}
      <section id="sdk" className="mt-16 space-y-6">
        <h2 className="page-title">SDK</h2>
        <div className="grid gap-4 min-[768px]:grid-cols-3">
          <div className="rounded-lg border border-stroke-default bg-card p-3">
            <h3 className="section-title">JavaScript</h3>
            <CodeBlock language="bash" code={`npm i @ihui/api-client`} />
            <CodeBlock
              language="ts"
              code={`import { chat } from '@ihui/api-client'
await chat({ message: '你好' })`}
            />
          </div>
          <div className="rounded-lg border border-stroke-default bg-card p-3">
            <h3 className="section-title">Python</h3>
            <CodeBlock language="bash" code={`pip install ihui-ai`} />
            <CodeBlock
              language="python"
              code={`from ihui import IHUI
client = IHUI(api_key='...')
client.chat(message='你好')`}
            />
          </div>
          <div className="rounded-lg border border-stroke-default bg-card p-3">
            <h3 className="section-title">Go</h3>
            <CodeBlock language="bash" code={`go get github.com/ihui/ihui-go`} />
            <CodeBlock
              language="go"
              code={`client := ihui.New("key")
client.Chat(ctx, "你好")`}
            />
          </div>
        </div>
      </section>

      <section className="mt-16 rounded-lg border border-stroke-default bg-gradient-to-br from-primary/5 to-primary/10 p-3 text-center">
        <h2 className="page-title">下一步</h2>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/docs/mcp"
            className="rounded-lg bg-cta px-4 py-2 text-body font-medium text-cta-foreground hover:bg-cta/90"
          >
            MCP 工具集成
          </Link>
          <Link
            href="/docs/agent"
            className="rounded-lg border border-stroke-default bg-card px-4 py-2 text-body font-medium hover:bg-accent"
          >
            Agent 开发
          </Link>
          <Link
            href="/docs/quickstart"
            className="rounded-lg border border-stroke-default bg-card px-4 py-2 text-body font-medium hover:bg-accent"
          >
            返回快速开始
          </Link>
        </div>
      </section>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
