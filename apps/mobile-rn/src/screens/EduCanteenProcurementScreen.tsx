// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * EduCanteenProcurementScreen — 教育食堂采购记账（原生）。
 *
 * 对齐 Web `/edu/edu-management/procurement` 四 Tab：
 * 拍照记账 / 采购台账 / 供应商 / 统计分析。
 * 同取 `/api/edu-canteen/*`，图片以 data URI 直传，不内嵌 WebView。
 */

import { useCallback, useEffect, useMemo, useState } from 'react'
import * as ImagePicker from 'expo-image-picker'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { BrandHero, PageShell, getTokens, SegmentedTabs, CategoryMenu } from '@ihui/rn-app'
import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnSpacing,
  rnType,
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { AppImage, Button, cardSurfaceRaised, Input, ProgressBar, Tappable } from '@ihui/ui-native'
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { errText } from '../utils/error-text'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>
type TabKey = 'ai' | 'ledger' | 'supplier' | 'stats'
type Tokens = ReturnType<typeof getTokens>

interface ProcurementRow {
  id: string
  procurementDate: string
  supplierId: string | null
  supplierName: string | null
  receiptNo: string | null
  totalAmount: number | null
  itemCount: number
  status: string
  aiRounds: number
  aiConfidence: number | null
  notes: string | null
}

interface ProcurementItem {
  id: string
  itemName: string
  category: string | null
  quantity: number | null
  unit: string | null
  unitPrice: number | null
  amount: number | null
}

interface Paged<T> {
  list: T[]
  total: number
  page: number
  totalPages: number
}

interface SupplierRow {
  id: string
  name: string
  category: string | null
  contactPerson: string | null
  phone: string | null
  address: string | null
  status: string | null
  notes: string | null
}

interface StatsResp {
  summary: { totalAmount: number; procurementCount: number; itemCount: number; avgAmount: number }
  byCategory: Array<{ category: string; amount: number; itemCount: number }>
  bySupplier: Array<{ supplierName: string; amount: number; procurementCount: number }>
  byMonth: Array<{ month: string; amount: number; procurementCount: number }>
}

interface AnalyzeResp {
  procurement: ProcurementRow
  items: ProcurementItem[]
}

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'ai', label: '拍照记账' },
  { key: 'ledger', label: '采购台账' },
  { key: 'supplier', label: '供应商' },
  { key: 'stats', label: '统计' },
]

const STATUS_LABELS: Record<string, string> = {
  draft: '草稿',
  ai_extracted: 'AI 已提取',
  ai_verified: 'AI 已核对',
  ai_conflict: '有差异待仲裁',
  confirmed: '已记账',
  voided: '已作废',
}

const LEDGER_FILTERS: Array<[string, string]> = [
  ['all', '全部'],
  ['ai_conflict', '待仲裁'],
  ['draft', '草稿'],
  ['confirmed', '已记账'],
  ['voided', '已作废'],
]

const MAX_IMAGE_SIZE = 9 * 1024 * 1024

function money(value: number | null | undefined): string {
  return `¥${Number(value ?? 0).toLocaleString('zh-CN', { maximumFractionDigits: 2 })}`
}

export function EduCanteenProcurementScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])
  const [tab, setTab] = useState<TabKey>('ai')
  const [ledgerStatus, setLedgerStatus] = useState('all')
  const [error, setError] = useState<string | null>(null)

  return (
    <PageShell
      title={t('eduProcurement.pageTitle')}
      onBack={() => navigation.goBack()}
      backLabel="返回"
      colorScheme={resolvedTheme}
      actions={
        tab === 'ledger' ? (
          <CategoryMenu
            items={LEDGER_FILTERS.map(([id, label]) => ({ id, label }))}
            selectedId={ledgerStatus}
            onSelect={(v) => setLedgerStatus(v)}
            colorScheme={resolvedTheme}
            testID="edu-canteen-ledger-filter-bar"
          />
        ) : undefined
      }
    >
      {/* 四格是「同一页里的互斥切换」⇒ 用全仓唯一的分段页签件(门 341 S7/S9),
          不再手搓 chip 条;配色仍是 brand.cta 黑白反转,等宽铺满。 */}
      <View style={{ marginTop: rnSpacing.sm }}>
        <SegmentedTabs
          testID="edu-canteen-procurement-switch"
          colorScheme={resolvedTheme}
          value={tab}
          onChange={(id) => {
            setError(null)
            setTab(id as TabKey)
          }}
          items={TABS.map((item) => ({ id: item.key, label: item.label }))}
        />
      </View>
      {tab === 'ai' ? <AiTab tk={tk} error={error} setError={setError} /> : null}
      {tab === 'ledger' ? (
        <LedgerTab tk={tk} error={error} setError={setError} status={ledgerStatus} />
      ) : null}
      {tab === 'supplier' ? <SupplierTab tk={tk} error={error} setError={setError} /> : null}
      {tab === 'stats' ? <StatsTab tk={tk} error={error} setError={setError} /> : null}
    </PageShell>
  )
}

