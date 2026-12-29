package timberline

import kotlinx.serialization.json.*

/**
 * What was read from one bank message. When [reason] is set the message is not a transaction and nothing else in it is kept.
 * The text itself is never stored.
 */
data class Parsed(
    val amount: Long = 0, val currency: String = "INR", val debit: Boolean = true, val merchant: String = "", val cat: String = "Other",
    val method: String = "BANK", val acct: String? = null, val ref: String? = null, val day: String = "", val kind: Kind = Kind.SPEND,
    val confidence: Int = 0, val recurring: Boolean = false, val reason: String? = null,
) {
    fun json() = if (reason != null) buildJsonObject { put("status", "IGNORED"); put("reason", reason) } else buildJsonObject {
        put("status", "PENDING_USER_APPROVAL"); put("amountMinor", amount); put("currency", currency); put("direction", if (debit) "DEBIT" else "CREDIT"); put("merchant", merchant)
        put("category", cat); put("paymentMethod", method); acct?.let { put("accountSuffix", it) }; put("referenceAvailable", ref != null); put("day", day); put("guess", kind.name); put("confidence", confidence); put("recurring", recurring)
    }
}

private fun rx(s: String) = Regex(s, RegexOption.IGNORE_CASE)
private const val CUR = """(?:₹|\bRs\.?|\bINR\.?|\$|\bUSD|€|\bEUR|£|\bGBP)"""
private const val NUM = """(\d[\d,]*(?:\.\d{1,2})?)"""

private val OTP = rx("""\b(otp|one[- ]?time[- ]?(password|pin|passcode)|verification code|security code|auth(entication)? code|passcode)\b""")
private val OTP_VALUE = rx("""(\b\d{4,8}\b\s*(is|as)\s*(your|the|an?)?\s*[\w\s]{0,40}?(otp|code|password|passcode|pin)\b)|(\b(otp|code|password|passcode)\b[^.]{0,60}?\b(is|:)\s*\d{4,8}\b)""")
private val SECRET = rx("""\b(cvv|(reset|change|set|generate|forgot)\w*\s+(your\s+)?(upi\s+|atm\s+|debit card\s+|m)?(password|pin)|(password|pin)\s+(has been|was|is)\s+(reset|changed|generated|set))\b""")
private val LOGIN = rx("""\b(logged in|log-?in|signed in|sign-?in|new device|registered (for|on))\b""")
private val FAILED = rx("""\b(failed|declined|unsuccessful|not successful|could not be (processed|completed)|has not been (processed|debited)|not debited|was not completed|insufficient (funds|balance)|rejected)\b""")
private val UPCOMING = rx("""\b(will be (debited|deducted|charged|auto-?debited|credited)|is due|due on|due date|due amount|total due|min(imum)?\.? (amount )?due|payment due|scheduled (for|on)|upcoming|has requested|requested (money|payment)|collect request|request(ing)? you to pay|to be debited|statement (is|has been) generated|e-?statement)\b""")
private val PROMO = rx("""\b(pre-?approved|personal loan|instant loan|loan offer|apply now|click here|offer (valid|ends)|limited (time|period)|hurry|t&c|t&cs apply|flat \d+% ?(off)?|\d+% (off|cashback)|up ?to (rs|inr|₹)|win\b|congratulations|lucky|upgrade (to|your)|get (a |an |your |rs|inr|₹|up)|earn (up|rewards)|sale\b|coupon|promo code|use code|lifetime free|increase your (credit )?limit|eligible for)\b""")
private val DONE_DEBIT = rx("""\b(debited|spent|paid|sent|withdrawn|withdrawal|deducted|purchase(d)?|transferred|charged|dr\b|trf to|txn of|transaction of|payment of)\b""")
private val DONE_CREDIT = rx("""\b(credited|received|deposited|refund(ed)?|reversed|reversal|cr\b)\b""")
private val BALANCE_WORD = rx("""\b(avl|avail|available|a/?c|acct|account|clear|current|closing|new|updated|total)?\.?\s*(bal(ance)?|lmt|limit)\b""")
private val OWN = rx("""\b(self|own a/?c|own account|to your (other )?a/?c|your own)\b""")
private val CARD_BILL = rx("""\b(payment (of|for) .{0,40}(received|credited) .{0,30}(credit card|card ending|card a/?c)|received (towards|against|for) your .{0,30}(credit card|card)|credit card (bill|payment|dues)|towards (your )?credit card|cc (bill|payment)|bill ?desk cc|cred club)\b""")
private val PAID_IN = rx("""\bpayment of .{0,40}\b(received|credited)\b""")
private val RECUR = rx("""\b(auto-?pay|autodebit|auto-?debit|nach|ach|ecs|e-?mandate|mandate|standing instruction|si\b|emi|subscription|recurring)\b""")
private val SAVING = rx("""\b(sip|mutual fund|recurring deposit|fixed deposit|rd a/?c|fd a/?c|ppf|nps|groww|zerodha|kuvera|savings pot)\b""")
private val SALARY = rx("""\b(salary|sal credit|payroll|stipend|wages)\b""")
private val REFUND = rx("""\b(refund(ed)?|reversed|reversal|cashback|chargeback|returned)\b""")
private val CASH = rx("""\b(atm|cash (withdrawal|wdl|withdrawn)|withdrawn)\b""")

