package timberline

import kotlinx.serialization.json.*

/**
 * What a ledger entry records. Amounts are always positive; the kind says which way the money went.
 * Entries are never changed or removed. A correction adds a REVERSAL for the old one and then the new one.
 */
enum class Kind {
    SPEND, SAVE, WITHDRAW, MOVE, REFUND, INCOME,

    /** Between the person's own accounts, a card bill, or cash taken out. Kept for the record; counted nowhere. */
    TRANSFER, CARD_BILL, CASH,
    REVERSAL,
}

/** How well an entry is backed up. PROVIDER_VERIFIED is reserved: nothing in the app can assign it. */
enum class Evidence { SELF_REPORTED, DOCUMENT_SUPPORTED, SMS_SUPPORTED, PROVIDER_VERIFIED }

enum class Source(val evidence: Evidence) {
    MANUAL(Evidence.SELF_REPORTED), PASTE(Evidence.DOCUMENT_SUPPORTED), SCREENSHOT(Evidence.DOCUMENT_SUPPORTED),
    STATEMENT(Evidence.DOCUMENT_SUPPORTED), SMS(Evidence.SMS_SUPPORTED),
}

enum class GoalStatus { ACTIVE, PAUSED, COMPLETED }

/** The pot for savings that belong to no goal yet. */
const val POOL = "pool"

data class Entry(
    val id: String, val seq: Long, val kind: Kind, val amount: Long, val day: String, val at: Long,
    val cat: String = "Other", val note: String = "",
    val goal: String? = null, // SAVE and WITHDRAW: the pot. MOVE: the pot the money left.
    val to: String? = null, // MOVE: the pot it went to.
    val source: Source = Source.MANUAL, val evidence: Evidence = Evidence.SELF_REPORTED,
    val ref: String? = null, // fingerprint of the bank reference, never the reference itself
    val acct: String? = null, // last digits of the account, when known
    val link: String? = null, // REVERSAL: the entry it cancels. REFUND: the purchase it belongs to.
    val replaces: String? = null, // the entry this one corrects
    val opening: Boolean = false, // money saved before Timberline: counts toward the goal, not toward this month
    val idem: String? = null,
) {
    fun json() = buildJsonObject {
        put("id", id); put("seq", seq); put("kind", kind.name); put("amount", amount); put("day", day); put("at", at)
        put("cat", cat); put("note", note); goal?.let { put("goal", it) }; to?.let { put("to", it) }
        put("source", source.name); put("evidence", evidence.name)
        ref?.let { put("ref", it) }; acct?.let { put("acct", it) }; link?.let { put("link", it) }; replaces?.let { put("replaces", it) }
        if (opening) put("opening", true); idem?.let { put("idem", it) }
    }

    companion object {
        fun from(o: JsonObject): Entry? {
            val kind = Kind.entries.find { it.name == o.str("kind") } ?: return null
            val amount = o.long("amount")?.takeIf { it in 1..MAX_MINOR } ?: return null
            val day = o.str("day")?.takeIf(::isDay) ?: return null
            val source = Source.entries.find { it.name == o.str("source") } ?: Source.MANUAL
            // Never trust a stored label above what its source allows.
            val said = Evidence.entries.find { it.name == o.str("evidence") } ?: Evidence.SELF_REPORTED
            return Entry(
                id = o.str("id") ?: return null, seq = o.long("seq") ?: 0, kind = kind, amount = amount, day = day, at = o.long("at") ?: 0,
                cat = category(o.str("cat")), note = clean(o.str("note"), 60), goal = o.str("goal"), to = o.str("to"),
                source = source, evidence = if (said.ordinal <= source.evidence.ordinal) said else source.evidence,
                ref = o.str("ref"), acct = o.str("acct")?.take(4), link = o.str("link"), replaces = o.str("replaces"), opening = o.bool("opening"), idem = o.str("idem"),
            )
        }
    }
}

val CATEGORIES = listOf("Food", "Transit", "Shopping", "Bills", "Fun", "Health", "Other")
/** Rent and utilities are planned for, so they don't use up the daily allowance. */
const val FIXED = "Bills"
fun category(s: String?): String = CATEGORIES.find { it == s } ?: "Other"

