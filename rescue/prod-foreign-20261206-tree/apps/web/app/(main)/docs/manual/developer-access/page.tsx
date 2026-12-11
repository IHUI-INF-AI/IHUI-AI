// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata } from 'next'
import { Lightbulb, ShieldCheck, Terminal } from 'lucide-react'
import { ManualNav, chapters } from '../_manual-nav'
import { ClientConfigGenerator } from './client-config-generator'

const SITE_URL = 'https://aizhs.top'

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
    images: [{ url: '/images/logo.png?v=20261021', width: 1200, height: 630, alt: '智汇 AI 开发者接入' }],
  },
}

const PS1_CMD =
  'powershell -ExecutionPolicy Bypass -Command "irm https://www.aizhs.top/downloads/ihui-codex-setup.ps1 -OutFile $env:TEMP\\ihui-codex-setup.ps1; & $env:TEMP\\ihui-codex-setup.ps1"'
const SH_CMD = 'bash <(curl -fsSL https://www.aizhs.top/downloads/ihui-codex-setup.sh)'

export default function ManualDeveloperAccessPage() {
  return (
    <main className="px-4 mx-auto w-full max-w-3xl py-4">
      <header className="space-y-3">
        <div className="font-[weight:inherit] text-label font-mono text-muted-foreground">
          第 08 章 · 使用说明手册
        </div>
        <h1 className="text-display min-[768px]:text-3xl font-bold tracking-tight">开发者接入</h1>
        <p className="font-[weight:inherit] text-body text-muted-foreground min-[768px]:text-base">
          把平台的模型接到你自己的工具里：创建 API Key、获取可用模型、一键接入 Codex 命令行。全程不需要写代码。
        </p>
      </header>

      {/* 8.1 创建 API Key */}
      <section id="create-key" className="mt-10 space-y-3">
        <h2 className="text-heading font-bold">8.1 创建 API Key</h2>
        <div className="font-[weight:inherit] rounded-lg border bg-card p-3 space-y-3 text-body">
          <ol className="ml-4 list-decimal space-y-2 text-muted-foreground">
            <li>
              在浏览器打开{' '}
              <a href="https://www.aizhs.top/developer/relay/keys" className="text-primary underline">
                https://www.aizhs.top/developer/relay/keys
              </a>
              （登录后：左侧栏「开发者中心 → API Key 管理」）
            </li>
            <li>点右上角「新建 Key」，填写名称（例如：我的电脑），点「创建」</li>
            <li>
              弹窗会显示<strong>完整接入凭证</strong>（形如 <code className="rounded bg-muted px-1 text-label">ihui_xxx.sk_yyy</code>
              ）。<strong>这个凭证只显示一次</strong>，请立即点复制保存
            </li>
            <li>弹窗里点「测试连接」，会验证凭证是否可用；再点「一键接入」复制安装命令</li>
          </ol>
          <p className="font-[weight:inherit] rounded bg-muted/60 p-3 text-label">
            <Lightbulb className="mr-1 inline h-3.5 w-3.5 align-text-bottom" aria-hidden />
            <strong>凭证丢了怎么办</strong>：在 Key 列表点「接入」（或「重置」），会生成一份新凭证并把旧的作废，重新复制即可。
          </p>
        </div>
      </section>

      {/* 8.2 一键接入 Codex */}
      <section id="one-click" className="mt-10 space-y-3">
        <h2 className="text-heading font-bold">8.2 一键接入 Codex（推荐，全程自动）</h2>
        <div className="font-[weight:inherit] rounded-lg border bg-card p-3 space-y-3 text-body">
          <p className="text-muted-foreground">
            复制下面这行命令，粘贴到 PowerShell 窗口回车，然后按提示粘贴刚才保存的「完整接入凭证」。脚本会自动完成：
            安装 Node.js（缺则自动装）→ 安装 Codex → 写入配置 → 保存凭证 → 真实调用验证。
          </p>
          <div className="space-y-2">
            <div className="text-label font-medium">方式 A · 一行命令（Windows PowerShell）</div>
            <pre className="overflow-x-auto rounded-md bg-muted p-3 text-label">
              <code>{PS1_CMD}</code>
            </pre>
            <div className="text-label font-medium">方式 B · 完全不懂命令？下载双击安装包（Windows，最省事）</div>
            <p className="text-label text-muted-foreground">
              <strong>首选</strong>：在「创建成功」弹窗里点
              <strong>「下载一键安装包（已含密钥，双击即装）」</strong>
              —— 密钥已经写进安装包，下载后直接双击，全程不用复制粘贴任何东西。
              也可以下载通用安装包（运行后按提示粘贴凭证）：
              <a
                href="/downloads/ihui-codex-setup.cmd"
                className="ml-1 font-medium text-primary underline underline-offset-2"
                download
              >
                下载 ihui-codex-setup.cmd
              </a>
              （若系统提示「Windows 已保护你的电脑」，点「更多信息 → 仍要运行」即可）
            </p>
            <p className="text-label text-muted-foreground">
              📺 想先看「三步图文 + 60 秒视频」演示？
              <a
                href="/downloads/connect.html"
                target="_blank"
                rel="noreferrer"
                className="ml-1 font-medium text-primary underline underline-offset-2"
              >
                三步接入演示页
              </a>
            </p>
            <p className="text-label text-muted-foreground">
              🍎 Mac 用户：创建弹窗里点「下载 Mac 一键包（.command）」，下载后
              <b>右键 → 打开</b>即可自动安装（首次可能需在「系统设置 → 隐私与安全性」点「仍要打开」）。
            </p>
            <div className="text-label font-medium">macOS / Linux（终端）</div>
            <pre className="overflow-x-auto rounded-md bg-muted p-3 text-label">
              <code>{SH_CMD}</code>
            </pre>
          </div>
          <p className="font-[weight:inherit] rounded bg-muted/60 p-3 text-label">
            <Terminal className="mr-1 inline h-3.5 w-3.5 align-text-bottom" aria-hidden />
            看到「✔ 接入成功！你的 Codex 已经连上智汇AI 模型」就完成了。以后打开终端输入 <code className="rounded bg-muted px-1">codex</code> 即可使用。
          </p>
        </div>
      </section>

      {/* 8.2b 其他客户端(2026-12-06 新增):Cursor / Cline / 任何 OpenAI 兼容工具 */}
      <section id="other-clients" className="mt-10 space-y-3">
        <h2 className="text-heading font-bold">8.2+ 其他客户端（Cursor / Cline / 任何 OpenAI 兼容工具）</h2>
        <div className="font-[weight:inherit] rounded-lg border bg-card p-3 space-y-4 text-body">
          <p className="text-muted-foreground">
            平台走标准 OpenAI 兼容接口，任何支持「自定义 Base URL」的工具只需填两项：<b>接口地址</b>
            <code className="mx-1 rounded bg-muted px-1 text-label">https://www.aizhs.top/v1</code>
            <b>和</b>
            <b>完整接入凭证</b>（<code className="rounded bg-muted px-1 text-label">ihui_xxx.sk_yyy</code>，创建 Key 时一次性展示）。
          </p>

          <ClientConfigGenerator />

          <div className="space-y-2">
            <div className="text-label font-medium">Cursor（编辑器）</div>
            <ol className="list-decimal space-y-1 pl-5 text-label text-muted-foreground">
              <li>打开 设置（Settings）→ Models → OpenAI API Key，粘贴完整接入凭证</li>
              <li>展开 OpenAI 配置，勾选 Override OpenAI Base URL，填入 <code className="rounded bg-muted px-1">https://www.aizhs.top/v1</code></li>
              <li>在模型列表点「+ Add model」，输入 <code className="rounded bg-muted px-1">deepseek-v4.1-flash-1017</code>（或 <code className="rounded bg-muted px-1">/v1/models</code> 里的任意模型名）</li>
              <li>回聊天框选该模型，发一句话验证</li>
            </ol>
          </div>

          <div className="space-y-2">
            <div className="text-label font-medium">Cline / Roo Code（VS Code 插件）</div>
            <ol className="list-decimal space-y-1 pl-5 text-label text-muted-foreground">
              <li>插件设置里 API Provider 选「OpenAI Compatible」</li>
              <li>Base URL 填 <code className="rounded bg-muted px-1">https://www.aizhs.top/v1</code>，API Key 填完整接入凭证</li>
              <li>Model ID 填 <code className="rounded bg-muted px-1">deepseek-v4.1-flash-1017</code>，保存后直接对话</li>
            </ol>
          </div>

          <p className="rounded bg-muted/60 p-3 text-label">
            其他工具同理：只要支持自定义 OpenAI Base URL，就把地址换成
            <code className="mx-1 rounded bg-muted px-1">https://www.aizhs.top/v1</code>
            即可。连不上时先回 Key 列表点「测试连接」自检，四项（状态/有效期/余额/权限）全绿再排客户端配置。
          </p>
        </div>
      </section>

      {/* 8.3 模型列表 */}
      <section id="models" className="mt-10 space-y-3">
        <h2 className="text-heading font-bold">8.3 获取平台可用模型列表</h2>
        <div className="font-[weight:inherit] rounded-lg border bg-card p-3 space-y-3 text-body">
          <p className="text-muted-foreground">
            平台所有对外的模型都通过标准接口下发，任何 OpenAI 兼容客户端都能自动读取。把下面命令里的凭证替换成你自己的：
          </p>
          <pre className="overflow-x-auto rounded-md bg-muted p-3 text-label">
            <code>{`curl https://www.aizhs.top/v1/models \\
  -H "Authorization: Bearer <你的完整接入凭证>"`}</code>
          </pre>
          <p className="text-muted-foreground">
            返回结果里的 <code className="rounded bg-muted px-1 text-label">id</code> 就是模型名，可直接填到客户端里。
            Codex 切换模型：<code className="rounded bg-muted px-1 text-label">codex --model &lt;模型名&gt;</code>，
            或修改 <code className="rounded bg-muted px-1 text-label">~/.codex/config.toml</code> 的 <code className="rounded bg-muted px-1 text-label">model</code>。
          </p>
        </div>
      </section>

      {/* 8.4 调用示例 */}
      <section id="example" className="mt-10 space-y-3">
        <h2 className="text-heading font-bold">8.4 直接调用示例</h2>
        <div className="font-[weight:inherit] rounded-lg border bg-card p-3 space-y-3 text-body">
          <pre className="overflow-x-auto rounded-md bg-muted p-3 text-label">
            <code>{`curl https://www.aizhs.top/v1/chat/completions \\
  -H "Authorization: Bearer <你的完整接入凭证>" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"<模型名>","messages":[{"role":"user","content":"你好"}]}'`}</code>
          </pre>
          <p className="text-muted-foreground">
            也支持 <code className="rounded bg-muted px-1 text-label">/v1/responses</code>（Codex 等新一代客户端使用）。
            凭证只放在请求头里，不要写进代码仓库或发给他人。
          </p>
        </div>
      </section>

      {/* 8.5 常见问题 */}
      <section id="faq" className="mt-10 space-y-3">
        <h2 className="text-heading font-bold">8.5 常见问题</h2>
        <div className="font-[weight:inherit] rounded-lg border bg-card p-3 space-y-3 text-body">
          <div className="space-y-1">
            <p className="font-medium">提示「余额不足」</p>
            <p className="text-muted-foreground">
              新 Key 默认余额为 0。回到 Key 列表点「充值」，从钱包划入额度即可；余额和用量在卡片上一目了然。
            </p>
          </div>
          <div className="space-y-1">
            <p className="font-medium">提示「登录过期」或 401</p>
            <p className="text-muted-foreground">
              多半是凭证不完整：请回 Key 列表点「接入」重新生成并复制<strong>整段</strong>凭证（中间是一个英文句点，前后没有空格）。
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
