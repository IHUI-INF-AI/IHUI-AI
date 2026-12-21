// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 校园考勤页(mobile-rn 端)—— 教师管理端(与「我的考勤」「孩子考勤」两屏并列的那一个),
 * 薄壳复用通用控制台列表屏 ConsoleTableScreen(edu-management 全原生裁决的流水线首例)。
 * 端点(与 web edu/edu-management/attendance/PageClient、小程序 edu-mgmt-attendance 同源):
 *  - GET /api/edu-ai-management/attendance?date=YYYY-MM-DD[&status=] ⇒ { list: AttendanceRecord[] }
 *  - GET /api/edu-ai-management/attendance/stats?period=&startDate=&endDate[&classId=]
 *    ⇒ { total, attendanceRate, statusBreakdown, periodBreakdown }(统计区 + 趋势区的数据源)
 * 列表只收单日、无区间参数且分页上限 100,趋势按天逐次请求即 N+1 ⇒ 统计与趋势一律走 stats,
 * 端上只做二次聚合(算术单源 ../components/edu-attendance-stats.ts,后端一行不改)。
 *
 * 写接口契约(2026-11 收口,本端按此对齐):
 *  - POST check-in / batch-check-in **不再接受 status**,状态由服务端按该班 edu_attendance_rule
 *    + judgeStatus 现算;zod 会把端上硬塞的 status 静默 strip ⇒ 端上再传只是噪声,已删。
 *  - date 与 checkInTime 必须落**同一个上海业务日**:不带 checkInTime 时只允许当日(服务端取 now),
 *    跨日回填必须显式给该日内时刻 ⇒ 本屏没有时刻输入控件(交互形态只有 action sheet),
 *    故代签**限定当日**,非当日行当场拒发(不发出一条注定 400 的请求,§0.10)。
 *  - PUT check-out 的 date 是「记录定位键」(服务端写 checkOutTime=now 后重判状态,
 *    leave/absent 保留)⇒ 端上原样回发行自己的 date,不猜、不改写。
 * 三屏(教师/本人/孩子)共用的 attendanceBizDay / attendanceStatusTone / attendanceStatusLabel
 * 单源在 ../components/attendance-status(本文件 re-export 保持既有 import 路径不变)。
 */
import { errorMessageOr } from '@ihui/shared/utils/error-messages'
import { settleIfCurrent } from '@ihui/shared/utils/async-settle'
import { DIALOG_HEIGHT_RATIOS } from '../lib/dialog-geometry'
import { useDialogMaxHeightStyle } from '../lib/use-dialog-height'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { QrCode } from 'lucide-react-native'
import { useNavigation, type NavigationProp } from '@react-navigation/native'
import {
  eduAttendanceBatchCheckIn,
  eduAttendanceCheckIn,
  eduAttendanceCheckOut,
  eduAttendanceExport,
  eduAttendanceList,
  eduAttendanceRule,
  eduAttendanceRuleRotateQrSecret,
  eduAttendanceRuleSave,
  eduAttendanceStats,
} from '@ihui/api-client'
import { ConsoleTableScreen, type ConsoleColumn, type ConsoleRowView } from '@ihui/rn-app'
import { getTokens } from '@ihui/rn-app'
import { AppModal } from '../components/common/AppModal'
import { createAttendanceActionStyles } from './edu-attendance-action-styles'
import { Button, Input, Switch } from '@ihui/ui-native'
import { useShare } from '../share/share-service'
import { appAlert } from '../components/BottomPops'
import { File, Paths } from '../platform/fs'
import { AttendanceStatsPanel } from '../components/AttendanceStatsPanel'
import {
  attendanceBizDay,
  attendanceStatusLabel,
  attendanceStatusTone,
} from '../components/attendance-status'
import {
  attendanceStatsParams,
  firstAttendanceClassId,
  type AttendanceStatsPayload,
} from '../components/edu-attendance-stats'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import { tokens } from '../theme/active-tokens'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { toFriendlyOr } from '@ihui/shared/utils'
import {
  STROKE_WIDTH,
  ICON_SIZES,
  rnRadius,
  rnType,
  rnSpacing,
  rnCssLight,
} from '@ihui/design-tokens'

