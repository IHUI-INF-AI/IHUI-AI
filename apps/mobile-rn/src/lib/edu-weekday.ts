// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 教育域星期键 —— 唯一来源。
 *
 * 此前 EduScheduleScreen / EduChildScheduleScreen / EduSchedulingScreen /
 * EduMealScreen 四屏各抄一份 \`WEEKDAY_KEYS\` 与 \`weekdayLabel\` 回调(逐字相同),
 * 词条名 eduSchedule.weekday.* 也跟着抄了四遍。收在这里:
 * 序号 1..7 与 mon..sun 一一对应,映射到 eduSchedule.weekday.* 词条。
 *
 * 星期键表已收口到 @ihui/types 的 EDU_WEEKDAY_KEYS(小程序同用);本模块只保留端内
 * i18n 词条映射与文案回调,避免各屏再抄一份键表。
 */
import { EDU_WEEKDAY_KEYS as SHARED_EDU_WEEKDAY_KEYS, type EduWeekdayKey } from '@ihui/types'

export const EDU_WEEKDAY_KEYS = SHARED_EDU_WEEKDAY_KEYS

type WeekdayKey = EduWeekdayKey

/** 字面量键映射：既避免模板拼接漏扫，也让词包死键扫描能识别真实消费关系。 */
const EDU_WEEKDAY_I18N_KEYS: Readonly<Record<WeekdayKey, string>> = {
  mon: 'eduSchedule.weekday.mon',
  tue: 'eduSchedule.weekday.tue',
  wed: 'eduSchedule.weekday.wed',
  thu: 'eduSchedule.weekday.thu',
  fri: 'eduSchedule.weekday.fri',
  sat: 'eduSchedule.weekday.sat',
  sun: 'eduSchedule.weekday.sun',
}

/** 端内 i18n 的 t 签名(与 apps/mobile-rn/src/i18n 一致,避免循环依赖不直接 import) */
type Translate = (key: string, params?: Record<string, string | number>) => string

/**
 * 星期序号(1..7)→ 本地化星期名。
 *
 * 词条未命中时回落为序号本身 —— 原四屏同语义:宁可显示 3,也不显示裸 key。
 */
export function eduWeekdayLabel(t: Translate, n: number): string {
  const weekday = EDU_WEEKDAY_KEYS[n - 1]
  const key = weekday ? EDU_WEEKDAY_I18N_KEYS[weekday] : ''
  const v = t(key)
  return v === key ? String(n) : v
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
