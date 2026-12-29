package timberline

import kotlinx.serialization.json.*
import kotlin.test.*

class EngineTest {
    private var today = "2026-12-10"
    private var clock = 1_000L
    private var e = Engine()
    private val store = LinkedHashMap<String, JsonObject>() // what a host would have on disk

    private fun raw(vararg p: Pair<String, Any?>): JsonObject {
        val r = e.handle(buildJsonObject { put("now", ++clock); put("today", today); for ((k, v) in p) when (v) { null -> put(k, JsonNull); is Number -> put(k, v); is Boolean -> put(k, v); is JsonElement -> put(k, v); else -> put(k, v.toString()) } })
        for (c in r.arr("changes")) { c as JsonObject; val k = c.str("t") + "/" + c.str("id"); if (c["v"] is JsonNull) store.remove(k) else store[k] = c }
        return r
    }
    private fun ok(vararg p: Pair<String, Any?>): JsonElement { val r = raw(*p); assertTrue(r.bool("ok"), "$r"); return r["result"]!! }
    private fun no(code: String, vararg p: Pair<String, Any?>) { val before = e.rows().toString(); val r = raw(*p); assertFalse(r.bool("ok"), "$r"); assertEquals(code, r.str("error"), "$r"); assertEquals(before, e.rows().toString(), "a refused command must change nothing") }
    private fun goal(name: String = "Japan 2027", target: Long = 15000000, by: String? = "2027-04-01", saved: Long = 0) = (ok("cmd" to "createGoal", "name" to name, "target" to target, "by" to by, "saved" to saved) as JsonObject).str("id")!!
    private fun view() = ok("cmd" to "view") as JsonObject
    private fun g(id: String) = view().arr("goals").map { it as JsonObject }.first { it.str("id") == id }
    private fun sms(text: String, source: String = "SMS") = ok("cmd" to "ingest", "source" to source, "text" to text) as JsonObject
    private fun reopen() { e = Engine(JsonArray(store.values.toList())) }

    @Test fun datesAreExact() {
        for (d in listOf("1970-01-01", "2024-02-29", "2026-12-31", "2100-03-01")) assertEquals(d, dayFrom(epochDay(d))); assertEquals(1, daysBetween("2024-02-29", "2024-03-01")); assertFalse(isDay("2026-02-30")); assertEquals(29, daysInMonth("2024-02-10"))
    }
    @Test fun amountsAreWholePaise() { assertEquals(245000, toMinor("2,450.00")); assertEquals(10, toMinor("0.1")); assertEquals(30, toMinor("0.10")!! + toMinor("0.20")!!); assertEquals(101, toMinor("1.005")); assertNull(toMinor("abc")); assertNull(toMinor("-5")) }
    @Test fun sha() = assertEquals("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", sha256("abc"))