function PageError({ text, tk, onRetry }: { text: string; tk: Tokens; onRetry: () => void }) {
  return (
    <Tappable accessibilityRole="button" onPress={onRetry} style={styles.center}>
      <Text style={[styles.meta, { color: tk.text.primary }]}>{text}，点此重试</Text>
    </Tappable>
  )
}

function AiTab({
  tk,
  error,
  setError,
}: {
  tk: Tokens
  error: string | null
  setError: (v: string | null) => void
}) {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const [image, setImage] = useState<{ uri: string; dataUri: string } | null>(null)
  const [hint, setHint] = useState('')
  const [notes, setNotes] = useState('')
  const [analyzing, setAnalyzing] = useState(false)
  const [result, setResult] = useState<AnalyzeResp | null>(null)

  const pick = useCallback(
    async (source: 'camera' | 'album') => {
      setError(null)
      if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync()
        if (!permission.granted) {
          setError('没有相机权限，请在系统设置中允许 IHUI 使用相机')
          return
        }
      }
      const picked =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync({
              mediaTypes: ['images'],
              quality: 0.7,
              base64: true,
            })
          : await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ['images'],
              quality: 0.7,
              base64: true,
            })
      if (picked.canceled) return
      const asset = picked.assets?.[0]
      if (!asset?.uri || !asset.base64) {
        setError('没有读到图片内容，请重试')
        return
      }
      if (asset.fileSize && asset.fileSize > MAX_IMAGE_SIZE) {
        setError('图片超过 9MB，请压缩后再上传')
        return
      }
      setImage({
        uri: asset.uri,
        dataUri: `data:${asset.mimeType ?? 'image/jpeg'};base64,${asset.base64}`,
      })
      setResult(null)
    },
    [setError],
  )

  const analyze = useCallback(async () => {
    if (!image) {
      setError('请先拍照或选择小票图片')
      return
    }
    setAnalyzing(true)
    setError(null)
    try {
      const r = await fetchApi<AnalyzeResp>('/api/edu-canteen/procurement/ai-analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image: image.dataUri,
          hint: hint.trim() || undefined,
          saveImage: true,
          notes: notes.trim() || undefined,
        }),
      })
      if (!r.success) throw new Error(r.error || 'AI 识别失败')
      setResult(r.data ?? null)
    } catch (e) {
      setError(errText(e))
    } finally {
      setAnalyzing(false)
    }
  }, [hint, image, notes, setError])

  return (
    <ScrollView contentContainerStyle={styles.body}>
      <BrandHero
        colorScheme={resolvedTheme}
        eyebrow="IHUI AI"
        title={t('eduProcurement.pageTitle')}
        style={{ marginBottom: rnSpacing.sm }}
      />
      {error ? <PageError text={error} tk={tk} onRetry={() => void analyze()} /> : null}
      <View style={[styles.card, cardSurfaceRaised(tk)]}>
        <Text style={[styles.cardTitle, { color: tk.text.primary }]}>
          拍小票，AI 三轮核对后落台账
        </Text>
        <View style={styles.actionRow}>
          <Action label="拍照" onPress={() => void pick('camera')} tk={tk} />
          <Action label="从相册选" onPress={() => void pick('album')} tk={tk} />
        </View>
        {image ? (
          <AppImage
            source={{ uri: image.uri }}
            style={[
              styles.receipt,
              { borderWidth: STROKE_WIDTH.base, borderColor: tk.stroke.default },
            ]}
          />
        ) : (
          <Text style={[styles.meta, { color: tk.text.secondary }]}>还没有选择小票图片</Text>
        )}
        <Field
          label="补充提示（可选）"
          value={hint}
          onChange={setHint}
          placeholder="例如：食堂 12 月第二周"
          tk={tk}
        />
        <Field
          label="备注（可选）"
          value={notes}
          onChange={setNotes}
          placeholder="给这单留一句话"
          tk={tk}
        />
        <Action
          label={analyzing ? 'AI 核对中…' : '开始 AI 记账'}
          onPress={() => void analyze()}
          tk={tk}
          primary
        />
      </View>

      {result ? (
        <View style={[styles.card, cardSurfaceRaised(tk)]}>
          <Text style={[styles.cardTitle, { color: tk.text.primary }]}>
            {t('eduProcurement.ai.resultTitle')}
          </Text>
          <Text style={[styles.meta, { color: tk.text.secondary }]}>
            {result.procurement.procurementDate} ·{' '}
            {result.procurement.supplierName ?? '未识别供应商'} ·{' '}
            {STATUS_LABELS[result.procurement.status] ?? result.procurement.status}
          </Text>
          <Text style={[styles.amount, { color: tk.text.primary }]}>
            {money(result.procurement.totalAmount)}
          </Text>
          {result.items.map((item) => (
            <View
              key={item.id}
              style={[
                styles.itemRow,
                { borderBottomWidth: STROKE_WIDTH.base, borderColor: tk.stroke.default },
              ]}
            >
              <Text style={[styles.itemName, { color: tk.text.primary }]}>{item.itemName}</Text>
              <Text style={[styles.meta, { color: tk.text.secondary }]}>
                {item.quantity ?? '—'} {item.unit ?? ''} · {money(item.amount)}
              </Text>
            </View>
          ))}
          <Text style={[styles.meta, { color: tk.text.secondary }]}>
            已落台账，可在「采购台账」确认记账或处理差异。
          </Text>
        </View>
      ) : null}
    </ScrollView>
  )
}

