// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  ICON_SIZES,
  rnRadius,
  rnRadiusFor,
  rnGeometry,
  rnSpacing,
  rnType,
  rnControlHeight,
  FONT_WEIGHTS,
  rnSpacingFor,
} from '@ihui/design-tokens'

import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { View, Text, StyleSheet, ScrollView } from 'react-native'
import { Check, ChevronRight, Moon, RefreshCw, Sun } from 'lucide-react-native'
import type { SettingsScreenProps, SharedNotificationToggles } from '../../types'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { PressableCard } from '../../components/ScreenStates'
import { PasswordField } from '../../components/PasswordField'
import {
  groupedListCardStyle,
  groupedListRowStyle,
  groupedListSectionTitle,
} from '../../components/grouped-list/GroupedList'

import { AppImage, AppModal, Switch, Button, Tappable } from '@ihui/ui-native'
type NotifKey = keyof SharedNotificationToggles

/** 语言选项(小程序语言页多一个副行英文名;RN 不传 description 即不渲染) */
export interface SettingsLanguageOption {
  value: string
  label: string
  description?: string
}

/** 语言选择分段 props(两端显式传:RN 大设置页 / 小程序 pages/setting/language) */
export interface SettingsLanguageSectionProps {
  title: string
  items: SettingsLanguageOption[]
  selected: string
  onSelect: (value: string) => void
  colorScheme?: 'light' | 'dark'
}

/** 主题选项(小程序主题页多行首字形与副行说明;RN 不传即维持 label+✓) */
export interface SettingsThemeOption {
  value: string
  label: string
  description?: string
  icon?: keyof typeof THEME_GLYPHS
}

/** 主题选择分段 props(两端显式传:RN 大设置页 / 小程序 pages/setting/theme) */
export interface SettingsThemeSectionProps {
  title: string
  items: SettingsThemeOption[]
  selected: string
  onSelect: (value: string) => void
  colorScheme?: 'light' | 'dark'
}

/** 主题行首字形(仅小程序主题页传 icon 时渲染;RN 不传 ⇒ 零可见变化) */
const THEME_GLYPHS = { auto: RefreshCw, light: Sun, dark: Moon }

/**
 * SettingsScreen — 跨端共享「设置」页。
 *
 * 平台无关:语言/主题切换、通知开关、密码修改、Alert/Confirm 弹窗全部通过 props 回调注入。
 * 密码修改 Modal 内置 UI(3 个输入框 + 校验),提交调用 onChangePassword,平台注入实际 API 调用。
 * 配色:由 colorScheme prop('light' | 'dark',默认 'light')经 getTokens 解析为明/暗 token 集。
 *
 * 页头归属(2026-09-27,双层页头收敛):本组件**不渲染内置页头/返回键**,页头(标题 + 返回 + 右侧动作)
 * 由宿主提供 —— RN 端生产页(apps/mobile-rn/src/screens/SettingsScreen.tsx)渲染 NavBar(含 Drawer 菜单入口),
 * demo 页(SharedDemoScreen)有常驻 tab 栏。此前组件内自带 BackChevron + 标题页头,与宿主 NavBar 同屏
 * 出现两条「设置」标题、两个返回 affordance(真机走查登记,守门 102 GA7 同型)。
 * onBack 仍留在 SettingsScreenProps 契约中(packages/types,本轮不可改),运行时不再消费。
 */
