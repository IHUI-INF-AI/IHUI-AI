import { PDFDocument } from 'pdf-lib'
import { describe, expect, it } from 'vitest'

import {
  generateStopApplicationMaterial,
  shouldAutoGenerateStopMaterial,
  stopApplicationMaterialFilename,
  stopMaterialLimit,
} from '../src/services/official-channel/auto-materials.js'

describe('社保医保停保参保材料自动生成', () => {
  it('只对官方要求材料的事项、且任务还没有材料时自动生成', () => {
    expect(stopMaterialLimit('resident_medical_stop')).toBe(3)
    expect(stopMaterialLimit('flexible_medical_stop')).toBe(0)
    expect(shouldAutoGenerateStopMaterial('resident_medical_stop', 0)).toBe(true)
    expect(shouldAutoGenerateStopMaterial('resident_medical_stop', 1)).toBe(false)
    expect(shouldAutoGenerateStopMaterial('flexible_medical_stop', 0)).toBe(false)
  })

  it('材料文件名带上参保人、账期并清理路径非法字符', () => {
    const name = stopApplicationMaterialFilename({
      jobType: 'resident_medical_stop',
      jobLabel: '城乡居民医保停保',
      periodMonth: '2026-12',
      subjectName: '李/春川:*?',
      subjectIdCard: '222424199001010413',
    })
    expect(name).toBe('停保申请材料-李春川-2026-12.pdf')
  })

  it('根据已实名参保档案生成可打开的标准 PDF 材料', async () => {
    const material = await generateStopApplicationMaterial({
      jobType: 'resident_medical_stop',
      jobLabel: '城乡居民医保停保',
      periodMonth: '2026-12',
      subjectName: '李春川',
      subjectIdCard: '222424199001010413',
      phone: '18643389808',
      regionName: '长春市',
      stopReason: '其他原因中断缴费',
      stopNote: '转参加灵活就业职工保险',
      stopDate: '2026-12-19',
      generatedAt: new Date('2026-12-19T12:00:00+08:00'),
    })
    expect(material.mimeType).toBe('application/pdf')
    expect(material.filename).toBe('停保申请材料-李春川-2026-12.pdf')
    expect(material.buffer.subarray(0, 5).toString('ascii')).toBe('%PDF-')
    expect(material.buffer.length).toBeGreaterThan(1_500)
    const loaded = await PDFDocument.load(material.buffer)
    expect(loaded.getPageCount()).toBe(1)
  })

  it('缺少姓名或身份证号时不生成空白材料', async () => {
    await expect(
      generateStopApplicationMaterial({
        jobType: 'resident_medical_stop',
        jobLabel: '城乡居民医保停保',
        periodMonth: '2026-12',
        subjectName: '',
        subjectIdCard: '222424199001010413',
      }),
    ).rejects.toThrow('缺少参保人姓名或身份证号')
  })
})