// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { Clock, Copy } from 'lucide-react'
import { ChevronDown, ExternalLink } from '@/components/icons/lucide-safe'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import {
  CHINESE_MODELS,
  DATABASES,
  IMG_LAZY,
  INTERNATIONAL_MODELS,
  PAYMENTS,
  PROMOTIONS,
  QRS,
  SUPPORTED,
  TELEGRAM_COMMUNITY_URL,
  type Icon,
  type Qr,
} from './footer-data'
import { AgreementDialog } from './AgreementDialog'
import { ContactDialog } from './ContactDialog'
import { Tooltip } from '@/components/feedback'
import { TOOLTIP_HOVER_MOTION_CLASS, TOOLTIP_SURFACE_CHROME_CLASS } from '@ihui/ui-react/tooltip'
import { copyTextToClipboard } from '@/lib/clipboard'
import { toMediaImageUrl } from '@/lib/media-proxy'
import { QrImage, Button } from '@ihui/ui-react'
import {
  BUSINESS_LICENSE_PUBLIC,
  BusinessLicenseLink,
} from '@/components/legal/business-license-dialog'
import { TelecomLicenseLink } from '@/components/legal/telecom-license-dialog'
import { SoftwareCopyrightLink } from '@/components/legal/software-copyright-dialog'
import { TELECOM_LICENSE } from '@ihui/shared/constants/telecom-license'
import { SOFTWARE_COPYRIGHT } from '@ihui/shared/constants/software-copyright'
import { WEBSITE_FILING } from '@ihui/shared/constants/website-filing'

/**
 * SiteFooter — 公司信息 + 生态平台 + 推广平台 + 二维码 + 协议/联系弹窗
 *
 * 布局(v6 — 2026-07-20 第五次重构,用户二次反馈"排版还是很难看"):
 *   Row 1: 3 栏 grid
 *     - 公司信息(精简)
 *     - 生态合作(支持/模型/支付/数据库 合并 1 个 section,所有 icons 紧凑排列)
 *     - 官方推广(PROMOTIONS icons + 3 个 QR 紧凑排列)
 *   Row 2(border-top 分隔):
 *     - 左:3 个 Dialog 按钮(用户协议/隐私政策/联系我们)
 *     - 右:ICP + 版权
 *
 * 历史变更:
 * - v6(2026-07-20):py-1 min-[768px]:py-1.5(从 py-1.5 min-[768px]:py-2 再省 2px),
 *   gap-1(从 gap-1.5 再省 2px),grid grid-cols-1 gap-2(从 gap-3 再省 4px),
 *   icons h-6 w-6(从 h-7 w-7 减 4px),QR h-14 w-14(从 h-16 w-16 减 8px),
 *   section title text-size-badge(从 text-xs 再省 2px),row 2 pt-0.5(从 pt-1 再省 2px),
 *   关键:**删除 与 sidebar 重复的 3 个 Link(关于/帮助/反馈)**,
 *   底部行只保留 3 个 Dialog button + ICP+版权,信息更纯粹。
 * - v5(2026-07-20):合并 4 个子标题为 1"生态合作"、缩小 icon/QR、链接内联到底部行。
 * - v4(2026-07-20):py-2 min-[768px]:py-3,gap-2,grid grid-cols-1 gap-4,加 Dialog 弹窗触发行。
 * - v3:Dialog 弹窗替换页面跳转(用户要求"弹窗窗口 而不是完整页面")。
 */

// 生态合作的分组(「支持平台」单独横排展示 28 个 AI 程序平台,其余 4 类分组在下方排布)
const ECOSYSTEM_GROUPS: readonly { titleKey: string; items: readonly Icon[] }[] = [
  { titleKey: 'internationalModels', items: INTERNATIONAL_MODELS },
  { titleKey: 'chineseModels', items: CHINESE_MODELS },
  { titleKey: 'paymentPlatforms', items: PAYMENTS },
  { titleKey: 'cloudDatabases', items: DATABASES },
]

