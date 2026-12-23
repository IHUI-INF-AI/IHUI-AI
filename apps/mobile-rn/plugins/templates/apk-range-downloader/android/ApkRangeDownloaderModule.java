// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

package __PACKAGE__.update;

import android.os.SystemClock;
import android.util.Log;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.ReadableArray;
import com.facebook.react.bridge.ReadableMap;
import com.facebook.react.bridge.WritableArray;
import com.facebook.react.bridge.WritableMap;
import com.facebook.react.modules.core.DeviceEventManagerModule;

import java.io.BufferedInputStream;
import java.io.DataInputStream;
import java.io.EOFException;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.RandomAccessFile;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.URL;
import java.nio.ByteBuffer;
import java.nio.channels.FileChannel;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.LongConsumer;

import okhttp3.Call;
import okhttp3.ConnectionPool;
import okhttp3.Dispatcher;
import okhttp3.Dns;
import okhttp3.OkHttpClient;
import okhttp3.Protocol;
import okhttp3.Request;
import okhttp3.Response;
import okhttp3.ResponseBody;

/**
 * 原生多路 Range APK 下载器(由 plugins/withApkRangeDownloader.cjs 生成,勿直接改 android/ 副本)。
 *
 * 与 JS 侧 npm-mirror-download.ts 同一套分片规则:
 *   - APK 按 chunkBytes 切片,全部片从 npm 多个源并行拉取;
 *   - 主源走国内 npmmirror CDN(cdn.npmmirror.com,公共包 gzip 存储块 tarball),按 APK 区间算出
 *     tgz Range,原生流式剥掉 5 字节块头,直接定位写进目标 APK 文件;
 *   - 快源(fast.aizhs.top)与 registry.npmjs.org 作为二级并发回退:主源 404/失败/持续低速
 *     (单连接 2.5s 读不到 250KB 即判低速)自动冷却 15 秒并切到快源/备用镜像;
 *   - npm 镜像取的是零压缩 gzip 存储块 tarball,按 APK 区间算出 tgz Range,
 *     原生流式剥掉 5 字节块头,直接定位写进目标 APK 文件;
 *   - OkHttp HTTP/1.1 独立连接并行并扩大连接池,数据不经过 JS 桥,避免 XHR/ArrayBuffer 把速度压在 5MB/s。
 */
public class ApkRangeDownloaderModule extends ReactContextBaseJavaModule {
  private static final String NAME = "ApkRangeDownloader";
  private static final String TAG = "ApkRangeDownloader";
  private static final long GZIP_DATA_OFFSET = 10L;
  private static final long STORED_BLOCK_SIZE = 65535L;
  private static final long STORED_HEADER_BYTES = 5L;
  private static final long BLOCK_TOTAL = STORED_BLOCK_SIZE + STORED_HEADER_BYTES;
  private static final long APK_TAR_OFFSET = 512L;
  private static final long SOURCE_COOLDOWN_MS = 15000L;
  private static final long CHUNK_CALL_TIMEOUT_MS = 20000L;
  private static final long MIN_APK_BYTES = 50L * 1024L * 1024L;
  private static final int MAX_CONCURRENCY = 64;

  private final ReactApplicationContext reactContext;
  private final Map<String, Job> jobs = new ConcurrentHashMap<>();
  private final AtomicInteger idSeq = new AtomicInteger(0);

  public ApkRangeDownloaderModule(ReactApplicationContext reactContext) {
    super(reactContext);
    this.reactContext = reactContext;
  }

  @Override
  public String getName() {
    return NAME;
  }

  @ReactMethod
  public void addListener(String eventName) {
    // DeviceEventEmitter 不需要注册,保留空实现兼容 RN 检查
  }

  @ReactMethod
  public void removeListeners(int count) {
    // 同上
  }

