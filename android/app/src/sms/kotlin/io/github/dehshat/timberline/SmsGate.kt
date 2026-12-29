package io.github.dehshat.timberline

import android.Manifest
import android.content.ComponentName
import android.content.Context
import android.content.pm.PackageManager
import androidx.core.content.ContextCompat
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import org.json.JSONObject

private val Context.smsStore by preferencesDataStore("sms")

/**
 * The switch for bank message detection. It is on only when the person chose it in the app and Android granted the
 * permission. Switching off disables the receiver, so the app stops being told about messages at all.
 */
object SmsGate {
    private val ON = booleanPreferencesKey("on")

    fun allowed(context: Context) = ContextCompat.checkSelfPermission(context, Manifest.permission.RECEIVE_SMS) == PackageManager.PERMISSION_GRANTED
    fun isOn(context: Context): Boolean = allowed(context) && runBlocking { context.smsStore.data.first()[ON] ?: false }
    fun state(context: Context): String = JSONObject().put("on", isOn(context)).put("allowed", allowed(context)).toString()

    /** Only called after the person has read the disclosure and tapped to agree. */
    fun set(activity: MainActivity, on: Boolean) {
        if (on && !allowed(activity)) return activity.smsPermission.launch(Manifest.permission.RECEIVE_SMS)
        keep(activity, on)
        if (on) activity.askForNotifications()
    }

    fun answered(activity: MainActivity, granted: Boolean) {
        keep(activity, granted)
        if (granted) activity.askForNotifications()
    }

    private fun keep(activity: MainActivity, on: Boolean) {
        runBlocking { activity.smsStore.edit { it[ON] = on } }
        activity.packageManager.setComponentEnabledSetting(
            ComponentName(activity, SmsReceiver::class.java),
            if (on) PackageManager.COMPONENT_ENABLED_STATE_ENABLED else PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
            PackageManager.DONT_KILL_APP,
        )
        activity.callJs("onSms", state(activity))
    }
}
