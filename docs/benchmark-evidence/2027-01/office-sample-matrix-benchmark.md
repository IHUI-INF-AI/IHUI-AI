# 办公样本矩阵与大文件性能基准（OFFICE-CLOSE-15 / T11）

- 基准时间：2027-01-02（本机 Windows，Node v22.23.2）
- 测试文件：`apps/web/src/lib/__tests__/office-sample-matrix.test.ts`
- 覆盖矩阵：Word（中文正文、表格、图片、多节、批注）、Excel（中文、公式、合并单元格、数字格式、旧格式 xls/ods 写回）、PPT（中文多页幻灯片）、异常文件（空文件、截断压缩包、纯文本改名）
- 导出兼容：Word/Excel/PPT 修订导出文件在具备 LibreOffice 的环境用真实 LibreOffice 打开并转 PDF（本机 LibreOffice 26.8.3，21.1s 内三份全部成功）；未安装 LibreOffice 的机器跳过该项，其余样本矩阵仍执行。

## 性能基准实测（内存增量取堆采样，受 GC 时机影响仅作量级参考）

| 样本 | 规模 | 解析耗时 | 堆内存增量 | 断言上限 |
| --- | --- | ---: | ---: | ---: |
| Word 中文正文解析 | 600 段 | 10.8 ms | +0.74 MB | 5000 ms / 512 MB |
| Excel 中文大表解析 | 300 行 × 40 列 | 31.2 ms | 0 MB（GC 后） | 6000 ms / 512 MB |
| PPT 中文幻灯片解析 | 60 页 | 12.5 ms | +3.69 MB | 8000 ms / 512 MB |

运行方式：`pnpm --filter @ihui/web exec vitest run src/lib/__tests__/office-sample-matrix.test.ts`（测试内 `console.info` 输出同口径 JSON 读数）。
