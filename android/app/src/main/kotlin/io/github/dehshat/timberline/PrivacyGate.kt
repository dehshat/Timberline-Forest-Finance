package io.github.dehshat.timberline

import android.app.Activity
import android.app.KeyguardManager
import android.hardware.biometrics.BiometricManager.Authenticators
import android.hardware.biometrics.BiometricPrompt
import android.os.Build
import android.os.CancellationSignal
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.webkit.WebView
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts

/** Device policy is independent of the ledger, including during backup restores. */
internal class PrivacyGate(
    private val host: MainActivity,
    root: FrameLayout,
    private val web: WebView,
    private val start: () -> Unit,
) {
    private val prefs = host.getSharedPreferences("privacy", Activity.MODE_PRIVATE)
    private val keyguard = host.getSystemService(KeyguardManager::class.java)
    private val curtain = LinearLayout(host)
    private val status = TextView(host)
    private var started = false
    private var resumed = false
    private var autoPrompt = true
    private var unlocked = !enabled()
    private var pending: Boolean? = null
    private var cancellation: CancellationSignal? = null
    private val credential = host.registerForActivityResult(ActivityResultContracts.StartActivityForResult()) {
        finish(it.resultCode == Activity.RESULT_OK)
    }

    init {
        curtain.orientation = LinearLayout.VERTICAL
        curtain.gravity = Gravity.CENTER
        curtain.setBackgroundColor(0xff102323.toInt())
        status.textSize = 20f
        status.setTextColor(0xffffdfaa.toInt())
        status.gravity = Gravity.CENTER
        status.setPadding(48, 32, 48, 32)
        status.setText(R.string.locked)
        curtain.addView(status)
        curtain.addView(Button(host).apply {
            setText(R.string.unlock)
            setOnClickListener { authenticate(true) }
        })
        root.addView(curtain, FrameLayout.LayoutParams(-1, -1))
        syncScreen()
        conceal()
    }

    fun enabled() = prefs.getBoolean("lock", false)
    fun covered() = !unlocked
    fun privateScreen() = prefs.getBoolean("screens", false)

    private fun syncScreen() {
        val flag = WindowManager.LayoutParams.FLAG_SECURE
        if (enabled() || privateScreen()) host.window.addFlags(flag) else host.window.clearFlags(flag)
    }

    fun setScreen(on: Boolean) {
        if (prefs.edit().putBoolean("screens", on).commit()) syncScreen()
        host.callJs("onPrivacy")
    }

    private fun conceal() {
        web.visibility = View.INVISIBLE
        web.importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
        curtain.visibility = View.VISIBLE
    }

    private fun reveal() {
        if (!resumed || !unlocked) return
        curtain.visibility = View.GONE
        web.visibility = View.VISIBLE
        web.importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_AUTO
        if (!started) {
            started = true
            start()
        }
    }

    fun resume() {
        resumed = true
        if (unlocked) reveal() else if (pending == null && autoPrompt) {
            autoPrompt = false
            authenticate(true)
        }
    }

    fun pause() {
        resumed = false
        if (enabled()) {
            if (pending == null && unlocked) autoPrompt = true
            unlocked = false
            conceal()
        }
    }

    fun destroy() {
        pending = null
        cancellation?.cancel()
    }

    @Suppress("DEPRECATION")
    fun authenticate(target: Boolean) {
        if (!resumed || pending != null) return
        if (keyguard?.isDeviceSecure != true) {
            status.setText(R.string.need_lock)
            Toast.makeText(host, R.string.need_lock, Toast.LENGTH_LONG).show()
            return
        }
        pending = target
        val title = host.getString(if (target) R.string.unlock else R.string.disable_lock)
        try {
            if (Build.VERSION.SDK_INT >= 30) {
                val signal = CancellationSignal()
                cancellation = signal
                BiometricPrompt.Builder(host)
                    .setTitle(title)
                    .setAllowedAuthenticators(Authenticators.BIOMETRIC_STRONG or Authenticators.DEVICE_CREDENTIAL)
                    .build()
                    .authenticate(signal, host.mainExecutor, object : BiometricPrompt.AuthenticationCallback() {
                        override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                            if (signal === cancellation) finish(true)
                        }
                        override fun onAuthenticationError(code: Int, message: CharSequence) {
                            if (signal === cancellation) finish(false)
                        }
                    })
            } else {
                val intent = keyguard.createConfirmDeviceCredentialIntent(title, null)
                if (intent != null) credential.launch(intent) else finish(false)
            }
        } catch (_: Exception) { finish(false) }
    }

    private fun finish(ok: Boolean) {
        val target = pending ?: return
        pending = null
        cancellation = null
        if (ok) {
            if (enabled() != target && !prefs.edit().putBoolean("lock", target).commit()) {
                Toast.makeText(host, R.string.lock_failed, Toast.LENGTH_LONG).show()
            }
            syncScreen()
            unlocked = true
            reveal()
        }
        host.callJs("onPrivacy")
    }
}