  @ReactMethod
  public void download(ReadableMap options, Promise promise) {
    try {
      String targetPath = options.getString("targetPath");
      double totalRaw = options.getDouble("totalBytes");
      if (targetPath == null || targetPath.isEmpty() || !(totalRaw >= 0)) {
        throw new IllegalArgumentException("缺少 targetPath 或 totalBytes 非法");
      }
      long totalBytes = Math.round(totalRaw);
      int concurrency = options.hasKey("concurrency") ? options.getInt("concurrency") : 32;
      int chunkBytes = options.hasKey("chunkBytes") ? options.getInt("chunkBytes") : 524288;
      int fastChunks = options.hasKey("fastChunks") ? options.getInt("fastChunks") : 4;
      String fastUrl = null;
      if (options.hasKey("fastUrl") && !options.isNull("fastUrl")) {
        fastUrl = options.getString("fastUrl");
      }
      List<String> npmUrls = new ArrayList<>();
      if (options.hasKey("npmUrls") && !options.isNull("npmUrls")) {
        ReadableArray arr = options.getArray("npmUrls");
        if (arr != null) {
          for (int i = 0; i < arr.size(); i++) {
            String u = arr.getString(i);
            if (u != null && !u.isEmpty()) npmUrls.add(u);
          }
        }
      }
      if (npmUrls.isEmpty()) throw new IllegalArgumentException("npmUrls 为空");
      concurrency = Math.max(1, Math.min(MAX_CONCURRENCY, concurrency));
      chunkBytes = Math.max(64 * 1024, chunkBytes);
      fastChunks = Math.max(0, Math.min(4096, fastChunks));

      String id = "apk-" + idSeq.incrementAndGet() + "-" + System.currentTimeMillis();
      Job job = new Job(id, targetPath, totalBytes, chunkBytes, concurrency, fastUrl, fastChunks, npmUrls);
      jobs.put(id, job);
      Thread coordinator = new Thread(() -> runJob(job, promise), "ApkRangeCoordinator-" + id);
      coordinator.setDaemon(true);
      coordinator.start();
    } catch (Exception e) {
      promise.reject("E_DOWNLOAD_FAILED", e.getMessage() != null ? e.getMessage() : e.toString(), e);
    }
  }

  @ReactMethod
  public void cancel(String id) {
    if (id == null) return;
    Job job = jobs.get(id);
    if (job != null) job.cancel();
  }

