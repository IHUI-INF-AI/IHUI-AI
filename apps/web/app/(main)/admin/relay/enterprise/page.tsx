// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 企业合规审核页(2026-09-17 立,补强 61,差异化:竞品为个人订阅分发,此块完全缺)。
 * 四个工作台:企业认证审核 / 发票开具 / 企业合同 / 对公打款确认。
 * 对公确认后端复用既有支付闭环(completeOrder + activateOrderSubscription,订阅自动激活)。
 */
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { ToneBadge } from '@/components/common/tone-badge'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Building2, Loader2, RefreshCw } from 'lucide-react'

import { Button, Input } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { AdminPageContainer, ListPager } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { useConfirm } from '@/hooks/use-confirm'
import { cn } from '@/lib/utils'
import { apiFailureToError, toUserFriendlyMessage } from '@ihui/shared/utils'
import { formatPrice } from '@ihui/shared/utils/format'

interface Profile {
  id: string
  userId: string
  companyName: string
  creditCode: string
  legalPerson: string | null
  contactName: string
  contactPhone: string
  licenseUrl: string | null
  status: string
  rejectReason: string | null
  createdAt: string
}
interface Invoice {
  id: string
  userId: string
  orderNo: string
  invoiceType: string
  title: string
  taxId: string
  email: string
  amountCents: number
  status: string
  invoiceNo: string | null
  createdAt: string
}
interface Contract {
  id: string
  userId: string
  contractNo: string
  title: string
  contractType: string
  amountCents: number
  status: string
  signedAt: string | null
  createdAt: string
}
interface Voucher {
  id: string
  userId: string
  orderNo: string
  amountCents: number
  payerCompany: string
  voucherUrl: string | null
  status: string
  createdAt: string
}
interface ListResp<T> {
  list: T[]
  total: number
  page?: number
  pageSize?: number
}

const PAGE_SIZE = 20

const yuan = (c: number) => `¥${formatPrice(c)}`

const TABS = [
  { key: 'profiles', labelKey: 'tabProfiles' },
  { key: 'invoices', labelKey: 'tabInvoices' },
  { key: 'contracts', labelKey: 'tabContracts' },
  { key: 'corporate', labelKey: 'tabCorporate' },
] as const

type TabKey = (typeof TABS)[number]['key']

const TAB_PATHS: Record<TabKey, string> = {
  profiles: '/api/admin/relay/enterprise/profiles',
  invoices: '/api/admin/relay/enterprise/invoices',
  contracts: '/api/admin/relay/enterprise/contracts',
  corporate: '/api/admin/relay/enterprise/corporate-payments',
}

const BADGE: Record<string, string> = {
  pending: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  approved: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  issued: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  confirmed: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  active: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  rejected: 'bg-red-500/10 text-red-600 dark:text-red-400',
  terminated: 'bg-red-500/10 text-red-600 dark:text-red-400',
  pending_sign: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
}

