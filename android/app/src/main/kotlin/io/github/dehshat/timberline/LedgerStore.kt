package io.github.dehshat.timberline

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.AtomicFile
import java.io.File
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * The ledger, as one file encrypted with a key that never leaves the Android Keystore.
 * File name, key alias and layout (12-byte IV, then AES-GCM ciphertext) match versions 3.x,
 * so updating the app keeps the data. The file sits outside backups because the key can't move.
 */
class LedgerStore(context: Context) {
    private val file = AtomicFile(File(context.noBackupFilesDir, "forest.bin"))
    private val aad = ALIAS.toByteArray()

    /** Empty when nothing was saved yet. Throws when a file exists but can't be opened. */
    @Synchronized
    fun read(): String {
        if (!exists()) return ""
        val raw = file.readFully()
        require(raw.size > IV_BYTES + TAG_BITS / 8) { "Ledger file is too short" }
        val cipher = Cipher.getInstance(MODE)
        val key = checkNotNull(key(create = false)) { "Ledger key is missing" }
        cipher.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(TAG_BITS, raw, 0, IV_BYTES))
        cipher.updateAAD(aad)
        return String(cipher.doFinal(raw, IV_BYTES, raw.size - IV_BYTES), Charsets.UTF_8)
    }

    @Synchronized
    fun write(text: String) {
        val cipher = Cipher.getInstance(MODE)
        cipher.init(Cipher.ENCRYPT_MODE, key(create = true))
        cipher.updateAAD(aad)
        val body = cipher.doFinal(text.toByteArray(Charsets.UTF_8))
        val out = file.startWrite()
        try {
            out.write(cipher.iv)
            out.write(body)
            file.finishWrite(out)
        } catch (e: Exception) {
            file.failWrite(out)
            throw e
        }
    }

    @Synchronized
    fun erase() {
        file.delete()
        KeyStore.getInstance(PROVIDER).apply { load(null) }.deleteEntry(ALIAS)
    }

    private fun exists() = file.baseFile.exists() || File(file.baseFile.path + ".bak").exists()

    private fun key(create: Boolean): SecretKey? {
        val store = KeyStore.getInstance(PROVIDER).apply { load(null) }
        (store.getKey(ALIAS, null) as? SecretKey)?.let { return it }
        if (!create) return null
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, PROVIDER).run {
            init(
                KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                    .setKeySize(256)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .build(),
            )
            generateKey()
        }
    }

    private companion object {
        const val ALIAS = "timberline.ledger.v1"
        const val PROVIDER = "AndroidKeyStore"
        const val MODE = "AES/GCM/NoPadding"
        const val IV_BYTES = 12
        const val TAG_BITS = 128
    }
}
