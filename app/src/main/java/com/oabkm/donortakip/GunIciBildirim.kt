package com.oabkm.donortakip

import android.Manifest
import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import org.json.JSONArray
import org.json.JSONObject

/**
 * Gün İçi Takip: aşı ve sağlık kontrolü saati yaklaşınca ve saati geçip hâlâ işaretlenmemişse bildirim.
 * Bildirim listesini uygulama (JS) hazırlar; her işaret, saat ya da donör değişikliğinde listeyi yeniler.
 * Tek alarm kurulur: sıradaki bildirimin saati. Çalışınca vakti gelenler gösterilir, sonraki kurulur.
 */
object GunIciBildirim {
    private const val PREFS = "gunici_bildirim"
    private const val CHANNEL = "gun_ici"
    const val ACTION = "com.oabkm.donortakip.GUNICI"
    private const val REQ_ALARM = 7
    private const val REQ_AC = 5000

    private fun prefs(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    /** JS'ten: {on, liste:[{at, id, baslik, metin}]} — at: milisaniye */
    fun kaydet(c: Context, json: String) {
        val o = try { JSONObject(json) } catch (e: Exception) { JSONObject() }
        val on = o.optBoolean("on", false)
        val liste = if (on) (o.optJSONArray("liste") ?: JSONArray()) else JSONArray()
        prefs(c).edit().putBoolean("on", on).putString("liste", liste.toString()).apply()
        kur(c)
    }

    private fun alarmIntent(c: Context): PendingIntent = PendingIntent.getBroadcast(
        c, REQ_ALARM,
        Intent(c, GunIciReceiver::class.java).setAction(ACTION),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    private fun liste(c: Context): JSONArray =
        try { JSONArray(prefs(c).getString("liste", "[]") ?: "[]") } catch (e: Exception) { JSONArray() }

    /** Sıradaki bildirimin saatine alarm (telefon açılınca ve uygulama güncellenince de) */
    fun kur(c: Context) {
        val am = c.getSystemService(AlarmManager::class.java) ?: return
        val pi = alarmIntent(c)
        am.cancel(pi)
        val p = prefs(c)
        val now = System.currentTimeMillis()
        var next = Long.MAX_VALUE
        val l = liste(c)
        for (i in 0 until l.length()) {
            val at = l.optJSONObject(i)?.optLong("at", 0L) ?: 0L
            if (at > now - 60_000L && at < next) next = at
        }
        if (!p.getBoolean("on", false) || next == Long.MAX_VALUE) {
            p.edit().putLong("sonraki", 0L).apply()
            return
        }
        val at = maxOf(next, now + 1_000L)
        var tam = false
        if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) {
            try {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
                tam = true
            } catch (e: SecurityException) {
                // izin yok: aşağıdaki yönteme düş
            }
        }
        if (!tam) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
        p.edit().putLong("sonraki", at).apply()
    }

    /** Alarm çalıştı: vakti gelenleri göster, listeden çıkar, sıradakini kur */
    fun calis(c: Context) {
        val p = prefs(c)
        if (!p.getBoolean("on", false)) return
        val now = System.currentTimeMillis()
        val l = liste(c)
        val kalan = JSONArray()
        for (i in 0 until l.length()) {
            val o = l.optJSONObject(i) ?: continue
            val at = o.optLong("at", 0L)
            if (at <= now + 30_000L) {
                // çok eskimiş olanı (telefon kapalıydı) gösterme
                if (at >= now - 3 * 3_600_000L) bildir(c, o.optInt("id", 2000), o.optString("baslik", "Gün içi takip"), o.optString("metin", ""))
            } else {
                kalan.put(o)
            }
        }
        p.edit().putString("liste", kalan.toString()).putLong("son", now).apply()
        kur(c)
    }

    private fun bildir(c: Context, id: Int, baslik: String, metin: String) {
        if (Build.VERSION.SDK_INT >= 33 &&
            c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) return
        val nm = c.getSystemService(NotificationManager::class.java) ?: return
        nm.createNotificationChannel(
            NotificationChannel(CHANNEL, "Gün içi takip", NotificationManager.IMPORTANCE_HIGH).apply {
                description = "Aşı ve sağlık kontrolü saati yaklaşınca ya da geçip işaretlenmeyince"
            }
        )
        val open = Intent(c, MainActivity::class.java)
            .setAction(Intent.ACTION_MAIN)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
            .putExtra(Hatirlatma.EXTRA_EYLEM, "gunici")
        val pi = PendingIntent.getActivity(c, REQ_AC, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val n = NotificationCompat.Builder(c, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_tablo)
            .setContentTitle(baslik)
            .setContentText(metin)
            .setStyle(NotificationCompat.BigTextStyle().bigText(metin))
            .setContentIntent(pi)
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .build()
        nm.notify(id, n)
    }

    /** Saatler sayfasındaki durum satırı */
    fun durum(c: Context): String {
        val p = prefs(c)
        val nm = c.getSystemService(NotificationManager::class.java)
        val izin = Build.VERSION.SDK_INT < 33 ||
            c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
        val ch = nm?.getNotificationChannel(CHANNEL)
        val bildirim = izin && nm != null && nm.areNotificationsEnabled() &&
            (ch == null || ch.importance != NotificationManager.IMPORTANCE_NONE)
        val am = c.getSystemService(AlarmManager::class.java)
        val tamAlarm = Build.VERSION.SDK_INT < 31 || am?.canScheduleExactAlarms() == true
        return JSONObject()
            .put("on", p.getBoolean("on", false))
            .put("adet", liste(c).length())
            .put("sonraki", p.getLong("sonraki", 0L))
            .put("son", p.getLong("son", 0L))
            .put("bildirim", bildirim)
            .put("tamAlarm", tamAlarm)
            .toString()
    }
}

class GunIciReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        GunIciBildirim.calis(context)
    }
}