function Row({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg bg-card p-3 space-y-1.5">{children}</div>
}

function Meta({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <p className="text-label text-muted-foreground">
      <span className="font-medium text-foreground">{label}:</span> {value ?? '-'}
    </p>
  )
}

export default function EnterprisePage() {
  const t = useTranslations('admin.relayEnterprise')
  const tdt = useTranslations('dataTable')
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [tab, setTab] = React.useState<TabKey>('profiles')
  const [page, setPage] = React.useState(1)
  const [reason, setReason] = React.useState('')
  const [invoiceNo, setInvoiceNo] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [msg, setMsg] = React.useState('')
  const [newContract, setNewContract] = React.useState({ userId: '', title: '', amount: '' })
  const qc = useQueryClient()

  const q = useQuery({
    queryKey: ['admin', 'relay', 'enterprise', tab, page],
    queryFn: async () => {
      const path = `${TAB_PATHS[tab]}?page=${page}&pageSize=${PAGE_SIZE}`
      const r = await fetchApi<ListResp<unknown>>(path)
      if (!r.success) throw apiFailureToError(r)
      return r.data as ListResp<Profile | Invoice | Contract | Voucher>
    },
  })
  const total = q.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  React.useEffect(() => {
    if (q.data && page > totalPages) setPage(totalPages)
  }, [q.data, page, totalPages])

  const post = async (path: string, body?: unknown) => {
    setBusy(true)
    setMsg('')
    try {
      const r = await fetchApi(path, {
        method: 'POST',
        body: body ? JSON.stringify(body) : undefined,
      })
      if (!r.success) throw apiFailureToError(r)
      setMsg(t('opSuccess'))
      setReason('')
      setInvoiceNo('')
      void qc.invalidateQueries({ queryKey: ['admin', 'relay', 'enterprise'] })
    } catch (e) {
      setMsg(toUserFriendlyMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const rows = q.data?.list ?? []

  return (
    <AdminPageContainer>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <AdminPageHeading
          icon={Building2}
          iconClassName="h-5 w-5"
          iconAriaHidden
          titleClassName="flex items-center gap-2"
          title={t('pageTitle')}
          subtitle={t('pageSubtitle')}
        />
        <Button size="sm" variant="outline" onClick={() => q.refetch()} disabled={q.isFetching}>
          <RefreshCw className={cn('h-4 w-4', q.isFetching && 'animate-spin')} aria-hidden />
          <span>{t('refresh')}</span>
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {TABS.map((tb) => (
          <Button
            key={tb.key}
            size="sm"
            variant={tab === tb.key ? 'default' : 'outline'}
            onClick={() => {
              setTab(tb.key)
              setPage(1)
            }}
          >
            <span>{t(tb.labelKey)}</span>
          </Button>
        ))}
      </div>

      {tab === 'invoices' && (
        <Input
          placeholder={t('invoiceNoPlaceholder')}
          value={invoiceNo}
          onChange={(e) => setInvoiceNo(e.target.value)}
          className="max-w-md"
        />
      )}
      {(tab === 'profiles' || tab === 'invoices' || tab === 'corporate') && (
        <Input
          placeholder={t('reasonPlaceholder')}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="max-w-md"
        />
      )}
      {tab === 'contracts' && (
        <div className="flex flex-wrap gap-2">
          <Input
            placeholder={t('userIdPlaceholder')}
            value={newContract.userId}
            onChange={(e) => setNewContract({ ...newContract, userId: e.target.value })}
            className="max-w-xs"
          />
          <Input
            placeholder={t('contractTitlePlaceholder')}
            value={newContract.title}
            onChange={(e) => setNewContract({ ...newContract, title: e.target.value })}
            className="max-w-xs"
          />
          <Input
            placeholder={t('amountPlaceholder')}
            value={newContract.amount}
            onChange={(e) => setNewContract({ ...newContract, amount: e.target.value })}
            className="max-w-[120px]"
          />
          <Button
            size="sm"
            disabled={busy || !newContract.userId || !newContract.title}
            onClick={() =>
              post('/api/admin/relay/enterprise/contracts', {
                userId: newContract.userId,
                title: newContract.title,
                contractType: 'api_subscription',
                amountCents: Math.round(Number(newContract.amount || '0') * 100),
              })
            }
          >
            <span>{t('createContract')}</span>
          </Button>
        </div>
      )}
      {msg && <p className="text-body text-muted-foreground">{msg}</p>}

      {q.isLoading ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
          {t('loading')}
        </div>
      ) : q.isError ? (
        <div role="alert" className="flex flex-col items-center gap-3 py-12 text-center">
          <p className="text-body text-muted-foreground">{toUserFriendlyMessage(q.error)}</p>
          <Button size="sm" variant="outline" onClick={() => q.refetch()} disabled={q.isFetching}>
            <RefreshCw className={cn('h-4 w-4', q.isFetching && 'animate-spin')} aria-hidden />
            <span>{t('refresh')}</span>
          </Button>
        </div>
      ) : rows.length === 0 ? (
        <p className="py-12 text-center text-body text-muted-foreground">{t('empty')}</p>
      ) : (
        <div className="space-y-3">
          {tab === 'profiles' &&
            (rows as Profile[]).map((p) => (
              <Row key={p.id}>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-body font-medium">{p.companyName}</p>
                  <ToneBadge status={p.status} tone={BADGE} />
                </div>
                <Meta label={t('metaCreditCode')} value={p.creditCode} />
                <Meta label={t('metaContact')} value={`${p.contactName} ${p.contactPhone}`} />
                <Meta label={t('metaUserId')} value={p.userId} />
                {p.licenseUrl && <Meta label={t('metaLicense')} value={p.licenseUrl} />}
                <div className="flex gap-2 pt-1">
                  <Button
                    size="xs"
                    disabled={busy || p.status !== 'pending'}
                    onClick={() =>
                      post(`/api/admin/relay/enterprise/profiles/${p.id}/review`, { approve: true })
                    }
                  >
                    <span>{t('approve')}</span>
                  </Button>
                  <Button
                    size="xs"
                    variant="outline"
                    disabled={busy || p.status !== 'pending' || !reason}
                    onClick={() =>
                      post(`/api/admin/relay/enterprise/profiles/${p.id}/review`, {
                        approve: false,
                        rejectReason: reason,
                      })
                    }
                  >
                    <span>{t('reject')}</span>
                  </Button>
                </div>
              </Row>
            ))}
          {tab === 'invoices' &&
            (rows as Invoice[]).map((v) => (
              <Row key={v.id}>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-body font-medium">{v.title}</p>
                  <ToneBadge status={v.status} tone={BADGE} />
                </div>
                <Meta label={t('metaOrder')} value={`${v.orderNo}(${yuan(v.amountCents)})`} />
                <Meta label={t('metaTaxId')} value={v.taxId} />
                <Meta label={t('metaEmail')} value={v.email} />
                <div className="flex gap-2 pt-1">
                  <Button
                    size="xs"
                    disabled={busy || v.status !== 'pending' || !invoiceNo}
                    onClick={() =>
                      post(`/api/admin/relay/enterprise/invoices/${v.id}/issue`, { invoiceNo })
                    }
                  >
                    <span>{t('issue')}</span>
                  </Button>
                  <Button
                    size="xs"
                    variant="outline"
                    disabled={busy || v.status !== 'pending' || !reason}
                    onClick={() =>
                      post(`/api/admin/relay/enterprise/invoices/${v.id}/reject`, { reason })
                    }
                  >
                    <span>{t('reject')}</span>
                  </Button>
                </div>
              </Row>
            ))}
          {tab === 'contracts' &&
            (rows as Contract[]).map((c) => (
              <Row key={c.id}>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-body font-medium">{c.title}</p>
                  <ToneBadge status={c.status} tone={BADGE} />
                </div>
                <Meta label={t('metaContractNo')} value={c.contractNo} />
                <Meta label={t('metaAmount')} value={yuan(c.amountCents)} />
                <Meta label={t('metaUserId')} value={c.userId} />
                <div className="pt-1">
                  <Button
                    size="xs"
                    variant="outline"
                    disabled={busy || (c.status !== 'active' && c.status !== 'pending_sign')}
                    onClick={async () => {
                      if (
                        await confirm({
                          title: t('terminate'),
                          description: c.title,
                          variant: 'destructive',
                        })
                      ) {
                        void post(`/api/admin/relay/enterprise/contracts/${c.id}/terminate`)
                      }
                    }}
                  >
                    <span>{t('terminate')}</span>
                  </Button>
                </div>
              </Row>
            ))}
          {tab === 'corporate' &&
            (rows as Voucher[]).map((v) => (
              <Row key={v.id}>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-body font-medium">{v.payerCompany}</p>
                  <ToneBadge status={v.status} tone={BADGE} />
                </div>
                <Meta label={t('metaOrder')} value={`${v.orderNo}(${yuan(v.amountCents)})`} />
                {v.voucherUrl && <Meta label={t('metaVoucher')} value={v.voucherUrl} />}
                <div className="flex gap-2 pt-1">
                  <Button
                    size="xs"
                    disabled={busy || v.status !== 'pending'}
                    onClick={() =>
                      post(`/api/admin/relay/enterprise/corporate-payments/${v.id}/confirm`)
                    }
                  >
                    <span>{t('confirmPayment')}</span>
                  </Button>
                  <Button
                    size="xs"
                    variant="outline"
                    disabled={busy || v.status !== 'pending' || !reason}
                    onClick={() =>
                      post(`/api/admin/relay/enterprise/corporate-payments/${v.id}/reject`, {
                        reason,
                      })
                    }
                  >
                    <span>{t('reject')}</span>
                  </Button>
                </div>
              </Row>
            ))}
        </div>
      )}
      {!q.isLoading && !q.isError && total > 0 ? (
        <ListPager
          summary={tdt('paginationSummary', { total, page, pageCount: totalPages })}
          page={page}
          totalPages={totalPages}
          onPrev={() => setPage((p) => Math.max(1, p - 1))}
          onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
          prevLabel={tdt('prevPage')}
          nextLabel={tdt('nextPage')}
        />
      ) : null}
      <ConfirmDialogRenderer />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