export function SettingsScreen({
  t,
  user,
  locale,
  localeOptions,
  onSelectLocale,
  theme,
  themeOptions,
  onSelectTheme,
  notifications,
  onToggleNotification,
  onEditProfile,
  onChangePassword,
  onAlert,
  onConfirm,
  onLogout,
  menuItems,
  menuSections,
  onMenuPress,
  appVersion,
  colorScheme = 'light',
  aiLanguage,
  onSelectAiLanguage,
}: SettingsScreenProps) {
  const [pwdModalVisible, setPwdModalVisible] = useState(false)
  const [oldPwd, setOldPwd] = useState('')
  const [newPwd, setNewPwd] = useState('')
  const [confirmPwd, setConfirmPwd] = useState('')
  const [changingPwd, setChangingPwd] = useState(false)

  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk, colorScheme), [tk, colorScheme])

  const openPwdModal = () => {
    setOldPwd('')
    setNewPwd('')
    setConfirmPwd('')
    setPwdModalVisible(true)
  }

  const submitChangePassword = async () => {
    if (!oldPwd || !newPwd || !confirmPwd) {
      onAlert(t('settings.pwdFieldsRequired'))
      return
    }
    if (newPwd.length < 6) {
      onAlert(t('settings.pwdTooShort'))
      return
    }
    if (newPwd !== confirmPwd) {
      onAlert(t('settings.pwdNotMatch'))
      return
    }
    setChangingPwd(true)
    // XUI-020:修改密码请求失败/抛错时必须复位 changingPwd,否则按钮永久 loading 只能杀进程。
    try {
      const ok = await onChangePassword(oldPwd, newPwd)
      if (ok) {
        setPwdModalVisible(false)
        onAlert(t('settings.pwdChanged'))
      } else {
        onAlert(t('settings.pwdChangeFailed'))
      }
    } catch {
      onAlert(t('settings.pwdChangeFailed'))
    } finally {
      setChangingPwd(false)
    }
  }

  const onLogoutPress = () => {
    onConfirm(t('profile.logout'), t('settings.logoutConfirm'), onLogout)
  }

  const notifRows: Array<{ key: NotifKey; label: string }> = [
    { key: 'push', label: t('settings.notifPush') },
    { key: 'message', label: t('settings.notifMessage') },
    { key: 'email', label: t('settings.notifEmail') },
  ]

  return (
    <View style={styles.container}>
      {/* 必须可滚动:整页有 语言/主题/通知/账号 四个分区 + 退出登录 + 版本号,
          此前是裸 View,在手机上"账号"分区及其下全部内容被裁掉且滚不到(实测滚动手势零响应)。 */}
      <ScrollView style={styles.bodyScroll} contentContainerStyle={styles.body}>
        {user && onEditProfile ? (
          <PressableCard style={styles.userCard} onPress={onEditProfile} colorScheme={colorScheme}>
            {user.avatar ? (
              <AppImage
                testID="settings-avatar-image"
                source={{ uri: user.avatar }}
                style={styles.avatar}
                accessibilityLabel={user.nickname || t('profile.nickname')}
              />
            ) : (
              <View testID="settings-avatar-fallback" style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {user.nickname?.charAt(0).toUpperCase() || 'U'}
                </Text>
              </View>
            )}
            <View style={styles.userMeta}>
              <Text style={styles.nickname}>{user.nickname || t('profile.nickname')}</Text>
              <Text style={styles.subText}>{t('profile.editProfile')}</Text>
            </View>
            <ChevronRight size={ICON_SIZES.xl} color={tk.text.secondary} />
          </PressableCard>
        ) : null}

        <SettingsLanguageSection
          title={t('settings.language')}
          items={localeOptions}
          selected={locale}
          onSelect={onSelectLocale}
          colorScheme={colorScheme}
        />

        <SettingsThemeSection
          title={t('settings.theme')}
          items={themeOptions}
          selected={theme}
          onSelect={onSelectTheme}
          colorScheme={colorScheme}
        />

        {/* AI 回答语言(2026-12-05):与上面的界面语言分开两段 —— 它们的默认值不同、
            用户心智也不同(界面语言决定看得懂的按钮,回答语言决定读得懂的内容)。
            宿主不传该 prop 时整段不渲染,零可见变化。 */}
        {aiLanguage !== undefined && onSelectAiLanguage ? (
          <SettingsLanguageSection
            title={t('settings.aiAnswerLanguage')}
            items={[{ value: 'auto', label: t('settings.aiAnswerLanguageAuto') }, ...localeOptions]}
            selected={aiLanguage}
            onSelect={onSelectAiLanguage}
            colorScheme={colorScheme}
          />
        ) : null}

        <Section title={t('settings.notification')} styles={styles}>
          {notifRows.map((row) => (
            <View key={row.key} style={styles.switchRow}>
              <Text style={styles.rowLabel}>{row.label}</Text>
              <Switch
                checked={notifications[row.key]}
                onCheckedChange={(v) => onToggleNotification(row.key, v)}
              />
            </View>
          ))}
        </Section>

        {/* 菜单分组(2026-12-15 真机 v210):35 项挤在一个「账号与安全」里要滚五屏才见「关于我们」。
            宿主传 menuSections 时按组渲染;不传者(小程序/旧调用)退回单组,零变化。 */}
        {(menuSections && menuSections.length > 0
          ? menuSections
          : [{ title: t('settings.account'), items: menuItems }]
        ).map((section, sectionIndex) => (
          <Section key={section.title} title={section.title} styles={styles}>
            {/* 内置改密行只在第一组、且全量菜单不含 ChangePwd 时渲染(2026-12-15 真机 v207):
                RN 端 menuItems 已含 ChangePwd(跳独立改密页),这里再渲染一行就让
                同一个分组里出现两条「修改密码」,用户不知道点哪条。
                小程序端菜单不含 ChangePwd 时行为不变。 */}
            {sectionIndex === 0 && !menuItems.some((m) => m.key === 'ChangePwd') ? (
              <Tappable accessibilityRole="button" style={styles.plainRow} onPress={openPwdModal}>
                <Text style={styles.rowLabel}>{t('settings.changePassword')}</Text>
                <ChevronRight size={ICON_SIZES.xl} color={tk.text.secondary} />
              </Tappable>
            ) : null}
            {section.items.map((item) => (
              <Tappable
                accessibilityRole="button"
                key={item.key}
                style={styles.plainRow}
                onPress={() => onMenuPress(item.key)}
              >
                <Text style={styles.rowLabel}>{item.label}</Text>
                <ChevronRight size={ICON_SIZES.xl} color={tk.text.secondary} />
              </Tappable>
            ))}
          </Section>
        ))}

        <Button variant="secondary" size="touch" style={styles.logoutBtn} onPress={onLogoutPress}>
          <Text style={styles.logoutText}>{t('profile.logout')}</Text>
        </Button>

        {appVersion ? (
          <Text style={styles.versionText}>
            {t('settings.version')} {appVersion}
          </Text>
        ) : null}
      </ScrollView>

      <AppModal
        visible={pwdModalVisible}
        variant="fade"
        onRequestClose={() => setPwdModalVisible(false)}
      >
        <View
          style={styles.modalOverlay}
          accessibilityViewIsModal
          onAccessibilityEscape={() => setPwdModalVisible(false)}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{t('settings.changePassword')}</Text>
            <PwdInput
              placeholder={t('settings.oldPassword')}
              value={oldPwd}
              onChange={setOldPwd}
              styles={styles}
              colorScheme={colorScheme}
              showLabel={t('a11y.showPassword')}
              hideLabel={t('a11y.hidePassword')}
            />
            <PwdInput
              placeholder={t('settings.newPassword')}
              value={newPwd}
              onChange={setNewPwd}
              styles={styles}
              colorScheme={colorScheme}
              showLabel={t('a11y.showPassword')}
              hideLabel={t('a11y.hidePassword')}
            />
            <PwdInput
              placeholder={t('settings.confirmPassword')}
              value={confirmPwd}
              onChange={setConfirmPwd}
              styles={styles}
              colorScheme={colorScheme}
              showLabel={t('a11y.showPassword')}
              hideLabel={t('a11y.hidePassword')}
            />
            <View style={styles.modalActions}>
              <Button
                variant="secondary"
                size="touch"
                style={styles.modalBtn}
                onPress={() => setPwdModalVisible(false)}
                disabled={changingPwd}
              >
                <Text style={styles.modalBtnSecondaryText}>{t('common.cancel')}</Text>
              </Button>
              <Button
                variant="default"
                size="touch"
                style={styles.modalBtn}
                onPress={submitChangePassword}
                disabled={changingPwd}
              >
                <Text style={styles.modalBtnPrimaryText}>
                  {changingPwd ? t('common.loading') : t('common.confirm')}
                </Text>
              </Button>
            </View>
          </View>
        </View>
      </AppModal>
    </View>
  )
}

