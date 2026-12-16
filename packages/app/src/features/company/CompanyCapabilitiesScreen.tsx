// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState } from 'react'
import { ChevronRight } from 'lucide-react-native'
import { ScrollView, Text, View } from 'react-native'

import {
  COMPANY_PLAN_DEPARTMENTS,
  COMPANY_PLAN_REGISTERED_PAGES,
  COMPANY_PLAN_TOTAL_CAPABILITIES,
  companyPlanCapabilityCount,
  type CompanyCapability,
  type CompanyPlanDepartment,
} from '@ihui/shared/data/company'
import { Button, Input, Tappable } from '@ihui/ui-native'
import { ICON_SIZES, rnSpacing } from '@ihui/design-tokens'

import type { TFunction } from '../../types'
import { getTokens } from '../../theme/tokens'
import { PageShell } from '../../components/PageShell'
import { EmptyState } from '../../components/ScreenStates'
import { iconOfCompany } from './company-icons'
import { createCompanyStyles } from './company-styles'

export interface CompanyCapabilitiesScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  /** 进某个部门详情（部门卡片与能力卡右上角的「进部门」）。 */
  onOpenDepartment: (deptId: string) => void
  /** 打开一个 web 页面（能力主入口或保留页面）；由端内薄壳拼站点地址后调系统浏览器。 */
  onOpenHref: (href: string) => void
  /** 路由参数：从部门详情「全部页面」进来时预选该部门。 */
  initialDeptId?: string
}

/** 能力是否命中关键词（名称 / 摘要 / 路径 / 其下页面的名称与路径）。 */
function matchesCapability(cap: CompanyCapability, keyword: string): boolean {
  const haystack = [
    cap.name,
    cap.summary,
    cap.href,
    ...(cap.pages ?? []).flatMap((page) => [page.name, page.href]),
  ]
  return haystack.some((text) => text.toLowerCase().includes(keyword))
}

/**
 * 「我的公司 · 全公司能力库」原生屏（2026-12-14 新增，对齐 web `/company/capabilities`）。
 *
 * 数据源是 `@ihui/shared/data/company`（与 web 同一份，2026-12-14 从 web 下沉），
 * 所以部门、能力、页面在两个端永远是同一套；本屏只负责检索与浏览：
 *  - 关键词同时搜「能力名 / 摘要 / 主入口路径 / 其下每个页面的名称与路径」；
 *  - 部门 chip 可把范围收窄到一个部门（web 侧 `?dept=` 的同义动作）；
 *  - 能力卡上的页面 chip 可直达该页面（走系统浏览器，App 内不为 web 业务页再套一层壳）。
 *
 * 为什么页面用浏览器打开而不是内嵌：web 端鉴权是 httpOnly cookie、RN 登录态在
 * AsyncStorage，两仓不通 ⇒ 内嵌页会停在「正在验证登录状态」，这条取舍写进了验收文档。
 */
