package io.github.dehshat.timberline

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import androidx.core.content.pm.ShortcutInfoCompat
import androidx.core.content.pm.ShortcutManagerCompat
import androidx.core.graphics.drawable.IconCompat

/** The two ways straight into the app: check a price, or log a spend. */
object Shortcuts {
    const val CHECK = "io.github.dehshat.timberline.CHECK"
    const val REVIEW = "io.github.dehshat.timberline.REVIEW"
    const val LOG = "io.github.dehshat.timberline.LOG"

    fun open(context: Context, action: String): Intent =
        Intent(context, MainActivity::class.java).setAction(action).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

    /** Shown when the launcher icon is held. Set from code, so they also work in the debug build. */
    fun publish(context: Context) {
        fun one(id: String, action: String, label: Int, icon: Int, rank: Int) = ShortcutInfoCompat.Builder(context, id)
            .setShortLabel(context.getString(label))
            .setIcon(IconCompat.createWithResource(context, icon))
            .setIntent(open(context, action))
            .setRank(rank)
            .build()
        runCatching {
            ShortcutManagerCompat.setDynamicShortcuts(
                context,
                listOf(
                    one("check", CHECK, R.string.action_check, R.drawable.shortcut_check, 0),
                    one("log", LOG, R.string.action_log, R.drawable.shortcut_log, 1),
                ),
            )
        }
    }
}

/** Two buttons on the home screen. It reads nothing from the ledger, so it can never show an amount. */
class WidgetProvider : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        fun tap(action: String, code: Int) = PendingIntent.getActivity(
            context, code, Shortcuts.open(context, action), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val views = RemoteViews(context.packageName, R.layout.widget).apply {
            setOnClickPendingIntent(R.id.widget_check, tap(Shortcuts.CHECK, 1))
            setOnClickPendingIntent(R.id.widget_log, tap(Shortcuts.LOG, 2))
        }
        manager.updateAppWidget(ids, views)
    }
}