type ThemedStyles = ReturnType<typeof createStyles>

/**
 * 语言选择分段 — 批次 7(2026-11-06)从 SettingsScreen 抽出:
 * RN 大设置页(本文件)与小程序 pages/setting/language 两端都真消费、都显式传 title/items/selected/onSelect。
 * 小程序端的副行英文名经 item.description 传入;RN 不传 ⇒ 仍是 label + ✓ 的原有形态,零可见变化。
 */
export function SettingsLanguageSection({
  title,
  items,
  selected,
  onSelect,
  colorScheme = 'light',
}: SettingsLanguageSectionProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk, colorScheme), [tk, colorScheme])
  return (
    <Section title={title} styles={styles}>
      {items.map((opt) => (
        <SelectRow
          key={opt.value}
          label={opt.label}
          description={opt.description}
          selected={opt.value === selected}
          onPress={() => onSelect(opt.value)}
          styles={styles}
          tk={tk}
        />
      ))}
    </Section>
  )
}

/**
 * 主题选择分段 — 批次 7(2026-11-06)从 SettingsScreen 抽出:
 * RN 大设置页(本文件)与小程序 pages/setting/theme 两端都真消费、都显式传 title/items/selected/onSelect。
 * 小程序端行首字形(icon)与副行说明(description)为端内补充信息;RN 不传 ⇒ 仍是 label + ✓,零可见变化。
 */
