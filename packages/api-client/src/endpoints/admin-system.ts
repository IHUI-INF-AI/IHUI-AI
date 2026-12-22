// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * B 端系统管API
 * 对接后端 admin-sys.ts / rbac.ts / admin.ts,覆盖 user/role/menu/dept/config/post/notice/dict/logininfor/operlog 模块 */
import type { ApiResult } from '@ihui/types';


import { fetchApi } from '../client.js';


import { buildQs, type PageData, type PageQuery } from '../utils.js';


// ===================== 类型定义 =====================

export interface SysUser {
  id: string
  username?: string
  nickname: string
  avatar?: string | null
  email?: string | null
  phone?: string | null
  status: number
  roleId?: number
  deptId?: string | number
  remark?: string
  createdAt: string
  lastLoginAt?: string | null
  [key: string]: unknown
}

interface SysRole {
  id: string
  name: string
  displayName: string
  description?: string | null
  scope?: 'none' | 'self' | 'team' | 'org' | 'all'
  isSystem?: boolean
  roleId?: number
  roleKey?: string
  roleSort?: number
  dataScope?: string
  status?: string
  createdAt?: string
  [key: string]: unknown
}

export interface SysMenu {
  id: string
  menuId?: string
  menuName?: string
  parentId?: string
  orderNum?: number
  path?: string
  component?: string
  menuType?: 'M' | 'C' | 'F'
  visible?: string
  status?: string
  perms?: string
  icon?: string
  isFrame?: boolean
  isCache?: boolean
  query?: string
  children?: SysMenu[]
  [key: string]: unknown
}

export interface SysDept {
  deptId: number
  parentId?: number
  deptName?: string
  orderNum?: number
  leader?: string
  phone?: string
  email?: string
  status?: string
  ancestors?: string
  children?: SysDept[]
  [key: string]: unknown
}

export interface SysConfig {
  configId: number
  configName?: string
  configKey?: string
  configValue?: string
  configType?: string
  remark?: string
  [key: string]: unknown
}

export interface SysPost {
  postId: number
  postCode?: string
  postName?: string
  postSort?: number
  status?: string
  remark?: string
  [key: string]: unknown
}

export interface SysNotice {
  noticeId: number
  noticeTitle: string
  noticeType: string
  noticeContent?: string
  status?: string
  createBy?: string
  remark?: string
  [key: string]: unknown
}

export interface SysDictType {
  dictId: number
  dictName?: string
  dictType?: string
  status?: string
  remark?: string
  [key: string]: unknown
}

export interface SysDictData {
  dictCode: number
  dictSort?: number
  dictLabel?: string
  dictValue?: string
  dictType?: string
  cssClass?: string
  listClass?: string
  isDefault?: string
  status?: string
  remark?: string
  [key: string]: unknown
}

export interface SysLogininfor {
  infoId?: number
  loginName?: string
  ipaddr?: string
  loginLocation?: string
  browser?: string
  os?: string
  status?: string
  msg?: string
  loginTime?: string
  [key: string]: unknown
}

export interface SysOperlog {
  operId?: number
  title?: string
  businessType?: number
  method?: string
  requestMethod?: string
  operatorType?: number
  operName?: string
  deptName?: string
  operUrl?: string
  operIp?: string
  operLocation?: string
  operParam?: string
  jsonResult?: string
  status?: string
  errorMsg?: string
  operTime?: string
  costTime?: number
  [key: string]: unknown
}

interface MenuTreeSelect {
  menus: SysMenu[]
  checkedKeys?: string[]
  roleId?: string
}

interface DeptTreeSelect {
  depts: SysDept[]
  checkedKeys?: number[]
}

interface AuthRoleResult {
  user: SysUser
  roles: SysRole[]
  roleIds: string[]
}

// ===================== user 模块 =====================





export async function getUser(id: string): Promise<ApiResult<SysUser>> {
  return fetchApi<SysUser>(`/api/admin/users/${id}`)
}



