package io.github.dehshat.timberline

import android.content.Context

/** The standard build can't read bank messages: there is no permission, no receiver and nothing to switch on. */
object SmsGate {
    @Suppress("UNUSED_PARAMETER") fun state(context: Context): String = "null"
    @Suppress("UNUSED_PARAMETER") fun set(activity: MainActivity, on: Boolean) = Unit
    @Suppress("UNUSED_PARAMETER") fun answered(activity: MainActivity, granted: Boolean) = Unit
}