    @Test fun soloJourney() {
        ok("cmd" to "settings", "currency" to "INR", "budgetText" to "31000")
        val j = goal(saved = 1000000); assertEquals(1000000, g(j).long("saved"))
        ok("cmd" to "record", "kind" to "SAVE", "amountText" to "5,000", "goal" to j); assertEquals(1500000, g(j).long("saved")); assertEquals(100, g(j).long("permille"))
        assertEquals(500000, view().obj("month")!!.long("saved"), "opening money isn't this month's saving")
        ok("cmd" to "editGoal", "id" to j, "target" to 3000000); assertEquals(500, g(j).long("permille"))
        val b = goal("Bali", 5000000); ok("cmd" to "record", "kind" to "WITHDRAW", "amount" to 200000, "goal" to j); assertEquals(1300000, g(j).long("saved")); assertEquals(0, g(b).long("saved"))
        reopen(); assertEquals(1300000, g(j).long("saved")); assertEquals(2, view().arr("goals").size)
        no("short", "cmd" to "goalStatus", "id" to j, "status" to "COMPLETED")
        ok("cmd" to "record", "kind" to "SAVE", "amount" to 1700000, "goal" to j); ok("cmd" to "goalStatus", "id" to j, "status" to "COMPLETED"); assertEquals("COMPLETED", g(j).str("status")); no("done", "cmd" to "record", "kind" to "SAVE", "amount" to 1, "goal" to j)
    }
    @Test fun movingMoneyNeverCreatesAny() {
        val a = goal("A", 100000); val b = goal("B", 100000); ok("cmd" to "record", "kind" to "SAVE", "amount" to 60000, "goal" to a); ok("cmd" to "record", "kind" to "MOVE", "amount" to 25000, "goal" to a, "to" to b)
        assertEquals(35000, g(a).long("saved")); assertEquals(25000, g(b).long("saved")); assertEquals(60000, view().obj("month")!!.long("saved")); no("short", "cmd" to "record", "kind" to "MOVE", "amount" to 35001, "goal" to a, "to" to b); no("same", "cmd" to "record", "kind" to "MOVE", "amount" to 1, "goal" to a, "to" to a)
        ok("cmd" to "deleteGoal", "id" to a); assertEquals(35000, view().long("pool")); assertEquals(60000, view().obj("month")!!.long("saved"))
    }
    @Test fun correctionsAreAppendedAndKeepHistory() {
        val g1 = goal("A", 100000); val s = ok("cmd" to "record", "kind" to "SPEND", "amount" to 5000, "cat" to "Food", "note" to "Lunch") as JsonObject
        val f = ok("cmd" to "correct", "id" to s.str("id"), "amount" to 4500) as JsonObject; assertEquals(s.str("id"), f.str("replaces")); assertEquals(4500, view().obj("month")!!.long("spent")); no("reversed", "cmd" to "correct", "id" to s.str("id"), "amount" to 1)
        assertEquals(1, (ok("cmd" to "history") as JsonArray).size); assertEquals(2, (ok("cmd" to "history", "all" to true) as JsonArray).size)
        val v = ok("cmd" to "record", "kind" to "SAVE", "amount" to 1000, "goal" to g1) as JsonObject; ok("cmd" to "record", "kind" to "WITHDRAW", "amount" to 800, "goal" to g1)
        no("short", "cmd" to "reverse", "id" to v.str("id")); no("short", "cmd" to "correct", "id" to v.str("id"), "amount" to 700); ok("cmd" to "correct", "id" to v.str("id"), "amount" to 900); assertEquals(100, g(g1).long("saved"))
    }
    @Test fun refundsLowerSpendingAndCannotExceedIt() {
        val s = (ok("cmd" to "record", "kind" to "SPEND", "amount" to 10000, "cat" to "Shopping") as JsonObject).str("id"); val r = ok("cmd" to "record", "kind" to "REFUND", "amount" to 4000, "link" to s) as JsonObject; assertEquals("Shopping", r.str("cat")); assertEquals(6000, view().obj("month")!!.long("spent"))
        no("refund", "cmd" to "record", "kind" to "REFUND", "amount" to 6001, "link" to s); no("refund", "cmd" to "correct", "id" to s, "amount" to 3000); ok("cmd" to "reverse", "id" to s); assertEquals(0, view().obj("month")!!.long("spent"))
    }
    @Test fun sameTapTwiceRecordsOnce() { repeat(2) { ok("cmd" to "record", "kind" to "SPEND", "amount" to 700, "idem" to "tap-1") }; assertEquals(700, view().obj("month")!!.long("spent")) }
    @Test fun dailyAllowance() {
        today = "2026-12-01"; ok("cmd" to "settings", "budget" to 310000); assertEquals(10000, view().obj("month")!!.long("leftToday")); ok("cmd" to "record", "kind" to "SPEND", "amount" to 4000); assertEquals(6000, view().obj("month")!!.long("leftToday")); ok("cmd" to "record", "kind" to "SPEND", "amount" to 90000, "cat" to "Bills")
        assertEquals(6000, view().obj("month")!!.long("leftToday"), "bills sit outside the allowance"); today = "2026-12-02"; assertEquals(10200, view().obj("month")!!.long("allowance"))
    }

