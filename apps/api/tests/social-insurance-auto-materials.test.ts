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
    // 单位职工停保：人社要解除/终止劳动合同证明书，医保要加盖公章的参保登记表，各最多 3 份
    expect(stopMaterialLimit('personnel_stop')).toBe(3)
    expect(stopMaterialLimit('medical_stop')).toBe(3)
    expect(stopMaterialLimit('flexible_medical_stop')).toBe(0)
    expect(shouldAutoGenerateStopMaterial('resident_medical_stop', 0)).toBe(true)
    expect(shouldAutoGenerateStopMaterial('resident_medical_stop', 1)).toBe(false)
    expect(shouldAutoGenerateStopMaterial('personnel_stop', 0)).toBe(true)
    expect(shouldAutoGenerateStopMaterial('personnel_stop', 1)).toBe(false)
    expect(shouldAutoGenerateStopMaterial('medical_stop', 0)).toBe(true)
    expect(shouldAutoGenerateStopMaterial('medical_stop', 1)).toBe(false)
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

  it('单位职工停保两个事项按各自的官方材料标题生成可上传的 PDF', async () => {
    const base = {
      periodMonth: '2026-12',
      subjectName: '李春川',
      subjectIdCard: '222424199001010413',
      phone: '18643389808',
      regionName: '长春市',
      stopReason: '个人申请停保',
      stopDate: '2026-12-27',
      generatedAt: new Date('2026-12-27T12:00:00+08:00'),
    }
    const hrss = await generateStopApplicationMaterial({
      ...base,
      jobType: 'personnel_stop',
      jobLabel: '单位职工停保登记',
    })
    const medical = await generateStopApplicationMaterial({
      ...base,
      jobType: 'medical_stop',
      jobLabel: '职工医保暂停参保',
    })
    for (const material of [hrss, medical]) {
      expect(material.mimeType).toBe('application/pdf')
      expect(material.buffer.subarray(0, 5).toString('ascii')).toBe('%PDF-')
      const loaded = await PDFDocument.load(material.buffer)
      expect(loaded.getPageCount()).toBe(1)
      // 标题按事项区分：不再套用泛化的「停保申请材料」
      expect(await loaded.getTitle()).not.toContain('停保申请材料')
    }
    expect(await (await PDFDocument.load(hrss.buffer)).getTitle()).toBe('单位职工停保登记申请材料')
    expect(await (await PDFDocument.load(medical.buffer)).getTitle()).toBe(
      '职工基本医疗保险参保登记表（暂停参保）',
    )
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