import { describe, expect, it } from 'vitest'
import { parseNetstatBytes } from '../direct-host-metrics.js'

describe('parseNetstatBytes', () => {
  it('解析英文 netstat -e -n 的累计收发字节行', () => {
    const out = [
      'Interface Statistics',
      '',
      '                           Received            Sent',
      '',
      'Bytes                    2853636618      2564959902',
      'Unicast packets            40291055        31338994',
    ].join('\r\n')
    expect(parseNetstatBytes(out)).toEqual({ rx: 2853636618, tx: 2564959902 })
  })

  it('解析中文系统经 UTF-8 解码后标签乱码的累计字节行', () => {
    const out = [
      'ӿͳ',
      '',
      '                           յ            ͵',
      '',
      'ֽ                    3566127498      2732190593',
      'Unicast packets 40890896 31690931',
      'Errors 228 0',
    ].join('\r\n')
    expect(parseNetstatBytes(out)).toEqual({ rx: 3566127498, tx: 2732190593 })
  })

  it('解析正常中文标签并跳过多词表头行', () => {
    const out = '接口统计\r\n\r\n字节 100 200\r\n单播数据包 9 8\r\n错误 1 0'
    expect(parseNetstatBytes(out)).toEqual({ rx: 100, tx: 200 })
  })

  it('没有累计字节行时返回空值,不拿 0 冒充', () => {
    expect(parseNetstatBytes('Interface Statistics\r\nErrors 1 0')).toBeNull()
    expect(parseNetstatBytes('')).toBeNull()
  })
})