function LedgerTab({
  tk,
  error,
  setError,
  status,
}: {
  tk: Tokens
  error: string | null
  setError: (v: string | null) => void
  status: string
}) {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const [rows, setRows] = useState<ProcurementRow[]>([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)

  const load = useCallback(
    async (nextPage = page) => {
      setLoading(true)
      setError(null)
      try {
        const qs = new URLSearchParams({ page: String(nextPage), pageSize: '20' })
        if (status !== 'all') qs.set('status', status)
        const r = await fetchApi<Paged<ProcurementRow>>(
          `/api/edu-canteen/procurement?${qs.toString()}`,
        )
        if (!r.success) throw new Error(r.error || '台账加载失败')
        setRows(r.data?.list ?? [])
        setPage(r.data?.page ?? nextPage)
        setTotal(r.data?.total ?? 0)
        setTotalPages(r.data?.totalPages ?? 1)
      } catch (e) {
        setError(errText(e))
      } finally {
        setLoading(false)
      }
    },
    [page, setError, status],
  )

  useEffect(() => {
    void load(1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status])

  const act = useCallback(
    async (row: ProcurementRow, action: 'confirm' | 'void' | 'delete' | 'ai-verify') => {
      setError(null)
      try {
        const isDelete = action === 'delete'
        const r = await fetchApi<{ deleted?: boolean }>(
          `/api/edu-canteen/procurement/${row.id}${isDelete ? '' : `/${action}`}`,
          { method: isDelete ? 'DELETE' : 'POST' },
        )
        if (!r.success) throw new Error(r.error || '操作失败')
        await load(page)
      } catch (e) {
        setError(errText(e))
      }
    },
    [load, page, setError],
  )

  return (
    <ScrollView contentContainerStyle={styles.body}>
      <BrandHero
        colorScheme={resolvedTheme}
        eyebrow="IHUI AI"
        title={t('eduProcurement.pageTitle')}
        style={{ marginBottom: rnSpacing.sm }}
      />
      {error ? <PageError text={error} tk={tk} onRetry={() => void load(page)} /> : null}
      <Text style={[styles.meta, { color: tk.text.secondary }]}>共 {total} 单</Text>
      {loading ? (
        <Text style={[styles.meta, { color: tk.text.secondary }]}>
          {t('eduProcurement.common.loading')}
        </Text>
      ) : rows.length === 0 ? (
        <Text style={[styles.meta, { color: tk.text.secondary }]}>暂无采购单</Text>
      ) : (
        rows.map((row) => (
          <View key={row.id} style={[styles.card, cardSurfaceRaised(tk)]}>
            <View style={styles.rowBetween}>
              <Text style={[styles.cardTitle, { color: tk.text.primary }]}>
                {row.supplierName ?? '未填供应商'}
              </Text>
              <Text style={[styles.badge, { color: tk.text.secondary }]}>
                {STATUS_LABELS[row.status] ?? row.status}
              </Text>
            </View>
            <Text style={[styles.meta, { color: tk.text.secondary }]}>
              {row.procurementDate} · {row.itemCount} 项 · AI {row.aiRounds} 轮
              {row.aiConfidence === null ? '' : ` · 置信 ${Math.round(row.aiConfidence * 100)}%`}
            </Text>
            <Text style={[styles.amount, { color: tk.text.primary }]}>
              {money(row.totalAmount)}
            </Text>
            <View style={styles.actionRow}>
              {row.status !== 'confirmed' && row.status !== 'voided' ? (
                <Action label="确认记账" onPress={() => void act(row, 'confirm')} tk={tk} />
              ) : null}
              {row.status === 'ai_conflict' || row.status === 'ai_extracted' ? (
                <Action label="重核对" onPress={() => void act(row, 'ai-verify')} tk={tk} />
              ) : null}
              {row.status !== 'voided' ? (
                <Action
                  label={t('eduProcurement.action.void')}
                  onPress={() => void act(row, 'void')}
                  tk={tk}
                />
              ) : null}
              <Action
                label={t('eduProcurement.action.delete')}
                onPress={() => void act(row, 'delete')}
                tk={tk}
                danger
              />
            </View>
          </View>
        ))
      )}
      <View style={styles.actionRow}>
        <Action
          label="上一页"
          onPress={() => void load(Math.max(1, page - 1))}
          tk={tk}
          disabled={page <= 1}
        />
        <Text style={[styles.meta, { color: tk.text.secondary }]}>
          {page} / {totalPages}
        </Text>
        <Action
          label="下一页"
          onPress={() => void load(Math.min(totalPages, page + 1))}
          tk={tk}
          disabled={page >= totalPages}
        />
      </View>
    </ScrollView>
  )
}

function SupplierTab({
  tk,
  error,
  setError,
}: {
  tk: Tokens
  error: string | null
  setError: (v: string | null) => void
}) {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const [rows, setRows] = useState<SupplierRow[]>([])
  const [loading, setLoading] = useState(true)
  const [name, setName] = useState('')
  const [category, setCategory] = useState('')
  const [contact, setContact] = useState('')
  const [phone, setPhone] = useState('')
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const r = await fetchApi<Paged<SupplierRow>>('/api/edu-canteen/supplier?page=1&pageSize=50')
      if (!r.success) throw new Error(r.error || '供应商加载失败')
      setRows(r.data?.list ?? [])
    } catch (e) {
      setError(errText(e))
    } finally {
      setLoading(false)
    }
  }, [setError])

  useEffect(() => {
    void load()
  }, [load])

  const create = useCallback(async () => {
    if (!name.trim()) {
      setError('供应商名称不能为空')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const r = await fetchApi<{ supplier: SupplierRow }>('/api/edu-canteen/supplier', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          category: category.trim() || undefined,
          contactPerson: contact.trim() || undefined,
          phone: phone.trim() || undefined,
          status: 'active',
        }),
      })
      if (!r.success) throw new Error(r.error || '新增供应商失败')
      setName('')
      setCategory('')
      setContact('')
      setPhone('')
      await load()
    } catch (e) {
      setError(errText(e))
    } finally {
      setSaving(false)
    }
  }, [category, contact, load, name, phone, setError])

  const remove = useCallback(
    async (id: string) => {
      setError(null)
      try {
        const r = await fetchApi<{ deleted: boolean }>(`/api/edu-canteen/supplier/${id}`, {
          method: 'DELETE',
        })
        if (!r.success) throw new Error(r.error || '删除失败')
        await load()
      } catch (e) {
        setError(errText(e))
      }
    },
    [load, setError],
  )

  return (
    <ScrollView contentContainerStyle={styles.body}>
      <BrandHero
        colorScheme={resolvedTheme}
        eyebrow="IHUI AI"
        title={t('eduProcurement.pageTitle')}
        style={{ marginBottom: rnSpacing.sm }}
      />
      {error ? <PageError text={error} tk={tk} onRetry={() => void load()} /> : null}
      <View style={[styles.card, cardSurfaceRaised(tk)]}>
        <Text style={[styles.cardTitle, { color: tk.text.primary }]}>新增供应商</Text>
        <Field
          label="名称（必填）"
          value={name}
          onChange={setName}
          placeholder="供应商名称"
          tk={tk}
        />
        <Field
          label="品类"
          value={category}
          onChange={setCategory}
          placeholder="蔬菜 / 肉类 / 粮油"
          tk={tk}
        />
        <Field
          label={t('eduProcurement.supplier.colContact')}
          value={contact}
          onChange={setContact}
          placeholder="联系人姓名"
          tk={tk}
        />
        <Field
          label={t('eduProcurement.supplier.colPhone')}
          value={phone}
          onChange={setPhone}
          placeholder="联系电话"
          tk={tk}
        />
        <Action
          label={saving ? '保存中…' : '保存供应商'}
          onPress={() => void create()}
          tk={tk}
          primary
        />
      </View>
      <Text style={[styles.meta, { color: tk.text.secondary }]}>共 {rows.length} 家</Text>
      {loading ? (
        <Text style={[styles.meta, { color: tk.text.secondary }]}>
          {t('eduProcurement.common.loading')}
        </Text>
      ) : rows.length === 0 ? (
        <Text style={[styles.meta, { color: tk.text.secondary }]}>还没有供应商</Text>
      ) : (
        rows.map((row) => (
          <View key={row.id} style={[styles.card, cardSurfaceRaised(tk)]}>
            <View style={styles.rowBetween}>
              <Text style={[styles.cardTitle, { color: tk.text.primary }]}>{row.name}</Text>
              <Text style={[styles.badge, { color: tk.text.secondary }]}>
                {row.status === 'active' ? '合作中' : '停用'}
              </Text>
            </View>
            <Text style={[styles.meta, { color: tk.text.secondary }]}>
              {[row.category, row.contactPerson, row.phone].filter(Boolean).join(' · ') ||
                '暂无联系方式'}
            </Text>
            <Action
              label={t('eduProcurement.action.delete')}
              onPress={() => void remove(row.id)}
              tk={tk}
              danger
            />
          </View>
        ))
      )}
    </ScrollView>
  )
}

