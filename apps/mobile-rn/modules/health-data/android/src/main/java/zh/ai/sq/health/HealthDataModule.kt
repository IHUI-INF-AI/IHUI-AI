// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

package zh.ai.sq.health

import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.BloodGlucoseRecord
import androidx.health.connect.client.records.BloodPressureRecord
import androidx.health.connect.client.records.BodyTemperatureRecord
import androidx.health.connect.client.records.HeartRateRecord
import androidx.health.connect.client.records.OxygenSaturationRecord
import androidx.health.connect.client.records.Record
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import expo.modules.kotlin.Promise
import expo.modules.kotlin.activityresult.AppContextActivityResultContract
import expo.modules.kotlin.activityresult.AppContextActivityResultLauncher
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.reflect.KClass

private const val MODULE_NAME = "IHUIHealthData"

private val REQUIRED_PERMISSIONS: List<String> = listOf(
  HealthPermission.getReadPermission(StepsRecord::class),
  HealthPermission.getReadPermission(HeartRateRecord::class),
  HealthPermission.getReadPermission(SleepSessionRecord::class),
  HealthPermission.getReadPermission(WeightRecord::class),
  HealthPermission.getReadPermission(BloodPressureRecord::class),
  HealthPermission.getReadPermission(BloodGlucoseRecord::class),
  HealthPermission.getReadPermission(OxygenSaturationRecord::class),
  HealthPermission.getReadPermission(BodyTemperatureRecord::class),
)

private class HealthConnectPermissionContract :
  AppContextActivityResultContract<ArrayList<String>, ArrayList<String>> {
  private val delegate = PermissionController.createRequestPermissionResultContract()

  override fun createIntent(context: Context, input: ArrayList<String>): Intent =
    delegate.createIntent(context, input.toSet())

  override fun parseResult(input: ArrayList<String>, resultCode: Int, intent: Intent?): ArrayList<String> =
    ArrayList(delegate.parseResult(resultCode, intent))
}

private fun round1(value: Double): Double = kotlin.math.round(value * 10.0) / 10.0

private fun sdkStatus(context: Context): String {
  if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return "unsupported_android"
  return when (HealthConnectClient.getSdkStatus(context)) {
    HealthConnectClient.SDK_AVAILABLE -> "available"
    HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> "update_required"
    else -> "unavailable"
  }
}

private fun recordMap(
  metric: String,
  value: Number,
  measuredAt: Instant,
  externalId: String,
  note: String,
): Map<String, Any> = mapOf(
  "metric" to metric,
  "value" to value,
  "measuredAt" to measuredAt.toString(),
  "externalId" to externalId,
  "note" to note,
)

private suspend fun <T : Record> readAllRecords(
  client: HealthConnectClient,
  recordType: KClass<T>,
  start: Instant,
  end: Instant,
  limit: Int = 200,
): List<T> {
  val result = mutableListOf<T>()
  var token: String? = null
  while (result.size < limit) {
    val pageSize = min(200, limit - result.size)
    val response: androidx.health.connect.client.response.ReadRecordsResponse<T> = client.readRecords(
      ReadRecordsRequest(
        recordType = recordType,
        timeRangeFilter = TimeRangeFilter.between(start, end),
        ascendingOrder = false,
        pageSize = pageSize,
        pageToken = token,
      ),
    )
    result.addAll(response.records)
    token = response.pageToken
    if (token.isNullOrEmpty()) break
  }
  return result
}

/**
 * IHUI AI 健康数据原生桥（Android Health Connect）。
 *
 * JS 侧只调用 getStatusAsync / requestPermissionsAsync / readHealthDataAsync；
 * 所有网络上传由 JS 层经 /api/health/records/batch 完成，原生层不接触网络与账号。
 */
class HealthDataModule : Module() {
  private var permissionLauncher: AppContextActivityResultLauncher<ArrayList<String>, ArrayList<String>>? = null
  private var pendingPermissionPromise: Promise? = null

