// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 资源编辑屏（App 原生，对应 Web 端 `/resources/edit`）。
 *
 * 与 web 的契约逐条对齐（`apps/web/app/(main)/resources/edit/PageClient.tsx`）：
 *  - 分类候选：GET `/api/resources/categories` → `{ list }`
 *  - 回填：GET `/api/resources/{id}` → 标题 / 简介 / cidList / type / productId / tagIdList / image / introduction / fileUrl
 *  - 文件：选完立刻 POST `/api/oss/resource/file`（multipart，字段名 `file`）→ `{ url }`
 *  - 保存：新建 POST `/api/admin/resources`，编辑 PUT `/api/admin/resources/{id}`，
 *    body = title / intro / categoryId / cidList / fileUrl / fileType / type / productId / tagIdList / image / introduction
 *
 * 平台边界：文件选择器只在端壳侧（expo-document-picker），本屏通过 `pickFile` 注入拿结果 ——
 * 共享包不 import 任何平台 API。详细介绍在 App 侧按纯文本编辑（web 端是富文本编辑器，排版能力留在桌面端），
 * 保存时仍写入同一字段，不做格式伪造。
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnRadiusFor,
  rnSpacing,
  rnType,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { Tappable, Button } from '@ihui/ui-native'
import { fetchApi } from '@ihui/api-client'

import type { TFunction } from '../../types'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'
import { ErrorToast } from '../../components/ErrorToast'
import { FieldError } from '../../components/FieldError'
import { TextField } from '../../components/TextField'
import { CategoryMenu } from '../../components/category/CategoryMenu'
import type { CategoryItem } from '../../components/category/types'

/** 平台文件选择结果（端壳把 expo 的 asset 收敛成这三项） */
export interface PickedResourceFile {
  uri: string
  name?: string
  mimeType?: string
}

export interface ResourceEditScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  /** 编辑既有资源时传 id；不传即新建 */
  id?: string
  onBack: () => void
  /** 保存成功（端壳负责回资源中心并刷新列表） */
  onSaved: () => void
  /** 平台文件选择器；不传则隐藏文件选择（极端环境兜底，不假装能传） */
  pickFile?: () => Promise<PickedResourceFile | null>
}

/** 资源类型档位：与 web `resources/edit/helpers.ts` 的 RESOURCE_TYPES 逐项同源（8 档，中文名一致） */
export const RESOURCE_TYPE_OPTIONS = [
  { value: 'other', label: '其他' },
  { value: 'word', label: 'Word' },
  { value: 'excel', label: 'Excel' },
  { value: 'ppt', label: 'PPT' },
  { value: 'pdf', label: 'PDF' },
  { value: 'image', label: '图片' },
  { value: 'txt', label: 'TXT' },
  { value: 'file', label: '文件' },
] as const

interface Category {
  id: string
  name: string
}

interface ResourceDetail {
  title?: string | null
  intro?: string | null
  cidList?: string[] | null
  categoryId?: string | null
  type?: string | null
  productId?: string | null
  tagIdList?: string[] | null
  image?: string | null
  introduction?: string | null
  fileUrl?: string | null
}

const parseIdList = (raw: string): string[] =>
  raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)

