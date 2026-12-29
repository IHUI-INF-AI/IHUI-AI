// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * WorkBuddy 成长巡检凭据目录（唯一真相源）。
 *
 * 2026-12-29 彻底隔离：成长巡检只需要 accessToken 做只读任务/签到请求，**绝不持有
 * refreshToken**；更不得把凭据写进 `~/.wb-switch/backups`（那是 WorkBuddy 客户端
 * 切号快照库，一旦写入就会被客户端加载并与号池共用同一枚轮换刷新票，导致 HTTP 401）。
 *
 * 因此凭据只落在本文件指定的独立目录，导出腿只写 `auth.accessToken`，读取腿只读这里。
 */
import os from 'node:os'
import path from 'node:path'

/** 成长巡检专用凭据目录（独立于客户端快照库） */
export const WORKBUDDY_GROWTH_CREDENTIAL_DIR = path.join(os.homedir(), '.ihui', 'workbuddy-growth')

/** 号池凭据文件路径（仅 accessToken；文件名保留既有约定便于兼容识别） */
export function workbuddyGrowthCredentialPath(uid) {
  return path.join(WORKBUDDY_GROWTH_CREDENTIAL_DIR, `workbuddy-desktop.pool-${uid}.info`)
}