private val MONTHS = listOf("jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec")
private val DATE_ISO = Regex("""\b(20\d{2})-(\d{2})-(\d{2})\b""")
private val DATE_NUM = Regex("""\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2}|\d{2})\b""")
private val DATE_MON = rx("""\b(\d{1,2})[- ]?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[- ,]?\s?(20\d{2}|\d{2})\b""")

fun readDay(text: String, today: String): String? {
    fun make(y: String, m: Int, d: Int): String? { val s = "${if (y.length == 2) "20$y" else y}-${m.toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}"; return s.takeIf { isDay(it) && it <= today && daysBetween(it, today) < 3700 } }
    DATE_ISO.find(text)?.let { m -> make(m.groupValues[1], m.groupValues[2].toInt(), m.groupValues[3].toInt())?.let { return it } }
    DATE_MON.find(text)?.let { m -> make(m.groupValues[3], MONTHS.indexOf(m.groupValues[2].lowercase()) + 1, m.groupValues[1].toInt())?.let { return it } }
    DATE_NUM.find(text)?.let { m -> make(m.groupValues[3], m.groupValues[2].toInt(), m.groupValues[1].toInt())?.let { return it } }
    return null
}

private val AMOUNT = rx("$CUR\\s*$NUM|\\b$NUM\\s*(?:INR|Rs|rupees)\\b")
private val AMOUNT_BARE = rx("""\b(?:debited|credited)\s+(?:by|with|for)\s+$NUM""")
private fun currencyOf(s: String): String { val t = s.lowercase(); return when { "$" in t || "usd" in t -> "USD"; "€" in t || "eur" in t -> "EUR"; "£" in t || "gbp" in t -> "GBP"; else -> "INR" } }

/** The amount that moved: the first one that isn't a balance, a limit or a fee. */
private fun readAmount(t: String): Pair<Long, String>? {
    for (m in AMOUNT.findAll(t)) {
        val before = t.substring((m.range.first - 28).coerceAtLeast(0), m.range.first)
        val tail = before.split(Regex("""[.;,]\s|\n""")).last()
        if (BALANCE_WORD.containsMatchIn(tail) || rx("""\b(fee|charges?|gst|was|mrp)\s*(of|:|is)?\s*$""").containsMatchIn(tail)) continue
        val v = toMinor(m.groupValues[1].ifEmpty { m.groupValues[2] }.trimEnd(',')) ?: continue
        if (v > 0) return v to currencyOf(m.value)
    }
    AMOUNT_BARE.find(t)?.let { m -> toMinor(m.groupValues[1])?.takeIf { it > 0 }?.let { return it to "INR" } }
    return null
}