// 状态档三枚出口已提到端内单源(屏与统计面板共用,互相 import 会成环)——
// 三屏(本人/孩子)仍从本文件取,实现只有一份,这里只 re-export。
export { attendanceBizDay, attendanceStatusLabel, attendanceStatusTone }
export type { AttendanceBadgeTone } from '../components/attendance-status'

interface AttendanceRecord {
  id: string
  studentId: string
  /** 后端考勤行携带的班级归属;代签/签退/整班点名端点都以它为必填入参 */
  classId?: string | null
  date: string
  checkInTime: string | null
  checkOutTime: string | null
  /** 服务端按该班规则现算的只读投影(present/late/early/absent/leave);端上一律不自报 */
  status: string
  remark: string | null
}

/** 整班点名响应(契约字段逐字:created/skipped/missedIds) */
interface BatchCheckInResult {
  created: number
  skipped: number
  missedIds: string[]
}

interface AttendanceRuleDraft {
  classId: string
  lateAfter: string
  earlyBefore: string
  absentAfter: string
  enabled: boolean
}

const HH_MM_RE = /^([01]\d|2[0-3]):[0-5]\d$/

function EduAttendanceScreen() {
  const dialogMaxHeightStyle = useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.stats)
  const { t } = useI18n()
  const share = useShare()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp<RootStackParamList>>()
  const [rows, setRows] = useState<ConsoleRowView[]>([])
  /** 原始记录:写操作发起时按 id 取 studentId/classId/date,不复算、不本地造 */
  const [records, setRecords] = useState<AttendanceRecord[]>([])
  /** 写操作在途标记:按钮/行操作在请求期间一律拒绝再触发(不本地乐观改状态) */
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  /**
   * 统计区 + 趋势区的那一次 stats 取数(端点与参数单源在 ../components/edu-attendance-stats.ts)。
   * 刻意挂在列表回读之后、而不是另起一个独立 effect:两处各自取数必然出现两个不同时刻的分母,
   * 同批触发才能保证「清单是新的、统计也是新的」(与小程序侧 edu-mgmt-attendance/index.tsx 同做法)。
   */
  const [stats, setStats] = useState<AttendanceStatsPayload | null>(null)
  const [statsLoading, setStatsLoading] = useState(false)
  const [statsError, setStatsError] = useState('')
  /** seq 吃掉跨业务日/重入的竞态:回来的不是最新那一批 ⇒ 整批丢弃,不把旧日读数挂到新页面上 */
  const statsSeq = useRef(0)

  const loadStats = useCallback(
    async (list: AttendanceRecord[]): Promise<void> => {
      const seq = ++statsSeq.current
      setStatsLoading(true)
      setStatsError('')
      // 窗口起点算不出来(日键形状不合契约)⇒ 连请求都不发,只落一条常驻回显(§0.10)
      const params = attendanceStatsParams({
        date: attendanceBizDay(),
        classId: firstAttendanceClassId(list),
      })
      if (!params) {
        settleIfCurrent(statsSeq.current, seq, null, t('eduAttendance.loadStatsFailed'), setStats, setStatsError, setStatsLoading)
        return
      }
      try {
        const res = await eduAttendanceStats<AttendanceStatsPayload>(params)
        if (!res.success) {
          settleIfCurrent(statsSeq.current, seq, null, `${t('eduAttendance.loadStatsFailed')}:${res.error ?? '-'}`, setStats, setStatsError, setStatsLoading)
          return
        }
        settleIfCurrent(statsSeq.current, seq, res.data ?? null, '', setStats, setStatsError, setStatsLoading)
      } catch (e) {
        settleIfCurrent(statsSeq.current, seq, null, `${t('eduAttendance.loadStatsFailed')}:${errorMessageOr(e, '-')}`, setStats, setStatsError, setStatsLoading)
      }
    },
    [t],
  )

  const tk = getTokens(resolvedTheme)
  const action = createAttendanceActionStyles(tk)

  const statusLabel = useCallback((s: string) => attendanceStatusLabel(t, s), [t])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await eduAttendanceList<{ list: AttendanceRecord[] }>({
        date: attendanceBizDay(),
      })
      if (!res.success) throw new Error(res.error || 'load failed')
      const list = res.data?.list ?? []
      setRecords(list)
      setRows(
        list.map((r) => ({
          id: r.id,
          cells: {
            student: r.studentId,
            status: statusLabel(r.status),
            checkIn: r.checkInTime?.slice(11, 16) ?? '—',
            checkOut: r.checkOutTime?.slice(11, 16) ?? '—',
            remark: r.remark ?? '',
          },
          badgeTone: attendanceStatusTone(r.status),
        })),
      )
      // 统计/趋势与列表同批触发,但**不 await**:列表先上屏,统计到货再补两张卡片;
      // 统计失败只由面板常驻回显,不把整页拖成错误态(与小程序侧同一条纪律)。
      void loadStats(list)
    } catch (e) {
      setError(toFriendlyOr(e, t('common.loadFailed')))
    } finally {
      setLoading(false)
    }
  }, [loadStats, statusLabel, t])

  useEffect(() => {
    void load()
  }, [load])

  /**
   * 行 id → 原始记录(发起写操作时取 studentId/classId/date,不复算、不本地造)。
   * useMemo 是必需而非性能优化:它是下面 useCallback(依赖 recordById)的引用稳定前提,
   * 每次渲染新建 Map 会让该回调的依赖逐渲染变化(exhaustive-deps 实测告警,且破坏 memo 语义)。
   */
  const recordById = useMemo(() => new Map(records.map((r) => [r.id, r])), [records])

  /** 整班点名候选班级 = 当日列表里去重后的 classId(不新增取数端点);用 useMemo 的理由同上(依赖 classIds)。 */
  const classIds = useMemo(
    () => [...new Set(records.map((r) => r.classId).filter((c): c is string => !!c))],
    [records],
  )

  /**
   * 教师代签/签退:成功后重新 GET 列表,以服务端回读为准(不做本地乐观更新)。
   * 契约(2026-11 收口):POST check-in {studentId,classId,date}、PUT check-out 同三键;
   * **没有 status**(状态服务端现算),check-in 的 date 只能是当前上海业务日(不带 checkInTime
   * 时服务端取 now;跨日回填须显式给该日内时刻,本屏无时刻输入控件 ⇒ 当场拒发并点名)。
   */
  const runRowAction = useCallback(
    async (record: AttendanceRecord, kind: 'check-in' | 'check-out') => {
      if (busy) return
      if (!record.classId) {
        appAlert(t('eduAttendance.title'), t('eduAttendance.needClassId'))
        return
      }
      const rowDay = record.date?.slice(0, 10) ?? ''
      const bizDay = attendanceBizDay()
      if (kind === 'check-in' && rowDay !== bizDay) {
        // 非当日行(取数与点击之间跨了业务日,或列表被换成历史日)⇒ 不发注定 400 的请求
        appAlert(t('eduAttendance.title'), t('eduAttendance.onlyTodayCheckIn'))
        return
      }
      setBusy(true)
      try {
        const payload = {
          studentId: record.studentId,
          classId: record.classId,
          // 签退的 date 是记录定位键(服务端写 checkOutTime=now 后按规则重判状态)
          // ⇒ 原样回发行自己的业务日,不改写成"今天"
          date: kind === 'check-in' ? bizDay : rowDay,
        }
        const res =
          kind === 'check-in'
            ? await eduAttendanceCheckIn(payload)
            : await eduAttendanceCheckOut(payload)
        appAlert(
          t('eduAttendance.title'),
          res.success
            ? t('eduAttendance.actionDone')
            : `${t('eduAttendance.actionFailed')}:${res.error ?? '-'}`,
        )
        if (res.success) await load()
      } catch (e) {
        appAlert(
          t('eduAttendance.title'),
          `${t('eduAttendance.actionFailed')}:${errorMessageOr(e, '-')}`,
        )
      } finally {
        setBusy(false)
      }
    },
    [busy, load, t],
  )

  const onRowPress = useCallback(
    (row: ConsoleRowView) => {
      const record = recordById.get(row.id)
      if (!record) return
      void appAlert(record.studentId, t('eduAttendance.chooseAction'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('eduAttendance.checkIn'), onPress: () => void runRowAction(record, 'check-in') },
        {
          text: t('eduAttendance.checkOut'),
          onPress: () => void runRowAction(record, 'check-out'),
        },
      ])
    },

    [recordById, runRowAction, t],
  )

  /** 整班点名:POST .../batch-check-in {classId,date} ⇒ {created,skipped,missedIds}(无 status,状态服务端现算) */
  const runBatch = useCallback(
    async (classId: string) => {
      if (busy) return
      setBusy(true)
      try {
        const res = await eduAttendanceBatchCheckIn<BatchCheckInResult>({
          classId,
          date: attendanceBizDay(),
        })
        if (res.success && res.data) {
          appAlert(
            t('eduAttendance.batchTitle'),
            t('eduAttendance.batchResult', {
              created: res.data.created,
              skipped: res.data.skipped,
              missed: res.data.missedIds?.length ?? 0,
            }),
          )
          await load()
        } else {
          appAlert(
            t('eduAttendance.batchTitle'),
            `${t('eduAttendance.actionFailed')}:${res.error ?? '-'}`,
          )
        }
      } catch (e) {
        appAlert(
          t('eduAttendance.batchTitle'),
          `${t('eduAttendance.actionFailed')}:${errorMessageOr(e, '-')}`,
        )
      } finally {
        setBusy(false)
      }
    },
    [busy, load, t],
  )

  const openBatch = useCallback(() => {
    if (classIds.length === 0) {
      appAlert(t('eduAttendance.batchTitle'), t('eduAttendance.noClass'))
      return
    }
    void appAlert(t('eduAttendance.batchTitle'), t('eduAttendance.chooseClass'), [
      { text: t('common.cancel'), style: 'cancel' },
      ...classIds.map((classId) => ({ text: classId, onPress: () => void runBatch(classId) })),
    ])
  }, [classIds, runBatch, t])

  /**
   * 导出考勤 CSV（端点 GET /attendance/export，参数 classId+startDate+endDate+format=csv，
   * 后端带 BOM）。手机端把文本落到缓存目录再交系统分享 —— 没有桌面下载目录，只能这样交给用户。
   */
  const runExport = useCallback(
    async (classId: string) => {
      const day = attendanceBizDay()
      try {
        const blob = (await eduAttendanceExport({
          classId,
          startDate: day,
          endDate: day,
          format: 'csv',
        })) as unknown as Blob
        const text = await blob.text()
        const name = `attendance-${classId}-${day}.csv`
        const file = new File(Paths.cache, name)
        if (file.exists) file.delete()
        file.create()
        file.write(text)
        // 统一分享:导出属于独立文件动作,直达系统渠道;iOS 走文件,Android 退化成纯文本
        await share({ title: name, text, fileUri: file.uri }, { channel: 'system' })
      } catch (e) {
        appAlert(
          t('eduAttendance.exportTitle'),
          `${t('eduAttendance.exportFailed')}:${errorMessageOr(e, '-')}`,
        )
      }
    },
    [share, t],
  )

  const openExport = useCallback(() => {
    if (classIds.length === 0) {
      appAlert(t('eduAttendance.exportTitle'), t('eduAttendance.noClass'))
      return
    }
    void appAlert(t('eduAttendance.exportTitle'), t('eduAttendance.chooseClass'), [
      { text: t('common.cancel'), style: 'cancel' },
      ...classIds.map((classId) => ({ text: classId, onPress: () => void runExport(classId) })),
    ])
  }, [classIds, runExport, t])

  /** 轮换扫码密钥（POST .../rule/rotate-qr-secret）：旧码立即失效，必须二次确认后才发 */
  const runRotate = useCallback(
    async (classId: string) => {
      try {
        const res = await eduAttendanceRuleRotateQrSecret({ classId })
        appAlert(
          t('eduAttendance.ruleTitle'),
          res.success
            ? t('eduAttendance.rotateDone')
            : `${t('eduAttendance.actionFailed')}:${res.error ?? '-'}`,
        )
      } catch (e) {
        appAlert(
          t('eduAttendance.ruleTitle'),
          `${t('eduAttendance.actionFailed')}:${errorMessageOr(e, '-')}`,
        )
      }
    },
    [t],
  )

  /** 查看该班考勤规则并可在端内修改保存（对齐 web AttendanceRulePanel 的 PUT 体） */
  const [ruleDraft, setRuleDraft] = useState<AttendanceRuleDraft | null>(null)
  const [ruleSaving, setRuleSaving] = useState(false)

  const saveRule = useCallback(async () => {
    if (!ruleDraft || ruleSaving) return
    const fields = ['lateAfter', 'earlyBefore', 'absentAfter'] as const
    const body: Record<string, unknown> = { classId: ruleDraft.classId, enabled: ruleDraft.enabled }
    for (const field of fields) {
      const raw = ruleDraft[field].trim()
      if (!raw) continue
      if (!HH_MM_RE.test(raw)) {
        appAlert(t('eduAttendance.ruleSaveFailed'), t('eduAttendance.ruleFormHint'))
        return
      }
      body[field] = raw
    }
    setRuleSaving(true)
    try {
      const res = await eduAttendanceRuleSave({ ...body })
      if (!res.success) throw new Error(res.error || t('eduAttendance.ruleSaveFailed'))
      setRuleDraft(null)
      appAlert(t('eduAttendance.ruleTitle'), t('eduAttendance.ruleSaved'))
    } catch (e) {
      appAlert(
        t('eduAttendance.ruleSaveFailed'),
        errorMessageOr(e, t('eduAttendance.ruleSaveFailed')),
      )
    } finally {
      setRuleSaving(false)
    }
  }, [ruleDraft, ruleSaving, t])

  const openRuleForm = useCallback(
    (
      classId: string,
      rule: {
        lateAfter: string | null
        earlyBefore: string | null
        absentAfter: string | null
        enabled: boolean
      } | null,
    ) => {
      setRuleDraft({
        classId,
        lateAfter: rule?.lateAfter ?? '',
        earlyBefore: rule?.earlyBefore ?? '',
        absentAfter: rule?.absentAfter ?? '',
        enabled: rule?.enabled ?? true,
      })
    },
    [],
  )

  const loadRuleFor = useCallback(
    async (classId: string) => {
      try {
        const res = await eduAttendanceRule<{
          rule: {
            lateAfter: string | null
            earlyBefore: string | null
            absentAfter: string | null
            enabled: boolean
            qrSecretConfigured: boolean
          } | null
        }>({ classId })
        if (!res.success) {
          appAlert(
            t('eduAttendance.ruleTitle'),
            `${t('eduAttendance.actionFailed')}:${res.error ?? '-'}`,
          )
          return
        }
        const rule = res.data?.rule
        if (!rule) {
          openRuleForm(classId, null)
          return
        }
        const body = [
          `${t('eduAttendance.ruleLateAfter')}: ${rule.lateAfter ?? '-'}`,
          `${t('eduAttendance.ruleEarlyBefore')}: ${rule.earlyBefore ?? '-'}`,
          `${t('eduAttendance.ruleAbsentAfter')}: ${rule.absentAfter ?? '-'}`,
          rule.enabled ? t('eduAttendance.ruleEnabled') : t('eduAttendance.ruleDisabled'),
          rule.qrSecretConfigured
            ? t('eduAttendance.qrSecretReady')
            : t('eduAttendance.qrSecretMissing'),
          t('eduAttendance.ruleEditHint'),
        ].join('\n')
        appAlert(t('eduAttendance.ruleTitle'), body, [
          { text: t('common.cancel'), style: 'cancel' },
          {
            text: t('eduAttendance.rotateQr'),
            onPress: () =>
              void appAlert(t('eduAttendance.rotateQr'), t('eduAttendance.rotateConfirm'), [
                { text: t('common.cancel'), style: 'cancel' },
                { text: t('common.confirm'), onPress: () => void runRotate(classId) },
              ]),
          },
          {
            text: t('eduAttendance.ruleSave'),
            onPress: () => openRuleForm(classId, rule),
          },
        ])
      } catch (e) {
        appAlert(
          t('eduAttendance.ruleTitle'),
          `${t('eduAttendance.actionFailed')}:${errorMessageOr(e, '-')}`,
        )
      }
    },
    [openRuleForm, runRotate, t],
  )

  const openRule = useCallback(() => {
    if (classIds.length === 0) {
      appAlert(t('eduAttendance.ruleTitle'), t('eduAttendance.noClass'))
      return
    }
    void appAlert(t('eduAttendance.ruleTitle'), t('eduAttendance.chooseClass'), [
      { text: t('common.cancel'), style: 'cancel' },
      ...classIds.map((classId) => ({ text: classId, onPress: () => void loadRuleFor(classId) })),
    ])
  }, [classIds, loadRuleFor, t])

  const columns: ConsoleColumn[] = [
    { key: 'student', title: t('eduAttendance.student'), render: 'mono', flex: 2 },
    { key: 'status', title: t('eduAttendance.statusTitle'), render: 'badge' },
    { key: 'checkIn', title: t('eduAttendance.checkIn') },
    { key: 'checkOut', title: t('eduAttendance.checkOut') },
    { key: 'remark', title: t('eduAttendance.remark'), flex: 2 },
  ]

  return (
    <View style={action.shell}>
      <Button variant="default" size="regular" onPress={openBatch} style={action.primaryBtn}>
        <Text style={action.primaryBtnText}>{t('eduAttendance.batchTitle')}</Text>
      </Button>
      {/* 扫码签到「出码」入口:教师选班 → 展示 60s TTL 载荷二维码(屏实现见 EduAttendanceQrScreen) */}
      <Button
        variant="secondary"
        size="regular"
        onPress={() => navigation.navigate('EduAttendanceQr')}
        style={action.secondaryBtn}
      >
        <QrCode size={ICON_SIZES.md} color={tk.text.primary} />
        <Text style={action.secondaryBtnText}>{t('eduAttendance.qrEntry')}</Text>
      </Button>
      {/* 请假审批入口:与 web 考勤页「请假」Tab 同一端点族(列表/通过/驳回/删除) */}
      <Button
        variant="secondary"
        size="regular"
        onPress={() => navigation.navigate('EduLeave')}
        style={action.secondaryBtn}
      >
        <Text style={action.secondaryBtnText}>{t('eduAttendance.leaveTitle')}</Text>
      </Button>
      {/* 导出 CSV:web ExportButton 同端点(classId+startDate+endDate+format=csv),落盘后交系统分享 */}
      <Button variant="secondary" size="regular" onPress={openExport} style={action.secondaryBtn}>
        <Text style={action.secondaryBtnText}>{t('eduAttendance.exportCsv')}</Text>
      </Button>
      {/* 考勤规则:web AttendanceRulePanel 的同一条读投影、端内编辑保存与轮换扫码密钥 */}
      <Button variant="secondary" size="regular" onPress={openRule} style={action.secondaryBtn}>
        <Text style={action.secondaryBtnText}>{t('eduAttendance.ruleTitle')}</Text>
      </Button>
      {/* 统计区 + 趋势区:与 web 统计 Tab / 小程序面板同一份数据源、同一档形态。
          RN 侧 ConsoleTableScreen 自带滚动且无可插槽位 ⇒ 本端用限高滚动区承载同一份内容
          (平台独占形态差异,内容/取数/档位三样都对齐)。 */}
      <ScrollView
        style={[styles.statsArea, dialogMaxHeightStyle]}
        showsVerticalScrollIndicator={false}
      >
        <AttendanceStatsPanel
          payload={stats}
          loading={statsLoading}
          error={statsError}
          t={t}
          colorScheme={resolvedTheme}
        />
      </ScrollView>
      <ConsoleTableScreen
        t={t}
        colorScheme={resolvedTheme}
        onBack={() => navigation.goBack()}
        title={t('eduAttendance.title')}
        columns={columns}
        rows={rows}
        loading={loading}
        error={error}
        onRetry={() => void load()}
        onRefresh={() => void load()}
        onRowPress={onRowPress}
      />
      <AppModal
        sameWindow
        visible={ruleDraft !== null}
        variant="fade"
        onRequestClose={() => {
          if (!ruleSaving) setRuleDraft(null)
        }}
      >
        <View style={styles.modalBackdrop}>
          {ruleDraft ? (
            <View
              style={[
                styles.modalCard,
                { backgroundColor: tk.surface.card, borderColor: tk.line.container },
              ]}
            >
              <Text style={[styles.modalTitle, { color: tk.text.primary }]}>
                {t('eduAttendance.ruleTitle')} · {ruleDraft.classId}
              </Text>
              {(
                [
                  ['lateAfter', 'eduAttendance.ruleLateAfter'],
                  ['earlyBefore', 'eduAttendance.ruleEarlyBefore'],
                  ['absentAfter', 'eduAttendance.ruleAbsentAfter'],
                ] as const
              ).map(([field, labelKey]) => (
                <View key={field} style={styles.field}>
                  <Text style={[styles.fieldLabel, { color: tk.text.secondary }]}>
                    {t(labelKey)}
                  </Text>
                  <Input
                    value={ruleDraft[field]}
                    onChangeText={(v) =>
                      setRuleDraft((cur) => (cur ? { ...cur, [field]: v } : cur))
                    }
                    placeholder="HH:MM"
                    accessibilityLabel={t(labelKey)}
                    autoCapitalize="none"
                  />
                </View>
              ))}
              <View style={styles.switchRow}>
                <Text style={[styles.fieldLabel, { color: tk.text.primary }]}>
                  {t('eduAttendance.ruleEnabledLabel')}
                </Text>
                <Switch
                  checked={ruleDraft.enabled}
                  onCheckedChange={(v) =>
                    setRuleDraft((cur) => (cur ? { ...cur, enabled: v } : cur))
                  }
                />
              </View>
              <Text style={[styles.modalHint, { color: tk.text.tertiary }]}>
                {t('eduAttendance.ruleFormHint')}
              </Text>
              <View style={styles.modalActions}>
                <Button variant="outline" onPress={() => setRuleDraft(null)} disabled={ruleSaving}>
                  {t('common.cancel')}
                </Button>
                <Button onPress={() => void saveRule()} disabled={ruleSaving}>
                  {ruleSaving ? t('common.loading') : t('eduAttendance.ruleSave')}
                </Button>
              </View>
            </View>
          ) : null}
        </View>
      </AppModal>
    </View>
  )
}