export function CompanyCapabilitiesScreen({
  t,
  colorScheme,
  onBack,
  onOpenDepartment,
  onOpenHref,
  initialDeptId,
}: CompanyCapabilitiesScreenProps) {
  const tk = getTokens(colorScheme ?? 'light')
  const styles = useMemo(() => createCompanyStyles(tk), [tk])
  const [keyword, setKeyword] = useState('')
  const [activeDeptId, setActiveDeptId] = useState<string | null>(initialDeptId ?? null)
  const [expanded, setExpanded] = useState<string | null>(null)

  const normalized = keyword.trim().toLowerCase()
  const groups = useMemo(() => {
    const base: CompanyPlanDepartment[] = activeDeptId
      ? COMPANY_PLAN_DEPARTMENTS.filter((dept) => dept.id === activeDeptId)
      : COMPANY_PLAN_DEPARTMENTS
    return base
      .map((dept) => {
        const sections = dept.sections
          .map((section) => ({
            ...section,
            capabilities: normalized
              ? section.capabilities.filter((cap) => matchesCapability(cap, normalized))
              : section.capabilities,
          }))
          .filter((section) => section.capabilities.length > 0)
        const count = sections.reduce((n, s) => n + s.capabilities.length, 0)
        return { dept, sections, count }
      })
      .filter((group) => group.count > 0)
  }, [activeDeptId, normalized])

  const totalHits = groups.reduce((n, group) => n + group.count, 0)

  return (
    <PageShell
      style={styles.container}
      title={t('company.capabilities')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <Text style={styles.heroTitle}>{t('company.title')}</Text>
          <Text style={styles.heroMeta}>
            {t('company.heroMeta')
              .replace('{d}', String(COMPANY_PLAN_DEPARTMENTS.length))
              .replace('{c}', String(COMPANY_PLAN_TOTAL_CAPABILITIES))
              .replace('{p}', String(COMPANY_PLAN_REGISTERED_PAGES))}
          </Text>
        </View>

        <Input
          placeholder={t('company.searchPlaceholder')}
          value={keyword}
          onChangeText={setKeyword}
          autoCorrect={false}
          returnKeyType="search"
        />

        <View style={styles.chips}>
          <Tappable
            onPress={() => setActiveDeptId(null)}
            accessibilityRole="button"
            accessibilityState={{ selected: activeDeptId === null }}
            style={[styles.chip, activeDeptId === null && styles.chipActive]}
          >
            <Text style={[styles.chipText, activeDeptId === null && styles.chipTextActive]}>
              {t('company.allDepartments')}
            </Text>
          </Tappable>
          {COMPANY_PLAN_DEPARTMENTS.map((dept) => {
            const active = dept.id === activeDeptId
            return (
              <Tappable
                key={dept.id}
                onPress={() => setActiveDeptId(active ? null : dept.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{dept.name}</Text>
              </Tappable>
            )
          })}
        </View>

        {totalHits === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>{t('company.emptyTitle')}</Text>
            <EmptyState
              bare
              bareSize="body"
              barePadding="none"
              colorScheme={colorScheme ?? 'light'}
              title={t('company.emptyHint')}
            />
            <Button
              variant="default"
              size="touch"
              onPress={() => {
                setKeyword('')
                setActiveDeptId(null)
              }}
              accessibilityRole="button"
              style={styles.cta}
            >
              <Text style={styles.ctaText}>{t('company.resetFilters')}</Text>
            </Button>
          </View>
        ) : (
          groups.map(({ dept, sections, count }) => {
            const DeptIcon = iconOfCompany(dept.iconName)
            return (
              <View key={dept.id} style={{ gap: rnSpacing.sm }}>
                <Tappable
                  onPress={() => onOpenDepartment(dept.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`${dept.name}：${t('company.viewDepartment')}`}
                  style={styles.card}
                >
                  <View style={styles.cardHead}>
                    <View style={styles.cardIcon}>
                      <DeptIcon size={ICON_SIZES.md} color={tk.text.secondary} />
                    </View>
                    <Text style={styles.cardTitle}>{dept.name}</Text>
                    <Text style={styles.cardCount}>
                      {t('company.capabilityCount').replace('{n}', String(count))}
                    </Text>
                    <ChevronRight size={ICON_SIZES.md} color={tk.text.tertiary} />
                  </View>
                  <Text style={styles.cardDesc} numberOfLines={2}>
                    {dept.summary}
                  </Text>
                </Tappable>

                {sections.map((section) =>
                  section.capabilities.map((cap) => {
                    const key = `${dept.id}/${cap.name}`
                    const open = expanded === key
                    const pageCount = cap.pages?.length ?? 0
                    return (
                      <Tappable
                        key={key}
                        onPress={() => {
                          if (pageCount > 0) {
                            setExpanded(open ? null : key)
                            return
                          }
                          onOpenHref(cap.href)
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={cap.name}
                        style={styles.card}
                      >
                        <View style={styles.cardHead}>
                          <Text style={styles.cardTitle}>{cap.name}</Text>
                          <Text style={styles.cardCount}>{section.title}</Text>
                          <ChevronRight size={ICON_SIZES.md} color={tk.text.tertiary} />
                        </View>
                        <Text style={styles.cardDesc}>{cap.summary}</Text>
                        <View style={styles.pages}>
                          <Tappable
                            onPress={() => onOpenHref(cap.href)}
                            accessibilityRole="link"
                            accessibilityLabel={`${cap.name}：${t('company.openInBrowser')}`}
                            style={styles.pageChip}
                          >
                            <Text style={styles.pageChipText}>
                              {cap.href} · {t('company.openInBrowser')}
                            </Text>
                          </Tappable>
                        </View>
                        {pageCount > 0 && open ? (
                          <View style={styles.pages}>
                            {(cap.pages ?? []).map((page) => (
                              <Tappable
                                key={page.href}
                                onPress={() => onOpenHref(page.href)}
                                accessibilityRole="button"
                                accessibilityLabel={page.name}
                                style={styles.pageChip}
                              >
                                <Text style={styles.pageChipText}>{page.name}</Text>
                              </Tappable>
                            ))}
                          </View>
                        ) : pageCount > 0 ? (
                          <Text style={styles.pageChipText}>
                            {t('company.otherPages').replace('{n}', String(pageCount))}
                          </Text>
                        ) : null}
                      </Tappable>
                    )
                  }),
                )}
              </View>
            )
          })
        )}

        <Text style={styles.heroMeta}>
          {t('company.footnote').replace(
            '{n}',
            String(COMPANY_PLAN_DEPARTMENTS.reduce((n, d) => n + companyPlanCapabilityCount(d), 0)),
          )}
        </Text>
      </ScrollView>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
