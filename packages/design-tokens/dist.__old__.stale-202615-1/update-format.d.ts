/**
 * 更新卡里的数值格式化（桌面与移动共用，避免一边写 MB/s、一边写 MB/秒）。
 *
 * 只做“人话读数”，不参与下载/校验逻辑：字节按 1024 进制折算，
 * 单位固定 KB / MB / GB；速度为 0 时返回空串，由调用方决定不占位。
 */
export declare function formatUpdateBytes(bytes: number): string;
/** 已下载 / 总包体；总包体未知时只报已下载，不编造分母。 */
export declare function formatUpdateTransfer(downloadedBytes: number, totalBytes: number): string;
/** 下载速率，单位用中文“/秒”，与移动端原有 MB/s 写法收口。 */
export declare function formatUpdateSpeed(bytesPerSecond: number): string;
/**
 * 剩余时间：mm:ss；超过一小时给 h:mm:ss。
 * 取整到秒，不假装比这更准；速度未知时返回空串。
 */
export declare function formatUpdateEta(seconds: number): string;
//# sourceMappingURL=update-format.d.ts.map