// 二次分组(国际/国产大模型、支付平台、云数据库)默认折叠的图标数;支持平台与官方推广始终展示
const FOLDED_ECOSYSTEM_ICON_COUNT = ECOSYSTEM_GROUPS.reduce((sum, g) => sum + g.items.length, 0)

// 排版原子 — v10 拉高放宽
// - footer padding py-2 min-[768px]:py-3(从 v9 py-0.5 min-[768px]:py-1 拉回,footer 整体从 95px → ~140px)
// - section title: text-size-caption(从 v9 text-size-badge 放大 1px,可读性更佳)
// - icon box: h-7 w-7(从 h-5 w-5 放大 8px,触摸目标 + 视觉都更稳)
// - QR box: h-16 w-16(从 h-12 w-12 放大 16px,3 个 QR 完全可见 + 可扫)
// - ICP 图标: h-5 w-5(从 h-4 w-4 放大 4px,正常可见不糊)
// 2026-07-30 v10:用户反馈"footer 三个二维码被截断 + 备案图标未显示 + Tooltip 文字空白",
//   上一版 v9 紧凑化(95px)把 footer 压扁,3 个 QR + ICP 图标都肉眼难辨。
//   本轮反向:拉高 padding + 放大 icon/QR/ICP,footer 高度从 95px → 140px,
//   Page 7 同步减小 minHeight = calc(100vh - 1rem - 12rem) 让 footer 整体可见不被切。
const SECTION_TITLE = 'text-size-caption font-semibold uppercase tracking-wider text-foreground/60'
const ICON_BOX =
  'flex h-7 w-7 items-center justify-center rounded bg-card transition-colors hover:bg-muted'
const ICON_IMG = 'h-4 w-4 object-contain'
const FOOTER_BTN = 'text-muted-foreground transition-colors hover:text-primary cursor-pointer'

// mono 图标(白前景+透明背景):亮色 invert 白→黑可见,暗色 invert-0 还原白
// darkInvert 图标(深色前景):亮色不动可见,暗色 invert 反相变白
// 其它(带颜色前景):不加任何 filter,保持原色
const MONO_FILTER = 'invert dark:invert-0'
const DARK_INVERT_FILTER = 'dark:invert'
// 展开区图标在用户点击后才挂载，直接立即加载，避免内嵌浏览器里懒加载不触发
const IMG_EAGER = { loading: 'eager' as const, decoding: 'async' as const }

function PlatformIcon({
  name,
  src,
  href,
  mono,
  darkInvert,
  eager,
}: {
  name: string
  src: string
  href?: string
  mono?: boolean
  darkInvert?: boolean
  eager?: boolean
}) {
  const filter = mono ? ` ${MONO_FILTER}` : darkInvert ? ` ${DARK_INVERT_FILTER}` : ''
  const img = (
    <Image
      src={toMediaImageUrl(src)}
      alt={name}
      width={14}
      height={14}
      className={`${ICON_IMG}${filter}`}
      {...(eager ? IMG_EAGER : IMG_LAZY)}
    />
  )
  const className = ICON_BOX
  // 性能(2026-12-21 R63): 页脚 85+ 个平台图标原先逐个套 Radix Tooltip Root(每个都带
  // useId/useState/useEffect/Trigger 克隆),首屏水合与悬停开销都很重。改走根布局已挂载的
  // 全局 AutoTooltipLayer(data-tooltip 事件委托),提示样式/延迟/位置完全同源,气泡文案不变。
  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
        data-tooltip={name}
      >
        {img}
      </a>
    )
  }
  return (
    <div className={className} data-tooltip={name}>
      {img}
    </div>
  )
}

