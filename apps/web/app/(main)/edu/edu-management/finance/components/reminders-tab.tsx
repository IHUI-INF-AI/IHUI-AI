// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { formatDate } from '@/lib/date-utils'
import { useTranslations } from 'next-intl'
import { Bell } from 'lucide-react'
import { BUSINESS_LINES, BUSINESS_LINE_MAP } from '../../enrollment/enrollment-shared'

import {
  Loading,
  Badge,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { TruncatedText } from '@/components/common'
import { AiAlert } from '@/components/ai/ai-assist'

interface ArrearsRow {
  enrollmentId: string
  studentName: string
  businessLine: string
  className: string
  studentPhone: string | null
  totalFee: number
  paidAmount: number
  dueAmount: number
}

interface ReminderRecordView {
  id: string
  channel: string
  dueAmount: number
  message: string | null
  status: string
  createdAt: string
}

interface ReminderStatsView {
  total: number
  delivery: { buckets: Record<string, number>; unknownReminders: number }
  caveat: string
}

interface ClassOption {
  id: string
  name: string
}

const REMINDER_CHANNELS = [
  { value: 'in_app', labelKey: 'channelInApp' },
  { value: 'sms', labelKey: 'channelSms' },
  { value: 'wechat', labelKey: 'channelWechat' },
]
const REMINDER_CHANNEL_KEYS: Record<string, string> = Object.fromEntries(
  REMINDER_CHANNELS.map((c) => [c.value, c.labelKey]),
)

const REMINDER_STATUS_KEYS: Record<string, string> = {
  sent: 'reminderSent',
  failed: 'reminderFailed',
}
const REMINDER_STATUS_COLOR_MAP = new Map([
  ['sent', 'bg-green-500'],
  ['failed', 'bg-red-500'],
])

/* 回执分档 → 界面文案/配色。buckets 里可能出现此表之外的档位（后端扩档），原样展示 key。 */
const DELIVERY_BUCKET_LABEL_KEYS: Array<[string, string]> = [
  ['sent', 'bucketSent'],
  ['failed', 'bucketFailed'],
  ['not_configured', 'bucketNotConfigured'],
  ['no_phone', 'bucketNoPhone'],
  ['user_refused', 'bucketUserRefused'],
]
const DELIVERY_BUCKET_COLOR_MAP = new Map([
  ['sent', 'bg-green-500'],
  ['failed', 'bg-red-500'],
  ['user_refused', 'bg-amber-500'],
])

/**
 * 催费提醒页签（2026-12-11 从财务页拆出）。
 *
 * 三块内容缺一不可：欠费名单负责选人，触达统计负责证明“发到了谁”，催费记录负责留痕。
 */
export function RemindersTab({
  classes,
  arrears,
  arrearsLoading,
  arrearsError,
  businessLine,
  classFilter,
  selected,
  onBusinessLineChange,
  onClassFilterChange,
  onToggleSelect,
  stats,
  statsLoading,
  statsError,
  records,
  recordChannel,
  onRecordChannelChange,
  recordsLoading,
  recordsError,
  dialogOpen,
  onDialogOpenChange,
  sendChannel,
  onSendChannelChange,
  message,
  onMessageChange,
  sending,
  onSend,
}: {
  classes: ClassOption[]
  arrears: ArrearsRow[]
  arrearsLoading: boolean
  arrearsError: boolean
  businessLine: string
  classFilter: string
  selected: Set<string>
  onBusinessLineChange: (v: string) => void
  onClassFilterChange: (v: string) => void
  onToggleSelect: (id: string) => void
  stats: ReminderStatsView | undefined
  statsLoading: boolean
  statsError: boolean
  records: ReminderRecordView[]
  recordChannel: string
  onRecordChannelChange: (v: string) => void
  recordsLoading: boolean
  recordsError: boolean
  dialogOpen: boolean
  onDialogOpenChange: (v: boolean) => void
  sendChannel: string
  onSendChannelChange: (v: string) => void
  message: string
  onMessageChange: (v: string) => void
  sending: boolean
  onSend: () => void
}) {
  const t = useTranslations('eduFinance')
  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="min-[640px]:p-3 flex flex-wrap items-center gap-3 p-3">
          <Select
            value={businessLine || 'all'}
            onValueChange={(v) => onBusinessLineChange(v === 'all' ? '' : v)}
          >
            <SelectTrigger className="w-32">
              <SelectValue placeholder={t('allBusinessLines')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('allBusinessLines')}</SelectItem>
              {BUSINESS_LINES.map((b) => (
                <SelectItem key={b.value} value={b.value}>
                  {b.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={classFilter || 'all'}
            onValueChange={(v) => onClassFilterChange(v === 'all' ? '' : v)}
          >
            <SelectTrigger className="w-36">
              <SelectValue placeholder={t('allClasses')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('allClasses')}</SelectItem>
              {classes.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button size="sm" disabled={selected.size === 0} onClick={() => onDialogOpenChange(true)}>
            <Bell className="mr-1 h-3.5 w-3.5" />
            {t('sendFee', { count: selected.size })}
          </Button>
          {arrearsLoading && (
            <div className="ml-auto flex items-center text-label text-muted-foreground">
              <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />
              {t('loading')}
            </div>
          )}
        </CardContent>
      </Card>

      {arrearsError ? (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.edu-management.finance.error' }}
          variant="danger"
          description={t('arrearsLoadFailed')}
        />
      ) : arrearsLoading ? (
        <Card>
          <CardContent className="flex items-center justify-center py-12 text-muted-foreground">
            <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
            {t('loadingArrears')}
          </CardContent>
        </Card>
      ) : arrears.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-body text-muted-foreground">
            {t('noArrears')}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-body">
                <thead>
                  <tr className="bg-muted/40">
                    <th className="w-10 px-4 py-3" />
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      {t('student')}
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      {t('colBusinessLine')}
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      {t('classLabel')}
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      {t('colPhone')}
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      {t('colTotalFee')}
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      {t('colPaid')}
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      {t('colArrears')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {arrears.map((r) => (
                    <tr key={r.enrollmentId} className="hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-primary"
                          checked={selected.has(r.enrollmentId)}
                          onChange={() => onToggleSelect(r.enrollmentId)}
                        />
                      </td>
                      <td className="px-4 py-3 text-label font-medium">{r.studentName}</td>
                      <td className="px-4 py-3 text-label">
                        {BUSINESS_LINE_MAP.get(r.businessLine) ?? r.businessLine}
                      </td>
                      <td className="px-4 py-3 text-label">{r.className}</td>
                      <td className="px-4 py-3 text-label text-muted-foreground">
                        {r.studentPhone ?? '-'}
                      </td>
                      <td className="px-4 py-3 text-label">{r.totalFee.toLocaleString()}</td>
                      <td className="px-4 py-3 text-label">{r.paidAmount.toLocaleString()}</td>
                      <td className="px-4 py-3 text-label font-medium text-red-600">
                        {r.dueAmount.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 催缴触达统计：delivery.buckets 是逐收件人回执聚合，“送达”才计入真触达。 */}
      <div className="space-y-2">
        <h2 className="section-title-sm">{t('statsHeading')}</h2>
        {statsError ? (
          <AiAlert
            ctx={{ channel: 'list', errorCode: 'page.edu-management.finance.error' }}
            variant="danger"
            description={t('statsLoadFailed')}
          />
        ) : statsLoading ? (
          <Card>
            <CardContent className="empty-state-center">
              <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
              {t('loadingStats')}
            </CardContent>
          </Card>
        ) : stats ? (
          <Card>
            <CardContent className="min-[640px]:p-3 space-y-2 p-3">
              <div className="flex flex-wrap items-center gap-2 text-label">
                <Badge variant="secondary" className="text-size-badge text-white bg-blue-500">
                  {t('registeredReminders', { count: stats.total })}
                </Badge>
                {DELIVERY_BUCKET_LABEL_KEYS.map(([key, labelKey]) => {
                  const n = stats.delivery.buckets[key] ?? 0
                  if (n === 0) return null
                  return (
                    <Badge
                      key={key}
                      variant="secondary"
                      className={cn(
                        'text-size-badge text-white',
                        DELIVERY_BUCKET_COLOR_MAP.get(key) ?? 'bg-gray-500',
                      )}
                    >
                      {t(labelKey)} {n}
                    </Badge>
                  )
                })}
                {Object.entries(stats.delivery.buckets)
                  .filter(([k]) => !DELIVERY_BUCKET_LABEL_KEYS.some(([lk]) => lk === k))
                  .map(([k, n]) => (
                    <Badge
                      key={k}
                      variant="secondary"
                      className="text-size-badge text-white bg-gray-500"
                    >
                      {k} {n}
                    </Badge>
                  ))}
                {stats.delivery.unknownReminders > 0 && (
                  <Badge variant="secondary" className="text-size-badge text-white bg-gray-400">
                    {t('receiptUnknown', { count: stats.delivery.unknownReminders })}
                  </Badge>
                )}
              </div>
              <p className="text-label leading-relaxed text-muted-foreground">{stats.caveat}</p>
            </CardContent>
          </Card>
        ) : null}
      </div>

      {/* 催费记录 */}
      <div className="space-y-2">
        <h2 className="section-title-sm">{t('recordsHeading')}</h2>
        <Card>
          <CardContent className="min-[640px]:p-3 flex flex-wrap items-center gap-3 p-3">
            <Select
              value={recordChannel || 'all'}
              onValueChange={(v) => onRecordChannelChange(v === 'all' ? '' : v)}
            >
              <SelectTrigger className="w-32">
                <SelectValue placeholder={t('allChannels')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('allChannels')}</SelectItem>
                {REMINDER_CHANNELS.map((c) => (
                  <SelectItem key={c.value} value={c.value}>
                    {t(c.labelKey)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {recordsLoading && (
              <div className="ml-auto flex items-center text-label text-muted-foreground">
                <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />
                {t('loading')}
              </div>
            )}
          </CardContent>
        </Card>

        {recordsError ? (
          <AiAlert
            ctx={{ channel: 'list', errorCode: 'page.edu-management.finance.error' }}
            variant="danger"
            description={t('recordsLoadFailed')}
          />
        ) : records.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-body text-muted-foreground">
              {t('noRecords')}
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-body">
                  <thead>
                    <tr className="bg-muted/40">
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                        {t('colChannel')}
                      </th>
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                        {t('colDueAmount')}
                      </th>
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                        {t('colContent')}
                      </th>
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                        {t('status')}
                      </th>
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                        {t('colTime')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((m) => (
                      <tr key={m.id} className="hover:bg-muted/30">
                        <td className="px-4 py-3 text-label">
                          {REMINDER_CHANNEL_KEYS[m.channel]
                            ? t(REMINDER_CHANNEL_KEYS[m.channel])
                            : m.channel}
                        </td>
                        <td className="px-4 py-3 text-label font-medium">
                          {m.dueAmount.toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-label text-muted-foreground">
                          <TruncatedText value={m.message ?? '-'} className="max-w-[320px]" />
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            variant="secondary"
                            className={cn(
                              'text-size-badge text-white',
                              REMINDER_STATUS_COLOR_MAP.get(m.status) ?? 'bg-gray-500',
                            )}
                          >
                            {REMINDER_STATUS_KEYS[m.status]
                              ? t(REMINDER_STATUS_KEYS[m.status])
                              : m.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-label text-muted-foreground">
                          {formatDate(new Date(m.createdAt))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <Dialog open={dialogOpen} onOpenChange={onDialogOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('sendDialogTitle')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-label text-muted-foreground">
              {t('sendDialogDesc', { count: selected.size })}
            </p>
            <div className="space-y-1.5">
              <Label>{t('sendChannel')}</Label>
              <Select value={sendChannel} onValueChange={onSendChannelChange}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REMINDER_CHANNELS.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {t(c.labelKey)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t('customMessage')}</Label>
              <Textarea
                rows={3}
                maxLength={500}
                placeholder={t('customPlaceholder')}
                value={message}
                onChange={(e) => onMessageChange(e.target.value)}
                className="flex w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-body shadow-elevation-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="tertiary" onClick={() => onDialogOpenChange(false)}>
              {t('cancel')}
            </Button>
            <Button onClick={onSend} disabled={sending}>
              {sending && <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />}
              {t('confirmSend')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
