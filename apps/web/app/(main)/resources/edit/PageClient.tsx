// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { useQuery, useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ArrowLeft } from 'lucide-react'
import { Button, Loading } from '@ihui/ui-react'

import { fetchApi } from '@/lib/api'
import { useAuth } from '@/hooks/use-auth'
import { useAuthBootstrap } from '@/hooks/use-auth-bootstrap'
import { ErrorState } from '@/components/common/ErrorState'
import { ResourceForm } from './ResourceForm'
import { api, parseIdList, toIdListString } from './helpers'
import type { Category, ResourceDetail, ResourceType } from './types'

export default function ResourceEditPage() {
  const router = useRouter()
  const t = useTranslations('resourcesEditPage')
  const tc = useTranslations('common')
  const tf = useTranslations('forbidden')
  const searchParams = useSearchParams()
  const id = searchParams.get('id') ?? ''
  const { isAuthenticated, user } = useAuth()
  const { ready } = useAuthBootstrap()
  const isAdmin = (user?.roleId ?? 0) >= 1

  const [title, setTitle] = React.useState('')
  const [intro, setIntro] = React.useState('')
  const [cidList, setCidList] = React.useState('')
  const [type, setType] = React.useState<ResourceType>('other')
  const [productId, setProductId] = React.useState('')
  const [tagIdList, setTagIdList] = React.useState('')
  const [image, setImage] = React.useState('')
  const [introduction, setIntroduction] = React.useState('')
  const [file, setFile] = React.useState<File | null>(null)
  const [fileName, setFileName] = React.useState('')
  const [fileUrl, setFileUrl] = React.useState('')
  const [formError, setFormError] = React.useState<string | null>(null)

  const {
    data: categories,
    isError: categoriesError,
    refetch: refetchCategories,
  } = useQuery({
    queryKey: ['resources', 'categories'],
    queryFn: () => api<{ list: Category[] }>(`/api/resources/categories`).then((d) => d.list ?? []),
    enabled: isAdmin,
  })

  const {
    isLoading: loadingDetail,
    isError: detailFailed,
    refetch: refetchDetail,
  } = useQuery({
    queryKey: ['resource', 'edit', id],
    queryFn: async () => {
      if (!id) return null
      const r = await fetchApi<ResourceDetail>(`/api/resources/${id}`)
      // 详情取不到绝不能再当"空表单"渲染:那样用户一保存就把原资源字段清空
      if (!r.success) throw new Error(r.error || tc('loadFailed'))
      const d = r.data
      setTitle(d.title ?? '')
      setIntro(d.intro ?? '')
      setCidList(d.cidList ? toIdListString(d.cidList) : (d.categoryId ?? ''))
      setType((d.type ?? 'other') as ResourceType)
      setProductId(d.productId ?? '')
      setTagIdList(toIdListString(d.tagIdList))
      setImage(d.image ?? '')
      setIntroduction(d.introduction ?? '')
      setFileUrl(d.fileUrl ?? '')
      setFileName(d.title ?? '')
      return d
    },
    enabled: isAdmin && !!id,
  })

  const saveMut = useMutation({
    mutationFn: async () => {
      setFormError(null)
      if (!title.trim()) {
        setFormError(t('errTitleRequired'))
        throw new Error(t('errTitleRequired'))
      }
      if (!type) {
        setFormError(t('errTypeRequired'))
        throw new Error(t('errTypeRequired'))
      }
      if (!productId.trim()) {
        setFormError(t('errProductIdRequired'))
        throw new Error(t('errProductIdRequired'))
      }
      if (!introduction.trim()) {
        setFormError(t('errIntroductionRequired'))
        throw new Error(t('errIntroductionRequired'))
      }
      const cidArr = parseIdList(cidList)
      if (cidArr.length === 0) {
        setFormError(t('errCategoryRequired'))
        throw new Error(t('errCategoryRequired'))
      }

      // 后端 createResourceSchema/updateResourceSchema 已支持全部字段
      // (title/coverImage/intro/categoryId/fileUrl/fileType/fileSize/isPublished/sort/status
      //  /type/productId/tagIdList/image/introduction/cidList)
      const body = {
        title: title.trim(),
        intro: intro.trim(),
        categoryId: cidArr[0],
        cidList: cidArr,
        fileUrl,
        fileType: file?.type ?? undefined,
        type,
        productId: productId.trim(),
        tagIdList: parseIdList(tagIdList),
        image,
        introduction,
      }

      // 创建/更新走 admin 路由(POST/PUT 仅注册在 /api/admin/resources)
      if (id) {
        return api(`/api/admin/resources/${id}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        })
      }
      return api(`/api/admin/resources`, {
        method: 'POST',
        body: JSON.stringify(body),
      })
    },
    onSuccess: () => router.push('/resources'),
  })

  const uploadMut = useMutation({
    mutationFn: async (f: File) => {
      const formData = new FormData()
      formData.append('file', f)
      const r = await fetchApi<{ url: string }>(`/api/oss/resource/file`, {
        method: 'POST',
        body: formData,
      })
      return unwrapApiResult(r)
    },
    onSuccess: (d) => {
      setFileUrl(d.url)
      setFileName(file?.name ?? '')
    },
  })

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (!f) return
    setFile(f)
    setFileName(f.name)
    uploadMut.mutate(f)
  }

  const onRemoveFile = () => {
    setFile(null)
    setFileName('')
    setFileUrl('')
  }

  // 2026-12-24 页面体检 9.20：本页创建/更新走管理员接口，非管理员此前仍能看到完整表单、
  // 填完保存才失败。登录态未判定前先等，避免把管理员误判成无权限；判定后给出明确提示与返回入口。
  if (!ready && !isAuthenticated) {
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {t('loading')}
      </div>
    )
  }

  if (isAuthenticated && !user) {
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {t('loading')}
      </div>
    )
  }

  if (!isAuthenticated || !isAdmin) {
    return (
      <div className="px-4 py-4 mx-auto w-full max-w-3xl space-y-4">
        <Link
          href="/resources"
          className="inline-flex items-center gap-1.5 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('backToList')}
        </Link>
        <div
          role="alert"
          className="rounded-lg border border-line-container bg-card px-5 py-8 text-center"
        >
          <h1 className="section-title tracking-tight">{tf('title')}</h1>
          <p className="mt-2 text-body leading-relaxed text-muted-foreground">
            {tf('description')}
          </p>
        </div>
      </div>
    )
  }

  if (id && loadingDetail)
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {t('loading')}
      </div>
    )

  if (id && detailFailed)
    return (
      <div className="px-4 py-4 mx-auto w-full max-w-3xl space-y-4">
        <Link
          href="/resources"
          className="inline-flex items-center gap-1.5 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('backToList')}
        </Link>
        <ErrorState
          message={tc('loadFailed')}
          hint="为避免用空表单覆盖原内容，已停止加载编辑表单"
          onRetry={() => void refetchDetail()}
        />
      </div>
    )

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-3xl space-y-4">
      <Link
        href="/resources"
        className="inline-flex items-center gap-1.5 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('backToList')}
      </Link>

      <h1 className="page-title">{id ? t('editTitle') : t('createTitle')}</h1>

      {categoriesError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-md bg-destructive/5 px-3 py-2 text-label text-destructive"
        >
          <span>{tc('loadFailed')}（分类）</span>
          <Button
            variant="bare"
            size="auto"
            type="button"
            onClick={() => void refetchCategories()}
            className="shrink-0 underline underline-offset-2 hover:text-foreground"
          >
            {tc('retry')}
          </Button>
        </div>
      )}

      <ResourceForm
        title={title}
        setTitle={setTitle}
        intro={intro}
        setIntro={setIntro}
        cidList={cidList}
        setCidList={setCidList}
        categories={categories ?? []}
        type={type}
        setType={setType}
        productId={productId}
        setProductId={setProductId}
        tagIdList={tagIdList}
        setTagIdList={setTagIdList}
        image={image}
        setImage={setImage}
        introduction={introduction}
        setIntroduction={setIntroduction}
        fileName={fileName}
        uploadPending={uploadMut.isPending}
        uploadIsError={uploadMut.isError}
        uploadError={uploadMut.error}
        formError={formError}
        savePending={saveMut.isPending}
        saveIsError={saveMut.isError}
        saveError={saveMut.error}
        onFileChange={onFileChange}
        onRemoveFile={onRemoveFile}
        onSubmit={() => saveMut.mutate()}
        onCancel={() => router.push('/resources')}
        isEdit={!!id}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