function StatsTab({
  tk,
  error,
  setError,
}: {
  tk: Tokens
  error: string | null
  setError: (v: string | null) => void
}) {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const [stats, setStats] = useState<StatsResp | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const r = await fetchApi<StatsResp>('/api/edu-canteen/statistics?scope=confirmed')
      if (!r.success) throw new Error(r.error || '统计加载失败')
      setStats(r.data ?? null)
    } catch (e) {
      setError(errText(e))
    } finally {
      setLoading(false)
    }
  }, [setError])

  useEffect(() => {
    void load()
  }, [load])

  const maxCategory = Math.max(...(stats?.byCategory.map((x) => x.amount) ?? [1]), 1)

  return (
    <ScrollView contentContainerStyle={styles.body}>
      <BrandHero
        colorScheme={resolvedTheme}
        eyebrow="IHUI AI"
        title={t('eduProcurement.pageTitle')}
        style={{ marginBottom: rnSpacing.sm }}
      />
      {error ? <PageError text={error} tk={tk} onRetry={() => void load()} /> : null}
      {loading ? (
        <Text style={[styles.meta, { color: tk.text.secondary }]}>
          {t('eduProcurement.common.loading')}
        </Text>
      ) : !stats ? (
        <Text style={[styles.meta, { color: tk.text.secondary }]}>暂无统计</Text>
      ) : (
        <>
          <View style={styles.grid}>
            {[
              { label: '采购总额', value: money(stats.summary.totalAmount) },
              { label: '采购单数', value: `${stats.summary.procurementCount} 单` },
              { label: '明细项数', value: `${stats.summary.itemCount} 项` },
              { label: '单均金额', value: money(stats.summary.avgAmount) },
            ].map((item) => (
              <View key={item.label} style={[styles.metric, cardSurfaceRaised(tk)]}>
                <Text style={[styles.meta, { color: tk.text.secondary }]}>{item.label}</Text>
                <Text style={[styles.metricValue, { color: tk.text.primary }]}>{item.value}</Text>
              </View>
            ))}
          </View>
          <View style={[styles.card, cardSurfaceRaised(tk)]}>
            <Text style={[styles.cardTitle, { color: tk.text.primary }]}>品类排行</Text>
            {stats.byCategory.length === 0 ? (
              <Text style={[styles.meta, { color: tk.text.secondary }]}>
                {t('eduProcurement.common.noData')}
              </Text>
            ) : (
              stats.byCategory.map((row) => (
                <View key={row.category} style={styles.rankRow}>
                  <View style={styles.rankHead}>
                    <Text style={[styles.meta, { color: tk.text.primary }]}>{row.category}</Text>
                    <Text style={[styles.meta, { color: tk.text.secondary }]}>
                      {money(row.amount)}
                    </Text>
                  </View>
                  <ProgressBar
                    value={maxCategory > 0 ? (row.amount / maxCategory) * 100 : 0}
                    minVisible={3}
                    height={8}
                    fillColor={tk.brand.DEFAULT}
                  />
                </View>
              ))
            )}
          </View>
          <View style={[styles.card, cardSurfaceRaised(tk)]}>
            <Text style={[styles.cardTitle, { color: tk.text.primary }]}>供应商排行</Text>
            {stats.bySupplier.length === 0 ? (
              <Text style={[styles.meta, { color: tk.text.secondary }]}>
                {t('eduProcurement.common.noData')}
              </Text>
            ) : (
              stats.bySupplier.map((row) => (
                <View key={row.supplierName} style={styles.rowBetween}>
                  <Text style={[styles.meta, { color: tk.text.primary }]}>{row.supplierName}</Text>
                  <Text style={[styles.meta, { color: tk.text.secondary }]}>
                    {money(row.amount)} · {row.procurementCount} 单
                  </Text>
                </View>
              ))
            )}
          </View>
          <View style={[styles.card, cardSurfaceRaised(tk)]}>
            <Text style={[styles.cardTitle, { color: tk.text.primary }]}>月度走势</Text>
            {stats.byMonth.length === 0 ? (
              <Text style={[styles.meta, { color: tk.text.secondary }]}>
                {t('eduProcurement.common.noData')}
              </Text>
            ) : (
              stats.byMonth.map((row) => (
                <View key={row.month} style={styles.rowBetween}>
                  <Text style={[styles.meta, { color: tk.text.primary }]}>{row.month}</Text>
                  <Text style={[styles.meta, { color: tk.text.secondary }]}>
                    {money(row.amount)} · {row.procurementCount} 单
                  </Text>
                </View>
              ))
            )}
          </View>
        </>
      )}
    </ScrollView>
  )
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  tk,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder: string
  tk: Tokens
}) {
  return (
    <View style={styles.field}>
      <Text style={[styles.meta, { color: tk.text.secondary }]}>{label}</Text>
      <Input
        plain
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={tk.text.secondary}
        style={[
          styles.input,
          {
            borderWidth: STROKE_WIDTH.base,
            backgroundColor: tk.surface.inputBg,
            borderColor: tk.stroke.field,
            color: tk.text.primary,
          },
        ]}
      />
    </View>
  )
}