  private void runJob(Job job, Promise promise) {
    FileChannel channel = null;
    RandomAccessFile raf = null;
    try {
      if (job.totalBytes <= 0) {
        long probed = probeTotalBytes(job);
        job.totalBytes = probed;
        emitProgress(job, 0L, true);
      }
      File out = new File(job.targetPath);
      File parent = out.getParentFile();
      if (parent != null && !parent.exists() && !parent.mkdirs()) {
        throw new IOException("无法创建输出目录: " + parent.getAbsolutePath());
      }
      long preallocStart = SystemClock.elapsedRealtime();
      raf = new RandomAccessFile(out, "rw");
      raf.setLength(job.totalBytes);
      channel = raf.getChannel();
      Log.i(TAG, "job=" + job.id + " begin total=" + job.totalBytes + " workers=" + job.concurrency
          + " preallocMs=" + (SystemClock.elapsedRealtime() - preallocStart));
      final FileChannel outChannel = channel;

      // 原生路径把整个文件切成「并发数 × 3」个宽条带(8 并发 ⇒ 24 条,每条约 3MB),共享游标动态抢占:
      // 手机 curl 实测 CDN 常有个别连接被限到 2-3MB/s,条带数=并发数时最慢一条会拖住全程
      // (72MB 实测仅 22.8MB/s);拆多条带后快连接完成立刻接下一片,尾部只差一片,稳定吃满
      // Wi-Fi 5 433Mbps 链路 ~33MB/s;条带仍保持 3MB 级宽 Range,避免 1.5MB 小片的往返开销。
      int targetWorkers = Math.max(1, Math.min(job.concurrency, MAX_CONCURRENCY));
      int stripeCount = Math.max(targetWorkers, targetWorkers * 3);
      long stripeBytes = (job.totalBytes + stripeCount - 1L) / stripeCount;
      stripeBytes = Math.max(job.chunkBytes, Math.min(Integer.MAX_VALUE - 8L, stripeBytes));
      int effectiveChunkBytes = (int) stripeBytes;
      int chunkCount = (int) ((job.totalBytes + effectiveChunkBytes - 1L) / effectiveChunkBytes);
      if (chunkCount <= 0) throw new IOException("分片计划为空");
      // 快源免探针直接作主源起跑:逐片校验 206 + Content-Range 起止与总大小,
// 不可用时首片秒级失败并冷却切回 npm 镜像,不再白等 1.4s 探针拖慢整体均速。

      final List<Chunk> chunks = new ArrayList<>(chunkCount);
      for (int i = 0; i < chunkCount; i++) {
        long start = (long) i * effectiveChunkBytes;
        int len = (int) Math.min((long) effectiveChunkBytes, job.totalBytes - start);
        chunks.add(new Chunk(i, start, len));
      }
      final int workers = Math.min(job.concurrency, chunkCount);
      job.workerCount = workers;
      Log.i(TAG, "job=" + job.id + " plan chunks=" + chunkCount + " stripe=" + effectiveChunkBytes + " workers=" + workers);
      final AtomicInteger cursor = new AtomicInteger(0);
      List<Future<?>> futures = new ArrayList<>(workers);
      for (int w = 0; w < workers; w++) {
        futures.add(job.executor.submit(() -> {
          while (!job.cancelled.get() && !job.failed.get()) {
            int idx = cursor.getAndIncrement();
            if (idx >= chunks.size()) return;
            Chunk c = chunks.get(idx);
            long chunkStartedAt = SystemClock.elapsedRealtime();
            try {
              downloadChunkWithFallback(job, c, outChannel);
              Log.i(TAG, "job=" + job.id + " chunk=" + c.index + " done ms="
                  + (SystemClock.elapsedRealtime() - chunkStartedAt) + " at="
                  + (SystemClock.elapsedRealtime() - job.startedAt));
              emitProgress(job, job.downloaded.get(), false);
            } catch (Exception e) {
              if (!job.cancelled.get()) {
                job.lastError.compareAndSet(null, e);
                job.failed.set(true);
                job.cancelActive();
              }
              return;
            }
          }
        }));
      }

      for (Future<?> f : futures) {
        try {
          f.get();
        } catch (java.util.concurrent.CancellationException ignored) {
          // 取消/失败时线程池被关,继续看最终状态
        } catch (Exception e) {
          Throwable cause = e.getCause();
          if (!job.cancelled.get() && cause instanceof Exception) {
            job.lastError.compareAndSet(null, (Exception) cause);
          }
        }
      }

      if (job.cancelled.get()) {
        promise.reject("E_CANCELLED", "下载已取消");
        return;
      }
      Exception err = job.lastError.get();
      if (err != null || job.failed.get()) {
        String msg = err != null && err.getMessage() != null ? err.getMessage() : "原生分片下载失败";
        promise.reject("E_DOWNLOAD_FAILED", msg, err);
        return;
      }
      if (out.length() != job.totalBytes) {
        throw new IOException("文件大小不符:期望 " + job.totalBytes + ",实际 " + out.length());
      }
      // APK 已全量写入页缓存,系统安装器立即读取同文件;不再额外 fsync(真机实测省 ~160ms)
      Log.i(TAG, "job=" + job.id + " done ms=" + (SystemClock.elapsedRealtime() - job.startedAt)
          + " workers=" + workers + " sources=" + job.sources);
      emitProgress(job, job.totalBytes, true);
      WritableMap result = Arguments.createMap();
      result.putDouble("bytes", job.totalBytes);
      result.putInt("connections", workers);
      WritableArray sources = Arguments.createArray();
      for (String s : job.sources) sources.pushString(s);
      result.putArray("sources", sources);
      promise.resolve(result);
    } catch (Exception e) {
      if (job.cancelled.get()) {
        promise.reject("E_CANCELLED", "下载已取消");
      } else {
        promise.reject("E_DOWNLOAD_FAILED", e.getMessage() != null ? e.getMessage() : e.toString(), e);
      }
    } finally {
      job.cancel();
      job.executor.shutdownNow();
      try {
        if (channel != null) channel.close();
      } catch (IOException ignored) {
        // 忽略关闭异常
      }
      try {
        if (raf != null) raf.close();
      } catch (IOException ignored) {
        // 同上
      }
      try {
        job.client.connectionPool().evictAll();
      } catch (Exception ignored) {
        // 同上
      }
      jobs.remove(job.id);
    }
  }