    /* ---------- detected transactions ---------- */
    private val zomato = "INR 2,450.00 debited from A/c XX1234 on 09-Dec-26 towards UPI ZOMATO. Ref 123456789012."
    @Test fun nothingIsRecordedWithoutApproval() {
        val g1 = goal(); val before = store.keys.filter { it.startsWith("entry/") }
        val c = sms(zomato).obj("candidate")!!; assertEquals("PENDING_USER_APPROVAL", c.str("status")); assertEquals(before, store.keys.filter { it.startsWith("entry/") }); assertEquals(0, view().obj("month")!!.long("spent")); assertEquals(0, g(g1).long("saved"))
        assertFalse(store.values.any { "123456789012" in it.toString() || "debited" in it.toString() }, "the message and its reference are not kept")
        val x = ok("cmd" to "confirm", "id" to c.str("id"), "kind" to "SPEND") as JsonObject; assertEquals("SMS_SUPPORTED", x.str("evidence")); assertEquals(245000, view().obj("month")!!.long("spent")); assertEquals(0, view().arr("candidates").size)
        ok("cmd" to "confirm", "id" to c.str("id"), "kind" to "SPEND"); assertEquals(245000, view().obj("month")!!.long("spent"), "a second tap changes nothing")
    }
    @Test fun repeatsAreCaught() {
        val c = sms(zomato).obj("candidate")!!; assertEquals("DUPLICATE", sms(zomato, "PASTE").str("status")); assertEquals("DUPLICATE", sms("Rs 2450 debited from A/c XX1234 on 09-Dec-26 to ZOMATO LTD via UPI Ref 123456789012. Bal Rs 9").str("status"))
        ok("cmd" to "ignore", "id" to c.str("id")); reopen(); assertEquals("DUPLICATE", sms(zomato, "SCREENSHOT").str("status"), "ignored messages don't come back")
    }
    @Test fun typedByHandThenDetected() {
        val s = ok("cmd" to "record", "kind" to "SPEND", "amount" to 245000, "day" to "2026-12-10") as JsonObject; val c = sms(zomato).obj("candidate")!!; assertEquals(s.str("id"), c.str("similar")); no("similar", "cmd" to "confirm", "id" to c.str("id"), "kind" to "SPEND"); ok("cmd" to "confirm", "id" to c.str("id"), "kind" to "SPEND", "anyway" to true)
    }
    @Test fun editingTheAmountDropsTheEvidence() {
        val a = sms(zomato).obj("candidate")!!; val x = ok("cmd" to "confirm", "id" to a.str("id"), "kind" to "SPEND", "amount" to 200000) as JsonObject; assertEquals("SELF_REPORTED", x.str("evidence"))
        val b = sms("Rs 100.00 debited from A/c XX1234 on 09-Dec-26 to CAFE via UPI Ref 999456789012").obj("candidate")!!; val y = ok("cmd" to "confirm", "id" to b.str("id"), "kind" to "SPEND", "cat" to "Fun") as JsonObject; assertEquals("SMS_SUPPORTED", y.str("evidence"), "a new category isn't a new fact")
        val z = ok("cmd" to "correct", "id" to y.str("id"), "note" to "Tea") as JsonObject; assertEquals("SMS_SUPPORTED", z.str("evidence")); assertEquals("SELF_REPORTED", (ok("cmd" to "correct", "id" to z.str("id"), "day" to "2026-12-08") as JsonObject).str("evidence"))
    }
    @Test fun ownTransferIsNotCountedTwice() {
        val a = sms("Rs 5,000.00 debited from A/c XX1234 on 09-Dec-26 via IMPS Ref 111122223333").obj("candidate")!!; val b = sms("Rs 5,000.00 credited to A/c XX9876 on 09-Dec-26 via IMPS Ref 111122223334").obj("candidate")!!
        assertEquals("TRANSFER", b.str("guess")); assertEquals(a.str("id"), b.str("pair")); ok("cmd" to "confirm", "id" to b.str("id"), "kind" to "TRANSFER"); assertEquals(0, view().arr("candidates").size); assertEquals(0, view().obj("month")!!.long("spent")); assertEquals(0, view().obj("month")!!.long("saved"))
    }
    @Test fun billsCashAndCredits() {
        val bill = sms("Rs 12,500.00 debited from A/c XX1234 on 09-Dec-26 towards Credit Card payment. Ref 534500003333").obj("candidate")!!; assertEquals("CARD_BILL", bill.str("guess")); ok("cmd" to "confirm", "id" to bill.str("id"), "kind" to "CARD_BILL")
        val cash = sms("Rs.20,000 withdrawn from A/c XX1234 at ATM MG ROAD on 09-Dec-26").obj("candidate")!!; ok("cmd" to "confirm", "id" to cash.str("id"), "kind" to cash.str("guess")); assertEquals(0, view().obj("month")!!.long("spent"))
        val pay = sms("Rs.85,000.00 credited to A/c XX1234 on 01-Dec-26 by NEFT SALARY ACME").obj("candidate")!!; assertEquals("INCOME", pay.str("guess")); ok("cmd" to "confirm", "id" to pay.str("id"), "kind" to "INCOME"); assertEquals(0, view().obj("month")!!.long("saved"), "a credit isn't a saving")
    }
    @Test fun refundFindsItsPurchase() {
        val c = sms("Spent Rs.1499 On HDFC Bank Card 4321 At AMAZON On 2026-12-05").obj("candidate")!!; val s = ok("cmd" to "confirm", "id" to c.str("id"), "kind" to "SPEND") as JsonObject
        val r = sms("Refund of Rs.1,499.00 from AMAZON has been credited to your Card XX4321 on 09-Dec-26.").obj("candidate")!!; assertEquals(s.str("id"), r.str("link")); ok("cmd" to "confirm", "id" to r.str("id"), "kind" to "REFUND"); assertEquals(0, view().obj("month")!!.long("spent"))
    }
    @Test fun statementTwice() {
        val csv = "Date,Narration,Amount\n2026-12-01,Tea stall,-20\n2026-12-01,Tea stall,-20\n2026-12-02,Cafe,-150"; val a = ok("cmd" to "ingestStatement", "text" to csv) as JsonObject; assertEquals(3, a.long("added"), "two equal purchases on one day are both real"); val b = ok("cmd" to "ingestStatement", "text" to csv) as JsonObject; assertEquals(0, b.long("added")); assertEquals(3, b.long("duplicates"))
    }
    @Test fun nobodyCanClaimBankVerified() {
        val s = ok("cmd" to "record", "kind" to "SPEND", "amount" to 100, "evidence" to "PROVIDER_VERIFIED", "source" to "SMS") as JsonObject; assertEquals("SELF_REPORTED", s.str("evidence"))
        val row = store["entry/" + s.str("id")]!!; val forged = JsonObject(row + ("v" to JsonObject((row["v"] as JsonObject) + ("evidence" to JsonPrimitive("PROVIDER_VERIFIED"))))); assertEquals("SELF_REPORTED", ((Engine(JsonArray(listOf(forged))).rows()[0] as JsonObject)["v"] as JsonObject).str("evidence"))
    }