function Action({
  label,
  onPress,
  primary,
  danger,
  disabled,
}: {
  label: string
  onPress: () => void
  tk?: Tokens
  primary?: boolean
  danger?: boolean
  disabled?: boolean
}) {
  return (
    <Button
      variant={primary ? 'default' : danger ? 'destructive-soft' : 'secondary'}
      size="sm"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
    >
      {label}
    </Button>
  )
}

const styles = StyleSheet.create({
  body: {
    gap: rnSpacing.md,
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
  },
  center: { alignItems: 'center', paddingVertical: rnSpacing.sm },
  card: {
    // 2026-12-14 收编:卡面(卡底 + 卡片圆角 + stroke.default 描边)统一取 cardSurfaceRaised,
    // 原来 9 处调用各自重复写同一串内联色值;这里只留间距与内边距。
    gap: rnSpacing.sm,
    padding: rnSpacing.md,
  },
  cardTitle: {
    flexShrink: 1,
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  meta: { fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight },
  amount: {
    fontSize: rnType.title.size,
    lineHeight: rnType.title.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  badge: { fontSize: rnType.caption.size },
  rowBetween: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.xs },
  receipt: {
    borderRadius: rnRadiusFor.popover,
    height: 180,
    resizeMode: 'cover',
    width: '100%',
  },
  field: { gap: rnSpacing.xs },
  input: {
    borderRadius: rnRadiusFor.control,
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing.sm,
  },

  itemRow: {
    flexDirection: 'row',
    gap: rnSpacing.sm,
    justifyContent: 'space-between',
    paddingVertical: rnSpacing.xs,
  },
  itemName: { flex: 1, fontSize: rnType.bodySm.size },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm },
  metric: { borderRadius: rnRadiusFor.card, padding: rnSpacing.md, width: '48%' },
  metricValue: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  rankRow: { gap: rnSpacing.xs },
  rankHead: { flexDirection: 'row', justifyContent: 'space-between' },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