  override fun definition() = ModuleDefinition {
    Name(MODULE_NAME)

    RegisterActivityContracts {
      permissionLauncher = registerForActivityResult(HealthConnectPermissionContract()) { _, granted ->
        val promise = pendingPermissionPromise
        pendingPermissionPromise = null
        val grantedSet = granted.toSet()
        val missing = REQUIRED_PERMISSIONS.filter { it !in grantedSet }
        val grantedCount = REQUIRED_PERMISSIONS.size - missing.size
        promise?.resolve(
          mapOf(
            "granted" to missing.isEmpty(),
            "grantedPermissions" to granted,
            "grantedCount" to grantedCount,
            "requiredCount" to REQUIRED_PERMISSIONS.size,
          ),
        )
      }
    }

    AsyncFunction("getStatusAsync") Coroutine { ->
      withContext(Dispatchers.IO) {
        val context = appContext.reactContext
        if (context == null) {
          mapOf("status" to "error", "available" to false, "hasPermissions" to false)
        } else {
          val status = sdkStatus(context)
          if (status != "available") {
            mapOf(
              "status" to status,
              "available" to false,
              "hasPermissions" to false,
              "grantedCount" to 0,
              "requiredCount" to REQUIRED_PERMISSIONS.size,
            )
          } else {
            val client = HealthConnectClient.getOrCreate(context)
            val granted = client.permissionController.getGrantedPermissions()
            val grantedCount = REQUIRED_PERMISSIONS.count { it in granted }
            mapOf(
              "status" to "available",
              "available" to true,
              "hasPermissions" to (grantedCount == REQUIRED_PERMISSIONS.size),
              "grantedCount" to grantedCount,
              "requiredCount" to REQUIRED_PERMISSIONS.size,
            )
          }
        }
      }
    }

    AsyncFunction("requestPermissionsAsync") { promise: Promise ->
      val context = appContext.reactContext
      if (context == null) {
        promise.reject("E_NO_CONTEXT", "无法获取应用上下文", null)
        return@AsyncFunction
      }
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
        promise.reject("E_UNSUPPORTED_ANDROID", "当前 Android 版本不支持 Health Connect", null)
        return@AsyncFunction
      }
      val status = sdkStatus(context)
      if (status != "available") {
        promise.reject("E_HEALTH_CONNECT_UNAVAILABLE", status, null)
        return@AsyncFunction
      }
      val launcher = permissionLauncher
      if (launcher == null) {
        promise.reject("E_NO_LAUNCHER", "授权通道尚未就绪，请稍后重试", null)
        return@AsyncFunction
      }
      if (pendingPermissionPromise != null) {
        promise.reject("E_BUSY", "正在等待上一次授权结果", null)
        return@AsyncFunction
      }
      pendingPermissionPromise = promise
      appContext.mainQueue.launch {
        try {
          launcher.launch(ArrayList(REQUIRED_PERMISSIONS))
        } catch (e: Exception) {
          pendingPermissionPromise = null
          promise.reject("E_LAUNCH_FAILED", e.message ?: "无法打开 Health Connect 授权页", e)
        }
      }
    }

