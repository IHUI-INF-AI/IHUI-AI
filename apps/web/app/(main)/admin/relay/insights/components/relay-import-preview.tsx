// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‍‌​​‌​‌​‍​‌​‌​‌​‌‍‌​‌‌‌​‌‍‍‌​‌​‌​‌​​‌​​‌​‍​‌​‍​​‌‍‍‌​​​‌‌‍​‌‌​‌​‌⁠
'use client'

import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import type { RelayImportCommitResult, RelayImportPreviewData } from './relay-import-types'

interface PreviewProps {
  preview: RelayImportPreviewData
}

function ExternalLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="text-primary underline-offset-2 hover:underline"
    >
      {children}
    </a>
  )
}

export function RelayImportPreview({ preview }: PreviewProps) {
  return (
    <div className="space-y-2 rounded-xs bg-muted/40 p-2.5 text-label">
      <div className="flex flex-wrap items-center gap-2">
        {preview.icon ? (
          <img
            src={preview.icon}
            alt=""
            className="h-7 w-7 rounded-xs bg-background object-contain p-0.5"
            loading="lazy"
            referrerPolicy="no-referrer"
          />
        ) : null}
        <span className="text-body font-medium">{preview.name}</span>
        <code className="rounded bg-background px-1.5 py-0.5 text-label text-muted-foreground">
          {preview.id}
        </code>
        {preview.preset ? (
          <span className="rounded bg-sky-500/10 px-1.5 py-0.5 text-label text-sky-600 dark:text-sky-400">
            预设 {preview.preset}
            {preview.region ? ` / ${preview.region}` : ''}
          </span>
        ) : null}
        <span
          className={
            preview.hasKey
              ? 'rounded bg-emerald-500/10 px-1.5 py-0.5 text-label text-emerald-600 dark:text-emerald-400'
              : 'rounded bg-amber-500/10 px-1.5 py-0.5 text-label text-amber-600 dark:text-amber-400'
          }
        >
          {preview.hasKey ? `API Key ${preview.keyMasked || '已提供'}` : '缺少 API Key'}
        </span>
      </div>

      <div className="grid gap-1.5 md:grid-cols-2">
        <div>
          <span className="text-muted-foreground">主端点：</span>
          <code>{preview.primary.endpoint}</code> · <code>{preview.primary.apiFormat}</code>
        </div>
        <div className="break-all">
          <span className="text-muted-foreground">地址：</span>
          <code>{preview.primary.baseUrl}</code>
        </div>
        <div className="break-all md:col-span-2">
          <span className="text-muted-foreground">全部端点：</span>
          {Object.entries(preview.endpoints).map(([kind, url]) => (
            <span key={kind} className="mr-3 inline-block">
              <code>{kind}</code> = <code>{url}</code>
            </span>
          ))}
        </div>
        <div className="md:col-span-2">
          <span className="text-muted-foreground">模型：</span>
          {preview.models.length > 0 ? preview.models.join('、') : '未指定'}
        </div>
        {preview.catalog ? (
          <div className="break-all md:col-span-2">
            <span className="text-muted-foreground">模型目录：</span>
            <code>{preview.catalog}</code>
          </div>
        ) : null}
        {preview.balance ? (
          <div className="break-all md:col-span-2">
            <span className="text-muted-foreground">余额查询：</span>
            <code>{preview.balance.method}</code> <code>{preview.balance.url}</code>
            {preview.balance.path ? (
              <>
                {' '}
                · 路径 <code>{preview.balance.path}</code>
              </>
            ) : null}
          </div>
        ) : null}
        {preview.website || preview.keys ? (
          <div className="flex flex-wrap gap-3 md:col-span-2">
            {preview.website ? <ExternalLink href={preview.website}>官网</ExternalLink> : null}
            {preview.keys ? <ExternalLink href={preview.keys}>申请 API Key</ExternalLink> : null}
          </div>
        ) : null}
      </div>

      {preview.warnings.length > 0 ? (
        <ul className="space-y-0.5 text-amber-600 dark:text-amber-400">
          {preview.warnings.map((warning) => (
            <li key={warning} className="flex items-start gap-1.5">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              <span>{warning}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

interface CommitResultProps {
  result: RelayImportCommitResult
}

export function RelayImportCommitView({ result }: CommitResultProps) {
  return (
    <div className="flex items-start gap-2 rounded-xs bg-emerald-500/10 p-2.5 text-label text-emerald-700 dark:text-emerald-300">
      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div className="space-y-1">
        <div className="font-medium">
          已添加 provider：{result.provider.name}（{result.provider.code}）
        </div>
        <div>
          主端点 {result.provider.apiFormat} · {result.provider.baseUrl}
        </div>
        <div>
          Key 池已登记（掩码 {result.keyPool.keyPrefix}）· 模型写入 {result.models.inserted} /{' '}
          {result.models.requested}
          {result.models.publishRequired ? ' · 尚未公开上架，补齐价格后再上架' : ''}
        </div>
        {result.icon ? (
          <div>
            {result.icon.saved
              ? '图标已安全下载到本机目录'
              : `图标未保存：${result.icon.error || '下载失败（不影响 provider 添加）'}`}
          </div>
        ) : null}
      </div>
    </div>
  )
}