export function ResourceEditScreen({
  t,
  colorScheme = 'light',
  id,
  onBack,
  onSaved,
  pickFile,
}: ResourceEditScreenProps) {
  const tk = useMemo(() => getTokens(colorScheme), [colorScheme])
  const styles = useMemo(() => createStyles(tk), [tk])

  const [categories, setCategories] = useState<Category[]>([])
  const [title, setTitle] = useState('')
  const [intro, setIntro] = useState('')
  const [mainCategoryId, setMainCategoryId] = useState<string | null>(null)
  const [extraCid, setExtraCid] = useState('')
  const [type, setType] = useState<string>('other')
  const [productId, setProductId] = useState('')
  const [tagIdList, setTagIdList] = useState('')
  const [image, setImage] = useState('')
  const [introduction, setIntroduction] = useState('')
  const [fileUrl, setFileUrl] = useState('')
  const [fileType, setFileType] = useState('')
  const [fileName, setFileName] = useState('')
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [fieldError, setFieldError] = useState('')
  const [toastError, setToastError] = useState('')

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const res = await fetchApi<{ list?: Category[] }>('/api/resources/categories')
        if (!cancelled && res.success) setCategories(res.data?.list ?? [])
      } catch {
        // 分类是辅助位：取不到就回落成手填 ID，不打断整页
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    void (async () => {
      try {
        const res = await fetchApi<ResourceDetail>(`/api/resources/${encodeURIComponent(id)}`)
        if (cancelled) return
        if (!res.success) {
          setToastError(res.error || t('resourceEdit.loadFailed'))
          return
        }
        const d = res.data ?? {}
        const ids = d.cidList?.filter(Boolean) ?? []
        setTitle(d.title ?? '')
        setIntro(d.intro ?? '')
        setMainCategoryId(ids[0] ?? d.categoryId ?? null)
        setExtraCid(ids.slice(1).join(', '))
        setType(d.type ?? 'other')
        setProductId(d.productId ?? '')
        setTagIdList((d.tagIdList ?? []).filter(Boolean).join(', '))
        setImage(d.image ?? '')
        setIntroduction(d.introduction ?? '')
        setFileUrl(d.fileUrl ?? '')
        setFileName(d.fileUrl ? (String(d.fileUrl).split('/').pop() ?? '') : '')
      } catch (e) {
        if (!cancelled) setToastError(e instanceof Error ? e.message : t('resourceEdit.loadFailed'))
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [id, t])

  const onPickFile = useCallback(() => {
    if (!pickFile || uploading) return
    void (async () => {
      try {
        const picked = await pickFile()
        if (!picked) return
        setUploading(true)
        setToastError('')
        setFieldError('')
        const formData = new FormData()
        // RN 的 FormData 文件项是 { uri, type, name }（标准库签名不含该形态，平台特性）
        formData.append('file', {
          uri: picked.uri,
          type: picked.mimeType ?? 'application/octet-stream',
          name: picked.name ?? `resource-${Date.now()}`,
        } as never)
        const res = await fetchApi<{ url?: string }>('/api/oss/resource/file', {
          method: 'POST',
          body: formData,
          timeoutMs: 120_000,
        })
        if (!res.success || !res.data?.url) {
          setToastError(res.error || t('resourceEdit.uploadFailed'))
          return
        }
        setFileUrl(res.data.url)
        setFileType(picked.mimeType ?? '')
        setFileName(picked.name ?? '')
      } catch (e) {
        setToastError(e instanceof Error ? e.message : t('resourceEdit.uploadFailed'))
      } finally {
        setUploading(false)
      }
    })()
  }, [pickFile, t, uploading])

  const onSave = useCallback(() => {
    if (saving) return
    const cidArr = [mainCategoryId, ...parseIdList(extraCid)].filter(Boolean) as string[]
    setToastError('')
    if (!title.trim()) return setFieldError(t('resourceEdit.errTitle'))
    if (!type) return setFieldError(t('resourceEdit.errType'))
    if (!productId.trim()) return setFieldError(t('resourceEdit.errProductId'))
    if (!introduction.trim()) return setFieldError(t('resourceEdit.errIntroduction'))
    if (cidArr.length === 0) return setFieldError(t('resourceEdit.errCategory'))
    void (async () => {
      setSaving(true)
      setFieldError('')
      setToastError('')
      try {
        const body = {
          title: title.trim(),
          intro: intro.trim(),
          categoryId: cidArr[0],
          cidList: cidArr,
          fileUrl,
          fileType: fileType || undefined,
          type,
          productId: productId.trim(),
          tagIdList: parseIdList(tagIdList),
          image,
          introduction,
        }
        const res = await fetchApi(
          id ? `/api/admin/resources/${encodeURIComponent(id)}` : '/api/admin/resources',
          { method: id ? 'PUT' : 'POST', body: JSON.stringify(body) },
        )
        if (!res.success) {
          setToastError(res.error || t('resourceEdit.saveFailed'))
          return
        }
        onSaved()
      } catch (e) {
        setToastError(e instanceof Error ? e.message : t('resourceEdit.saveFailed'))
      } finally {
        setSaving(false)
      }
    })()
  }, [
    extraCid,
    fileType,
    fileUrl,
    id,
    image,
    introduction,
    intro,
    mainCategoryId,
    onSaved,
    productId,
    saving,
    t,
    tagIdList,
    title,
    type,
  ])

  const categoryItems: CategoryItem[] = categories.map((c) => ({ id: c.id, label: c.name }))
  const typeItems: CategoryItem[] = RESOURCE_TYPE_OPTIONS.map((o) => ({
    id: o.value,
    label: o.label,
  }))
  const typeLabel = RESOURCE_TYPE_OPTIONS.find((o) => o.value === type)?.label ?? ''

  const field = (label: string, value: string, onChange: (v: string) => void, ph: string) => (
    <View style={styles.block}>
      <Text style={styles.label}>{label}</Text>
      <TextField
        value={value}
        onChangeText={(value) => {
          onChange(value)
          if (fieldError) setFieldError('')
        }}
        placeholder={ph}
        placeholderTextColor={tk.text.tertiary}
        colorScheme={colorScheme}
        style={styles.input}
      />
    </View>
  )

  return (
    <PageShell
      title={id ? t('resourceEdit.editTitle') : t('resourceEdit.createTitle')}
      onBack={onBack}
      backLabel={t('resourceEdit.backToList')}
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={id ? t('resourceEdit.editTitle') : t('resourceEdit.createTitle')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="resources-hero"
      />
      <ErrorToast message={toastError} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {loading ? <ScreenSkeleton variant="list" count={2} colorScheme={colorScheme} /> : null}

        {field(t('resourceEdit.fields.title'), title, setTitle, t('resourceEdit.fields.titlePh'))}
        {field(t('resourceEdit.fields.intro'), intro, setIntro, t('resourceEdit.fields.introPh'))}

        <View style={styles.block}>
          <Text style={styles.label}>{t('resourceEdit.fields.category')}</Text>
          {categoryItems.length > 0 ? (
            <CategoryMenu
              items={categoryItems}
              selectedId={mainCategoryId}
              onSelect={setMainCategoryId}
              colorScheme={colorScheme}
              placeholder={t('resourceEdit.fields.categoryPh')}
              panelTitle={t('resourceEdit.fields.category')}
              triggerA11yLabel={t('resourceEdit.fields.category')}
            />
          ) : (
            <EmptyState
              bare
              barePadding="none"
              bareTone="secondary"
              title={t('resourceEdit.emptyCategories')}
              colorScheme={colorScheme}
            />
          )}
        </View>

        {field(
          t('resourceEdit.fields.extraCid'),
          extraCid,
          setExtraCid,
          t('resourceEdit.fields.extraCidPh'),
        )}

        <View style={styles.block}>
          <Text style={styles.label}>{t('resourceEdit.fields.type')}</Text>
          <CategoryMenu
            items={typeItems}
            selectedId={type}
            onSelect={setType}
            colorScheme={colorScheme}
            placeholder={t('resourceEdit.fields.typePh')}
            panelTitle={t('resourceEdit.fields.type')}
            triggerA11yLabel={`${t('resourceEdit.fields.type')} ${typeLabel}`}
          />
        </View>

        {field(
          t('resourceEdit.fields.productId'),
          productId,
          setProductId,
          t('resourceEdit.fields.productIdPh'),
        )}
        {field(
          t('resourceEdit.fields.tags'),
          tagIdList,
          setTagIdList,
          t('resourceEdit.fields.tagsPh'),
        )}
        {field(t('resourceEdit.fields.image'), image, setImage, t('resourceEdit.fields.imagePh'))}
        {field(
          t('resourceEdit.fields.introduction'),
          introduction,
          setIntroduction,
          t('resourceEdit.fields.introductionPh'),
        )}

        {pickFile ? (
          <View style={styles.block}>
            <Text style={styles.label}>{t('resourceEdit.fields.file')}</Text>
            {fileName ? (
              <View style={styles.fileRow}>
                <Text numberOfLines={1} style={styles.fileName}>
                  {fileName}
                </Text>
                <Button
                  variant="tertiary"
                  size="mini"
                  onPress={() => {
                    setFileUrl('')
                    setFileType('')
                    setFileName('')
                  }}
                  accessibilityLabel={t('resourceEdit.removeFile')}
                >
                  <Text style={styles.smallBtnText}>{t('resourceEdit.removeFile')}</Text>
                </Button>
              </View>
            ) : (
              <Tappable
                onPress={onPickFile}
                disabled={uploading}
                style={styles.dashBtn}
                accessibilityLabel={t('resourceEdit.pickFile')}
              >
                <Text style={styles.dashText}>
                  {uploading ? t('resourceEdit.uploading') : t('resourceEdit.pickFile')}
                </Text>
              </Tappable>
            )}
            <Text style={styles.hint}>{t('resourceEdit.fileHint')}</Text>
          </View>
        ) : null}

        <View style={styles.fieldGap}>
          <FieldError message={fieldError} colorScheme={colorScheme} />
        </View>

        <View style={styles.actions}>
          <Button
            variant="default"
            size="regular"
            onPress={onSave}
            disabled={saving}
            style={styles.primaryBtn}
            accessibilityLabel={t('resourceEdit.save')}
          >
            <Text style={styles.primaryBtnText}>
              {saving ? t('resourceEdit.saving') : t('resourceEdit.save')}
            </Text>
          </Button>
          <Button
            variant="tertiary"
            size="regular"
            onPress={onBack}
            accessibilityLabel={t('resourceEdit.cancel')}
          >
            <Text style={styles.ghostBtnText}>{t('resourceEdit.cancel')}</Text>
          </Button>
        </View>
      </ScrollView>
    </PageShell>
  )
}

const createStyles = (tk: AppThemeTokens) =>
  StyleSheet.create({
    content: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacing.md,
    },
    block: { gap: rnSpacing.xs },
    label: {
      color: tk.text.secondary,
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
    },
    input: {
      backgroundColor: tk.surface.inputBg,
      borderColor: tk.line.container,
      color: tk.text.primary,
      borderRadius: rnRadiusFor.control,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      fontSize: rnType.body.size,
    },
    hint: { color: tk.text.tertiary, fontSize: rnType.caption.size },
    fieldGap: { marginBottom: rnSpacing.sm },
    fileRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      backgroundColor: tk.surface.card,
      borderRadius: rnRadiusFor.control,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
    },
    fileName: { flex: 1, color: tk.text.primary, fontSize: rnType.bodySm.size },

    smallBtnText: { color: tk.text.secondary, fontSize: rnType.caption.size },
    // button-exempt: 虚线文件占位上传框，非按钮外观
    dashBtn: {
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: STROKE_WIDTH.base,
      borderStyle: 'dashed',
      borderColor: tk.line.container,
      borderRadius: rnRadiusFor.control,
      paddingVertical: rnSpacing.md,
    },
    dashText: { color: tk.text.secondary, fontSize: rnType.bodySm.size },
    actions: { flexDirection: 'row', gap: rnSpacing.sm, marginTop: rnSpacing.sm },
    primaryBtn: {
      flex: 1,
    },
    primaryBtnText: {
      color: tk.brand.ctaForeground,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
    },

    ghostBtnText: { color: tk.text.secondary, fontSize: rnType.body.size },
  })
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
