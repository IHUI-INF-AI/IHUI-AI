// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata } from 'next'
import Link from 'next/link'
import { Lightbulb, MapPin } from 'lucide-react'
import { ManualFigure } from '@/components/docs/manual-figure'
import { ManualNav, chapters } from '../_manual-nav'

const SITE_URL = 'https://www.aizhs.top'

export const metadata: Metadata = {
  title: '第 1 章 开始使用 — 智汇 AI 使用说明手册',
  description:
    '智汇 AI 使用说明手册第 1 章:注册账号、登录、找回密码、界面导览、首次 AI 对话,3 分钟快速上手。',
  alternates: {
    canonical: '/docs/manual/getting-started',
    languages: {
      'x-default': '/docs/manual/getting-started',
    },
  },
  openGraph: {
    title: '第 1 章 开始使用 — 智汇 AI',
    description: '注册、登录、界面导览、首次对话,3 分钟上手。',
    url: `${SITE_URL}/docs/manual/getting-started`,
    type: 'article',
    images: [
      { url: '/images/logo.png?v=20261021', width: 1200, height: 630, alt: '智汇 AI 开始使用' },
    ],
  },
}

export default function ManualGettingStartedPage() {
  return (
    <main className="px-4 mx-auto w-full max-w-3xl py-4">
      {/* Hero */}
      <header className="space-y-3">
        <div className="font-[weight:inherit] text-label font-mono text-muted-foreground">
          第 01 章 · 使用说明手册
        </div>
        <h1 className="text-display min-[768px]:text-3xl font-bold tracking-tight">开始使用</h1>
        <p className="font-[weight:inherit] text-body text-muted-foreground min-[768px]:text-base">
          3 分钟完成注册、登录、首次 AI 对话。本章面向首次使用智汇 AI 的终端用户,无需任何技术背景。
        </p>
      </header>

      {/* 注册账号 */}
      <section id="register" className="mt-10 space-y-3">
        <h2 className="text-heading font-bold">1.1 注册账号</h2>
        <div className="font-[weight:inherit] rounded-lg bg-card p-3 space-y-3 text-body">
          <ol className="ml-4 list-decimal space-y-2 text-muted-foreground">
            <li>
              打开浏览器,访问{' '}
              <Link href="/sso/register" className="text-primary underline">
                https://www.aizhs.top/sso/register
              </Link>
            </li>
            <li>
              选择注册方式:
              <ul className="ml-4 list-disc space-y-1 mt-1">
                <li>
                  <strong>邮箱注册</strong>:填写邮箱 → 设置密码 → 收件箱点击激活链接
                </li>
                <li>
                  <strong>GitHub 登录</strong>:点击 GitHub 按钮 → 授权 → 自动完成注册
                </li>
                <li>
                  <strong>Google 登录</strong>:点击 Google 按钮 → 授权 → 自动完成注册
                </li>
                <li>
                  <strong>微信扫码</strong>:微信扫一扫二维码 → 关注公众号 → 完成注册
                </li>
              </ul>
            </li>
            <li>
              注册成功后,每天自动赠送 <strong>100 智汇值（价值 1 元）</strong>
              (当天有效,跨日清零);需要更多可在真钱账户充值后按 1 元 = 100 智汇值手动兑换
            </li>
          </ol>
          <p className="font-[weight:inherit] rounded bg-muted-soft p-3 text-label">
            <Lightbulb className="mr-1 inline h-3.5 w-3.5 align-text-bottom" aria-hidden />
            <strong>提示</strong>:无需信用卡,无隐藏消费;平台不提供免费模型,所有 AI
            调用都按智汇值计费,智汇值用完可在真钱账户充值后按 1 元 = 100 智汇值手动兑换。
          </p>
        </div>
        <ManualFigure
          src="/images/docs/manual/getting-started-register.png"
          alt="智汇 AI 线上注册界面:手机号、验证码、密码、确认密码四个输入项,下方为服务条款与隐私政策勾选项和「注册并授权」按钮"
          caption="实拍 aizhs.top 注册界面(2026-11-06 本机在线站点无头浏览器截取):当前线上注册走「手机号 + 短信验证码 + 密码」,提交后自动回跳目标应用、登录态在各子项目间共享;GitHub / Google / 微信等第三方注册入口在登录界面同屏可选(见 1.2)。"
        />
      </section>

      {/* 登录 */}
      <section id="login" className="mt-10 space-y-3">
        <h2 className="text-heading font-bold">1.2 登录</h2>
        <div className="font-[weight:inherit] rounded-lg bg-card p-3 space-y-3 text-body">
          <ol className="ml-4 list-decimal space-y-2 text-muted-foreground">
            <li>
              访问{' '}
              <Link href="/sso/login" className="text-primary underline">
                https://www.aizhs.top/login
              </Link>
            </li>
            <li>输入邮箱 + 密码,或选择 GitHub / Google / 微信 登录</li>
            <li>勾选"记住我"可免重复登录(7 天有效)</li>
            <li>点击"登录"按钮,跳转到主页</li>
          </ol>
          <p className="font-[weight:inherit] rounded bg-muted-soft p-3 text-label">
            <Lightbulb className="mr-1 inline h-3.5 w-3.5 align-text-bottom" aria-hidden />
            <strong>忘记密码</strong>:登录页点"忘记密码" → 输入邮箱 → 收件箱点重置链接 →
            设置新密码。
          </p>
        </div>
        <ManualFigure
          src="/images/docs/manual/getting-started-login.png"
          alt="智汇 AI 线上登录界面:顶部「邮箱 / 账号 / 扫码」三个页签,其下为 Passkey 免密登录、邮箱与验证码输入框、登录按钮,再往下是 Google 及 GitHub、Apple、企业 SSO、微信、飞书、钉钉、企业微信、支付宝八个第三方入口"
          caption="实拍 aizhs.top 登录界面:邮箱页签当前为「邮箱 + 验证码」免密形态,账号页签走用户名 + 密码,扫码页签走移动端授权;第三方入口与手册 1.1 所列一致。"
        />
      </section>

      {/* 界面导览 */}
      <section id="ui-tour" className="mt-10 space-y-3">
        <h2 className="text-heading font-bold">1.3 界面导览</h2>
        <div className="font-[weight:inherit] rounded-lg bg-card p-3 space-y-4 text-body text-muted-foreground">
          <div>
            <p className="font-medium text-foreground">
              <MapPin className="mr-1 inline h-4 w-4 align-text-bottom" aria-hidden />
              左侧栏(导航)
            </p>
            <ul className="font-[weight:inherit] ml-4 mt-1 list-disc space-y-1 text-label">
              <li>
                <strong>新建对话</strong>:开始新的 AI 对话
              </li>
              <li>
                <strong>Agent 市场</strong>:浏览/选用现成 Agent 模板
              </li>
              <li>
                <strong>知识库</strong>:管理你的文档库
              </li>
              <li>
                <strong>历史对话</strong>:查看过往对话记录
              </li>
              <li>
                <strong>设置</strong>:账户、智汇值、API Key 等
              </li>
            </ul>
          </div>
          <div>
            <p className="font-medium text-foreground">
              <MapPin className="mr-1 inline h-4 w-4 align-text-bottom" aria-hidden />
              中间区(对话区)
            </p>
            <ul className="font-[weight:inherit] ml-4 mt-1 list-disc space-y-1 text-label">
              <li>顶部:当前 Agent 名称 + 模型选择器</li>
              <li>中部:对话气泡(你的消息在右,AI 回复在左)</li>
              <li>底部:输入框 + 发送按钮 + 附件按钮 + 工具按钮</li>
            </ul>
          </div>
          <div>
            <p className="font-medium text-foreground">
              <MapPin className="mr-1 inline h-4 w-4 align-text-bottom" aria-hidden />
              右上角(用户菜单)
            </p>
            <ul className="font-[weight:inherit] ml-4 mt-1 list-disc space-y-1 text-label">
              <li>头像点击 → 下拉菜单(个人资料/设置/退出)</li>
              <li>智汇值余额实时显示</li>
              <li>主题切换(亮色/暗色/跟随系统)</li>
            </ul>
          </div>
        </div>
        <ManualFigure
          src="/images/docs/manual/getting-started-workspace.png"
          alt="智汇 AI 工作区首屏:最左为一级导航栏(首页、热门、生态市场、AI 智能体、AI 教育、内容、交易、个人),其右为任务列表栏(新建任务、插件市场、自动化、产物中心),顶部为搜索、新建、视图、模型与页面切换工具条,右侧大面积为对话区"
          caption="实拍 aizhs.top 工作区首屏(/chat)。三块版式即本节所述「左侧栏 + 中间区 + 右上角」;未登录时中间区显示登录引导,登录后同一位置即为对话气泡与输入框。"
        />
      </section>

      {/* 首次对话 */}
      <section id="first-chat" className="mt-10 space-y-3">
        <h2 className="text-heading font-bold">1.4 第一次 AI 对话</h2>
        <div className="font-[weight:inherit] rounded-lg bg-card p-3 space-y-3 text-body">
          <ol className="ml-4 list-decimal space-y-2 text-muted-foreground">
            <li>
              点击左侧栏"新建对话"按钮(或快捷键{' '}
              <kbd className="font-[weight:inherit] rounded border border-line-container bg-muted px-1.5 py-0.5 text-label">
                Ctrl + K
              </kbd>
              )
            </li>
            <li>
              在底部输入框输入问题,例如:
              <code className="font-[weight:inherit] rounded bg-muted px-1 text-label">
                帮我写一封请假邮件,理由是家里有事
              </code>
            </li>
            <li>
              按{' '}
              <kbd className="font-[weight:inherit] rounded border border-line-container bg-muted px-1.5 py-0.5 text-label">
                Enter
              </kbd>{' '}
              发送(
              <kbd className="font-[weight:inherit] rounded border bg-muted px-1.5 py-0.5 text-label">
                Shift + Enter
              </kbd>{' '}
              换行)
            </li>
            <li>AI 流式输出回复,完成后可继续追问或换话题</li>
            <li>对话自动保存到"历史对话",可随时查看</li>
          </ol>
          <p className="font-[weight:inherit] rounded bg-muted-soft p-3 text-label">
            <Lightbulb className="mr-1 inline h-3.5 w-3.5 align-text-bottom" aria-hidden />
            <strong>切换模型</strong>:顶部模型选择器,默认 GPT-4o,可切 Claude / 通义 / DeepSeek 等。
            贵模型消耗智汇值多,便宜模型(DeepSeek)几乎免费。
          </p>
        </div>
      </section>

      {/* 底部导航 */}
      <ManualNav
        next={chapters['02']}
        topic={{ href: '/docs/quickstart', labelKey: 'navQuickstart' }}
      />
    </main>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
