package io.github.dehshat.timberline

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Fires once a day for the evening check-in, then books the next one. */
class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        Reminders.show(context)
        Reminders.schedule(context)
    }
}