  /** totalBytes 未由 JS 探测时,在原生侧用同一 OkHttp 连接池发一次 1KB Range 探针读 tar 头,
   *  省掉 JS XHR 探测(真机实测 ~383ms)并复用连接。 */
  private static long probeTotalBytes(Job job) throws IOException {
    Exception last = null;
    List<Source> candidates = new ArrayList<>();
    candidates.addAll(job.primarySources);
    candidates.addAll(job.secondarySources);
    for (Source src : candidates) {
      if (job.cancelled.get() || job.failed.get()) throw new IOException("下载已取消");
      if (src.isFast) continue;
      Request request = new Request.Builder()
          .url(src.url)
          .header("Range", "bytes=0-1023")
          .header("Accept-Encoding", "identity")
          .header("User-Agent", "IHUI-AI-Android-ApkRangeDownloader/1.2")
          .get()
          .build();
      Call call = job.client.newCall(request);
      job.activeCalls.add(call);
      try (Response response = call.execute()) {
        if (response.code() != 206) throw new IOException("探针 Range 返回 HTTP " + response.code());
        ResponseBody body = response.body();
        if (body == null) throw new IOException("探针响应体为空");
        byte[] head = new byte[1024];
        int off = 0;
        try (InputStream in = body.byteStream()) {
          while (off < head.length) {
            int n = in.read(head, off, head.length - off);
            if (n < 0) break;
            off += n;
          }
        }
        if (off < 15 + 136) throw new IOException("探针响应过短: " + off);
        int blockAt = 10;
        int flags = head[blockAt] & 0xff;
        int btype = (flags >> 1) & 3;
        int len = (head[blockAt + 1] & 0xff) | ((head[blockAt + 2] & 0xff) << 8);
        int nlen = (head[blockAt + 3] & 0xff) | ((head[blockAt + 4] & 0xff) << 8);
        if (btype != 0 || len == 0 || ((len ^ 0xffff) & 0xffff) != nlen) {
          throw new IOException("探针 tar 头不是零压缩 gzip 存储块");
        }
        int tarAt = 15;
        String name = new String(head, tarAt, 100, StandardCharsets.US_ASCII);
        int zero = name.indexOf('\0');
        if (zero >= 0) name = name.substring(0, zero);
        if (!name.trim().startsWith("package/ihui-ai-")) {
          throw new IOException("探针首条目不是 APK: " + name.trim());
        }
        String sizeRaw = new String(head, tarAt + 124, 12, StandardCharsets.US_ASCII)
            .replace("\0", "").trim();
        if (!sizeRaw.matches("[0-7]+")) throw new IOException("探针 tar 大小字段非法: " + sizeRaw);
        long total = Long.parseLong(sizeRaw, 8);
        if (total < MIN_APK_BYTES) throw new IOException("探针 APK 体积异常: " + total);
        return total;
      } catch (Exception e) {
        last = e;
      } finally {
        job.activeCalls.remove(call);
      }
    }
    throw new IOException("镜像 tar 头探测失败", last);
  }

  private void downloadChunkWithFallback(Job job, Chunk chunk, FileChannel channel) throws Exception {
    Set<Source> tried = Collections.newSetFromMap(new IdentityHashMap<>());
    Exception last = null;
    while (!job.cancelled.get() && !job.failed.get()) {
      Source src = pickBestSource(job, tried);
      if (src == null) break;
      tried.add(src);
      src.active.incrementAndGet();
      long startedAt = SystemClock.elapsedRealtime();
      try {
        downloadChunk(job, chunk, src, channel);
        src.noteSuccess(chunk.length, SystemClock.elapsedRealtime() - startedAt);
        return;
      } catch (Exception e) {
        if (job.cancelled.get() || job.failed.get()) throw e;
        src.penalize();
        last = e;
      } finally {
        src.active.decrementAndGet();
      }
    }
    if (last != null) throw last;
    throw new IOException("所有下载源均失败");
  }

