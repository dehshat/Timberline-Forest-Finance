package io.github.dehshat.timberline

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.AtomicFile
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.RoomDatabase
import androidx.room.Transaction
import androidx.room.Upsert
import java.io.File
import java.security.KeyStore
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

/** One line of the money history. Rows are added and never edited: a correction is a new row that reverses an old one. */
@Entity(tableName = "ledger")
class LedgerRow(@PrimaryKey val id: String, val body: ByteArray)

/** Everything that can change: goals, suggestions waiting for review, the waiting list, settings and the sign-in token. */
@Entity(tableName = "record", primaryKeys = ["type", "id"])
class RecordRow(val type: String, val id: String, val body: ByteArray)

@Dao
abstract class VaultDao {
    @Query("SELECT * FROM ledger ORDER BY rowid") abstract fun ledger(): List<LedgerRow>
    @Query("SELECT * FROM record WHERE type != 'secret' ORDER BY rowid") abstract fun records(): List<RecordRow>
    @Query("SELECT body FROM record WHERE type = 'secret' AND id = :id") abstract fun secret(id: String): ByteArray?

    /** Fails if the id is already there, so an entry can never be recorded twice or quietly replaced. */
    @Insert(onConflict = OnConflictStrategy.ABORT) abstract fun add(rows: List<LedgerRow>)
    @Upsert abstract fun put(rows: List<RecordRow>)
    @Query("DELETE FROM record WHERE type = :type AND id = :id") abstract fun drop(type: String, id: String)
    @Query("DELETE FROM ledger") abstract fun clearLedger()
    @Query("DELETE FROM record WHERE type != 'secret'") abstract fun clearRecords()

    @Transaction
    open fun store(replaceAll: Boolean, entries: List<LedgerRow>, records: List<RecordRow>, dropped: List<Pair<String, String>>) {
        if (replaceAll) { clearLedger(); clearRecords() }
        for ((type, id) in dropped) drop(type, id)
        add(entries)
        put(records)
    }
}

@Database(entities = [LedgerRow::class, RecordRow::class], version = 1, exportSchema = false)
abstract class VaultDb : RoomDatabase() {
    abstract fun dao(): VaultDao
}

/**
 * Seals each row before it reaches the database. The row key is random and is itself sealed by a key that never leaves
 * the Android Keystore, so opening a long history needs one Keystore call and not thousands.
 */
class Sealer(context: Context) {
    private val file = AtomicFile(File(context.noBackupFilesDir, "core.key"))
    private val random = SecureRandom()
    private val key: SecretKey by lazy { load() }

    val exists: Boolean get() = file.baseFile.exists() || File(file.baseFile.path + ".bak").exists()

    fun seal(name: String, text: String): ByteArray = encrypt(key, name, text.toByteArray(Charsets.UTF_8), ByteArray(IV).also(random::nextBytes))
    fun open(name: String, body: ByteArray): String = String(decrypt(key, name, body), Charsets.UTF_8)

    private fun load(): SecretKey {
        if (exists) return SecretKeySpec(decrypt(checkNotNull(master(create = false)) { "The storage key is gone" }, "core.key", file.readFully()), "AES")
        val raw = ByteArray(32).also(random::nextBytes)
        val sealed = encrypt(checkNotNull(master(create = true)), "core.key", raw, null)
        val out = file.startWrite()
        try { out.write(sealed); file.finishWrite(out) } catch (e: Exception) { file.failWrite(out); throw e }
        return SecretKeySpec(raw, "AES")
    }

    // The Keystore insists on choosing its own IV, so it gets none here.
    private fun encrypt(k: SecretKey, name: String, plain: ByteArray, iv: ByteArray?): ByteArray = Cipher.getInstance(MODE).run {
        if (iv == null) init(Cipher.ENCRYPT_MODE, k) else init(Cipher.ENCRYPT_MODE, k, GCMParameterSpec(TAG, iv))
        updateAAD(name.toByteArray())
        this.iv + doFinal(plain)
    }
    private fun decrypt(k: SecretKey, name: String, body: ByteArray): ByteArray = Cipher.getInstance(MODE).run {
        require(body.size > IV + TAG / 8) { "Row is too short" }
        init(Cipher.DECRYPT_MODE, k, GCMParameterSpec(TAG, body, 0, IV))
        updateAAD(name.toByteArray())
        doFinal(body, IV, body.size - IV)
    }

    fun erase() {
        file.delete()
        KeyStore.getInstance(PROVIDER).apply { load(null) }.deleteEntry(ALIAS)
    }

    private fun master(create: Boolean): SecretKey? {
        (KeyStore.getInstance(PROVIDER).apply { load(null) }.getKey(ALIAS, null) as? SecretKey)?.let { return it }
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
        const val ALIAS = "timberline.core.v1"
        const val PROVIDER = "AndroidKeyStore"
        const val MODE = "AES/GCM/NoPadding"
        const val IV = 12
        const val TAG = 128
    }
}