private val ACCT = listOf(
    rx("""\b(?:a/?c|acct|account|ac|card)(?:\s*(?:no\.?|number|ending(?: with| in)?|x+|\*+|:))*\s*[x*•.]*\s*(\d{3,6})\b"""),
    rx("""[x*•]{1,}(\d{3,4})\b"""),
)
private val REF = listOf(
    rx("""\b(?:upi\s*(?:ref(?:erence)?)?|ref(?:erence)?|rrn|utr|txn|imps(?:\s*ref)?|neft(?:\s*ref)?)\s*(?:no\.?|id|number|#)?\s*[:.\-#]?\s*(?:is\s+)?([A-Z]{0,6}\d[A-Z0-9]{7,21})\b"""),
    rx("""\bUPI/(?:P2[AM]/|CR/|DR/)?(\d{9,16})\b"""), rx("""\bRefno\s*(\d{6,18})\b"""), rx("""\b(\d{12})\b(?=[^\d]*$)"""),
)
private const val STOP = """(?=\s+(?:on|via|ref|refno|upi|avl|avail|txn|using|from|with|is|was|has|at|bal|dated|by|info|not|if|call|thru|through|towards)\b|\s*[.;,\n(]|\s*-\s|\s*$)"""
private const val WHO = """([A-Za-z0-9][A-Za-z0-9 &'*_./@-]{1,40}?)"""
private val MERCHANT = listOf(
    rx("""\bUPI/(?:P2[AM]/)?(?:CR/|DR/)?\d+/$WHO(?=/|\s|$)"""), rx("""\btowards\s+(?:UPI\s+)?$WHO$STOP"""), rx("""\btrf to\s+$WHO$STOP"""),
    rx("""\bVPA\s+([a-z0-9._-]+)@"""), rx(""";\s*$WHO\s+credited\b"""), rx("""\bat\s+$WHO$STOP"""), rx("""\binfo:?\s*$WHO$STOP"""), rx("""\bon\s+([A-Za-z][A-Za-z0-9 &'*_./-]{2,30}?)$STOP"""),
    rx("""\bto\s+$WHO$STOP"""), rx("""\bfor\s+$WHO$STOP"""), rx("""\bby\s+$WHO$STOP"""), rx("""\bfrom\s+$WHO$STOP"""),
)
private val NOT_MERCHANT = rx("""^(a/?c|ac|acct|account|your|you|xx|inr|rs|upi|imps|neft|the|card|bank|\d+$|vpa|hdfc bank|icici bank|sbi|axis bank|kotak( mahindra)?( bank)?|idfc( first)?( bank)?|state bank.*|.*\bcard\b.*|\d{1,2}[-/ ].*|a purchase|using|block|not you|call|avoid|report|ref.*|credit card.*)""")

private val WORDS = mapOf(
    "Food" to "swiggy zomato blinkit zepto bigbasket instamart grocer grofers restaurant cafe coffee tea pizza domino mcdonald kfc burger bakery dmart kirana food starbucks chaayos dhaba hotel eatery supermarket tesco aldi lidl walmart kroger",
    "Transit" to "uber ola rapido irctc metro fuel petrol diesel hpcl bpcl iocl shell fastag toll parking redbus indigo airlines makemytrip cab taxi railway rail lyft",
    "Shopping" to "amazon flipkart myntra ajio nykaa meesho croma decathlon ikea store mart mall retail lifestyle shoppers reliance ebay",
    "Bills" to "electricity broadband airtel jio bsnl vodafone recharge insurance lic rent gas water power bescom tata maintenance bill emi postpaid dth",
    "Fun" to "netflix spotify hotstar prime bookmyshow pvr inox steam playstation youtube cinema game",
    "Health" to "pharmacy apollo pharmeasy netmeds 1mg hospital clinic medical doctor gym cult dental lab",
).mapValues { (_, v) -> v.split(' ') }

fun guessCategory(text: String): String {
    val words = text.lowercase().split(Regex("[^a-z0-9]+")).filter { it.isNotEmpty() }
    for ((cat, keys) in WORDS) if (keys.any { k -> words.any { it == k || (k.length > 4 && it.startsWith(k)) } }) return cat
    return "Other"
}
private fun title(s: String) = s.split(' ').filter { it.isNotEmpty() }.joinToString(" ") { w -> if (w.length <= 3 && w.length == s.trim().length && w.all { it.isUpperCase() }) w else w.lowercase().replaceFirstChar { it.uppercase() } }

private fun readMerchant(t: String): String {
    for (r in MERCHANT) for (m in r.findAll(t)) {
        val raw = m.groupValues[1].substringBefore('@').replace(Regex("[_*/.]+"), " ").trim(' ', '-', '\'')
        if (raw.length < 2 || NOT_MERCHANT.containsMatchIn(raw) || raw.none { it.isLetter() } || Regex("""\d{5,}""").containsMatchIn(raw)) continue
        return title(raw).take(32)
    }
    return ""
}