  private Source pickBestSource(Job job, Set<Source> tried) {
    long now = SystemClock.elapsedRealtime();
    Source best = pickSource(job.primarySources, tried, now, true);
    if (best != null) return best;
    best = pickSource(job.secondarySources, tried, now, true);
    if (best != null) return best;
    // 所有源都在冷却期时仍要尝试,选冷却最早/当前最空闲的
    best = pickSource(job.primarySources, tried, now, false);
    if (best != null) return best;
    return pickSource(job.secondarySources, tried, now, false);
  }

  private Source pickSource(List<Source> candidates, Set<Source> tried, long now, boolean requireHealthy) {
    Source best = null;
    for (Source s : candidates) {
      if (tried.contains(s)) continue;
      if (requireHealthy && s.cooldownUntil.get() > now) continue;
      if (best == null) {
        best = s;
        continue;
      }
      int active = s.active.get();
      int bestActive = best.active.get();
      if (active < bestActive) {
        best = s;
      } else if (active == bestActive) {
        long cool = s.cooldownUntil.get();
        long bestCool = best.cooldownUntil.get();
        if (cool < bestCool) best = s;
      }
    }
    return best;
  }

  private void downloadChunk(Job job, Chunk chunk, Source src, FileChannel channel) throws IOException {
    long rangeStart;
    long rangeEnd;
    long uStart = 0L;
    long uEnd = 0L;
    long firstBlock = 0L;
    long lastBlock = 0L;

    if (src.isFast) {
      rangeStart = chunk.start;
      rangeEnd = chunk.start + chunk.length - 1L;
    } else {
      uStart = APK_TAR_OFFSET + chunk.start;
      uEnd = uStart + chunk.length;
      firstBlock = uStart / STORED_BLOCK_SIZE;
      lastBlock = (uEnd - 1L) / STORED_BLOCK_SIZE;
      rangeStart = GZIP_DATA_OFFSET + firstBlock * BLOCK_TOTAL;
      rangeEnd = GZIP_DATA_OFFSET + lastBlock * BLOCK_TOTAL + STORED_HEADER_BYTES + STORED_BLOCK_SIZE - 1L;
    }

    Request request = new Request.Builder()
        .url(src.url)
        .header("Range", "bytes=" + rangeStart + "-" + rangeEnd)
        .header("Accept-Encoding", "identity")
        .header("User-Agent", "IHUI-AI-Android-ApkRangeDownloader/1.1")
        .get()
        .build();
    Call call = job.client.newCall(request);
    job.activeCalls.add(call);
    long[] attemptBytes = {0L};
    LongConsumer onBytes = n -> {
      if (n <= 0) return;
      attemptBytes[0] += n;
      emitProgress(job, job.downloaded.addAndGet(n), false);
    };
    try {
      try {
        if (job.cancelled.get() || job.failed.get()) {
          call.cancel();
          throw new IOException("下载已中止");
        }
        long callStart = SystemClock.elapsedRealtime();
        try (Response response = call.execute()) {
          if (response.code() != 206) {
            throw new IOException((src.isFast ? "快源" : "镜像") + " Range 返回 HTTP " + response.code());
          }
          Log.i(TAG, "job=" + job.id + " chunk=" + chunk.index + " resp ms=" + (SystemClock.elapsedRealtime() - callStart) + " code=" + response.code());
          String cr = response.header("Content-Range");
          if (cr == null || !cr.startsWith("bytes " + rangeStart + "-")) {
            throw new IOException("Content-Range 不符: " + cr);
          }
          if (src.isFast) {
            int slash = cr.lastIndexOf('/');
            if (slash < 0 || !Long.toString(job.totalBytes).equals(cr.substring(slash + 1).trim())) {
              throw new IOException("快源总大小不符: " + cr);
            }
          }
          ResponseBody body = response.body();
          if (body == null) throw new IOException("响应体为空");
          InputStream guarded = new SpeedGuardInputStream(body.byteStream(), 2500L, 250L * 1024L);
          try (InputStream in = new BufferedInputStream(guarded, 64 * 1024)) {
            if (src.isFast) {
              copyExact(in, channel, chunk.start, chunk.length, onBytes);
            } else {
              decodeStoredGzipRange(in, channel, chunk.start, chunk.length, uStart, uEnd, firstBlock, lastBlock, onBytes);
            }
          }
        }
      } finally {
        job.activeCalls.remove(call);
      }
      String host = src.isFast ? "fast.aizhs.top" : hostOf(src.url);
      if (host != null && !host.isEmpty()) job.sources.add(host);
    } catch (Exception e) {
      if (attemptBytes[0] > 0) job.downloaded.addAndGet(-attemptBytes[0]);
      if (e instanceof IOException) throw (IOException) e;
      if (e instanceof RuntimeException) throw (RuntimeException) e;
      throw new IOException(e);
    }
  }

