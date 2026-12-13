package io.github.dehshat.timberline

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Alarms do not survive a restart, an app update or a clock change, so book the check-in again. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_MY_PACKAGE_REPLACED,
            Intent.ACTION_TIME_CHANGED, Intent.ACTION_TIMEZONE_CHANGED -> Reminders.schedule(context)
        }
    }
}