fun parseTransaction(text: String, today: String): Parsed {
    val t = text.replace('\u00a0', ' ').replace(Regex("[ \t]+"), " ").trim().take(2000)
    fun no(r: String) = Parsed(reason = r)
    if (t.isEmpty()) return no("EMPTY")
    val debit = DONE_DEBIT.find(t); val credit = DONE_CREDIT.find(t); val moved = debit != null || credit != null
    val undone = rx("""\b(reversed|refunded|credited back|reversal)\b""").containsMatchIn(t)
    if (OTP_VALUE.containsMatchIn(t) || (OTP.containsMatchIn(t) && !moved)) return no("OTP")
    if (SECRET.containsMatchIn(t) && !rx("""\b(debited|credited|spent)\b""").containsMatchIn(t)) return no("SECURITY")
    if (FAILED.containsMatchIn(t) && !undone) return no("FAILED")
    if (UPCOMING.containsMatchIn(t) && !rx("""\b(has been|is|was|been) (debited|credited|received|paid)\b""").containsMatchIn(t) && !rx("""\breceived (towards|against)\b""").containsMatchIn(t)) return no("UPCOMING")
    if (PROMO.containsMatchIn(t) && !(moved && ACCT.any { it.containsMatchIn(t) })) return no("MARKETING")
    if (LOGIN.containsMatchIn(t) && !moved) return no("LOGIN")
    if (!moved) return no(if (BALANCE_WORD.containsMatchIn(t) && AMOUNT.containsMatchIn(t)) "BALANCE" else "NOT_A_TRANSACTION")
    val (amount, currency) = readAmount(t) ?: return no(if (BALANCE_WORD.containsMatchIn(t)) "BALANCE" else "NO_AMOUNT")
    val acct = ACCT.firstNotNullOfOrNull { it.find(t)?.groupValues?.get(1) }?.takeLast(4)
    val bankish = acct != null || rx("""\b(bank|upi|imps|neft|rtgs|card|a/?c|vpa|wallet|atm)\b""").containsMatchIn(t)
    if (!bankish) return no("NOT_A_TRANSACTION") // "I paid Rs 500 for lunch" from a friend

    // "Acct XX12 debited ...; SWIGGY credited" is money out. The first verb belongs to this account.
    val out = when { debit == null || PAID_IN.containsMatchIn(t) -> false; credit == null -> true; undone && REFUND.containsMatchIn(t) -> false; else -> debit.range.first < credit.range.first }
    val bill = CARD_BILL.containsMatchIn(t)
    val method = when {
        CASH.containsMatchIn(t) -> "ATM"; rx("""\bupi\b|\bvpa\b|@(ok|ybl|upi|paytm|ibl|axl)""").containsMatchIn(t) -> "UPI"; rx("""\bimps\b""").containsMatchIn(t) -> "IMPS"; rx("""\bneft\b""").containsMatchIn(t) -> "NEFT"; rx("""\brtgs\b""").containsMatchIn(t) -> "RTGS"
        rx("""\bcredit card\b""").containsMatchIn(t) || (rx("""\bcard\b""").containsMatchIn(t) && rx("""\b(avl|avail\w*)\.? ?(cr(edit)?\.? )?(lmt|limit)\b""").containsMatchIn(t)) -> "CREDIT_CARD"; rx("""\b(debit card|card)\b""").containsMatchIn(t) -> "CARD"; else -> "BANK"
    }
    val merchant = readMerchant(t)
    val kind = when {
        bill -> Kind.CARD_BILL
        OWN.containsMatchIn(t) -> Kind.TRANSFER
        out && method == "ATM" -> Kind.CASH
        out && SAVING.containsMatchIn(t) -> Kind.SAVE
        out -> Kind.SPEND
        REFUND.containsMatchIn(t) -> Kind.REFUND
        else -> Kind.INCOME
    }
    val ref = REF.firstNotNullOfOrNull { it.find(t)?.groupValues?.get(1) }?.takeIf { r -> r.count { it.isDigit() } >= 6 }
    val day = readDay(t, today); val cat = if (out) guessCategory(merchant).let { if (it == "Other") guessCategory(t.replace(rx("""\b(bank|card|a/?c|bill)\b"""), " ")).takeIf { merchant.isEmpty() } ?: "Other" else it } else "Other"
    val sure = 55 + (if (acct != null) 12 else 0) + (if (ref != null) 9 else 0) + (if (merchant.isNotEmpty()) 10 else 0) + (if (day != null) 5 else 0) + (if (cat != "Other" || SALARY.containsMatchIn(t)) 5 else 0) - (if (debit != null && credit != null) 12 else 0)
    return Parsed(amount, currency, out, if (SALARY.containsMatchIn(t) && !out) "Salary" else merchant, cat, method, acct, ref, day ?: today, kind, sure.coerceIn(20, 97), RECUR.containsMatchIn(t))
}

/** Takes out anything that could identify a person or an account, for the on-device model's category guess. */
fun redact(text: String): String = text
    .replace(Regex("""\S+@\S+"""), "[address]").replace(Regex("""https?://\S+"""), "[link]").replace(rx("""\b[x*•]*\d[\dx*•-]{2,}\b"""), "[number]").take(300)

/* ---------- bank statements as CSV ---------- */