function QrItem({ qr, t }: { qr: Qr; t: ReturnType<typeof useTranslations<'footer'>> }) {
  // 2026-07-20:action='copy' → 点击复制 copyValue(如微信号)到剪贴板 + sonner toast 引导
  // 历史:曾用 weixin:// 协议,PC 微信 4.x 已关闭协议跳转,改用复制最稳
  const handleCopy = React.useCallback(async () => {
    if (qr.action !== 'copy' || !qr.copyValue) return
    const val = qr.copyValue
    const ok = await copyTextToClipboard(val)
    if (ok) {
      toast.success(t('copiedWechat', { value: val }), {
        description: t('copiedWechatDesc'),
        duration: 4000,
      })
    } else {
      toast.error(t('copyWechatFailed'))
    }
  }, [qr.action, qr.copyValue, t])

  // action='copy' 用 <button>(无障碍 + 键盘 Enter 触发);普通二维码用 <div>
  // 2026-08-12 改:去掉 trigger 上的 <Tooltip> 包装(用户反馈"hover 时 Tooltip 提示窗
  // 跟放大的二维码窗重合,导致二维码底部看不全扫不上")
  // - 根因:Tooltip 弹"点击复制微信号"等文字,放大二维码窗也 absolute 定位在 trigger 上方,
  //   两者重叠,放大窗部分被 Tooltip 盖住
  // - 修复:用 aria-label 替代 Tooltip 文字(无障碍等价),放大二维码窗仍保留(扫码更友好)
  // - 微信号 QR 的"点击复制"行为提示放在 aria-label 中(屏幕阅读器可读,鼠标 hover 不再弹)
  const trigger =
    qr.action === 'copy' ? (
      <Button size="auto"
        variant="bare"
        type="button"
        data-unified-tooltip="true"
        onClick={handleCopy}
        className="px-0 py-0 gap-0 justify-start cursor-pointer transition-opacity hover:opacity-80"
        aria-label={t('copyWechatAria', { value: qr.copyValue ?? '' })}
      >
        <QrImage src={toMediaImageUrl(qr.src)} alt={t(qr.altKey)} size="xs" loading="lazy" />
      </Button>
    ) : (
      <div className="cursor-pointer transition-opacity hover:opacity-80" aria-label={t(qr.altKey)}>
        <QrImage src={toMediaImageUrl(qr.src)} alt={t(qr.altKey)} size="xs" loading="lazy" />
      </div>
    )

  return (
    <div className="group/qr relative flex flex-col items-center gap-0.5">
      {trigger}
      {/*
        2026-07-20 加:hover 放大弹窗(240px 二维码大图),扫码更友好。
        - v6 缩略图 48px(从 56px 减 8px,配合 QR_BOX 56px),扫码距离屏幕较远时难识别,
          hover 弹 240px 大图(5× 放大)补救
        - 位置:absolute bottom-full 弹在 trigger 上方,left-1/2 -translate-x-1/2 水平居中
        - 默认 scale-95 + opacity-0,group-hover/qr 时 scale-100 + opacity-100,
          transition-all duration-200 滑入
        - pointer-events-none 避免弹窗遮挡 trigger 自身 hover
        - bg-popover + shadow-lg 与项目 Popover 视觉一致;二维码外框无描边;无圆角违规
      */}
      {/* tooltip-exempt: 页脚二维码放大预览(图片卡,非文字提示气泡);描边/圆角/投影仍与全站 Tooltip 表面同档 */}
      <div
        role="tooltip"
        className={`pointer-events-none absolute bottom-full left-1/2 z-popover mb-2 -translate-x-1/2 translate-y-1 scale-95 opacity-0 group-hover/qr:translate-y-0 group-hover/qr:scale-100 group-hover/qr:opacity-100 ${TOOLTIP_HOVER_MOTION_CLASS}`}
      >
        {/* 图片预览卡:表面与其他悬停气泡共用同一源(TOOLTIP_SURFACE_CHROME_CLASS),内边距按二维码留白取 p-3 */}
        <div className={`${TOOLTIP_SURFACE_CHROME_CLASS} p-3`}>
          <QrImage src={toMediaImageUrl(qr.src)} alt={t(qr.altKey)} size="3xl" loading="lazy" />
        </div>
      </div>
      <span className="text-size-badge leading-tight text-muted-foreground">{t(qr.altKey)}</span>
      {qr.subtitle && (
        <span className="whitespace-nowrap text-size-badge leading-tight text-muted-foreground/75">
          {qr.subtitle}
        </span>
      )}
    </div>
  )
}