/**
 * 屏内专属:统计/趋势的限高滚动区(动作区样式见 edu-attendance-action-styles)。
 * 变量名保留 styles —— dialog-geometry 回归台账按 styles.statsArea 这个键名盯它。
 * 上限是真上限,不是偏好值 —— 内容再长也不把下面的清单挤出屏幕。
 */
const styles = StyleSheet.create({
  statsArea: { flexGrow: 0, maxHeight: undefined },
  modalBackdrop: {
    alignItems: 'center',
    backgroundColor: rnCssLight.black45,
    flex: 1,
    justifyContent: 'center',
    padding: rnSpacing['2xl'],
  },
  modalCard: {
    borderRadius: rnRadius.lg,
    borderWidth: STROKE_WIDTH.hairline,
    borderColor: tokens.line.container,
    gap: rnSpacing.md,
    maxWidth: 420,
    padding: rnSpacing.xl,
    width: '100%',
  },
  modalTitle: { ...rnType.title },
  field: { gap: rnSpacing['xs-loose'] },
  fieldLabel: { ...rnType.bodySm },
  switchRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: rnSpacing.xs,
  },
  modalHint: { ...rnType.label },
  modalActions: {
    flexDirection: 'row',
    gap: rnSpacing.md,
    justifyContent: 'flex-end',
    paddingTop: rnSpacing.xs,
  },
})

export default EduAttendanceScreen
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
