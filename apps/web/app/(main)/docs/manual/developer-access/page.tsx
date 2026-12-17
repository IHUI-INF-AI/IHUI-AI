// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata } from 'next'
import { Lightbulb, ShieldCheck, Terminal } from 'lucide-react'
import { ManualNav, chapters } from '../_manual-nav'
import { ClientConfigGenerator } from './client-config-generator'

const SITE_URL = 'https://www.aizhs.top'

export const metadata: Metadata = {
  title: '第 8 章 开发者接入 — 智汇 AI 使用说明手册',
  description:
    '创建 API Key、获取平台可用模型列表、一键接入 Codex 等 OpenAI 兼容客户端，含 Windows 与 macOS 一条命令方案。',
  alternates: {
    canonical: '/docs/manual/developer-access',
    languages: {
      'x-default': '/docs/manual/developer-access',
    },
  },
  openGraph: {
    title: '第 8 章 开发者接入 — 智汇 AI',
    description: '创建 API Key、获取模型列表、一键接入 Codex。',
    url: `${SITE_URL}/docs/manual/developer-access`,
    type: 'article',
    images: [
      { url: '/images/logo.png?v=20261021', width: 1200, height: 630, alt: '智汇 AI 开发者接入' },
    ],
  },
}

// 2026-12-07:原两条是「下载 ihui-codex-setup.ps1/sh 一并安装」,而那两个脚本在本仓
// 从未落地(public 下也没有)⇒ 命令必然 404。现改成真正可执行的凭证自检命令:
// 只要接口回 200 + models 列表,说明地址与凭证都对,再配客户端就不会白折腾。
const PS1_CMD =
  'curl.exe https://www.aizhs.top/v1/models -H "Authorization: Bearer <你的完整接入凭证>"'
const SH_CMD = 'curl https://www.aizhs.top/v1/models -H "Authorization: Bearer <你的完整接入凭证>"'

