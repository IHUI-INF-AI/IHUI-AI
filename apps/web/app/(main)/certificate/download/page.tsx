// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @font-doc — 证书下载/打印页是独立 HTML 文档面,字号保真用 px;禁止在此加产品 UI 文本。

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { Award } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { useTranslations } from 'next-intl'

import { fetchRaw } from '@/lib/api'

import { CertificateList } from './CertificateList'
import { CertificatePrintArea } from './CertificatePrintArea'
import { api } from './helpers'
import { formatDate } from '@/lib/date-utils'
import { escapeHtml } from '@ihui/shared'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AuthGatePrompt, ListPager } from '@/components/common'
import type { Certificate, CertsData } from './types'

const PAGE_SIZE = 20

const CERTIFICATE_PRINT_FONT_STACK =
  "'HarmonyOS Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif"

export default function CertificateDownloadPage() {
  const t = useTranslations('certificate')
  // 2026-10-15 登录态门(与 /chat/favorites、签到助手同型):未就绪/未登录不发注定 401 的查询
  const tGate = useTranslations('chatHistory')
  const tdt = useTranslations('dataTable')
  const { allow } = useAuthGate()
  const [page, setPage] = React.useState(1)
  const [downloadingId, setDownloadingId] = React.useState<string | null>(null)
  const [printingId, setPrintingId] = React.useState<string | null>(null)

  const STATUS_TEXT: Record<number, string> = {
    1: t('download.statusValid'),
    2: t('download.statusRevoked'),
  }

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['certificates', 'my', page],
    enabled: allow,
    queryFn: () => api<CertsData>(`/api/certificates/my?page=${page}&pageSize=${PAGE_SIZE}`),
  })

  const list = data?.list ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  /** 调用接口获取 PDF 文件并触发浏览器下载 */
  const handleDownload = async (cert: Certificate) => {
    setDownloadingId(cert.id)
    try {
      // 2026-09-09 0-5 直接 fetch 清单化迁移:blob 下载走共享 fetchRaw,
      // 鉴权/CSRF/设备指纹/超时由共享层统一承担(失败自动抛错,走 catch toast)。
      const blob = await fetchRaw(`/api/certificates/${cert.id}/download`, { method: 'POST' })
      const blobUrl = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = blobUrl
      a.download = `${cert.name || 'certificate'}.pdf`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(blobUrl)
      toast.success(t('download.downloadSuccess'))
    } catch (err) {
      toast.error(toFriendlyOr(err, t('download.error')))
    } finally {
      setDownloadingId(null)
    }
  }

  /** 将证书渲染为图片并调用浏览器打印为 PDF（html2canvas 不可用时回退到 window.print） */
  const handlePrint = async (cert: Certificate) => {
    setPrintingId(cert.id)
    try {
      const node = document.querySelector<HTMLDivElement>(`[data-print-cert-id="${cert.id}"]`)
      const printWindow = window.open('', '_blank', 'width=900,height=700')
      if (!printWindow) {
        toast.error(t('download.allowPopup'))
        return
      }

      // 尝试使用 html2canvas 把证书节点转为图片后再打印
      let imageHtml = ''
      if (node) {
        try {
          const mod = await import('html2canvas')
          const html2canvas = mod.default ?? mod
          const canvas = await html2canvas(node, {
            scale: 2,
            backgroundColor: '#ffffff',
            useCORS: true,
          })
          imageHtml = `<img src="${canvas.toDataURL('image/png')}" alt="电子证书" style="width:100%;" />`
        } catch {
          // html2canvas 未安装或渲染失败，使用 HTML 直接打印
          imageHtml = ''
        }
      }

      // 2026-11-01 安全强化:这三枚都是**库存字符串**(cert.name varchar(200)、
      // certificateNo、nickname 用户可写),原先未转义就写进 document.write 的模板里 ——
      // 打印窗是 window.open('', '_blank') 开出的**同源**文档,发证方(或任何能写证书名的
      // 面)塞一枚 <img src=x onerror=…> 即在被打印者的同源上下文里执行,而该窗的
      // window.opener 指向已登录的本站会话。同仓的导出路径
      // (src/components/chat/conversation-export.ts)对每一处插值都转义,本页此前是唯一的例外。
      const bodyContent =
        imageHtml ||
        `
        <div style="text-align:center;padding:48px 24px;">
          <h1 style="font-size:28px;margin:0 0 8px;">${escapeHtml(cert.name)}</h1>
          <p style="color:#666;margin:0 0 24px;">${t('download.certNo')}：${escapeHtml(cert.certificateNo ?? '-')}</p>
          <div style="font-size:16px;line-height:2;">
            <p>${t('download.holder')}：${escapeHtml(cert.nickname ?? '-')}</p>
            <p>${t('download.issueTime')}：${cert.issuedAt ? formatDate(cert.issuedAt) : '-'}</p>
            <p>${escapeHtml(STATUS_TEXT[cert.status] ?? t('download.statusValid'))}</p>
          </div>
        </div>`

      const fontOrigin = window.location.origin
      const printFontFaces = `
          @font-face { font-family: 'HarmonyOS Sans SC'; src: url('${fontOrigin}/fonts/HarmonyOS_SansSC_Light.woff2') format('woff2'); font-weight: 300; font-style: normal; font-display: swap; }
          @font-face { font-family: 'HarmonyOS Sans SC'; src: url('${fontOrigin}/fonts/HarmonyOS_SansSC_Regular.gb2312-l12.woff2') format('woff2'); font-weight: 400; font-style: normal; font-display: swap; }
          @font-face { font-family: 'HarmonyOS Sans SC'; src: url('${fontOrigin}/fonts/HarmonyOS_SansSC_Medium.gb2312-l1.woff2') format('woff2'); font-weight: 500; font-style: normal; font-display: swap; }
          @font-face { font-family: 'HarmonyOS Sans SC'; src: url('${fontOrigin}/fonts/HarmonyOS_SansSC_Bold.gb2312-l1.woff2') format('woff2'); font-weight: 600 800; font-style: normal; font-display: swap; }
      `
      printWindow.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8" />
        <title>${escapeHtml(cert.name)}</title>
        <style>
          ${printFontFaces}
          * { margin:0; padding:0; box-sizing:border-box; }
          body { font-family: ${CERTIFICATE_PRINT_FONT_STACK}; color:#1f2937; }
          @page { margin: 16mm; }
        </style></head><body>${bodyContent}</body></html>`)
      printWindow.document.close()
      printWindow.focus()

      const triggerCertificatePrint = () => {
        printWindow.focus()
        printWindow.print()
      }
      printWindow.onload = () => {
        printWindow.document.fonts.ready.then(triggerCertificatePrint).catch(triggerCertificatePrint)
      }
      // 部分浏览器需要立即触发；字体仍在加载时交给 fonts.ready 统一触发，避免先打出系统字体
      setTimeout(() => {
        if (printWindow.document.fonts?.status !== 'loading') triggerCertificatePrint()
      }, 300)
    } catch (err) {
      toast.error(toFriendlyOr(err, t('download.printError')))
    } finally {
      setPrintingId(null)
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-4">
      <div>
        <h1 className="flex items-center gap-2 page-title">
          <Award className="h-6 w-6 text-primary" />
          {t('download.title')}
        </h1>
        <p className="page-subtitle">{t('download.subtitle')}</p>
      </div>

      {!allow ? (
        <AuthGatePrompt message={tGate('loginRequired')} />
      ) : (
        <CertificateList
          list={list}
          isLoading={isLoading}
          error={error as Error | null}
          downloadingId={downloadingId}
          printingId={printingId}
          statusText={STATUS_TEXT}
          onDownload={handleDownload}
          onPrint={handlePrint}
          onRetry={() => void refetch()}
        />
      )}

      <CertificatePrintArea list={list} statusText={STATUS_TEXT} />
      {allow && !isLoading && !error && total > PAGE_SIZE ? (
        <ListPager
          summary={tdt('paginationSummary', { total, page, pageCount: totalPages })}
          page={page}
          totalPages={totalPages}
          onPrev={() => setPage((p) => Math.max(1, p - 1))}
          onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
          prevLabel={tdt('prevPageAriaLabel')}
          nextLabel={tdt('nextPageAriaLabel')}
        />
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