  private static String hostOf(String url) {
    try {
      String host = new URL(url).getHost();
      return host == null ? null : host.toLowerCase(Locale.ROOT);
    } catch (Exception e) {
      return null;
    }
  }

  private static void copyExact(InputStream in, FileChannel channel, long filePos, int expected, LongConsumer onBytes) throws IOException {
    byte[] buf = new byte[64 * 1024];
    int remaining = expected;
    long pos = filePos;
    while (remaining > 0) {
      int n = in.read(buf, 0, Math.min(buf.length, remaining));
      if (n < 0) throw new EOFException("分片提前结束,还差 " + remaining + " 字节");
      if (n == 0) continue;
      writeFully(channel, buf, n, pos);
      onBytes.accept(n);
      pos += n;
      remaining -= n;
    }
  }

  private static void decodeStoredGzipRange(
      InputStream rawIn,
      FileChannel channel,
      long apkStart,
      int apkLength,
      long uStart,
      long uEnd,
      long firstBlock,
      long lastBlock,
      LongConsumer onBytes) throws IOException {
    DataInputStream in = new DataInputStream(rawIn);
    byte[] header = new byte[5];
    byte[] buf = new byte[64 * 1024];
    long uPos = firstBlock * STORED_BLOCK_SIZE;
    long copied = 0L;
    for (long block = firstBlock; block <= lastBlock; block++) {
      in.readFully(header);
      int flags = header[0] & 0xff;
      int btype = (flags >> 1) & 3;
      int len = (header[1] & 0xff) | ((header[2] & 0xff) << 8);
      int nlen = (header[3] & 0xff) | ((header[4] & 0xff) << 8);
      if (btype != 0 || ((len ^ 0xffff) & 0xffff) != nlen || len == 0) {
        throw new IOException("gzip 存储块头损坏");
      }
      long blockStart = uPos;
      long blockEnd = uPos + len;
      long copyStart = Math.max(uStart, blockStart);
      long copyEnd = Math.min(uEnd, blockEnd);
      long lead = Math.max(0L, copyStart - blockStart);
      long take = Math.max(0L, copyEnd - copyStart);
      skipFully(in, lead);
      long filePos = apkStart + (copyStart - uStart);
      long need = take;
      while (need > 0) {
        int n = in.read(buf, 0, (int) Math.min((long) buf.length, need));
        if (n < 0) throw new EOFException("gzip 存储块负载被截断");
        if (n == 0) continue;
        writeFully(channel, buf, n, filePos);
        onBytes.accept(n);
        filePos += n;
        need -= n;
        copied += n;
      }
      long tail = len - lead - take;
      skipFully(in, tail);
      uPos = blockEnd;
    }
    if (copied != apkLength) {
      throw new IOException("gzip 解块长度不符:期望 " + apkLength + ",实际 " + copied);
    }
  }