    /* ---------- the rest ---------- */
    @Test fun passingSomethingUpIsNotSaving() {
        val g1 = goal(); val w = ok("cmd" to "addWant", "name" to "Headphones", "amount" to 500000, "days" to 3) as JsonObject; ok("cmd" to "decideWant", "id" to w.str("id"), "state" to "passed"); assertEquals(0, g(g1).long("saved")); assertEquals(0, view().obj("month")!!.long("saved"))
        val b = ok("cmd" to "addWant", "name" to "Shoes", "amount" to 300000) as JsonObject; ok("cmd" to "decideWant", "id" to b.str("id"), "state" to "bought"); assertEquals(300000, view().obj("month")!!.long("spent")); ok("cmd" to "regret", "id" to b.str("id"), "value" to "regret")
    }
    @Test fun planningFigures() {
        val g1 = goal(target = 1120000, by = "2027-04-01"); assertEquals(112, g(g1).long("days")); assertEquals(10000, g(g1).long("perDay")); assertEquals(70000, g(g1).long("perWeek"))
        val r = ok("cmd" to "purchase", "amount" to 500000) as JsonObject; assertEquals(50, r.long("days")); assertFalse(r.bool("fromPace")); val q = ok("cmd" to "required", "target" to 100001, "by" to "2026-12-20") as JsonObject; assertEquals(10001, q.long("perDay"), "rounded up so the plan reaches the target")
        ok("cmd" to "record", "kind" to "SAVE", "amount" to 70000, "goal" to g1); assertTrue(g(g1).bool("onPace")); ok("cmd" to "record", "kind" to "SPEND", "amount" to 90000, "cat" to "Food"); val w = ok("cmd" to "whatIf", "cat" to "Food", "percent" to 50) as JsonObject; assertTrue(w.bool("hypothetical")); assertTrue(w.long("sooner")!! > 0)
    }
    @Test fun backupRoundTrip() {
        val g1 = goal(saved = 500); sms(zomato); val rows = ok("cmd" to "export"); assertFalse(rows.toString().contains("candidate")); e = Engine(); store.clear(); ok("cmd" to "restore", "rows" to rows); assertEquals(500, g(g1).long("saved")); reopen(); assertEquals(500, g(g1).long("saved")); no("backup", "cmd" to "restore", "rows" to JSON.parseToJsonElement("[{\"x\":1}]"))
    }
    @Test fun version6SaveComesAcross() {
        val old = JSON.parseToJsonElement("""{"v":7,"createdAt":1765000000000,"startDay":"2026-11-20","currency":"INR","budget":15000.5,"goalId":"g1","goals":[{"id":"g1","name":"Laptop","target":50000,"by":"2027-03-01","base":1000.1,"createdAt":1765000000000,"lit":[1,null,null,null],"doneAt":null}],
          "entries":[{"id":"a","type":"save","amount":200.2,"cat":"Savings","day":"2026-12-01","at":1,"goalId":"g1","note":""},{"id":"b","type":"spend","amount":45.5,"cat":"Food","day":"2026-12-02","at":2,"note":"Tea"}],"wants":[{"id":"w","name":"Shoes","amount":499,"at":1,"until":"2026-12-12","state":"waiting"}]}""")
        val r = ok("cmd" to "migrate", "state" to old) as JsonObject; assertEquals(4, r.long("kept")); assertEquals(0, r.long("skipped")); assertEquals(120030, g("g1").long("saved")); assertEquals(1500050, view().long("budget")); assertEquals(1, view().arr("wants").size); no("full", "cmd" to "migrate", "state" to old)
    }
    @Test fun hostileInput() { no("backup", "cmd" to "restore", "rows" to 5); no("amount", "cmd" to "record", "kind" to "SPEND", "amount" to -5); no("amount", "cmd" to "record", "kind" to "SPEND", "amount" to 1.5); no("amount", "cmd" to "record", "kind" to "SPEND", "amount" to Long.MAX_VALUE); no("day", "cmd" to "record", "kind" to "SPEND", "amount" to 5, "day" to "2026-12-11"); no("unknown", "cmd" to "drop table"); no("kind", "cmd" to "record", "kind" to "REVERSAL", "amount" to 1) }
}