    AsyncFunction("readHealthDataAsync") Coroutine { daysInput: Int? ->
      withContext(Dispatchers.IO) {
        val context = appContext.reactContext
          ?: throw IllegalStateException("无法获取应用上下文")
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
          throw IllegalStateException("E_UNSUPPORTED_ANDROID")
        }
        val status = sdkStatus(context)
        if (status != "available") {
          throw IllegalStateException("E_HEALTH_CONNECT_UNAVAILABLE:$status")
        }
        val client = HealthConnectClient.getOrCreate(context)
        val granted = client.permissionController.getGrantedPermissions()
        val grantedSet = granted.toSet()
        if (REQUIRED_PERMISSIONS.none { it in grantedSet }) {
          throw IllegalStateException("E_PERMISSION_REQUIRED")
        }

        val days = (daysInput ?: 14).coerceIn(1, 90)
        val zone = ZoneId.systemDefault()
        val now = Instant.now()
        val today = LocalDate.now(zone)
        val firstDay = today.minusDays((days - 1).toLong())
        val startInstant = firstDay.atStartOfDay(zone).toInstant()
        val endInstant = now.plusSeconds(60)
        val records = mutableListOf<Map<String, Any>>()
        val warnings = mutableListOf<String>()

        // 步数：按自然日汇总，externalId 固定为 hc:steps:<date>，重复同步幂等。
        val stepsPermission = HealthPermission.getReadPermission(StepsRecord::class)
        if (stepsPermission in grantedSet) {
          var day = firstDay
          while (!day.isAfter(today)) {
            val dayStart = day.atStartOfDay(zone).toInstant()
            val dayEnd = minInstant(day.plusDays(1).atStartOfDay(zone).toInstant(), endInstant)
            try {
              val response = client.aggregate(
                AggregateRequest(
                  metrics = setOf(StepsRecord.COUNT_TOTAL),
                  timeRangeFilter = TimeRangeFilter.between(dayStart, dayEnd),
                ),
              )
              val steps = response[StepsRecord.COUNT_TOTAL]
              if (steps != null && steps > 0) {
                records.add(
                  recordMap(
                    metric = "steps",
                    value = steps,
                    measuredAt = if (day.isEqual(today)) now else dayEnd,
                    externalId = "hc:steps:$day",
                    note = "$day 当日步数汇总（Health Connect）",
                  ),
                )
              }
            } catch (_: Exception) {
              warnings.add("步数读取失败：$day")
            }
            day = day.plusDays(1)
          }
        } else {
          warnings.add("未授权读取步数")
        }

        // 心率：按自然日平均值汇总，避免把全天数百条采样逐条入库。
        val heartPermission = HealthPermission.getReadPermission(HeartRateRecord::class)
        if (heartPermission in grantedSet) {
          var day = firstDay
          while (!day.isAfter(today)) {
            val dayStart = day.atStartOfDay(zone).toInstant()
            val dayEnd = minInstant(day.plusDays(1).atStartOfDay(zone).toInstant(), endInstant)
            try {
              val response = client.aggregate(
                AggregateRequest(
                  metrics = setOf(HeartRateRecord.BPM_AVG),
                  timeRangeFilter = TimeRangeFilter.between(dayStart, dayEnd),
                ),
              )
              val avg = response[HeartRateRecord.BPM_AVG]
              if (avg != null && avg > 0L) {
                records.add(
                  recordMap(
                    metric = "heart_rate",
                    value = avg.toInt(),
                    measuredAt = if (day.isEqual(today)) now else dayEnd,
                    externalId = "hc:heart_rate:$day",
                    note = "$day 平均心率（Health Connect）",
                  ),
                )
              }
            } catch (_: Exception) {
              warnings.add("心率读取失败：$day")
            }
            day = day.plusDays(1)
          }
        } else {
          warnings.add("未授权读取心率")
        }

        // 睡眠：按醒来日期汇总睡眠时长（小时），同一天多段睡眠合并。
        val sleepPermission = HealthPermission.getReadPermission(SleepSessionRecord::class)
        if (sleepPermission in grantedSet) {
          try {
            val sessions = readAllRecords(
              client = client,
              recordType = SleepSessionRecord::class,
              start = startInstant.minusSeconds(12 * 3600),
              end = endInstant,
              limit = 1000,
            )
            val totals = mutableMapOf<LocalDate, Double>()
            val latestEnd = mutableMapOf<LocalDate, Instant>()
            for (session in sessions) {
              val endedAt = session.endTime
              if (endedAt.isBefore(startInstant) || endedAt.isAfter(endInstant)) continue
              val millis = Duration.between(session.startTime, endedAt).toMillis()
              if (millis <= 0) continue
              val date = endedAt.atZone(zone).toLocalDate()
              if (date.isBefore(firstDay) || date.isAfter(today)) continue
              totals[date] = (totals[date] ?: 0.0) + millis / 3_600_000.0
              val prevLatest = latestEnd[date]
              if (prevLatest == null || endedAt.isAfter(prevLatest)) latestEnd[date] = endedAt
            }
            for ((date, rawHours) in totals) {
              val hours = round1(min(rawHours, 24.0))
              if (hours <= 0.0) continue
              records.add(
                recordMap(
                  metric = "sleep_hours",
                  value = hours,
                  measuredAt = latestEnd[date] ?: date.atTime(8, 0).atZone(zone).toInstant(),
                  externalId = "hc:sleep:$date",
                  note = "$date 睡眠总时长（Health Connect）",
                ),
              )
            }
          } catch (_: Exception) {
            warnings.add("睡眠数据读取失败")
          }
        } else {
          warnings.add("未授权读取睡眠")
        }

        // 体重：逐条读取，externalId 使用 Health Connect 记录 ID，天然幂等。
        val weightPermission = HealthPermission.getReadPermission(WeightRecord::class)
        if (weightPermission in grantedSet) {
          try {
            val list = readAllRecords(
              client = client,
              recordType = WeightRecord::class,
              start = startInstant,
              end = endInstant,
            )
            for (row in list) {
              val kg = row.weight.inKilograms
              if (!kg.isFinite() || kg < 20.0 || kg > 300.0) continue
              records.add(
                recordMap(
                  metric = "weight",
                  value = round1(kg),
                  measuredAt = row.time,
                  externalId = "hc:weight:${row.metadata.id}",
                  note = "体重（Health Connect）",
                ),
              )
            }
          } catch (_: Exception) {
            warnings.add("体重读取失败")
          }
        }

        // 血压：一条读数拆成收缩压 / 舒张压两条记录。
        val bpPermission = HealthPermission.getReadPermission(BloodPressureRecord::class)
        if (bpPermission in grantedSet) {
          try {
            val list = readAllRecords(
              client = client,
              recordType = BloodPressureRecord::class,
              start = startInstant,
              end = endInstant,
            )
            for (row in list) {
              val sys = row.systolic.inMillimetersOfMercury
              val dia = row.diastolic.inMillimetersOfMercury
              if (sys in 50.0..260.0) {
                records.add(
                  recordMap(
                    metric = "systolic",
                    value = sys.roundToInt(),
                    measuredAt = row.time,
                    externalId = "hc:bp:${row.metadata.id}:s",
                    note = "收缩压（Health Connect）",
                  ),
                )
              }
              if (dia in 30.0..160.0) {
                records.add(
                  recordMap(
                    metric = "diastolic",
                    value = dia.roundToInt(),
                    measuredAt = row.time,
                    externalId = "hc:bp:${row.metadata.id}:d",
                    note = "舒张压（Health Connect）",
                  ),
                )
              }
            }
          } catch (_: Exception) {
            warnings.add("血压读取失败")
          }
        }

        // 血糖：统一换算为 mmol/L。
        val glucosePermission = HealthPermission.getReadPermission(BloodGlucoseRecord::class)
        if (glucosePermission in grantedSet) {
          try {
            val list = readAllRecords(
              client = client,
              recordType = BloodGlucoseRecord::class,
              start = startInstant,
              end = endInstant,
            )
            for (row in list) {
              val mmol = row.level.inMillimolesPerLiter
              if (!mmol.isFinite() || mmol < 1.0 || mmol > 35.0) continue
              records.add(
                recordMap(
                  metric = "blood_glucose",
                  value = round1(mmol),
                  measuredAt = row.time,
                  externalId = "hc:glucose:${row.metadata.id}",
                  note = "血糖（Health Connect）",
                ),
              )
            }
          } catch (_: Exception) {
            warnings.add("血糖读取失败")
          }
        }

        // 血氧：百分比取整。
        val spo2Permission = HealthPermission.getReadPermission(OxygenSaturationRecord::class)
        if (spo2Permission in grantedSet) {
          try {
            val list = readAllRecords(
              client = client,
              recordType = OxygenSaturationRecord::class,
              start = startInstant,
              end = endInstant,
            )
            for (row in list) {
              val pct = row.percentage.value
              if (!pct.isFinite() || pct < 50.0 || pct > 100.0) continue
              records.add(
                recordMap(
                  metric = "spo2",
                  value = pct.roundToInt(),
                  measuredAt = row.time,
                  externalId = "hc:spo2:${row.metadata.id}",
                  note = "血氧（Health Connect）",
                ),
              )
            }
          } catch (_: Exception) {
            warnings.add("血氧读取失败")
          }
        }

        // 体温：摄氏度保留一位小数。
        val tempPermission = HealthPermission.getReadPermission(BodyTemperatureRecord::class)
        if (tempPermission in grantedSet) {
          try {
            val list = readAllRecords(
              client = client,
              recordType = BodyTemperatureRecord::class,
              start = startInstant,
              end = endInstant,
            )
            for (row in list) {
              val c = row.temperature.inCelsius
              if (!c.isFinite() || c < 32.0 || c > 43.0) continue
              records.add(
                recordMap(
                  metric = "temperature",
                  value = round1(c),
                  measuredAt = row.time,
                  externalId = "hc:temperature:${row.metadata.id}",
                  note = "体温（Health Connect）",
                ),
              )
            }
          } catch (_: Exception) {
            warnings.add("体温读取失败")
          }
        }

        mapOf(
          "records" to records,
          "windowDays" to days,
          "warnings" to warnings,
        )
      }
    }
  }
}

private fun minInstant(a: Instant, b: Instant): Instant = if (a.isBefore(b)) a else b
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