export async function updateUser(
  id: string,
  body: { role?: number; status?: number },
): Promise<ApiResult<SysUser>> {
  return fetchApi<SysUser>(`/api/admin/users/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
}







// 2026-10-22 G-962 #73 摘除:GET /api/auth/profile 从未注册(auth-extended.ts 只有
// PUT 同路径;本人资料真出口是 GET /api/users/me),全仓零消费方。





export async function uploadAvatar(
  userId: string,
  data: FormData,
): Promise<ApiResult<{ avatar: string }>> {
  return fetchApi<{ avatar: string }>(`/api/users/${userId}/avatar`, {
    method: 'POST',
    body: data,
  })
}

export async function getAuthRole(userId: string): Promise<ApiResult<AuthRoleResult>> {
  return fetchApi<AuthRoleResult>(`/api/users/${userId}/roles`)
}

export async function updateAuthRole(
  userId: string,
  roleId: string,
  scopeResourceId?: string,
): Promise<ApiResult<{ success: boolean }>> {
  return fetchApi<{ success: boolean }>(`/api/users/${userId}/roles`, {
    method: 'POST',
    body: JSON.stringify({ roleId, scopeResourceId }),
  })
}



// ===================== role 模块 =====================





export async function getRole(
  id: string,
): Promise<ApiResult<{ role: SysRole; permissions: unknown[] }>> {
  return fetchApi<{ role: SysRole; permissions: unknown[] }>(`/api/roles/${id}`)
}



export async function updateRole(
  id: string,
  body: { displayName?: string; description?: string; scope?: SysRole['scope'] },
): Promise<ApiResult<SysRole>> {
  return fetchApi<SysRole>(`/api/roles/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
}

export async function dataScope(body: {
  roleId: string | number
  dataScope?: string
  deptIds?: Array<string | number>
}): Promise<ApiResult<{ success: boolean }>> {
  return fetchApi<{ success: boolean }>('/api/admin/role/dataScope', {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}

export async function changeRoleStatus(
  roleId: string | number,
  status: string,
): Promise<ApiResult<{ success: boolean }>> {
  return fetchApi<{ success: boolean }>('/api/admin/role/changeStatus', {
    method: 'PUT',
    body: JSON.stringify({ roleId, status }),
  })
}















export async function roleDeptTreeSelect(
  roleId: string | number,
): Promise<ApiResult<DeptTreeSelect>> {
  return fetchApi<DeptTreeSelect>(`/api/admin/role/deptTree/${roleId}`)
}

// ===================== menu 模块 =====================









export async function roleMenuTreeselect(
  roleId: string | number,
): Promise<ApiResult<MenuTreeSelect>> {
  return fetchApi<MenuTreeSelect>(`/api/admin/sys-menu/roleMenuTreeselect/${roleId}`)
}



export async function updateMenu(
  body: Partial<SysMenu> & { menuId: string },
): Promise<ApiResult<SysMenu>> {
  return fetchApi<SysMenu>('/api/admin/sys-menu', {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}



// ===================== dept 模块 =====================











export async function updateDept(
  body: Partial<SysDept> & { deptId: number },
): Promise<ApiResult<SysDept>> {
  return fetchApi<SysDept>('/api/admin/dept', {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}



// ===================== config 模块 =====================

interface SysConfigListQuery extends PageQuery {
  configName?: string
  configKey?: string
  configType?: string
}

export async function listConfig(
  params: SysConfigListQuery = {},
): Promise<ApiResult<PageData<SysConfig>>> {
  return fetchApi<PageData<SysConfig>>(`/api/admin/config/list${buildQs(params)}`)
}

export async function getConfig(configId: string | number): Promise<ApiResult<SysConfig>> {
  return fetchApi<SysConfig>(`/api/admin/config/${configId}`)
}





export async function updateConfig(
  body: Partial<SysConfig> & { configId: number },
): Promise<ApiResult<SysConfig>> {
  return fetchApi<SysConfig>('/api/admin/config', {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}





// ===================== post 模块 =====================









export async function updatePost(
  body: Partial<SysPost> & { postId: number },
): Promise<ApiResult<SysPost>> {
  return fetchApi<SysPost>('/api/admin/post', {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}



// ===================== notice 模块 =====================









export async function updateNotice(
  body: Partial<SysNotice> & { noticeId: number },
): Promise<ApiResult<SysNotice>> {
  return fetchApi<SysNotice>('/api/admin/notice', {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}



// ===================== dict type 模块 =====================









export async function updateDictType(
  body: Partial<SysDictType> & { dictId: number },
): Promise<ApiResult<SysDictType>> {
  return fetchApi<SysDictType>('/api/admin/dict/type', {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}







// ===================== dict data 模块 =====================











export async function updateDictData(
  body: Partial<SysDictData> & { dictCode: number },
): Promise<ApiResult<SysDictData>> {
  return fetchApi<SysDictData>('/api/admin/dict/data', {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}



// ===================== logininfor 模块 =====================









export async function cleanLogininfor(): Promise<ApiResult<{ success: boolean }>> {
  return fetchApi<{ success: boolean }>('/api/admin/logininfor/clean', { method: 'DELETE' })
}

// ===================== operlog 模块 =====================









// ===================== circles/posts 模块（圈子动态管理） =====================














// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