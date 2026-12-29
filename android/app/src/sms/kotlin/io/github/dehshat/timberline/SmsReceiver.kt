package io.github.dehshat.timberline

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.provider.Telephony
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import org.json.JSONObject
import java.time.LocalDate
import kotlin.concurrent.thread

/**
 * Reads a new message in memory, on the phone. A completed payment becomes a suggestion that waits for the person.
 * Everything else, one-time codes included, is dropped at once. The message text is never stored, logged or sent, which is
 * why this doesn't hand it to WorkManager: that would write the text to disk.
 */
class SmsReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return
        val app = context.applicationContext
        val text = Telephony.Sms.Intents.getMessagesFromIntent(intent).orEmpty().joinToString("") { it.messageBody.orEmpty() }.take(2000)
        if (text.isBlank()) return
        val done = goAsync()
        thread(name = "bank-message") {
            try {
                if (SmsGate.isOn(app) && take(app, text)) tell(app)
            } finally {
                done.finish()
            }
        }
    }

    companion object {
        /** True when the message became a suggestion. */
        fun take(context: Context, text: String): Boolean {
            val command = JSONObject().put("cmd", "ingest").put("source", "SMS").put("text", text).put("now", System.currentTimeMillis()).put("today", LocalDate.now().toString())
            val reply = JSONObject(Core.get(context).call(command.toString()))
            return reply.optJSONObject("result")?.optString("status") == "PENDING_USER_APPROVAL"
        }

        private const val CHANNEL = "review"

        /** Says only that something is waiting. No amount and no shop, on the lock screen or off it. */
        fun tell(context: Context) {
            if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return
            context.getSystemService(NotificationManager::class.java)?.createNotificationChannel(
                NotificationChannel(CHANNEL, context.getString(R.string.review_channel), NotificationManager.IMPORTANCE_DEFAULT).apply {
                    description = context.getString(R.string.review_channel_desc)
                },
            )
            val open = PendingIntent.getActivity(context, 3, Shortcuts.open(context, Shortcuts.REVIEW), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            val n = NotificationCompat.Builder(context, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_tower)
                .setContentTitle(context.getString(R.string.app_name))
                .setContentText(context.getString(R.string.review_text))
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setContentIntent(open)
                .setAutoCancel(true)
                .setOnlyAlertOnce(true)
                .build()
            try {
                NotificationManagerCompat.from(context).notify(9, n)
            } catch (e: SecurityException) {
                // Permission was withdrawn between the check and the post.
            }
        }
    }
}