export default function ManualDeveloperAccessPage() {
  return (
    <main className="px-4 mx-auto w-full max-w-3xl py-4">
      <header className="space-y-3">
        <div className="font-[weight:inherit] text-label font-mono text-muted-foreground">
          第 08 章 · 使用说明手册
        </div>
        <h1 className="text-display min-[768px]:text-3xl font-bold tracking-tight">开发者接入</h1>
        <p className="font-[weight:inherit] text-body text-muted-foreground min-[768px]:text-base">
          把平台的模型接到你自己的工具里：创建 API Key、获取可用模型、一键接入 Codex
          命令行。全程不需要写代码。
        </p>
      </header>

      {/* 8.1 创建 API Key */}
      <section id="create-key" className="mt-10 space-y-3">
        <h2 className="text-heading font-bold">8.1 创建 API Key</h2>
        <div className="font-[weight:inherit] rounded-lg border border-stroke-default bg-card p-3 space-y-3 text-body">
          <ol className="ml-4 list-decimal space-y-2 text-muted-foreground">
            <li>
              在浏览器打开{' '}
              <a
                href="https://www.aizhs.top/developer/relay/keys"
                className="text-primary underline"
              >
                https://www.aizhs.top/developer/relay/keys
              </a>
              （登录后：左侧栏「开发者中心 → API Key 管理」）
            </li>
            <li>点右上角「新建 Key」，填写名称（例如：我的电脑），点「创建」</li>
            <li>
              弹窗会显示<strong>完整接入凭证</strong>（形如{' '}
              <code className="rounded bg-muted px-1 text-label">ihui_xxx.sk_yyy</code>
              ）。<strong>这个凭证只显示一次</strong>，请立即点复制保存
            </li>
            <li>
              弹窗里点「下载一键安装包（已含密钥）」即可；点「测试连接」可当场自检。忘记保存就回列表点「重置」换一个新凭证
            </li>
          </ol>
          <p className="font-[weight:inherit] rounded bg-muted/60 p-3 text-label">
            <Lightbulb className="mr-1 inline h-3.5 w-3.5 align-text-bottom" aria-hidden />
            <strong>凭证丢了怎么办</strong>：在 Key
            列表点「接入」（或「重置」），会生成一份新凭证并把旧的作废，重新复制即可。
          </p>
        </div>
      </section>

      {/* 8.2 接入 Codex —— 2026-12-07 去假功能改写:
          原文推「打开接入向导 → 生成含密钥的双击安装包 → 脚本自动装 Node/Codex/写配置」,
          但它依赖的 /downloads/start.html、/downloads/connect.html、ihui-codex-setup.ps1|sh
          在本仓(含 public)从来没有落地过 —— 按钮点开是 404,生成的 .cmd 双击也必然失败。
          现改为已验证可用的做法:填接口地址 + 完整接入凭证(与 8.2+ 客户端同源)。 */}
      <section id="one-click" className="mt-10 space-y-3">
        <h2 className="text-heading font-bold">8.2 接入 Codex（两步完成）</h2>
        <div className="font-[weight:inherit] rounded-lg border border-stroke-default bg-card p-3 space-y-3 text-body">
          <p className="text-muted-foreground">
            Codex 支持自定义 OpenAI 兼容地址，所以不必另装工具，填两项就能用：<b>接口地址</b>
            <code className="mx-1 rounded bg-muted px-1 text-label">https://www.aizhs.top/v1</code>
            <b>加</b>
            <b>完整接入凭证</b>（创建 Key 时一次性展示的{' '}
            <code className="rounded bg-muted px-1 text-label">ihui_xxx.sk_yyy</code>）。
          </p>
          <ol className="ml-4 list-decimal space-y-1 text-label text-muted-foreground">
            <li>按 8.1 建一个 Key，复制「完整接入凭证」整段</li>
            <li>把接口地址与凭证填进 Codex 的 API 配置（命令行可导出为环境变量）</li>
            <li>
              先用下面的 <code className="rounded bg-muted px-1">curl</code> 验证凭证通不通，再回
              Codex 发一句话
            </li>
          </ol>
          <div className="flex flex-wrap gap-2">
            <a
              href="#other-clients"
              className="rounded-md bg-cta px-3 py-1.5 text-label font-medium text-cta-foreground hover:opacity-90"
            >
              看各客户端怎么填
            </a>
            <a
              href="/developer/relay/keys"
              className="rounded-md border border-stroke-default px-3 py-1.5 text-label font-medium text-primary hover:bg-primary/10"
            >
              去创建 API Key
            </a>
          </div>
          <details className="rounded-md border border-stroke-default px-3 py-2">
            <summary className="cursor-pointer text-label font-medium">
              进阶：先验证凭证（PowerShell / macOS 终端）
            </summary>
            <div className="mt-2 space-y-2">
              <pre className="overflow-x-auto rounded-md bg-muted p-3 text-label">
                <code>{PS1_CMD}</code>
              </pre>
              <pre className="overflow-x-auto rounded-md bg-muted p-3 text-label">
                <code>{SH_CMD}</code>
              </pre>
            </div>
          </details>
          <p className="font-[weight:inherit] rounded bg-muted/60 p-3 text-label">
            <Terminal className="mr-1 inline h-3.5 w-3.5 align-text-bottom" aria-hidden />
            两项填好后，新开终端输入 <code className="rounded bg-muted px-1">codex</code> 即可使用。
          </p>
        </div>
      </section>

      {/* 8.2b 其他客户端(2026-12-06 新增):Cursor / Cline / 任何 OpenAI 兼容工具 */}
      <section id="other-clients" className="mt-10 space-y-3">
        <h2 className="text-heading font-bold">
          8.2+ 其他客户端（Cursor / Cline / 任何 OpenAI 兼容工具）
        </h2>
        <div className="font-[weight:inherit] rounded-lg border border-stroke-default bg-card p-3 space-y-4 text-body">
          <p className="text-muted-foreground">
            平台走标准 OpenAI 兼容接口，任何支持「自定义 Base URL」的工具只需填两项：<b>接口地址</b>
            <code className="mx-1 rounded bg-muted px-1 text-label">https://www.aizhs.top/v1</code>
            <b>和</b>
            <b>完整接入凭证</b>（
            <code className="rounded bg-muted px-1 text-label">ihui_xxx.sk_yyy</code>，创建 Key
            时一次性展示）。
          </p>

          <ClientConfigGenerator />

          <div className="space-y-2">
            <div className="text-label font-medium">Cursor（编辑器）</div>
            <ol className="list-decimal space-y-1 pl-5 text-label text-muted-foreground">
              <li>打开 设置（Settings）→ Models → OpenAI API Key，粘贴完整接入凭证</li>
              <li>
                展开 OpenAI 配置，勾选 Override OpenAI Base URL，填入{' '}
                <code className="rounded bg-muted px-1">https://www.aizhs.top/v1</code>
              </li>
              <li>
                在模型列表点「+ Add model」，输入{' '}
                <code className="rounded bg-muted px-1">deepseek-v4.1-flash-1017</code>（或{' '}
                <code className="rounded bg-muted px-1">/v1/models</code> 里的任意模型名）
              </li>
              <li>回聊天框选该模型，发一句话验证</li>
            </ol>
          </div>

          <div className="space-y-2">
            <div className="text-label font-medium">Cline / Roo Code（VS Code 插件）</div>
            <ol className="list-decimal space-y-1 pl-5 text-label text-muted-foreground">
              <li>插件设置里 API Provider 选「OpenAI Compatible」</li>
              <li>
                Base URL 填 <code className="rounded bg-muted px-1">https://www.aizhs.top/v1</code>
                ，API Key 填完整接入凭证
              </li>
              <li>
                Model ID 填 <code className="rounded bg-muted px-1">deepseek-v4.1-flash-1017</code>
                ，保存后直接对话
              </li>
            </ol>
          </div>

          <p className="rounded bg-muted/60 p-3 text-label">
            其他工具同理：只要支持自定义 OpenAI Base URL，就把地址换成
            <code className="mx-1 rounded bg-muted px-1">https://www.aizhs.top/v1</code>
            即可。连不上时先回 Key
            列表点「测试连接」自检，四项（状态/有效期/余额/权限）全绿再排客户端配置。
          </p>
        </div>
      </section>

      {/* 8.3 模型列表 */}
      <section id="models" className="mt-10 space-y-3">
        <h2 className="text-heading font-bold">8.3 获取平台可用模型列表</h2>
        <div className="font-[weight:inherit] rounded-lg border border-stroke-default bg-card p-3 space-y-3 text-body">
          <p className="text-muted-foreground">
            平台所有对外的模型都通过标准接口下发，任何 OpenAI
            兼容客户端都能自动读取。把下面命令里的凭证替换成你自己的：
          </p>
          <pre className="overflow-x-auto rounded-md bg-muted p-3 text-label">
            <code>{`curl https://www.aizhs.top/v1/models \\
  -H "Authorization: Bearer <你的完整接入凭证>"`}</code>
          </pre>
          <p className="text-muted-foreground">
            返回结果里的 <code className="rounded bg-muted px-1 text-label">id</code>{' '}
            就是模型名，可直接填到客户端里。 Codex 切换模型：
            <code className="rounded bg-muted px-1 text-label">codex --model &lt;模型名&gt;</code>，
            或修改 <code className="rounded bg-muted px-1 text-label">~/.codex/config.toml</code> 的{' '}
            <code className="rounded bg-muted px-1 text-label">model</code>。
          </p>
        </div>
      </section>

      {/* 8.4 调用示例 */}
      <section id="example" className="mt-10 space-y-3">
        <h2 className="text-heading font-bold">8.4 直接调用示例</h2>
        <div className="font-[weight:inherit] rounded-lg border border-stroke-default bg-card p-3 space-y-3 text-body">
          <pre className="overflow-x-auto rounded-md bg-muted p-3 text-label">
            <code>{`curl https://www.aizhs.top/v1/chat/completions \\
  -H "Authorization: Bearer <你的完整接入凭证>" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"<模型名>","messages":[{"role":"user","content":"你好"}]}'`}</code>
          </pre>
          <p className="text-muted-foreground">
            也支持 <code className="rounded bg-muted px-1 text-label">/v1/responses</code>（Codex
            等新一代客户端使用）。 凭证只放在请求头里，不要写进代码仓库或发给他人。
          </p>
        </div>
      </section>

      {/* 8.5 常见问题 */}
      <section id="faq" className="mt-10 space-y-3">
        <h2 className="text-heading font-bold">8.5 常见问题</h2>
        <div className="font-[weight:inherit] rounded-lg border border-stroke-default bg-card p-3 space-y-3 text-body">
          <div className="space-y-1">
            <p className="font-medium">提示「余额不足」</p>
            <p className="text-muted-foreground">
              新 Key 默认余额为 0。回到 Key
              列表点「充值」，从钱包划入额度即可；余额和用量在卡片上一目了然。
            </p>
          </div>
          <div className="space-y-1">
            <p className="font-medium">提示「登录过期」或 401</p>
            <p className="text-muted-foreground">
              多半是凭证不完整：请回 Key 列表点「接入」重新生成并复制<strong>整段</strong>
              凭证（中间是一个英文句点，前后没有空格）。
            </p>
          </div>
          <div className="space-y-1">
            <p className="font-medium">提示 403 / 无权限</p>
            <p className="text-muted-foreground">
              该 Key 缺少对应能力。重新创建时勾选「对话」「模型列表」即可；Codex 接入只需默认权限。
            </p>
          </div>
          <p className="font-[weight:inherit] rounded bg-muted/60 p-3 text-label">
            <ShieldCheck className="mr-1 inline h-3.5 w-3.5 align-text-bottom" aria-hidden />
            安全提示：凭证等同密码。不要截图发群、不要提交到代码仓库；怀疑泄露时在列表点「接入」重新生成，旧凭证立即失效。
          </p>
        </div>
      </section>

      <ManualNav prev={chapters['07']} />
    </main>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
