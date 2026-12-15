package io.github.dehshat.timberline

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.AtomicFile
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.InputStream
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

// Limit the read itself, including for document providers with no declared size.
internal fun InputStream.bounded(limit: Int): ByteArray {
    val out = ByteArrayOutputStream()
    val chunk = ByteArray(8192)
    while (true) {
        val n = read(chunk)
        if (n < 0) break
        require(out.size() + n <= limit)
        out.write(chunk, 0, n)
    }
    return out.toByteArray()
}

/** A single device-bound snapshot. Portable backups use a separate password. */
internal class LedgerStore(context: Context) {
    private val file = AtomicFile(File(context.noBackupFilesDir, "forest.bin"))
    private val alias = "timberline.ledger.v1"
    private val aad = alias.toByteArray()
    private val maxBytes = 8 * 1024 * 1024
    private var cached: SecretKey? = null

    private fun key(create: Boolean): SecretKey {
        cached?.let { return it }
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        val existing = store.getKey(alias, null) as? SecretKey
        if (existing != null) return existing.also { cached = it }
        check(create)
        val generator = KeyGenerator.getInstance("AES", "AndroidKeyStore")
        val spec = KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setKeySize(256).setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build()
        generator.init(spec)
        return generator.generateKey().also { cached = it }
    }

    // Empty means first launch or migration. Null means stop and offer recovery.
    @Synchronized fun read(): String? = try {
        val bytes = try {
            file.openRead().use { it.bounded(maxBytes + 28) }
        } catch (e: java.io.FileNotFoundException) {
            if (file.baseFile.exists() || File(file.baseFile.path + ".bak").exists()) throw e
            byteArrayOf()
        }
        if (bytes.isEmpty() && !file.baseFile.exists()) "" else {
            require(bytes.size > 28)
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, key(false), GCMParameterSpec(128, bytes, 0, 12))
            cipher.updateAAD(aad)
            String(cipher.doFinal(bytes, 12, bytes.size - 12), Charsets.UTF_8)
        }
    } catch (_: Exception) { null }

    @Synchronized fun write(text: String): Boolean = try {
        val data = text.toByteArray()
        require(data.size in 1..maxBytes)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, key(!file.baseFile.exists()))
        cipher.updateAAD(aad)
        val encrypted = cipher.doFinal(data)
        require(cipher.iv.size == 12)
        val out = file.startWrite()
        try {
            out.write(cipher.iv)
            out.write(encrypted)
            out.fd.sync()
            file.finishWrite(out)
        } catch (e: Exception) {
            file.failWrite(out)
            throw e
        }
        read() == text
    } catch (_: Exception) { false }

    @Synchronized fun erase(): Boolean = try {
        file.delete()
        cached = null
        KeyStore.getInstance("AndroidKeyStore").apply { load(null) }.deleteEntry(alias)
        read() == ""
    } catch (_: Exception) { false }
}
