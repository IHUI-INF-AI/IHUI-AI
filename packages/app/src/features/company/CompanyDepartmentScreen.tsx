// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ChevronRight } from 'lucide-react-native'
import { ScrollView, Text, View } from 'react-native'

import {
  COMPANY_PLAN_DEPARTMENTS,
  companyPlanCapabilityCount,
  companyPlanDepartment,
  companyPlanPageCount,
} from '@ihui/shared/data/company'
import { Tappable } from '@ihui/ui-native'
import { ICON_SIZES, rnSpacing } from '@ihui/design-tokens'

import type { TFunction } from '../../types'
import { getTokens } from '../../theme/tokens'
import { PageShell } from '../../components/PageShell'
import { EmptyState } from '../../components/ScreenStates'
import { iconOfCompany } from './company-icons'
import { createCompanyStyles } from './company-styles'

export interface CompanyDepartmentScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  /** 要看的部门 id（对齐 web 动态路由 `/company/departments/[dept]`）。 */
  deptId: string
  onBack: () => void
  /** 顶部部门切换：换一个部门重新渲染（同一屏内切，不叠栈）。 */
  onSwitchDepartment: (deptId: string) => void
  /** 去看该部门的全部页面（进能力库并预选此部门）。 */
  onOpenCapabilities: (deptId: string) => void
  /** 打开一个 web 页面（能力主入口或保留页面）。 */
  onOpenHref: (href: string) => void
}

/**
 * 「我的公司 · 部门详情」原生屏（2026-12-14 新增，对齐 web `/company/departments/[dept]`）。
 *
 * 一屏回答三件事：这个部门管什么（摘要 + 负责人）、它有哪些能力（分区分组的能力卡）、
 * 能力下还留着哪些页面（主入口直接跳、保留页面在卡内列出).
 *
 * 数据来自 `@ihui/shared/data/company`，与 web 部门详情页同源；缺部门时不留白屏，
 * 直接把用户送回部门目录并提示（空态可继续操作，不停在死胡同）。
 */
export function CompanyDepartmentScreen({
  t,
  colorScheme,
  deptId,
  onBack,
  onSwitchDepartment,
  onOpenCapabilities,
  onOpenHref,
}: CompanyDepartmentScreenProps) {
  const tk = getTokens(colorScheme ?? 'light')
  const styles = useMemo(() => createCompanyStyles(tk), [tk])
  const dept = companyPlanDepartment(deptId)

  if (!dept) {
    return (
      <PageShell
        style={styles.container}
        title={t('company.department')}
        onBack={onBack}
        backLabel={t('common.back')}
        colorScheme={colorScheme}
      >
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>{t('company.notFoundTitle')}</Text>
          <EmptyState
            bare
            bareSize="body"
            barePadding="none"
            colorScheme={colorScheme ?? 'light'}
            title={t('company.notFoundHint')}
          />
          <Tappable onPress={onBack} accessibilityRole="button" style={styles.cta}>
            <Text style={styles.ctaText}>{t('company.backToHub')}</Text>
          </Tappable>
        </View>
      </PageShell>
    )
  }

  const DeptIcon = iconOfCompany(dept.iconName)
  const capabilityCount = companyPlanCapabilityCount(dept)
  const pageCount = companyPlanPageCount(dept)

  return (
    <PageShell
      style={styles.container}
      title={dept.name}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.chips}>
          {COMPANY_PLAN_DEPARTMENTS.map((item) => {
            const active = item.id === dept.id
            return (
              <Tappable
                key={item.id}
                onPress={() => (active ? undefined : onSwitchDepartment(item.id))}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{item.name}</Text>
              </Tappable>
            )
          })}
        </View>

        <View style={styles.hero}>
          <View style={styles.cardHead}>
            <View style={styles.cardIcon}>
              <DeptIcon size={ICON_SIZES.lg} color={tk.text.secondary} />
            </View>
            <Text style={styles.heroTitle}>{dept.name}</Text>
            <Text style={styles.cardCount}>{dept.codename}</Text>
          </View>
          <Text style={styles.heroMeta}>{dept.summary}</Text>
          <Text style={styles.heroMeta}>
            {t('company.lead')}
            {dept.lead}
          </Text>
          <View style={styles.heroStats}>
            <View>
              <Text style={styles.statValue}>{capabilityCount}</Text>
              <Text style={styles.statLabel}>{t('company.capabilitiesUnit')}</Text>
            </View>
            <View>
              <Text style={styles.statValue}>{pageCount}</Text>
              <Text style={styles.statLabel}>{t('company.pagesUnit')}</Text>
            </View>
          </View>
          <View style={styles.pages}>
            <Tappable
              onPress={() => onOpenCapabilities(dept.id)}
              accessibilityRole="button"
              style={styles.pageChip}
            >
              <Text style={styles.pageChipText}>
                {t('company.allPages').replace('{n}', String(pageCount))}
              </Text>
            </Tappable>
            <Tappable
              onPress={() => onOpenHref(`/company/departments/${dept.id}`)}
              accessibilityRole="link"
              style={styles.pageChip}
            >
              <Text style={styles.pageChipText}>{t('company.openInBrowser')}</Text>
            </Tappable>
          </View>
        </View>

        {dept.sections.map((section) => (
          <View key={section.id} style={{ gap: rnSpacing.sm }}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            <Text style={styles.sectionSummary}>{section.summary}</Text>
            {section.capabilities.map((cap) => (
              <Tappable
                key={`${section.id}/${cap.name}`}
                onPress={() => onOpenHref(cap.href)}
                accessibilityRole="link"
                accessibilityLabel={`${cap.name}：${t('company.openInBrowser')}`}
                style={styles.card}
              >
                <View style={styles.cardHead}>
                  <Text style={styles.cardTitle}>{cap.name}</Text>
                  <ChevronRight size={ICON_SIZES.md} color={tk.text.tertiary} />
                </View>
                <Text style={styles.cardDesc}>{cap.summary}</Text>
                {(cap.pages ?? []).length > 0 ? (
                  <View style={styles.pages}>
                    {(cap.pages ?? []).map((page) => (
                      <Tappable
                        key={page.href}
                        onPress={() => onOpenHref(page.href)}
                        accessibilityRole="link"
                        accessibilityLabel={page.name}
                        style={styles.pageChip}
                      >
                        <Text style={styles.pageChipText}>{page.name}</Text>
                      </Tappable>
                    ))}
                  </View>
                ) : null}
              </Tappable>
            ))}
          </View>
        ))}

        <Text style={styles.heroMeta}>{t('company.departmentFootnote')}</Text>
      </ScrollView>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