export function SettingsThemeSection({
  title,
  items,
  selected,
  onSelect,
  colorScheme = 'light',
}: SettingsThemeSectionProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk, colorScheme), [tk, colorScheme])
  return (
    <Section title={title} styles={styles}>
      {items.map((opt) => (
        <SelectRow
          key={opt.value}
          label={opt.label}
          description={opt.description}
          icon={opt.icon}
          selected={opt.value === selected}
          onPress={() => onSelect(opt.value)}
          styles={styles}
          tk={tk}
        />
      ))}
    </Section>
  )
}

function Section({
  title,
  children,
  styles,
}: {
  title: string
  children: ReactNode
  styles: ThemedStyles
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <View style={styles.sectionAccent} />
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      <View style={styles.sectionCard}>{children}</View>
    </View>
  )
}

function SelectRow({
  label,
  description,
  icon,
  selected,
  onPress,
  styles,
  tk,
}: {
  label: string
  description?: string
  icon?: keyof typeof THEME_GLYPHS
  selected: boolean
  onPress: () => void
  styles: ThemedStyles
  tk: AppThemeTokens
}) {
  const Glyph = icon ? THEME_GLYPHS[icon] : null
  return (
    <Tappable accessibilityRole="button" style={styles.plainRow} onPress={onPress}>
      {Glyph ? (
        <View style={styles.rowLead}>
          <Glyph
            size={rnGeometry.glyphMd}
            color={selected ? tk.brandAccent.deep : tk.text.secondary}
          />
          <View style={styles.rowMeta}>
            <Text style={styles.rowLabel}>{label}</Text>
            {description ? <Text style={styles.rowSubLabel}>{description}</Text> : null}
          </View>
        </View>
      ) : description ? (
        <View style={styles.rowMeta}>
          <Text style={styles.rowLabel}>{label}</Text>
          <Text style={styles.rowSubLabel}>{description}</Text>
        </View>
      ) : (
        <Text style={styles.rowLabel}>{label}</Text>
      )}
      {selected ? <Check size={rnGeometry.glyphSm} color={styles.checkMark.color} /> : null}
    </Tappable>
  )
}

function PwdInput({
  placeholder,
  value,
  onChange,
  styles,
  colorScheme,
  showLabel,
  hideLabel,
}: {
  placeholder: string
  value: string
  onChange: (v: string) => void
  styles: ThemedStyles
  colorScheme: 'light' | 'dark'
  showLabel: string
  hideLabel: string
}) {
  return (
    <PasswordField
      colorScheme={colorScheme}
      style={styles.pwdInput}
      placeholder={placeholder}
      value={value}
      onChangeText={onChange}
      showLabel={showLabel}
      hideLabel={hideLabel}
      textContentType="password"
    />
  )
}

