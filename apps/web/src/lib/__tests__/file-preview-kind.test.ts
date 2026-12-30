// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  isPrintableExt,
  needsFileViewer,
  previewExtOf,
  previewKindOf,
} from '@/lib/file-preview-kind'

describe('file-preview-kind', () => {
  it('判型覆盖上传白名单全档:图片/视频/音频/pdf/office/表格/3D/文本各归其位', () => {
    expect(previewKindOf('png')).toBe('image')
    expect(previewKindOf('jpeg')).toBe('image')
    expect(previewKindOf('webp')).toBe('image')
    expect(previewKindOf('mp4')).toBe('video')
    expect(previewKindOf('mov')).toBe('video')
    expect(previewKindOf('mp3')).toBe('audio')
    expect(previewKindOf('m4a')).toBe('audio')
    expect(previewKindOf('pdf')).toBe('pdf')
    expect(previewKindOf('docx')).toBe('office')
    expect(previewKindOf('xlsx')).toBe('office')
    expect(previewKindOf('pptx')).toBe('office')
    expect(previewKindOf('odt')).toBe('office')
    expect(previewKindOf('rtf')).toBe('office')
    expect(previewKindOf('epub')).toBe('epub')
    expect(previewKindOf('ico')).toBe('image')
    expect(previewKindOf('tif')).toBe('image')
    expect(previewKindOf('tiff')).toBe('image')
    expect(previewKindOf('psd')).toBe('image')
    expect(previewKindOf('heic')).toBe('image')
    expect(previewKindOf('heif')).toBe('image')
    expect(previewKindOf('csv')).toBe('delimited')
    expect(previewKindOf('tsv')).toBe('delimited')
    expect(previewKindOf('glb')).toBe('three')
    expect(previewKindOf('md')).toBe('text')
    expect(previewKindOf('json')).toBe('text')
    expect(previewKindOf('html')).toBe('text')
    expect(previewKindOf('ts')).toBe('text')
    expect(previewKindOf('ttf')).toBe('font')
    expect(previewKindOf('woff2')).toBe('font')
    expect(previewKindOf('zip')).toBe('archive')
    expect(previewKindOf('tar')).toBe('archive')
    expect(previewKindOf('tgz')).toBe('archive')
    expect(previewKindOf('gz')).toBe('archive')
    expect(previewKindOf('eml')).toBe('email')
    expect(previewKindOf('msg')).toBe('email')
    expect(previewKindOf('fbx')).toBe('three')
    expect(previewKindOf('ply')).toBe('three')
    expect(previewKindOf('dae')).toBe('three')
    expect(previewKindOf('docm')).toBe('office')
    expect(previewKindOf('xlsm')).toBe('office')
    expect(previewKindOf('pptm')).toBe('office')
    expect(previewKindOf('text')).toBe('text')
    expect(previewKindOf('vue')).toBe('text')
    expect(previewKindOf('svelte')).toBe('text')
    expect(previewKindOf('proto')).toBe('text')
    expect(previewKindOf('bat')).toBe('text')
    expect(previewKindOf('ps1')).toBe('text')
    expect(previewKindOf('ipynb')).toBe('text')
    expect(previewKindOf('srt')).toBe('text')
    expect(previewKindOf('rar')).toBe('archive')
    expect(previewKindOf('kmz')).toBe('archive')
    expect(previewKindOf('hdr')).toBe('image')
    expect(previewKindOf('pcx')).toBe('image')
    expect(previewKindOf('ppm')).toBe('image')
    expect(previewKindOf('qoi')).toBe('image')
    expect(previewKindOf('wbmp')).toBe('image')
    expect(previewKindOf('ps')).toBe('text')
    expect(previewKindOf('eps')).toBe('text')
    expect(previewKindOf('ics')).toBe('text')
    expect(previewKindOf('vcf')).toBe('text')
    expect(previewKindOf('m3u8')).toBe('text')
    expect(previewKindOf('geojson')).toBe('text')
    expect(previewKindOf('jsonnet')).toBe('text')
    expect(previewKindOf('fb2')).toBe('epub')
    expect(previewKindOf('mobi')).toBe('epub')
    expect(previewKindOf('azw3')).toBe('epub')
    expect(previewKindOf('aiff')).toBe('audio')
    expect(previewKindOf('aifc')).toBe('audio')
    expect(previewKindOf('vrm')).toBe('three')
    expect(previewKindOf('apk')).toBe('archive')
    expect(previewKindOf('jar')).toBe('archive')
    expect(previewKindOf('whl')).toBe('archive')
    expect(previewKindOf('cbz')).toBe('archive')
    expect(previewKindOf('cbr')).toBe('archive')
    expect(previewKindOf('usdz')).toBe('archive')
    expect(previewKindOf('fbz')).toBe('archive')
    expect(previewKindOf('ahk')).toBe('text')
    expect(previewKindOf('puml')).toBe('text')
    expect(previewKindOf('mmd')).toBe('text')
    expect(previewKindOf('typ')).toBe('text')
    expect(previewKindOf('gcode')).toBe('text')
    expect(previewKindOf('adb')).toBe('text')
    expect(previewKindOf('dib')).toBe('image')
    expect(previewKindOf('sgi')).toBe('image')
    expect(previewKindOf('rgb')).toBe('image')
    expect(previewKindOf('ras')).toBe('image')
    expect(previewKindOf('fits')).toBe('image')
    expect(previewKindOf('fit')).toBe('image')
    expect(previewKindOf('fts')).toBe('image')
    expect(previewKindOf('xps')).toBe('archive')
    expect(previewKindOf('oxps')).toBe('archive')
    expect(previewKindOf('pages')).toBe('archive')
    expect(previewKindOf('numbers')).toBe('archive')
    expect(previewKindOf('key')).toBe('archive')
    expect(previewKindOf('ora')).toBe('archive')
    expect(previewKindOf('kra')).toBe('archive')
    expect(previewKindOf('sketch')).toBe('archive')
    expect(previewKindOf('odg')).toBe('archive')
    expect(previewKindOf('odf')).toBe('archive')
    expect(previewKindOf('sxw')).toBe('archive')
    expect(previewKindOf('hwpx')).toBe('archive')
    expect(previewKindOf('mht')).toBe('text')
    expect(previewKindOf('mhtml')).toBe('text')
    expect(previewKindOf('emlx')).toBe('text')
    expect(previewKindOf('vcs')).toBe('text')
    expect(previewKindOf('warc')).toBe('text')
    expect(previewKindOf('bdf')).toBe('text')
    expect(previewKindOf('afm')).toBe('text')
    expect(previewKindOf('pfa')).toBe('text')
    expect(previewKindOf('au')).toBe('audio')
    expect(previewKindOf('snd')).toBe('audio')
    expect(previewKindOf('caf')).toBe('audio')
    expect(previewKindOf('wv')).toBe('audio')
    expect(previewKindOf('mpc')).toBe('audio')
    expect(previewKindOf('tta')).toBe('audio')
    expect(previewKindOf('qoa')).toBe('audio')
    expect(previewKindOf('dsf')).toBe('audio')
    expect(previewKindOf('dff')).toBe('audio')
    expect(previewKindOf('gsm')).toBe('audio')
    expect(previewKindOf('iso')).toBe('archive')
    expect(previewKindOf('cab')).toBe('archive')
    expect(previewKindOf('cpio')).toBe('archive')
    expect(previewKindOf('ar')).toBe('archive')
    expect(previewKindOf('deb')).toBe('archive')
    expect(previewKindOf('vsdx')).toBe('archive')
    expect(previewKindOf('vssx')).toBe('archive')
    expect(previewKindOf('vstx')).toBe('archive')
    expect(previewKindOf('vsdm')).toBe('archive')
    expect(previewKindOf('vssm')).toBe('archive')
    expect(previewKindOf('vstm')).toBe('archive')
    expect(previewKindOf('7z')).toBe('archive')
    for (const ext of ['xz', 'bz2', 'zst', 'txz', 'tbz', 'tbz2', 'tzst', 'rpm', 'dmg']) {
      expect(previewKindOf(ext)).toBe('archive')
    }
    for (const ext of ['ttc', 'otc', 'eot']) expect(previewKindOf(ext)).toBe('font')
    for (const ext of ['sqlite', 'sqlite3', 'db']) expect(previewKindOf(ext)).toBe('database')
    for (const ext of ['parquet', 'avro', 'orc']) expect(previewKindOf(ext)).toBe('dataset')
    for (const ext of [
      'exr',
      'jp2',
      'j2k',
      'jpf',
      'jpx',
      'jpm',
      'jxl',
      'chm',
      'djvu',
      'djv',
      'wpd',
      'hwp',
      'hwt',
      'wma',
      'ape',
      'amr',
      'mka',
      'mid',
      'midi',
      'rmi',
      'kar',
    ]) {
      expect(previewKindOf(ext)).toBe('inspect')
    }
  })

  it('第十批 40 个收官格式均不再落 download,且全部需要文件查看器', () => {
    const batch10 = [
      '7z',
      'xz',
      'bz2',
      'zst',
      'txz',
      'tbz',
      'tbz2',
      'tzst',
      'rpm',
      'exr',
      'jp2',
      'j2k',
      'jpf',
      'jpx',
      'jpm',
      'jxl',
      'chm',
      'djvu',
      'djv',
      'wpd',
      'hwp',
      'hwt',
      'wma',
      'ape',
      'amr',
      'mka',
      'mid',
      'midi',
      'rmi',
      'kar',
      'sqlite',
      'sqlite3',
      'db',
      'parquet',
      'avro',
      'orc',
      'ttc',
      'otc',
      'eot',
      'dmg',
    ]
    expect(batch10).toHaveLength(40)
    for (const ext of batch10) {
      expect(previewKindOf(ext), ext).not.toBe('download')
      expect(needsFileViewer(ext), ext).toBe(true)
    }
  })

  it('未知档一律落 download(由渲染器给"不支持预览 + 下载",不猜)', () => {
    expect(previewKindOf('bin')).toBe('download')
    expect(previewKindOf('heics')).toBe('download')
    expect(previewKindOf('lz')).toBe('download')
    expect(previewKindOf('')).toBe('download')
  })

  it('大小写与前导点不影响判型', () => {
    expect(previewKindOf('.PDF')).toBe('pdf')
    expect(previewKindOf('DOCX')).toBe('office')
    expect(previewKindOf('.Csv')).toBe('delimited')
  })

  it('previewExtOf 去 query/hash,取最后一个点后的后缀', () => {
    expect(previewExtOf('https://x.test/a/b/c.PDF?v=1#p2')).toBe('pdf')
    expect(previewExtOf('blob:https://x.test/1234-5678')).toBe('')
    expect(previewExtOf('/files/report.2026.csv')).toBe('csv')
    expect(previewExtOf('/files/no-ext')).toBe('')
    expect(previewExtOf('/home/.env')).toBe('env')
    expect(previewExtOf('/home/.env.production')).toBe('env')
    expect(previewExtOf('/repo/.gitignore')).toBe('gitignore')
    expect(previewExtOf('/repo/Makefile')).toBe('makefile')
    expect(previewExtOf('D:\\proj\\Dockerfile')).toBe('dockerfile')
    expect(previewExtOf('/repo/.eslintrc.json')).toBe('json')
  })

  it('needsFileViewer:媒体/文档/表格/3D/zip 走查看器,文本与无后缀仍进编辑器', () => {
    expect(needsFileViewer('png')).toBe(true)
    expect(needsFileViewer('.PDF')).toBe(true)
    expect(needsFileViewer('docx')).toBe(true)
    expect(needsFileViewer('csv')).toBe(true)
    expect(needsFileViewer('glb')).toBe(true)
    expect(needsFileViewer('zip')).toBe(true)
    expect(needsFileViewer('ttf')).toBe(true)
    expect(needsFileViewer('epub')).toBe(true)
    expect(needsFileViewer('eml')).toBe(true)
    expect(needsFileViewer('msg')).toBe(true)
    expect(needsFileViewer('tiff')).toBe(true)
    expect(needsFileViewer('psd')).toBe(true)
    expect(needsFileViewer('heic')).toBe(true)
    expect(needsFileViewer('heif')).toBe(true)
    expect(needsFileViewer('fbx')).toBe(true)
    expect(needsFileViewer('docm')).toBe(true)
    expect(needsFileViewer('xlsb')).toBe(true)
    expect(needsFileViewer('md')).toBe(false)
    expect(needsFileViewer('ts')).toBe(false)
    expect(needsFileViewer('')).toBe(false)
    expect(needsFileViewer('bin')).toBe(false)
  })

  it('第一批补齐格式:.xlsb 真渲染,xhtml/xht/shtml/ical 走文本,ofd 走归档,torrent 走结构卡', () => {
    expect(previewKindOf('xlsb')).toBe('office')
    expect(previewKindOf('.XLSB')).toBe('office')
    expect(previewKindOf('xhtml')).toBe('text')
    expect(previewKindOf('xht')).toBe('text')
    expect(previewKindOf('shtml')).toBe('text')
    expect(previewKindOf('ical')).toBe('text')
    expect(previewKindOf('ofd')).toBe('archive')
    expect(previewKindOf('torrent')).toBe('inspect')
  })

  it('可打印格式：pdf/office/旧版转换格式之外，分隔文本表格 csv/tsv 与二进制 xlsb 也不再漏', () => {
    for (const ext of [
      'pdf',
      'docx',
      'xlsx',
      'xls',
      'xlsb',
      'pptx',
      'doc',
      'odt',
      'rtf',
      'csv',
      'tsv',
    ]) {
      expect(isPrintableExt(ext)).toBe(true)
    }
    expect(isPrintableExt('.CSV')).toBe(true)
    for (const ext of ['txt', 'png', 'md', 'zip']) {
      expect(isPrintableExt(ext)).toBe(false)
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