  private static void skipFully(InputStream in, long count) throws IOException {
    long remaining = count;
    while (remaining > 0) {
      long skipped = in.skip(remaining);
      if (skipped > 0) {
        remaining -= skipped;
        continue;
      }
      int b = in.read();
      if (b < 0) throw new EOFException("跳过分块数据时提前结束");
      remaining -= 1;
    }
  }

  private static void writeFully(FileChannel channel, byte[] data, int len, long pos) throws IOException {
    ByteBuffer bb = ByteBuffer.wrap(data, 0, len);
    long p = pos;
    while (bb.hasRemaining()) {
      int w = channel.write(bb, p);
      if (w <= 0) throw new IOException("写盘停滞");
      p += w;
    }
  }

  private void emitProgress(Job job, long downloaded, boolean force) {
    long now = SystemClock.elapsedRealtime();
    long last = job.lastEmit.get();
    if (!force && now - last < 100L) return;
    if (!force && !job.lastEmit.compareAndSet(last, now)) return;
    if (force) job.lastEmit.set(now);
    try {
      WritableMap ev = Arguments.createMap();
      ev.putString("id", job.id);
      ev.putDouble("downloadedBytes", downloaded);
      ev.putDouble("totalBytes", job.totalBytes);
      long elapsed = Math.max(1L, now - job.startedAt);
      ev.putDouble("bytesPerSecond", (downloaded * 1000.0) / elapsed);
      ev.putInt("connections", job.workerCount);
      reactContext.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter.class)
          .emit("ApkRangeDownloadProgress", ev);
    } catch (Exception ignored) {
      // 页面销毁/桥断开时忽略进度事件
    }
  }

  /** 单连接起步阶段速度护栏:窗口期内读不到最小字节数即判低速,让上层立刻换源,不被慢源拖 9 秒。 */
  private static final class SpeedGuardInputStream extends InputStream {
    private final InputStream in;
    private final long windowMs;
    private final long minBytes;
    private final long startedAt = SystemClock.elapsedRealtime();
    private long totalRead = 0L;

    SpeedGuardInputStream(InputStream in, long windowMs, long minBytes) {
      this.in = in;
      this.windowMs = windowMs;
      this.minBytes = minBytes;
    }

    private void checkSpeed() throws IOException {
      if (totalRead < minBytes && SystemClock.elapsedRealtime() - startedAt > windowMs) {
        throw new IOException("单连接速度过慢(" + totalRead + "B/" + windowMs + "ms)");
      }
    }

    @Override
    public int read() throws IOException {
      checkSpeed();
      int b = in.read();
      if (b >= 0) totalRead += 1;
      return b;
    }

    @Override
    public int read(byte[] b, int off, int len) throws IOException {
      checkSpeed();
      int n = in.read(b, off, len);
      if (n > 0) totalRead += n;
      return n;
    }

    @Override
    public void close() throws IOException {
      in.close();
    }
  }

  private static final class Chunk {
    final int index;
    final long start;
    final int length;

    Chunk(int index, long start, int length) {
      this.index = index;
      this.start = start;
      this.length = length;
    }
  }

  private static final class Source {
    final String url;
    final boolean isFast;
    final AtomicInteger active = new AtomicInteger(0);
    final AtomicInteger slowStrikes = new AtomicInteger(0);
    final AtomicLong cooldownUntil = new AtomicLong(0L);
    volatile long lastSpeedBps = 0L;
    volatile int failures = 0;

    Source(String url, boolean isFast) {
      this.url = url;
      this.isFast = isFast;
    }

    void penalize() {
      failures += 1;
      cooldownUntil.set(SystemClock.elapsedRealtime() + SOURCE_COOLDOWN_MS);
      slowStrikes.set(0);
    }

    void noteSuccess(long bytes, long elapsedMs) {
      long bps = (bytes * 1000L) / Math.max(1L, elapsedMs);
      lastSpeedBps = bps;
      failures = 0;
      if (elapsedMs > 3500L && bps < 160L * 1024L) {
        if (slowStrikes.incrementAndGet() >= 2) {
          cooldownUntil.set(SystemClock.elapsedRealtime() + SOURCE_COOLDOWN_MS);
          slowStrikes.set(0);
        }
      } else {
        slowStrikes.set(0);
      }
    }
  }

  private static final class Job {
    final String id;
    final String targetPath;
    volatile long totalBytes;
    final int chunkBytes;
    final int concurrency;
    final List<Source> primarySources = new ArrayList<>();
    final List<Source> secondarySources = new ArrayList<>();
    final OkHttpClient client;
    final ExecutorService executor;
    final Set<Call> activeCalls = ConcurrentHashMap.newKeySet();
    final Set<String> sources = ConcurrentHashMap.newKeySet();
    final AtomicLong downloaded = new AtomicLong(0L);
    final AtomicBoolean cancelled = new AtomicBoolean(false);
    final AtomicBoolean failed = new AtomicBoolean(false);
    final java.util.concurrent.atomic.AtomicReference<Exception> lastError =
        new java.util.concurrent.atomic.AtomicReference<>(null);
    final AtomicLong lastEmit = new AtomicLong(0L);
    final long startedAt = SystemClock.elapsedRealtime();
    volatile int workerCount = 1;

    Job(
        String id,
        String targetPath,
        long totalBytes,
        int chunkBytes,
        int concurrency,
        String fastUrl,
        int fastChunks,
        List<String> npmUrls) {
      this.id = id;
      this.targetPath = targetPath;
      this.totalBytes = totalBytes;
      this.chunkBytes = chunkBytes;
      this.concurrency = concurrency;
      // 主源只放国内 npmmirror CDN(多路实测可吃满手机 Wi-Fi);快源与 npmjs 放二级只做回退
      if (fastUrl != null && !fastUrl.isEmpty()) {
        secondarySources.add(new Source(fastUrl, true));
      }
      for (String u : npmUrls) {
        Source s = new Source(u, false);
        String host = hostOf(u);
        if ("cdn.npmmirror.com".equals(host)) {
          primarySources.add(s);
        } else {
          secondarySources.add(s);
        }
      }
      if (primarySources.isEmpty()) {
        primarySources.addAll(secondarySources);
        secondarySources.clear();
      }
      this.client = new JobClientFactory().create(concurrency);
      this.executor = Executors.newFixedThreadPool(Math.max(1, Math.min(MAX_CONCURRENCY, concurrency)));
    }

    void cancel() {
      cancelled.set(true);
      cancelActive();
    }

    void cancelActive() {
      for (Call c : activeCalls) {
        try {
          c.cancel();
        } catch (Exception ignored) {
          // 忽略单个请求取消失败
        }
      }
    }
  }

  private static final class JobClientFactory {
    OkHttpClient create(int concurrency) {
      Dns ipv4First = hostname -> {
        List<InetAddress> all = Dns.SYSTEM.lookup(hostname);
        List<InetAddress> v4 = new ArrayList<>();
        List<InetAddress> v6 = new ArrayList<>();
        for (InetAddress a : all) {
          if (a instanceof Inet4Address) v4.add(a); else v6.add(a);
        }
        if (v4.isEmpty()) return all;
        v4.addAll(v6);
        return v4;
      };
      Dispatcher dispatcher = new Dispatcher();
      dispatcher.setMaxRequests(Math.max(128, concurrency * 2));
      dispatcher.setMaxRequestsPerHost(Math.max(concurrency, 32));
      ConnectionPool pool = new ConnectionPool(Math.max(64, concurrency * 2), 2L, TimeUnit.MINUTES);
      return new OkHttpClient.Builder()
          .dispatcher(dispatcher)
          .connectionPool(pool)
          .protocols(Collections.singletonList(Protocol.HTTP_1_1))
          .dns(ipv4First)
          .connectTimeout(6, TimeUnit.SECONDS)
          .readTimeout(10, TimeUnit.SECONDS)
          .writeTimeout(10, TimeUnit.SECONDS)
          .callTimeout(CHUNK_CALL_TIMEOUT_MS, TimeUnit.MILLISECONDS)
          .retryOnConnectionFailure(true)
          .build();
    }
  }
}