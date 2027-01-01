// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import type { EChartsOption } from 'echarts'
import {
  CHART_AMBER,
  CHART_CYAN,
  CHART_GREEN,
  CHART_RED,
  CHART_VIOLET,
  TYPE_STEPS,
  chartAxis,
  chartBg,
  chartText,
  rnRadius,
  withAlpha,
} from '@ihui/design-tokens'

import { IHUI_STATIC_FONT_STACK } from '@ihui/shared/design/static-html-fonts'

import { tzParts } from './data-time'
import { AXIS, fg, seriesGlow } from './chart-theme'
import type {
  BusinessSnapshot,
  EdgeSnapshot,
  HostSnapshot,
  HttpSnapshot,
  TrafficSnapshot,
  TrendPayload,
} from './wallboard-types'

interface WallboardChartOptionsInput {
  trend: TrendPayload | undefined
  host: HostSnapshot | null
  http: HttpSnapshot | null
  traffic: TrafficSnapshot | null
  biz: BusinessSnapshot | null
  edge: EdgeSnapshot | null
  isDark: boolean
  locale: string
  now: Date
  t: (key: string, values?: Record<string, string | number>) => string
}

export function useWallboardChartOptions({
  trend,
  host,
  http,
  traffic,
  biz,
  edge,
  isDark,
  locale,
  now,
  t,
}: WallboardChartOptionsInput) {
  // ---------- 图表 option ----------
  const trendOption = React.useMemo<EChartsOption>(() => {
    const labels = (trend?.qps ?? []).map(([ts]) =>
      new Date(ts).toLocaleTimeString(locale, {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }),
    )
    // 错误率与 P95 量纲差三个数量级:共用一个右轴时错误率恒贴底(实测不可见)。
    // 错误率走隐藏的第三轴(0..实测峰值×1.2),只由 tooltip 读数,不占轴标签。
    const errPctMax = Math.max(0.1, ...(trend?.errRate ?? []).map(([, v]) => v * 100)) * 1.2
    return {
      grid: { left: 42, right: 46, top: 26, bottom: 22 },
      legend: {
        data: [t('legendQps'), t('legendErrRate'), t('legendP95')],
        textStyle: { color: chartText(isDark), fontSize: TYPE_STEPS.badge.size },
        top: 0,
        itemWidth: 14,
      },
      tooltip: {
        trigger: 'axis',
        backgroundColor: chartBg(isDark),
        borderColor: chartAxis(isDark), // stroke-exempt: 图表坐标轴配置(数据可视化,非 UI 容器描边)
        textStyle: { color: fg(isDark), fontSize: TYPE_STEPS.caption.size },
      },
      xAxis: { type: 'category', data: labels, ...AXIS(isDark), boundaryGap: false },
      yAxis: [
        {
          type: 'value',
          name: t('axisReqPerSec'),
          nameTextStyle: { color: chartText(isDark) },
          ...AXIS(isDark),
        },
        {
          type: 'value',
          name: t('axisPctMs'),
          nameTextStyle: { color: chartText(isDark) },
          ...AXIS(isDark),
          splitLine: { show: false },
        },
        {
          type: 'value',
          min: 0,
          max: Number(errPctMax.toFixed(3)),
          show: false,
        },
      ],
      series: [
        {
          name: t('legendQps'),
          type: 'line',
          smooth: true,
          showSymbol: false,
          data: (trend?.qps ?? []).map(([, v]) => Number(v.toFixed(2))),
          tooltip: { valueFormatter: (v) => `${v} ${t('axisReqPerSec')}` },
          ...seriesGlow(CHART_CYAN),
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: withAlpha(CHART_CYAN, 0.35) },
                { offset: 1, color: withAlpha(CHART_CYAN, 0.02) },
              ],
            },
          },
        },
        {
          name: t('legendErrRate'),
          type: 'line',
          yAxisIndex: 2,
          smooth: true,
          showSymbol: false,
          data: (trend?.errRate ?? []).map(([, v]) => Number((v * 100).toFixed(3))),
          // 轴被隐藏(错误率走独立刻度),数值只能从 tooltip 读 ⇒ 必须带百分号。
          tooltip: { valueFormatter: (v) => `${v}%` },
          ...seriesGlow(CHART_RED),
        },
        {
          name: t('legendP95'),
          type: 'line',
          yAxisIndex: 1,
          smooth: true,
          showSymbol: false,
          data: (trend?.p95Ms ?? []).map(([, v]) => Number(v.toFixed(1))),
          tooltip: { valueFormatter: (v) => `${v} ${t('unitMs')}` },
          ...seriesGlow(CHART_AMBER),
        },
      ],
    }
  }, [trend, locale, t, isDark])

  const gaugeOption = React.useMemo<EChartsOption>(() => {
    // 仪表读数:null(数据源不可达)显示「—」而不是 0%(0% 会被读成「空闲且健康」)
    const cpuValue =
      typeof host?.cpuPct === 'number' && Number.isFinite(host.cpuPct) ? host.cpuPct : null
    const memValue =
      typeof host?.memPct === 'number' && Number.isFinite(host.memPct) ? host.memPct : null
    // 与磁盘/迷你条同一套阈值语义:70% 转琥珀、90% 转红;无读数时保留基色(进度环本身不画)。
    const meterColor = (v: number | null, base: string) =>
      v === null ? base : v >= 90 ? CHART_RED : v >= 70 ? CHART_AMBER : base
    return {
      series: [
        {
          type: 'gauge',
          center: ['25%', '56%'],
          radius: '78%',
          startAngle: 210,
          endAngle: -30,
          min: 0,
          max: 100,
          // progress.show 必须常开:ECharts 6 的 GaugeView 在同实例上从 show:false 切到 true 时
          // 会访问尚未初始化的 _progressEls 并抛错。无读数时 value=0,弧长为 0 天然不可见,
          // detail 仍显示「—」,视觉上同样不画进度环。
          progress: {
            show: true,
            width: 8,
            itemStyle: { color: meterColor(cpuValue, CHART_CYAN) },
          },
          axisLine: { lineStyle: { width: 8, color: [[1, chartAxis(isDark)]] } },
          axisTick: { show: false },
          splitLine: { show: false },
          axisLabel: { show: false },
          pointer: { show: false },
          anchor: { show: false },
          title: {
            offsetCenter: [0, '34%'],
            color: chartText(isDark),
            fontSize: TYPE_STEPS.caption.size,
          },
          detail: {
            valueAnimation: true,
            offsetCenter: [0, '2%'],
            color: cpuValue === null ? chartText(isDark) : fg(isDark),
            fontSize: TYPE_STEPS.headline.size,
            // 统一项目字体：大屏 KPI 数字同样使用 HarmonyOS Sans SC
            fontFamily: IHUI_STATIC_FONT_STACK,
            formatter: cpuValue === null ? () => '—' : '{value}%',
          },
          data: [{ value: cpuValue ?? 0, name: t('gaugeCpu') }],
        },
        {
          type: 'gauge',
          center: ['75%', '56%'],
          radius: '78%',
          startAngle: 210,
          endAngle: -30,
          min: 0,
          max: 100,
          // 同 CPU 仪表:常开 progress.show 规避 ECharts 6 空 _progressEls 更新异常;无读数弧长为 0。
          progress: {
            show: true,
            width: 8,
            itemStyle: { color: meterColor(memValue, CHART_VIOLET) },
          },
          axisLine: { lineStyle: { width: 8, color: [[1, chartAxis(isDark)]] } },
          axisTick: { show: false },
          splitLine: { show: false },
          axisLabel: { show: false },
          pointer: { show: false },
          anchor: { show: false },
          title: {
            offsetCenter: [0, '34%'],
            color: chartText(isDark),
            fontSize: TYPE_STEPS.caption.size,
          },
          detail: {
            valueAnimation: true,
            offsetCenter: [0, '2%'],
            color: memValue === null ? chartText(isDark) : fg(isDark),
            fontSize: TYPE_STEPS.headline.size,
            // 统一项目字体：大屏 KPI 数字同样使用 HarmonyOS Sans SC
            fontFamily: IHUI_STATIC_FONT_STACK,
            formatter: memValue === null ? () => '—' : '{value}%',
          },
          data: [{ value: memValue ?? 0, name: t('gaugeMem') }],
        },
      ],
    }
  }, [host?.cpuPct, host?.memPct, t, isDark])

  const statusOption = React.useMemo<EChartsOption>(() => {
    const klassColor: Record<string, string> = {
      '2xx': CHART_GREEN,
      '3xx': CHART_CYAN,
      '4xx': CHART_AMBER,
      '5xx': CHART_RED,
      other: chartText(isDark),
    }
    // 横向条形替代环图:2xx 常占 99%+,环图里 3/4/5xx 只剩肉眼不可辨的细缝,标签还得靠
    // 引线挤出图外互相压字;逐行条形的长度差异 + 端点数字都能直接读。
    const rows = (http?.statusRates ?? []).filter((s) => s.rate > 0)
    const total = rows.reduce((acc, s) => acc + s.rate, 0)
    // y 轴自下而上排列,倒序后 2xx 落在最上方(占比最大的先读到)。
    const ordered = [...rows].reverse()
    const data = ordered.map((s) => ({
      value: total > 0 ? Number(((s.rate / total) * 100).toFixed(2)) : 0,
      itemStyle: { color: klassColor[s.klass] ?? chartText(isDark), borderRadius: rnRadius.xs },
    }))
    return {
      grid: { left: 44, right: 56, top: 10, bottom: 20 },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: chartBg(isDark),
        borderColor: chartAxis(isDark), // stroke-exempt: 图表坐标轴配置(数据可视化,非 UI 容器描边)
        textStyle: { color: fg(isDark), fontSize: TYPE_STEPS.caption.size },
        valueFormatter: (v) => `${v}%`,
      },
      xAxis: {
        type: 'value',
        min: 0,
        max: 100,
        ...AXIS(isDark),
        axisLabel: {
          color: chartText(isDark),
          fontSize: TYPE_STEPS.badge.size,
          formatter: '{value}%',
        },
      },
      yAxis: {
        type: 'category',
        data: ordered.map((s) => s.klass),
        ...AXIS(isDark),
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { show: false },
      },
      series: [
        {
          type: 'bar',
          data,
          barWidth: 14,
          label: {
            show: true,
            position: 'right',
            color: chartText(isDark),
            fontSize: TYPE_STEPS.badge.size,
            formatter: '{c}%',
          },
        },
      ],
    }
  }, [http?.statusRates, isDark])

  // 主机 CPU / 内存走势(补齐 trend.cpuPct / trend.memPct 两个已返回未上屏的序列)
  const hostTrendOption = React.useMemo<EChartsOption>(() => {
    const labels = (trend?.cpuPct ?? []).map(([ts]) =>
      new Date(ts).toLocaleTimeString(locale, {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }),
    )
    return {
      grid: { left: 34, right: 34, top: 22, bottom: 18 },
      legend: {
        data: [t('cpuLegend'), t('memLegend')],
        textStyle: { color: chartText(isDark), fontSize: TYPE_STEPS.badge.size },
        top: 0,
        itemWidth: 12,
      },
      tooltip: {
        trigger: 'axis',
        backgroundColor: chartBg(isDark),
        borderColor: chartAxis(isDark), // stroke-exempt: 图表坐标轴配置(数据可视化,非 UI 容器描边)
        textStyle: { color: fg(isDark), fontSize: TYPE_STEPS.caption.size },
      },
      xAxis: {
        type: 'category',
        data: labels,
        ...AXIS(isDark),
        boundaryGap: false,
        axisLabel: { show: false },
      },
      yAxis: {
        type: 'value',
        min: 0,
        max: 100,
        splitNumber: 2,
        ...AXIS(isDark),
        axisLabel: { color: chartText(isDark), fontSize: TYPE_STEPS.badge.size },
        splitLine: { show: false },
      },
      series: [
        {
          name: t('cpuLegend'),
          type: 'line',
          smooth: true,
          showSymbol: false,
          data: (trend?.cpuPct ?? []).map(([, v]) => Number(v.toFixed(2))),
          tooltip: { valueFormatter: (v) => `${v}%` },
          // 90% 是仪表转红的同一道线,画出来让「离红线还有多远」不必心算。
          markLine: {
            silent: true,
            symbol: 'none',
            label: { show: false },
            lineStyle: { color: withAlpha(CHART_RED, 0.55), type: 'dashed', width: 1 },
            data: [{ yAxis: 90 }],
          },
          ...seriesGlow(CHART_CYAN),
        },
        {
          name: t('memLegend'),
          type: 'line',
          smooth: true,
          showSymbol: false,
          data: (trend?.memPct ?? []).map(([, v]) => Number(v.toFixed(2))),
          tooltip: { valueFormatter: (v) => `${v}%` },
          ...seriesGlow(CHART_VIOLET),
        },
      ],
    }
  }, [trend, locale, t, isDark])

  // 只画到今天当前小时:把未到的时段画成 0 柱会被读成「这些时段没有流量」。
  const nowHour = tzParts(now).hour
  const hourlyOption = React.useMemo<EChartsOption>(() => {
    const hours = Array.from({ length: nowHour + 1 }, (_, i) => String(i).padStart(2, '0'))
    const byHour = new Map((trend?.hourlyCalls ?? []).map((r) => [r.hour, r.calls]))
    return {
      grid: { left: 40, right: 12, top: 16, bottom: 22 },
      tooltip: {
        trigger: 'axis',
        backgroundColor: chartBg(isDark),
        borderColor: chartAxis(isDark), // stroke-exempt: 图表坐标轴配置(数据可视化,非 UI 容器描边)
        textStyle: { color: fg(isDark), fontSize: TYPE_STEPS.caption.size },
      },
      xAxis: { type: 'category', data: hours, ...AXIS(isDark) },
      yAxis: { type: 'value', ...AXIS(isDark) },
      series: [
        {
          type: 'bar',
          // 最后一根 = 当前小时(未来时段已截掉),单独用纯色提亮,方便一眼定位「现在」。
          data: hours.map((h, i) => ({
            value: byHour.get(h) ?? 0,
            ...(i === hours.length - 1 ? { itemStyle: { color: CHART_CYAN } } : {}),
          })),
          barWidth: '62%',
          tooltip: { valueFormatter: (v) => `${Number(v).toLocaleString(locale)} ${t('unitPv')}` },
          itemStyle: {
            borderRadius: [2, 2, 0, 0],
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: withAlpha(CHART_CYAN, 0.95) },
                { offset: 1, color: withAlpha(CHART_CYAN, 0.15) },
              ],
            },
          },
        },
      ],
    }
  }, [trend?.hourlyCalls, isDark, nowHour, t, locale])

  /**
   * 分时访问(滚动 24h,visit_logs 口径):与上面「今日分时调用」不是同一条腿 ——
   * 那条是当日累计、未来小时不得画 0 柱;这条窗口内 24 个桶各出现一次,
   * 空桶是该小时真没人(服务端不出空桶 ⇒ 只画回来的桶)。
   */
  const visitsHourlyOption = React.useMemo<EChartsOption>(() => {
    const rows = traffic?.pageHourly ?? []
    return {
      grid: { left: 36, right: 12, top: 18, bottom: 20 },
      tooltip: {
        trigger: 'axis',
        backgroundColor: chartBg(isDark),
        borderColor: chartAxis(isDark), // stroke-exempt: 图表坐标轴配置(数据可视化,非 UI 容器描边)
        textStyle: { color: fg(isDark), fontSize: TYPE_STEPS.caption.size },
      },
      legend: {
        top: 0,
        right: 0,
        itemWidth: 8,
        itemHeight: 8,
        textStyle: { color: chartText(isDark), fontSize: TYPE_STEPS.badge.size },
        data: [t('visitHourlyPv'), t('visitHourlyUv')],
      },
      xAxis: { type: 'category', data: rows.map((r) => r.hour), ...AXIS(isDark) },
      yAxis: { type: 'value', ...AXIS(isDark) },
      series: [
        {
          name: t('visitHourlyPv'),
          type: 'line',
          smooth: true,
          showSymbol: false,
          data: rows.map((r) => r.pv),
          lineStyle: { width: 1.5 },
          areaStyle: { opacity: 0.12 },
        },
        {
          name: t('visitHourlyUv'),
          type: 'line',
          smooth: true,
          showSymbol: false,
          data: rows.map((r) => r.uv),
          lineStyle: { width: 1.5 },
        },
      ],
    }
  }, [traffic?.pageHourly, isDark, t])

  const modelOption = React.useMemo<EChartsOption>(() => {
    const models = [...(biz?.llmTopModels ?? [])].reverse()
    return {
      grid: { left: 8, right: 40, top: 6, bottom: 6, containLabel: true },
      tooltip: {
        backgroundColor: chartBg(isDark),
        borderColor: chartAxis(isDark), // stroke-exempt: 图表坐标轴配置(数据可视化,非 UI 容器描边)
        textStyle: { color: fg(isDark), fontSize: TYPE_STEPS.caption.size },
      },
      xAxis: {
        type: 'value',
        ...AXIS(isDark),
        splitLine: { show: false },
        axisLabel: { show: false },
      },
      yAxis: {
        type: 'category',
        data: models.map((m) => m.model),
        ...AXIS(isDark),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          color: chartText(isDark),
          fontSize: TYPE_STEPS.badge.size,
          width: 120,
          overflow: 'truncate',
        },
      },
      series: [
        {
          type: 'bar',
          data: models.map((m) => m.calls),
          barWidth: 12,
          tooltip: { valueFormatter: (v) => `${Number(v).toLocaleString(locale)} ${t('unitPv')}` },
          label: {
            show: true,
            position: 'right',
            color: chartText(isDark),
            fontSize: TYPE_STEPS.badge.size,
          },
          itemStyle: {
            borderRadius: [0, 6, 6, 0],
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 1,
              y2: 0,
              colorStops: [
                { offset: 0, color: withAlpha(CHART_VIOLET, 0.35) },
                { offset: 1, color: CHART_VIOLET },
              ],
            },
          },
        },
      ],
    }
  }, [biz?.llmTopModels, isDark, t, locale])

  // 近 7 日签到人数:纯柱形,横轴只留 MM-DD,纵轴标签隐藏(格子小,数字已标在柱顶)
  const signInOption = React.useMemo<EChartsOption>(() => {
    const rows = biz?.signIn?.last7d ?? []
    return {
      grid: { left: 4, right: 4, top: 12, bottom: 2, containLabel: true },
      tooltip: {
        trigger: 'axis',
        backgroundColor: chartBg(isDark),
        borderColor: chartAxis(isDark), // stroke-exempt: 图表坐标轴配置(数据可视化,非 UI 容器描边)
        textStyle: { color: fg(isDark), fontSize: TYPE_STEPS.caption.size },
      },
      xAxis: {
        type: 'category',
        data: rows.map((r) => r.date.slice(5)),
        ...AXIS(isDark),
        axisLabel: { color: chartText(isDark), fontSize: TYPE_STEPS.badge.size },
      },
      yAxis: {
        type: 'value',
        ...AXIS(isDark),
        splitLine: { show: false },
        axisLabel: { show: false },
      },
      series: [
        {
          type: 'bar',
          data: rows.map((r) => r.users),
          barWidth: 9,
          tooltip: {
            valueFormatter: (v) => `${Number(v).toLocaleString(locale)} ${t('unitUser')}`,
          },
          itemStyle: { borderRadius: [3, 3, 0, 0], color: withAlpha(CHART_GREEN, 0.85) },
          label: {
            show: true,
            position: 'top',
            color: chartText(isDark),
            fontSize: TYPE_STEPS.badge.size,
          },
        },
      ],
    }
  }, [biz?.signIn?.last7d, isDark, t, locale])

  /** 近 14 日新增用户(上海日界,后端逐日补齐):拉新节奏与总量是两件事。 */
  const userGrowthOption = React.useMemo<EChartsOption>(() => {
    const rows = biz?.userGrowth ?? []
    return {
      grid: { left: 26, right: 4, top: 8, bottom: 16 },
      tooltip: {
        trigger: 'axis',
        backgroundColor: chartBg(isDark),
        borderColor: chartAxis(isDark), // stroke-exempt: 图表坐标轴配置(数据可视化,非 UI 容器描边)
        textStyle: { color: fg(isDark), fontSize: TYPE_STEPS.caption.size },
      },
      xAxis: {
        type: 'category',
        data: rows.map((r) => r.date.slice(5)),
        ...AXIS(isDark),
        axisLabel: { color: chartText(isDark), fontSize: TYPE_STEPS.badge.size, interval: 2 },
      },
      yAxis: { type: 'value', ...AXIS(isDark) },
      series: [
        {
          type: 'bar',
          data: rows.map((r) => r.count),
          barWidth: '58%',
          itemStyle: { borderRadius: [2, 2, 0, 0], color: CHART_CYAN },
        },
      ],
    }
  }, [biz?.userGrowth, isDark])

  // 访客首页访问耗时走势:点色 = 该次是否命中边缘缓存(绿 HIT / 黄 MISS),线 = 耗时 ms
  const edgeOption = React.useMemo<EChartsOption>(() => {
    const rows = edge?.series ?? []
    const labels = rows.map(([ts]) =>
      new Date(ts).toLocaleTimeString(locale, {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }),
    )
    return {
      grid: { left: 42, right: 12, top: 18, bottom: 20 },
      tooltip: {
        trigger: 'axis',
        backgroundColor: chartBg(isDark),
        borderColor: chartAxis(isDark), // stroke-exempt: 图表坐标轴配置(数据可视化,非 UI 容器描边)
        textStyle: { color: fg(isDark), fontSize: TYPE_STEPS.caption.size },
      },
      xAxis: { type: 'category', data: labels, ...AXIS(isDark), boundaryGap: false },
      yAxis: {
        type: 'value',
        name: t('unitMs'),
        nameTextStyle: { color: chartText(isDark) },
        ...AXIS(isDark),
        splitNumber: 3,
        axisLabel: { color: chartText(isDark), fontSize: TYPE_STEPS.badge.size },
      },
      series: [
        {
          name: t('edgeSparkName'),
          type: 'line',
          showSymbol: true,
          symbolSize: 5,
          data: rows.map(([, ms, hit]) => ({
            value: ms,
            itemStyle: { color: hit ? CHART_GREEN : CHART_AMBER },
          })),
          tooltip: { valueFormatter: (v) => `${v} ${t('unitMs')}` },
          ...seriesGlow(CHART_CYAN),
        },
      ],
    }
  }, [edge?.series, locale, t, isDark])

  return {
    trendOption,
    gaugeOption,
    statusOption,
    hostTrendOption,
    hourlyOption,
    visitsHourlyOption,
    modelOption,
    signInOption,
    userGrowthOption,
    edgeOption,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