fun csvRow(line: String, sep: Char): List<String> {
    val out = ArrayList<String>(); val b = StringBuilder(); var q = false; var i = 0
    while (i < line.length) { val ch = line[i]
        when { q && ch == '"' && i + 1 < line.length && line[i + 1] == '"' -> { b.append('"'); i++ }; ch == '"' -> q = !q; ch == sep && !q -> { out += b.toString().trim(); b.clear() }; else -> b.append(ch) }
        i++ }
    out += b.toString().trim(); return out
}

fun parseStatement(text: String, currency: String, today: String): List<Parsed> {
    val lines = text.replace("\r", "\n").split('\n').filter { it.isNotBlank() }.take(3000)
    var head = -1; var sep = ','; var cols = emptyList<String>()
    for ((i, l) in lines.withIndex().take(40)) { val s = listOf(',', '\t', ';', '|').maxBy { c -> l.count { it == c } }; val r = csvRow(l, s).map { it.lowercase() }
        if (r.any { "date" in it } && r.any { c -> listOf("amount", "debit", "withdrawal", "dr").any { it in c } }) { head = i; sep = s; cols = r; break } }
    if (head < 0) return emptyList()
    fun col(vararg k: String) = cols.indexOfFirst { c -> k.any { it in c } }
    val iDate = col("date"); val iText = col("narration", "description", "particular", "remark", "details", "merchant", "payee"); val iOut = col("debit", "withdrawal", "dr amount", "paid out", "money out"); val iIn = col("credit", "deposit", "cr amount", "paid in", "money in")
    val iAmt = cols.indexOfFirst { "amount" in it }; val iType = cols.indexOfFirst { it == "type" || "dr/cr" in it || "cr/dr" in it || it == "dr / cr" }; val iRef = col("ref", "chq", "cheque", "utr")
    fun num(s: String?) = s?.replace(Regex("[^0-9.\\-]"), "")?.takeIf { it.isNotEmpty() && it != "-" }
    return lines.drop(head + 1).mapNotNull { l ->
        val r = csvRow(l, sep); val day = r.getOrNull(iDate)?.let { readDay(it, today) ?: readDayLoose(it) } ?: return@mapNotNull null
        val what = clean(r.getOrNull(iText), 200); val a = num(r.getOrNull(iOut))?.let(::toMinor) ?: 0; val b = num(r.getOrNull(iIn))?.let(::toMinor) ?: 0; val one = num(r.getOrNull(iAmt)); val type = r.getOrNull(iType)?.lowercase() ?: ""
        val debit: Boolean; val v: Long
        when { iOut >= 0 && a > 0 -> { debit = true; v = a }; iIn >= 0 && b > 0 -> { debit = false; v = b }
            one != null -> { v = toMinor(one.removePrefix("-")) ?: 0; debit = if (type.isNotEmpty()) type.startsWith("d") else one.startsWith("-") }; else -> return@mapNotNull null }
        if (v <= 0) return@mapNotNull null
        val who = readMerchant(what).ifEmpty { title(what.replace(Regex("""\d{4,}"""), " ").replace(Regex("[^A-Za-z &]+"), " ").replace(rx("""\b(upi|neft|imps|pos|ach|dr|cr)\b"""), " ").trim()).take(32) }
        val kind = when { CARD_BILL.containsMatchIn(what) -> Kind.CARD_BILL; OWN.containsMatchIn(what) -> Kind.TRANSFER; debit && CASH.containsMatchIn(what) -> Kind.CASH; debit && SAVING.containsMatchIn(what) -> Kind.SAVE; debit -> Kind.SPEND; REFUND.containsMatchIn(what) -> Kind.REFUND; else -> Kind.INCOME }
        val ref = r.getOrNull(iRef)?.takeIf { x -> x.count { it.isDigit() } >= 6 } ?: REF.firstNotNullOfOrNull { it.find(what)?.groupValues?.get(1) }
        Parsed(v, currency, debit, who, if (debit) guessCategory(what) else "Other", if (rx("""\bupi\b""").containsMatchIn(what)) "UPI" else "BANK", null, ref?.trimStart('0'), day, kind, 90)
    }
}
private fun readDayLoose(s: String): String? = Regex("""^(\d{1,2})[/-](\d{1,2})[/-](\d{4}|\d{2})""").find(s.trim())?.let { m -> val y = m.groupValues[3].let { if (it.length == 2) "20$it" else it }; "$y-${m.groupValues[1].padStart(2, '0')}-${m.groupValues[2].padStart(2, '0')}".takeIf(::isDay) }