data class Goal(
    val id: String, val name: String, val target: Long, val by: String?, val createdAt: Long, val day: String,
    val status: GoalStatus = GoalStatus.ACTIVE, val doneAt: Long? = null, val doneDay: String? = null,
    val world: JsonElement = JsonNull, // the world blueprint: opaque here
) {
    fun json() = buildJsonObject {
        put("id", id); put("name", name); put("target", target); by?.let { put("by", it) }; put("createdAt", createdAt); put("day", day)
        put("status", status.name); doneAt?.let { put("doneAt", it) }; doneDay?.let { put("doneDay", it) }; put("world", world)
    }

    companion object {
        fun from(o: JsonObject): Goal? {
            return Goal(
                id = o.str("id") ?: return null, name = clean(o.str("name"), 40).ifEmpty { "Savings goal" },
                target = o.long("target")?.takeIf { it in 1..MAX_MINOR } ?: return null, by = o.str("by")?.takeIf(::isDay),
                createdAt = o.long("createdAt") ?: 0, day = o.str("day")?.takeIf(::isDay) ?: "2026-01-01",
                status = GoalStatus.entries.find { it.name == o.str("status") } ?: GoalStatus.ACTIVE,
                doneAt = o.long("doneAt"), doneDay = o.str("doneDay")?.takeIf(::isDay), world = o["world"] ?: JsonNull,
            )
        }
    }
}

/** A transaction the app thinks it saw. It affects nothing until the person approves it. */
data class Candidate(
    val id: String, val amount: Long, val currency: String, val debit: Boolean, val merchant: String, val cat: String, val method: String,
    val acct: String?, val ref: String?, val day: String, val at: Long, val source: Source, val guess: Kind, val confidence: Int,
    val recurring: Boolean = false, val similar: String? = null, val pair: String? = null, val link: String? = null,
) {
    fun json() = buildJsonObject {
        put("id", id); put("amount", amount); put("currency", currency); put("direction", if (debit) "DEBIT" else "CREDIT")
        put("merchant", merchant); put("cat", cat); put("method", method); acct?.let { put("acct", it) }; ref?.let { put("ref", it) }
        put("referenceAvailable", ref != null); put("day", day); put("at", at); put("source", source.name); put("guess", guess.name)
        put("confidence", confidence); if (recurring) put("recurring", true); put("status", "PENDING_USER_APPROVAL")
        similar?.let { put("similar", it) }; pair?.let { put("pair", it) }; link?.let { put("link", it) }
    }

    companion object {
        fun from(o: JsonObject): Candidate? {
            return Candidate(
                id = o.str("id") ?: return null, amount = o.long("amount")?.takeIf { it in 1..MAX_MINOR } ?: return null,
                currency = o.str("currency") ?: "INR", debit = o.str("direction") != "CREDIT", merchant = clean(o.str("merchant"), 40), cat = category(o.str("cat")),
                method = clean(o.str("method"), 16), acct = o.str("acct")?.take(4), ref = o.str("ref"), day = o.str("day")?.takeIf(::isDay) ?: return null,
                at = o.long("at") ?: 0, source = Source.entries.find { it.name == o.str("source") } ?: Source.PASTE,
                guess = Kind.entries.find { it.name == o.str("guess") } ?: Kind.SPEND, confidence = (o.long("confidence") ?: 0).toInt(),
                recurring = o.bool("recurring"), similar = o.str("similar"), pair = o.str("pair"), link = o.str("link"),
            )
        }
    }
}

/** Something the person is waiting on, passed up, or bought anyway. Passing something up is not money saved. */
data class Want(val id: String, val name: String, val amount: Long, val at: Long, val until: String, val state: String, val doneDay: String?, val entry: String?, val regret: String?) {
    fun json() = buildJsonObject {
        put("id", id); put("name", name); put("amount", amount); put("at", at); put("until", until); put("state", state)
        doneDay?.let { put("doneDay", it) }; entry?.let { put("entry", it) }; regret?.let { put("regret", it) }
    }

    companion object {
        val STATES = listOf("waiting", "passed", "bought")
        val REGRETS = listOf("glad", "unsure", "regret")
        fun from(o: JsonObject): Want? {
            return Want(
                o.str("id") ?: return null, clean(o.str("name"), 40).ifEmpty { "Something" }, o.long("amount")?.takeIf { it in 1..MAX_MINOR } ?: return null, o.long("at") ?: 0,
                o.str("until")?.takeIf(::isDay) ?: return null, o.str("state")?.takeIf { it in STATES } ?: "waiting", o.str("doneDay")?.takeIf(::isDay), o.str("entry"), o.str("regret")?.takeIf { it in REGRETS },
            )
        }
    }
}

val CURRENCIES = listOf("INR", "USD", "GBP", "EUR")
