// 学习中心「我的学习」直达入口回归锁（2026-12-24 页面体检 G5）
// 钉住两件事：① 选课页提供学员中心与四个高频个人页入口；② 文案全部复用 student 命名空间词条，不写死中文。
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const source = readFileSync(resolve(process.cwd(), 'app/(main)/learn/page.tsx'), 'utf8')

describe('学习中心 · 我的学习直达入口', () => {
  it('提供学员中心、我的课程、学习笔记、我的证书、错题本五个入口', () => {
    for (const item of [
      "{ href: '/student', labelKey: 'title' }",
      "{ href: '/student/my-lessons', labelKey: 'myLessons' }",
      "{ href: '/student/notes', labelKey: 'myNotes' }",
      "{ href: '/student/certificates', labelKey: 'myCertificates' }",
      "{ href: '/exam/wrong-questions', labelKey: 'wrongBook' }",
    ]) {
      expect(source).toContain(item)
    }
  })

  it('入口文案走 student 翻译命名空间而非硬编码中文', () => {
    expect(source).toContain("useTranslations('student')")
    expect(source).toContain('tStudent(item.labelKey)')
  })
})

describe('学员中心 · 十个个人页快捷入口', () => {
  const studentSource = readFileSync(resolve(process.cwd(), 'app/(main)/student/page.tsx'), 'utf8')

  it('快捷入口覆盖我的课程、笔记、证书、错题本、线下记录、试卷、文章、问答、圈子、资源', () => {
    for (const href of [
      '/student/my-lessons',
      '/student/notes',
      '/student/certificates',
      '/exam/wrong-questions',
      '/student/offline-records',
      '/student/papers',
      '/student/my-articles',
      '/student/my-asks',
      '/student/my-circles',
      '/student/my-resources',
    ]) {
      expect(studentSource).toContain(`href: '${href}'`)
    }
  })

  it('新增四页文案复用既有 nav 词条，不写死中文', () => {
    expect(studentSource).toContain("useTranslations('nav')")
    for (const key of ['myArticlesNav', 'myQa', 'myCircles', 'myResources']) {
      expect(studentSource).toContain(`tn('${key}')`)
    }
  })
})