function createStyles(tk: AppThemeTokens, colorScheme: 'light' | 'dark') {
  // 页面背景:浅色 surface.bg(对齐 D 盘 Ai-WXMiniVue 设置页),深色沿用 surface.bg
  const pageBg = tk.surface.bg
  // cell 标签文字:浅色 text.medium(对齐 uniapp item-label),深色沿用 text.primary
  const rowLabelColor = colorScheme === 'dark' ? tk.text.primary : tk.text.medium
  return StyleSheet.create({
    // page-bg-exempt: pageBg = tk.surface.bg(见上方常量),门静态看不到变量值,故显式自证 until 2027-12-10
    container: { flex: 1, backgroundColor: pageBg },
    bodyScroll: { flex: 1 },
    body: {
      paddingHorizontal: rnSpacingFor.pagePadX,
      // 首块距自绘页头卡 16:与左右 pagePadX 同档(2026-12-15 李总「数值全都不统一」)。
      // 旧值 md(12) 让同一页出现 12/16/8 三种间距,页头下沿看上去比左右留白窄一截。
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacing.lg,
    },
    userCard: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadiusFor.card,
      // 2026-12-15 真机 v136-settings:整张资料卡铺 surface.muted,亮档比页底还暗、
      // 看上去像"禁用态",而它明明可点(右侧箭头)。卡片一律走 surface.card + 中性描边。
      backgroundColor: tk.surface.card,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.stroke.subtle,
      gap: rnSpacing.md,
    },
    avatar: {
      width: 48,
      height: 48,
      borderRadius: rnRadiusFor.card,
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    avatarText: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    userMeta: { flex: 1, gap: rnSpacing['2xs'] },
    nickname: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    subText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    section: { gap: rnSpacing.sm },
    // 与「我的」页同款品牌强调竖条,两个入口的分组标题口径一致
    sectionHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
    },
    sectionAccent: {
      width: 3,
      height: rnSpacing.lg,
      borderRadius: rnRadiusFor.tiny,
      flexShrink: 0,
      backgroundColor: tk.brandAccent.deep,
    },
    // 分组标题口径与「我的」页同源:字号/颜色只由 group 工厂给(改一处两屏同变)
    sectionTitle: { ...groupedListSectionTitle(tk), flexShrink: 1 },
    // 分组卡片与行壳的唯一来源 = grouped-list 工厂:
    // 改 GROUPED_LIST_HAIRLINE / groupedListRowStyle 一处,所有引用它的屏同时变。
    sectionCard: groupedListCardStyle(),
    plainRow: { ...groupedListRowStyle(tk, colorScheme) },
    rowLabel: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      color: rowLabelColor,
    },
    /** 行首字形 + 文案容器(仅传 icon 时进布局;RN 不传 ⇒ 该格不进树) */
    rowLead: {
      flex: 1,
      minWidth: 0,
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
    },
    /** 副行容器(仅 description 存在时渲染;RN 不传 ⇒ 这两格不进布局) */
    rowMeta: { flex: 1, minWidth: 0, gap: rnSpacing['2xs'] },
    rowSubLabel: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
    },
    checkMark: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      color: tk.brandAccent.deep,
      fontWeight: FONT_WEIGHTS.bold,
    },
    switchRow: { ...groupedListRowStyle(tk, colorScheme) },
    logoutBtn: {
      // 2026-12-14 收编:原写死 height 50(不在五档里)+ 手写卡底/圆角;
      // 形状取 secondary/touch,危险语义仍由 logoutText 的 danger 字色承担。
      marginTop: rnSpacing.sm,
    },
    logoutText: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.danger.deepText,
    },
    versionText: {
      textAlign: 'center',
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
      marginTop: rnSpacing.xs,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: tk.overlay.modal,
      justifyContent: 'center',
      padding: rnSpacing['2xl'],
    },
    modalCard: {
      // 2026-12-14 纯色化:弹层不再透,与 ModalPanel 同一套实底卡面
      backgroundColor: tk.surface.card,
      borderWidth: 1,
      borderColor: tk.stroke.default,
      borderRadius: rnRadiusFor.panel,
      padding: rnSpacing['md-loose'],
      gap: rnSpacing['sm-loose'],
    },
    modalTitle: {
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginBottom: rnSpacing.xs,
    },
    pwdInput: {
      borderWidth: 1,
      borderColor: tk.stroke.default,
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing.md,
      minHeight: rnControlHeight.touch,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      color: tk.text.primary,
    },
    modalActions: {
      flexDirection: 'row',
      gap: rnSpacing['sm-loose'],
      marginTop: rnSpacing['xs-loose'],
    },
    modalBtn: {
      flex: 1,
    },
    modalBtnSecondaryText: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.medium,
    },
    modalBtnPrimaryText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