/**
 * Dialog 触发按钮 hook(用户协议/隐私政策/联系我们共享逻辑)
 * 同一时刻只允许一个 dialog 打开(避免多个 Dialog 状态相互干扰)
 */
function useDialogSwitch() {
  const [openType, setOpenType] = React.useState<null | 'user' | 'privacy' | 'contact'>(null)
  return {
    isUserOpen: openType === 'user',
    isPrivacyOpen: openType === 'privacy',
    isContactOpen: openType === 'contact',
    open: (t: 'user' | 'privacy' | 'contact') => setOpenType(t),
    close: () => setOpenType(null),
    onUserOpenChange: (v: boolean) => setOpenType(v ? 'user' : null),
    onPrivacyOpenChange: (v: boolean) => setOpenType(v ? 'privacy' : null),
    onContactOpenChange: (v: boolean) => setOpenType(v ? 'contact' : null),
  }
}

export function SiteFooter({ className }: { className?: string }) {
  const t = useTranslations('footer')
  const tbl = useTranslations('businessLicense')
  const dlg = useDialogSwitch()
  const footerRef = React.useRef<HTMLElement>(null)
  // 2026-12-21: 保持原页脚布局，仅把生态合作的 4 个二级分组默认折叠，支持平台/官方推广/二维码始终展示。
  const [showIcons, setShowIcons] = React.useState(false)

  // 2026-12-21: 原生 loading="lazy" 在部分内嵌浏览器/后台标签中不会触发交叉观察,
  // 页脚 87 个图标会长期空白并把页脚撑高。保持 SSR 阶段 lazy(避免进入首屏 preload),
  // 水合完成后统一切为立即加载,确保各端都能稳定看到完整页脚。
  React.useEffect(() => {
    const footer = footerRef.current
    if (!footer) return
    const timer = window.setTimeout(() => {
      footer.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach((img) => {
        img.loading = 'eager'
      })
    }, 600)
    return () => window.clearTimeout(timer)
  }, [])

  // 2026-08-12 加:Row 1 第一栏底部"代码仓库"小节,平衡左右栏视觉对称
  // (用户反馈"左边底部有点空,跟右侧不太对称,可以再加点什么内容吗 比如仓库地址?一键跳转?")
  // - 复制按钮:点击复制完整仓库地址 + toast 提示
  // - 跳转按钮:外部链接(新窗口打开)
  // 2026-11-11 机主令:恢复 Gitee 入口(国内主通道)。复用 2026-11-03 起实际存活、
  // 且与 /releases/ 资产直链同 owner 的仓库 JLSLSSZWHYXGS_0/IHUI-AI;
  // 2026-10-23 删掉的旧条目写的是 IHUI-INF-AI(错误 owner,死链),两者不是同一个地址。
  // GitCode 镜像渠道已废弃,不再提供。
  // 仓库数据放在组件内常量(非 props,简单场景无需提升到 footer-data.ts)
  const REPOS: ReadonlyArray<{
    key: 'github' | 'gitee'
    url: string
    display: string
    openKey: 'openOnGithub' | 'openOnGitee'
    icon: 'github' | 'gitee'
  }> = [
    {
      key: 'github',
      url: 'https://github.com/IHUI-INF-AI/IHUI-AI',
      display: 'github.com/IHUI-INF-AI/IHUI-AI',
      openKey: 'openOnGithub',
      icon: 'github',
    },
    {
      key: 'gitee',
      url: 'https://gitee.com/JLSLSSZWHYXGS_0/IHUI-AI',
      display: 'gitee.com/JLSLSSZWHYXGS_0/IHUI-AI',
      openKey: 'openOnGitee',
      icon: 'gitee',
    },
  ]

  // 通用复制函数(支持任意 url + tooltip key)
  const handleCopyUrl = React.useCallback(
    async (url: string) => {
      if (await copyTextToClipboard(url)) {
        toast.success(t('repoCopied'), {
          description: url,
          duration: 3000,
        })
      } else {
        toast.error(t('copyFailed'))
      }
    },
    [t],
  )

  return (
    // v10 排版(2026-07-30 第七次重构,用户反馈"footer 三个二维码被截断 + 备案图标未显示"):
    // - py-2 min-[768px]:py-3(从 v9 py-0.5 min-[768px]:py-1 拉回,footer 高度 95→~140px,3 个 QR + ICP 图标完全可见)
    // - 内部 gap-1.5(从 v9 gap-0.5 放宽)
    // - icon box h-7 w-7 + QR box h-16 w-16(配合 ICON_BOX/QR_BOX 原子常量)
    // - 备案图标 h-5 w-5(从 h-4 w-4 放大 4px,清晰可见)
    // - 取消 max-w-7xl mx-auto,撑满 w-full,与 page-7 容器左右对齐
    // 2026-08-12 改(用户反馈"Row 2 div 整体下降贴合 footer 底部"):
    // 去掉 footer 底部 padding(py-2 → pt-2 pb-0 / min-[768px]:py-3 → min-[768px]:pt-3 min-[768px]:pb-0),
    // 让 Row 2 容器底边 = footer 容器底边,Row 2 整体下沉贴合 footer 底(之前 footer pb-3=12px
    // 让 Row 2 距 footer 底 12px 间隙,现在消除);顶部 pt-2/pt-3 保留,Row 1 仍有呼吸空。
    <footer
      ref={footerRef}
      className={`site-footer bg-card px-4 py-2 md:py-3 md:px-8${className ? ` ${className}` : ''}`}
    >
      <div className="flex w-full flex-col gap-0">
        {/* Row 1: 公司信息 + 生态合作 + 官方推广
            2026-12-21 按李总要求恢复改版前的左中右三栏格局(原生 CSS @container,见 globals.css
            的 .site-footer / .site-footer-main)。容器 ≥640px 即切「左公司信息 / 中生态合作 /
            右官方推广+二维码」三栏(兼容工作区右侧 ~722px 主区);中栏支持平台 7 列×4 行,
            生态 4 组默认折叠、点按钮再展开。窄容器(<640px)才依次纵向排开避免图标墙。 */}
        <div className="site-footer-main">
          {/* 栏 1: 公司信息(顶) + 4 个 Dialog 按钮(底)
              - flex flex-col justify-between 让按钮沉底,消除公司信息下方空白
              - 公司信息用 space-y-1,按钮用 flex flex-wrap gap-x-2 gap-y-1 */}
          <div className="site-footer-legal flex flex-col justify-between gap-1">
            <div className="space-y-1">
              <h3 className="text-label font-semibold">{t('companyName')}</h3>
              <p className="text-size-caption leading-snug text-muted-foreground">
                {t('addressLine1')}
                <br />
                {t('addressLine2')}
              </p>
              {/* 2026-12-13：营业执照公示（电子商务法第 15 条）；2026-12-20 按机主要求：
                  页脚只显示统一社会信用代码，不公示法定代表人真实住址，完整信息保留在营业执照弹层。 */}
              <p className="text-size-caption leading-snug text-muted-foreground">
                {tbl('creditCode')} {BUSINESS_LICENSE_PUBLIC.creditCode}
              </p>
              {/* 2026-12-20：按机主确认公开增值电信业务经营许可证（只亮证号，弹层看许可信息与带水印亮证图）。 */}
              <p className="text-size-caption leading-snug text-muted-foreground">
                {t('telecomLicense')} {TELECOM_LICENSE.number}
              </p>
              {/* 2026-12-21：按机主确认“分级亮证”公开软著登记证书（只亮登记号，弹层看证面信息与带水印亮证图）。 */}
              <p className="text-size-caption leading-snug text-muted-foreground">
                {t('softwareCopyright')} {SOFTWARE_COPYRIGHT.registrationNumber}
              </p>
              <p className="text-size-caption leading-snug text-muted-foreground">
                {t('companyContact')}
              </p>
              <p className="text-size-caption leading-snug text-muted-foreground">
                {t('companyEmail')}
              </p>
            </div>
            <div className="font-[weight:inherit] flex flex-wrap items-center gap-x-2 gap-y-1 text-label text-muted-foreground">
              <BusinessLicenseLink className={FOOTER_BTN} />
              <TelecomLicenseLink className={FOOTER_BTN} label={t('telecomLicense')} />
              <SoftwareCopyrightLink className={FOOTER_BTN} label={t('softwareCopyright')} />
              <Link
                href="/about"
                className={FOOTER_BTN}
                onClick={() => {
                  if (typeof window !== 'undefined') window.scrollTo(0, 0)
                }}
              >
                {t('aboutUs')}
              </Link>
              <Button
                variant="bare"
                size="auto"
                type="button"
                onClick={() => dlg.open('user')}
                className={FOOTER_BTN}
              >
                {t('userAgreement')}
              </Button>
              <Button
                variant="bare"
                size="auto"
                type="button"
                onClick={() => dlg.open('privacy')}
                className={FOOTER_BTN}
              >
                {t('privacyPolicy')}
              </Button>
              <Button
                variant="bare"
                size="auto"
                type="button"
                onClick={() => dlg.open('contact')}
                className={FOOTER_BTN}
              >
                {t('contactUs')}
              </Button>
            </div>
            {/* 2026-08-12 加:Row 1 栏 1 底部"代码仓库"小节(用户反馈"左边底部有点空,
                跟右侧不太对称,可以再加点什么内容吗 比如仓库地址?一键跳转?")
                - 2026-11-11 更新:2 个仓库(GitHub + Gitee 国内主通道);GitCode 镜像已废弃
                - 视觉:每个仓库一行 = 平台 icon + 仓库地址 + 复制按钮 + 跳转按钮
                - 交互:复制→toast 提示,跳转→新窗口打开
                - 样式:text-size-badge 比 link 区更小,作为辅助信息不抢视觉焦点
                - GitHub/Gitee logo 用 inline SVG(lucide-react 不提供品牌图标) */}
            <div className="space-y-0.5 text-size-badge text-muted-foreground/80">
              {REPOS.map((repo) => (
                <div key={repo.key} className="flex items-center gap-1">
                  {repo.icon === 'github' && (
                    <svg
                      className="h-3 w-3 flex-shrink-0"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.4 3-.405 1.02.005 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
                    </svg>
                  )}
                  {repo.icon === 'gitee' && (
                    <svg
                      className="h-3 w-3 flex-shrink-0"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d="M11.984 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.016 0zm6.09 5.333c.328 0 .593.266.592.593v1.482a.594.594 0 0 1-.593.592H9.777c-.982 0-1.778.796-1.778 1.778v5.63c0 .327.266.592.593.592h5.63c.982 0 1.778-.796 1.778-1.778v-.296a.593.593 0 0 0-.592-.593h-4.15a.592.592 0 0 1-.592-.592v-1.482a.593.593 0 0 1 .593-.592h6.815c.327 0 .593.265.593.592v3.408a4 4 0 0 1-4 4H5.926a.593.593 0 0 1-.593-.593V9.778a4.444 4.444 0 0 1 4.445-4.444h8.296Z" />
                    </svg>
                  )}
                  <code className="min-w-0 truncate font-mono">{repo.display}</code>
                  <Tooltip content={t('copyRepoUrl')}>
                    <Button
                      variant="bare"
                      size="icon-xs"
                      type="button"
                      onClick={() => handleCopyUrl(repo.url)}
                      className="flex-shrink-0 transition-colors hover:bg-muted hover:text-foreground [&_svg]:size-3"
                      aria-label={t('copyRepoUrl')}
                    >
                      <Copy className="h-2.5 w-2.5" />
                    </Button>
                  </Tooltip>
                  <Tooltip content={t(repo.openKey)}>
                    <Button
                      asChild
                      variant="bare"
                      size="icon-xs"
                      aria-label={t(repo.openKey)}
                      className="flex-shrink-0 transition-colors hover:bg-muted hover:text-foreground [&_svg]:size-3"
                    >
                      <a href={repo.url} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    </Button>
                  </Tooltip>
                </div>
              ))}
            </div>
            {/* 2026-08-12 加:Row 1 栏 1 底部"工作时间"信息(用户反馈"下面还是空,继续优化"),
                进一步平衡栏 1 跟栏 3(官方推广 + 3QR)的高度差
                - Clock icon + 文本,样式与仓库行保持一致(text-size-badge)
                - 让栏 1 高度更接近栏 3,缩小左右视觉不对称 */}
            <div className="flex items-center gap-1 text-size-badge text-muted-foreground/80">
              <Clock className="h-3 w-3 flex-shrink-0" aria-hidden="true" />
              <span>{t('workingHours')}</span>
            </div>
          </div>

          {/* 栏 2: 生态合作 — 支持平台始终展示；国际/国产大模型、支付、数据库 4 类分组默认折叠 */}
          <div className="site-footer-ecosystem space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className={SECTION_TITLE}>{t('ecosystem')}</h4>
              <Button
                variant="bare"
                type="button"
                aria-expanded={showIcons}
                aria-controls="site-footer-ecosystem-panel"
                onClick={() => setShowIcons((v) => !v)}
                className="inline-flex items-center gap-1 rounded-md bg-muted px-2.5 py-1 text-size-caption font-medium text-muted-foreground transition-colors hover:bg-muted/80 hover:text-foreground"
              >
                {showIcons
                  ? t('collapseIcons')
                  : t('expandIcons', { count: FOLDED_ECOSYSTEM_ICON_COUNT })}
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${showIcons ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </Button>
            </div>
            <div className="space-y-1">
              <h5 className="text-size-caption font-medium text-foreground/50">
                {t('supportedPlatforms')}
              </h5>
              <div className="site-footer-platforms">
                {SUPPORTED.map((p) => (
                  <PlatformIcon
                    key={p.nameKey}
                    name={t(p.nameKey)}
                    src={p.src}
                    mono={p.mono}
                    darkInvert={p.darkInvert}
                    {...(p.href ? { href: p.href } : {})}
                  />
                ))}
              </div>
            </div>
            {showIcons && (
              <div id="site-footer-ecosystem-panel" className="site-footer-groups">
                {ECOSYSTEM_GROUPS.map((g) => (
                  <div key={g.titleKey} className="space-y-1">
                    <h5 className="text-size-caption font-medium text-foreground/50">
                      {t(g.titleKey)}
                    </h5>
                    <div className="flex flex-wrap gap-1">
                      {g.items.map((p) => (
                        <PlatformIcon
                          key={p.nameKey}
                          name={t(p.nameKey)}
                          src={p.src}
                          mono={p.mono}
                          darkInvert={p.darkInvert}
                          eager
                          {...(p.href ? { href: p.href } : {})}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 栏 3: 官方推广 + QR(v10 配合 footer 拉高)
              - QR h-16 w-16(从 v9 h-12 w-12 放大 16px,3 个 QR 完全可见)
              - gap-2 + pt-1 */}
          <div className="site-footer-promo space-y-1">
            <h4 className={SECTION_TITLE}>{t('officialPromotion')}</h4>
            <a
              href={TELEGRAM_COMMUNITY_URL}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="footer-telegram-community"
              aria-label={t('telegramCommunityTitle')}
              className="flex items-center justify-between gap-2 rounded-md bg-cta px-2.5 py-1.5 text-cta-foreground transition-opacity hover:opacity-90"
            >
              <span className="flex min-w-0 items-center gap-2">
                <Image
                  src="/footer/tuiguangpingtai/telegram-72.png"
                  alt=""
                  width={16}
                  height={16}
                  className="h-4 w-4 shrink-0 object-contain dark:invert"
                  {...IMG_LAZY}
                />
                <span className="min-w-0">
                  <span className="block truncate text-size-caption font-semibold leading-tight">
                    {t('telegramCommunityTitle')}
                  </span>
                  <span className="block truncate text-size-badge leading-tight opacity-70">
                    {t('telegramCommunityDesc')}
                  </span>
                </span>
              </span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden="true" />
            </a>
            <div className="flex flex-wrap gap-1">
              {PROMOTIONS.map((p) => (
                <PlatformIcon
                  key={p.nameKey}
                  name={t(p.nameKey)}
                  src={p.src}
                  mono={p.mono}
                  {...(p.href ? { href: p.href } : {})}
                />
              ))}
            </div>
            <div className="flex gap-1.5 pt-1">
              {QRS.map((q) => (
                <QrItem key={q.src} qr={q} t={t} />
              ))}
            </div>
          </div>
        </div>

        {/* Row 2: ICP备案 + 公安联网备案 + 模型备案 + 版权居中
            - ICP 图标改用蓝色 ICP 徽标；公安备案使用公安警徽图标(h-5 w-5，20px 清晰可见)
            - 2026-12-21 按合规补齐公安联网备案号并外链全国互联网安全管理服务平台 */}
        <div className="font-[weight:inherit] flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 mt-0 pt-1.5 text-label text-muted-foreground">
          {/* 备案号合规(工信部要求:页脚展示备案号并链接 https://beian.miit.gov.cn/):
              i18n 值是**主体**备案号,站点实际备案是网站号 = 主体号 + "-2" 后缀(2026-11-03 核实为真)。
              后缀是纯 ASCII 法定标识,5 语言一致,故在组件侧拼接、不进语言包(单一真相源 WEBSITE_FILING)。 */}
          <a
            href={WEBSITE_FILING.icpVerifyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 whitespace-nowrap transition-colors hover:text-primary"
          >
            <Image
              src="/footer/erweima/footer-icp.png"
              alt={t('icp')}
              width={20}
              height={20}
              className="h-5 w-5 object-contain"
              {...IMG_LAZY}
            />
            <span>{t('icp') + WEBSITE_FILING.icpSuffix}</span>
          </a>
          <span className="text-line-container">·</span>
          {/* 公安联网备案(公安部要求:页脚展示备案号并链接全国互联网安全管理服务平台)。 */}
          <a
            href={WEBSITE_FILING.publicSecurityVerifyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 whitespace-nowrap transition-colors hover:text-primary"
          >
            <Image
              src="/footer/erweima/footer-icon-1.png"
              alt=""
              width={20}
              height={20}
              className="h-5 w-5 object-contain"
              {...IMG_LAZY}
            />
            <span>{WEBSITE_FILING.publicSecurityNumber}</span>
          </a>
          <span className="text-line-container">·</span>
          <Link
            href="/settings/model-record"
            className="whitespace-nowrap transition-colors hover:text-primary"
          >
            {t('modelRecord')}
          </Link>
          <span className="text-line-container">·</span>
          <span>{t('copyright', { year: new Date().getFullYear() })}</span>
        </div>
      </div>

      {/* Dialog 实例(全局挂一个,通过 open prop 控制显隐) */}
      <AgreementDialog type="user" open={dlg.isUserOpen} onOpenChange={dlg.onUserOpenChange} />
      <AgreementDialog
        type="privacy"
        open={dlg.isPrivacyOpen}
        onOpenChange={dlg.onPrivacyOpenChange}
      />
      <ContactDialog open={dlg.isContactOpen} onOpenChange={dlg.onContactOpenChange} />
    </footer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
