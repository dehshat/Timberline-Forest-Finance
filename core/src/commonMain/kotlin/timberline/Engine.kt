package timberline

import kotlinx.serialization.json.*
import kotlin.math.abs

class Refused(val code: String, message: String) : Exception(message)
private fun refuse(code: String, message: String): Nothing = throw Refused(code, message)

/**
 * The money engine. It holds the records in memory, checks every command, and reports the exact rows
 * that changed so the host can store them in one transaction. Nothing here reads a clock, a file or the network.
 *
 * Rows live in five tables: entry (append-only), goal, candidate, want and meta.
 */
class Engine(rows: JsonArray = JsonArray(emptyList())) {
    private val entries = LinkedHashMap<String, Entry>()
    private val goals = LinkedHashMap<String, Goal>()
    private val candidates = LinkedHashMap<String, Candidate>()
    private val wants = LinkedHashMap<String, Want>()
    private val meta = LinkedHashMap<String, JsonElement>()
    private val changes = LinkedHashMap<String, JsonObject>()
    private val undo = ArrayList<() -> Unit>()
    private var now = 0L
    private var today = "2026-01-01"

    init {
        for (r in rows) {
            val o = r as? JsonObject ?: continue; val v = o["v"] ?: continue; val id = o.str("id") ?: continue
            when (o.str("t")) {
                "entry" -> (v as? JsonObject)?.let(Entry::from)?.let { entries[it.id] = it }
                "goal" -> (v as? JsonObject)?.let(Goal::from)?.let { goals[it.id] = it }
                "candidate" -> (v as? JsonObject)?.let(Candidate::from)?.let { candidates[it.id] = it }
                "want" -> (v as? JsonObject)?.let(Want::from)?.let { wants[it.id] = it }
                "meta" -> meta[id] = v
            }
        }
    }

    /** Runs one command. Either everything in it happens or nothing does. */
    fun handle(cmd: JsonObject): JsonObject {
        changes.clear(); undo.clear()
        now = cmd.long("now") ?: now
        today = cmd.str("today")?.takeIf(::isDay) ?: today
        return try {
            val result = run(cmd)
            buildJsonObject { put("ok", true); put("result", result); put("changes", JsonArray(changes.values.toList())) }
        } catch (e: Refused) {
            rollback(); fail(e.code, e.message ?: "")
        } catch (e: Exception) {
            rollback(); fail("invalid", "That could not be read.")
        }
    }

    /** Puts memory back the way it was before the last command. The host calls it when storing the rows failed. */
    fun rollback() { for (f in undo.asReversed()) f(); undo.clear(); changes.clear() }

    private fun fail(code: String, message: String) = buildJsonObject { put("ok", false); put("error", code); put("message", message); put("changes", JsonArray(emptyList())) }

    private fun run(c: JsonObject): JsonElement = when (val name = c.str("cmd")) {
        "record" -> record(c).json()
        "correct" -> correct(c).json()
        "reverse" -> reverse(live(c.str("id")), c.str("idem")).json()
        "createGoal" -> createGoal(c).json()
        "editGoal" -> editGoal(c).json()
        "goalStatus" -> goalStatus(c).json()
        "deleteGoal" -> deleteGoal(c)
        "setWorld" -> { val g = goal(c.str("id")); putGoal(g.copy(world = c["world"] ?: JsonNull)).json() }
        "settings" -> settings(c)
        "ingest" -> ingest(c)
        "ingestStatement" -> ingestStatement(c)
        "confirm" -> confirm(c)
        "ignore" -> { val x = candidate(c.str("id")); drop(x); JsonPrimitive(true) }
        "clearCandidates" -> { val n = candidates.size; candidates.values.toList().forEach { drop(it) }; if (c.bool("forget")) putMeta("seen", null); JsonPrimitive(n) }
        "addWant" -> addWant(c).json()
        "decideWant" -> decideWant(c)
        "regret" -> { val w = wants[c.str("id")] ?: refuse("missing", "That item is gone."); putWant(w.copy(regret = c.str("value")?.takeIf { it in Want.REGRETS } ?: refuse("invalid", "Pick one of the answers."))).json() }
        "view" -> view()
        "history" -> history(c)
        "categories" -> breakdown(c.str("from") ?: addDays(today, -29), c.str("to") ?: today)
        "purchase" -> purchase(c)
        "required" -> required(c)
        "whatIf" -> whatIf(c)
        "parse" -> parseTransaction(c.str("text") ?: "", today).json()
        "export" -> export()
        "restore" -> restore(c)
        "migrate" -> migrate(c)
        "eraseAll" -> eraseAll()
        else -> refuse("unknown", "Unknown command $name")
    }

    /* ---------- storage with undo ---------- */
    private fun mark(t: String, id: String, v: JsonElement?) { changes["$t/$id"] = buildJsonObject { put("t", t); put("id", id); put("v", v ?: JsonNull) } }
    private fun <V> set(map: LinkedHashMap<String, V>, id: String, v: V?) {
        val had = map.containsKey(id); val old = map[id]
        undo += { if (had) { @Suppress("UNCHECKED_CAST") (old as V).let { map[id] = it } } else map.remove(id) }
        if (v == null) map.remove(id) else map[id] = v
    }
    private fun putEntry(e: Entry): Entry { check(e.id !in entries); set(entries, e.id, e); mark("entry", e.id, e.json()); return e }
    private fun putGoal(g: Goal): Goal { set(goals, g.id, g); mark("goal", g.id, g.json()); return g }
    private fun putCandidate(x: Candidate): Candidate { set(candidates, x.id, x); mark("candidate", x.id, x.json()); return x }
    private fun drop(x: Candidate) { set(candidates, x.id, null); mark("candidate", x.id, null) }
    private fun putWant(w: Want): Want { set(wants, w.id, w); mark("want", w.id, w.json()); return w }
    private fun putMeta(k: String, v: JsonElement?) { set(meta, k, v); mark("meta", k, v) }

    /* ---------- reading the ledger ---------- */
    private val cancelled get() = entries.values.mapNotNullTo(HashSet()) { if (it.kind == Kind.REVERSAL) it.link else null }
    private fun counted(): List<Entry> { val c = cancelled; return entries.values.filter { it.kind != Kind.REVERSAL && it.id !in c } }
    private fun live(id: String?): Entry {
        val e = entries[id] ?: refuse("missing", "That entry is gone.")
        if (e.kind == Kind.REVERSAL || e.id in cancelled) refuse("reversed", "That entry was already reversed.")
        return e
    }
    private fun goal(id: String?) = goals[id] ?: refuse("missing", "That goal is gone.")
    private fun candidate(id: String?) = candidates[id] ?: refuse("missing", "That item was already dealt with.")
    fun balance(pot: String, list: List<Entry> = counted()): Long {
        var t = 0L
        for (e in list) when (e.kind) {
            Kind.SAVE -> if (e.goal == pot) t += e.amount
            Kind.WITHDRAW -> if (e.goal == pot) t -= e.amount
            Kind.MOVE -> { if (e.goal == pot) t -= e.amount; if (e.to == pot) t += e.amount }
            else -> {}
        }
        return t
    }
    private fun pot(id: String?): String = when { id == null || id == POOL -> POOL; id in goals -> id; else -> refuse("missing", "That goal is gone.") }
    private fun potName(id: String) = goals[id]?.name ?: "Other savings"
    private fun nextId(p: String): String {
        var n = (meta["next"] as? JsonPrimitive)?.longOrNull ?: 1L
        val salt = (meta["salt"] as? JsonPrimitive)?.content ?: sha256("$now/$today").take(6).also { putMeta("salt", JsonPrimitive(it)) }
        putMeta("next", JsonPrimitive(++n)); return "$p$n$salt"
    }
    private fun seq() = (entries.values.maxOfOrNull { it.seq } ?: 0) + 1

    /* ---------- writing the ledger ---------- */
    private fun amount(c: JsonObject): Long {
        val a = c.long("amount") ?: c.str("amountText")?.let(::toMinor) ?: refuse("amount", "Enter an amount above zero.")
        if (a !in 1..MAX_MINOR) refuse("amount", "Enter an amount above zero.")
        return a
    }
    private fun day(c: JsonObject): String {
        val d = c.str("day") ?: today
        if (!isDay(d)) refuse("day", "Pick a real date.")
        if (d > today) refuse("day", "That day hasn't happened yet.")
        return d
    }

    private fun record(c: JsonObject, source: Source = Source.MANUAL, ref: String? = null, acct: String? = null): Entry {
        val idem = c.str("idem")
        if (idem != null) entries.values.find { it.idem == idem }?.let { return it } // the same tap sent twice
        val kind = Kind.entries.find { it.name == c.str("kind") }?.takeIf { it != Kind.REVERSAL } ?: refuse("kind", "Pick what kind of entry this is.")
        if (ref != null && counted().any { it.ref == ref && it.kind == kind }) refuse("duplicate", "This transaction is already in your records.")
        val a = amount(c)
        var from: String? = null; var to: String? = null; var link: String? = null
        when (kind) {
            Kind.SAVE -> { from = pot(c.str("goal")); goals[from]?.let { if (it.status == GoalStatus.COMPLETED) refuse("done", "${it.name} is already complete.") } }
            Kind.WITHDRAW -> { from = pot(c.str("goal")); if (a > balance(from)) refuse("short", "There isn't that much in ${potName(from)}.") }
            Kind.MOVE -> {
                from = pot(c.str("goal")); to = pot(c.str("to"))
                if (from == to) refuse("same", "Pick two different places.")
                if (a > balance(from)) refuse("short", "There isn't that much in ${potName(from)}.")
            }
            Kind.REFUND -> c.str("link")?.let { id ->
                val e = live(id); if (e.kind != Kind.SPEND) refuse("link", "A refund belongs to a purchase.")
                val back = counted().filter { it.kind == Kind.REFUND && it.link == id }.sumOf { it.amount }
                if (back + a > e.amount) refuse("refund", "That's more than the purchase cost.")
                link = id
            }
            else -> {}
        }
        val cat = if (kind == Kind.REFUND && link != null) entries.getValue(link!!).cat else category(c.str("cat"))
        val e = Entry(
            nextId("e"), seq(), kind, a, day(c), now, cat, clean(c.str("note"), 60), from, to, source, source.evidence, ref, acct, link,
            opening = kind == Kind.SAVE && c.bool("opening"), idem = idem,
        )
        return putEntry(e)
    }

    private fun reverse(e: Entry, idem: String? = null): Entry {
        if (idem != null) entries.values.find { it.idem == idem }?.let { return it }
        val r = putEntry(Entry(nextId("e"), seq(), Kind.REVERSAL, e.amount, today, now, e.cat, "", e.goal, e.to, link = e.id, idem = idem))
        // Undoing a saving must not leave a pot below zero.
        for (p in listOfNotNull(e.goal, e.to)) if (balance(p) < 0) refuse("short", "Some of that money has already left ${potName(p)}. Undo that first.")
        if (e.kind == Kind.SPEND) counted().filter { it.kind == Kind.REFUND && it.link == e.id }.forEach { reverse(it) }
        return r
    }

    /** Changing the amount, day, direction or pot means the old evidence no longer matches, so the entry becomes self-reported. */
    private fun correct(c: JsonObject): Entry {
        val old = live(c.str("id"))
        c.str("idem")?.let { k -> entries.values.find { it.idem == k }?.let { return it } }
        val kind = c.str("kind") ?: old.kind.name
        val merged = buildJsonObject {
            put("kind", kind); put("amount", if ("amount" in c || "amountText" in c) amount(c) else old.amount); put("day", c.str("day") ?: old.day)
            put("cat", c.str("cat") ?: old.cat); put("note", c.str("note") ?: old.note)
            (c.str("goal") ?: old.goal)?.let { put("goal", it) }; (c.str("to") ?: old.to)?.let { put("to", it) }
            old.link?.let { put("link", it) }; if (old.opening) put("opening", true); c.str("idem")?.let { put("idem", it) }
        }
        reverseForEdit(old)
        val same = merged.long("amount") == old.amount && merged.str("day") == old.day && kind == old.kind.name
        val fresh = record(merged)
        val fixed = fresh.copy(replaces = old.id, source = if (same) old.source else Source.MANUAL, evidence = if (same) old.evidence else Evidence.SELF_REPORTED, ref = old.ref, acct = old.acct)
        set(entries, fresh.id, fixed); mark("entry", fixed.id, fixed.json())
        for (p in setOfNotNull(old.goal, old.to, fixed.goal, fixed.to)) if (balance(p) < 0) refuse("short", "Some of that money has already left ${potName(p)}. Undo that first.")
        // Refunds follow the corrected purchase.
        if (old.kind == Kind.SPEND) counted().filter { it.kind == Kind.REFUND && it.link == old.id }.forEach { r ->
            reverseForEdit(r)
            if (fixed.kind == Kind.SPEND) { val n = r.copy(id = nextId("e"), seq = seq(), at = now, link = fixed.id, replaces = r.id, idem = null); putEntry(n) }
        }
        if (fixed.kind == Kind.SPEND && counted().filter { it.kind == Kind.REFUND && it.link == fixed.id }.sumOf { it.amount } > fixed.amount) refuse("refund", "The refunds would be more than the purchase.")
        return fixed
    }
    private fun reverseForEdit(e: Entry) { putEntry(Entry(nextId("e"), seq(), Kind.REVERSAL, e.amount, today, now, e.cat, "", e.goal, e.to, link = e.id)) }

    /* ---------- goals ---------- */
    private fun createGoal(c: JsonObject): Goal {
        c.str("id")?.let { id -> goals[id]?.let { return it } }
        val name = clean(c.str("name"), 40).ifEmpty { refuse("name", "Give the goal a name.") }
        val target = c.long("target") ?: c.str("targetText")?.let(::toMinor) ?: 0
        if (target !in 1..MAX_MINOR) refuse("target", "Enter a target above zero.")
        val by = c.str("by"); if (by != null && (!isDay(by) || by <= today)) refuse("by", "Pick a date after today.")
        val saved = c.long("saved") ?: c.str("savedText")?.takeIf { it.isNotBlank() }?.let { toMinor(it) ?: refuse("saved", "Enter what you have saved as a number.") } ?: 0
        if (saved < 0) refuse("saved", "Enter what you have saved as a number.")
        if (saved >= target) refuse("saved", "You already have that much. Set a higher target.")
        val g = putGoal(Goal(c.str("id")?.takeIf { Regex("[a-z0-9-]{4,40}").matches(it) } ?: nextId("g"), name, target, by, now, today, world = c["world"] ?: JsonNull))
        if (saved > 0) record(buildJsonObject { put("kind", "SAVE"); put("amount", saved); put("goal", g.id); put("note", "Saved before Timberline"); put("opening", true) })
        return g
    }
    private fun editGoal(c: JsonObject): Goal {
        val g = goal(c.str("id"))
        val target = if ("target" in c || "targetText" in c) c.long("target") ?: c.str("targetText")?.let(::toMinor) ?: 0 else g.target
        if (target !in 1..MAX_MINOR) refuse("target", "Enter a target above zero.")
        val by = if ("by" in c) c.str("by") else g.by
        if (by != null && (!isDay(by) || (by != g.by && by <= today))) refuse("by", "Pick a date after today.")
        return putGoal(g.copy(name = if ("name" in c) clean(c.str("name"), 40).ifEmpty { refuse("name", "Give the goal a name.") } else g.name, target = target, by = by))
    }
    private fun goalStatus(c: JsonObject): Goal {
        val g = goal(c.str("id")); val s = GoalStatus.entries.find { it.name == c.str("status") } ?: refuse("status", "Unknown status")
        if (s == GoalStatus.COMPLETED && balance(g.id) < g.target && !c.bool("early")) refuse("short", "${g.name} isn't fully saved yet.")
        return putGoal(g.copy(status = s, doneAt = if (s == GoalStatus.COMPLETED) now else null, doneDay = if (s == GoalStatus.COMPLETED) today else null))
    }
    /** The money recorded for a deleted goal goes to other savings, so no total changes. */
    private fun deleteGoal(c: JsonObject): JsonElement {
        val g = goal(c.str("id")); val left = balance(g.id)
        if (left > 0) putEntry(Entry(nextId("e"), seq(), Kind.MOVE, left, today, now, note = "From ${g.name}", goal = g.id, to = POOL))
        set(goals, g.id, null); mark("goal", g.id, null)
        return JsonPrimitive(left)
    }

    /* ---------- settings ---------- */
    private fun currency() = (meta["currency"] as? JsonPrimitive)?.content ?: "INR"
    private fun budget() = (meta["budget"] as? JsonPrimitive)?.longOrNull ?: 0L
    private fun startDay() = (meta["startDay"] as? JsonPrimitive)?.content ?: entries.values.filter { !it.opening }.minOfOrNull { it.day } ?: today
    private fun settings(c: JsonObject): JsonElement {
        if ("currency" in c) {
            val v = c.str("currency"); if (v !in CURRENCIES) refuse("currency", "Pick one of the currencies.")
            // Changing currency relabels amounts, it can't convert them. Only allowed while there is nothing to relabel, or when confirmed.
            if (v != currency() && entries.isNotEmpty() && !c.bool("relabel")) refuse("currency", "Your amounts would keep their numbers and change their sign. Confirm to go ahead.")
            putMeta("currency", JsonPrimitive(v))
        }
        if ("budget" in c || "budgetText" in c) { val b = c.long("budget") ?: c.str("budgetText")?.let(::toMinor) ?: -1; if (b !in 0..MAX_MINOR) refuse("budget", "Enter the budget as a number."); putMeta("budget", JsonPrimitive(b)) }
        if ("hourly" in c) { val b = c.long("hourly") ?: -1; if (b !in 0..MAX_MINOR) refuse("hourly", "Enter pay as a number."); putMeta("hourly", JsonPrimitive(b)) }
        if ("focus" in c) putMeta("focus", JsonPrimitive(goal(c.str("focus")).id))
        if ("startDay" !in meta) putMeta("startDay", JsonPrimitive(today))
        return JsonPrimitive(true)
    }

    /* ---------- figures ---------- */
    private fun flexible(e: Entry) = e.cat != FIXED && (e.kind == Kind.SPEND || e.kind == Kind.REFUND)
    private fun out(e: Entry) = when (e.kind) { Kind.SPEND -> e.amount; Kind.REFUND -> -e.amount; else -> 0L }
    private fun month(list: List<Entry>): JsonObject {
        val m = monthOf(today); val start = startDay(); val n = daysInMonth(today)
        val first = if (monthOf(start) == m) dayOfMonth(start) else 1
        val budget = mulDiv(budget(), (n - first + 1).toLong(), n.toLong()) // the first month only gets the days that were left
        val here = list.filter { monthOf(it.day) == m }
        val flex = here.filter { flexible(it) && it.day >= start }
        val spent = flex.sumOf(::out); val spentToday = flex.filter { it.day == today }.sumOf(::out)
        val daysLeft = n - dayOfMonth(today) + 1
        val allowance = ((budget - (spent - spentToday)).coerceAtLeast(0)) / daysLeft
        val all = here.sumOf(::out); val income = here.filter { it.kind == Kind.INCOME }.sumOf { it.amount }
        val saved = here.filter { !it.opening }.sumOf { when (it.kind) { Kind.SAVE -> it.amount; Kind.WITHDRAW -> -it.amount; else -> 0L } }
        val base = if (income > 0) income else all.coerceAtLeast(0) + saved.coerceAtLeast(0)
        return buildJsonObject {
            put("budget", budget); put("spent", spent); put("left", budget - spent); put("bills", here.filter { it.cat == FIXED }.sumOf(::out)); put("total", all)
            put("saved", saved); put("income", income); put("allowance", allowance); put("spentToday", spentToday); put("leftToday", allowance - spentToday)
            put("daysLeft", daysLeft); put("planned", mulDiv(budget, (dayOfMonth(today) - first + 1).toLong(), (n - first + 1).toLong()))
            put("savingsRate", if (base > 0 && saved > 0) mulDiv(saved, 1000, base) else 0); put("rateFromIncome", income > 0)
        }
    }
    private fun plan(g: Goal, list: List<Entry>): JsonObject {
        val saved = balance(g.id, list); val left = (g.target - saved).coerceAtLeast(0)
        val span = (daysBetween(g.day, today) + 1).coerceIn(7, 28); val from = addDays(today, 1 - span)
        val recent = list.filter { !it.opening && it.day >= from }.sumOf { e ->
            when { e.kind == Kind.SAVE && e.goal == g.id -> e.amount; e.kind == Kind.WITHDRAW && e.goal == g.id -> -e.amount; e.kind == Kind.MOVE && e.to == g.id -> e.amount; e.kind == Kind.MOVE && e.goal == g.id -> -e.amount; else -> 0L }
        }
        val days = g.by?.let { daysBetween(today, it) }
        val etaDays = if (left == 0L) 0L else if (recent > 0) divUp(left * span, recent).takeIf { it < 3650 } else null
        return buildJsonObject {
            put("saved", saved); put("left", left); put("permille", if (saved <= 0) 0 else mulDiv(saved, 1000, g.target).coerceAtMost(1000))
            put("pace", if (recent > 0) recent * 7 / span else 0) // a week
            days?.let { put("days", it) }
            if (days != null && left > 0) { val d = days.coerceAtLeast(1); put("perDay", divUp(left, d)); put("perWeek", divUp(left * 7, d).coerceAtMost(left)); put("perMonth", divUp(left * 30, d).coerceAtMost(left)) }
            etaDays?.let { put("eta", addDays(today, it)); if (g.by != null) put("onPace", addDays(today, it) <= g.by) }
        }
    }
    private fun goalView(g: Goal, list: List<Entry>) = JsonObject(g.json() + plan(g, list))
    fun view(): JsonObject {
        val list = counted()
        return buildJsonObject {
            put("today", today); put("currency", currency()); put("budget", budget()); put("startDay", startDay()); active(null)?.let { put("focus", it.id) }; put("hourly", (meta["hourly"] as? JsonPrimitive)?.longOrNull ?: 0)
            putJsonArray("goals") { goals.values.forEach { add(goalView(it, list)) } }
            put("pool", balance(POOL, list)); put("month", month(list)); put("entries", list.size)
            putJsonArray("candidates") { candidates.values.sortedByDescending { it.at }.forEach { add(it.json()) } }
            putJsonArray("wants") { wants.values.forEach { add(it.json()) } }
            putJsonArray("history") { days(list).forEach { add(it) } }
        }
    }
    /** Total saved at the end of each of the last twelve weeks. */
    private fun days(list: List<Entry>): List<JsonObject> = (11 downTo 0).map { w ->
        val end = addDays(today, -7L * w)
        buildJsonObject { put("day", end); put("saved", list.filter { it.day <= end }.sumOf { when (it.kind) { Kind.SAVE -> it.amount; Kind.WITHDRAW -> -it.amount; else -> 0L } }) }
    }
    private fun history(c: JsonObject): JsonElement {
        val gone = cancelled; val limit = (c.long("limit") ?: 100).coerceIn(1, 1000).toInt(); val before = c.long("before") ?: Long.MAX_VALUE; val g = c.str("goal")
        val all = entries.values.filter { it.kind != Kind.REVERSAL && (c.bool("all") || it.id !in gone) && it.seq < before && (g == null || it.goal == g || it.to == g) }.sortedWith(compareByDescending<Entry> { it.day }.thenByDescending { it.seq })
        return JsonArray(all.take(limit).map { e -> if (e.id in gone) JsonObject(e.json() + ("reversed" to JsonPrimitive(true))) else e.json() })
    }
    private fun breakdown(from: String, to: String): JsonElement {
        val t = LinkedHashMap<String, Long>(); for (e in counted()) if (e.day in from..to) { val v = out(e); if (v != 0L) t[e.cat] = (t[e.cat] ?: 0) + v }
        return buildJsonObject { put("from", from); put("to", to); put("total", t.values.sum()); putJsonArray("categories") { t.entries.sortedByDescending { it.value }.forEach { addJsonObject { put("cat", it.key); put("amount", it.value) } } } }
    }
    private fun active(id: String?): Goal? = id?.let { goals[it] } ?: goals.values.filter { it.status == GoalStatus.ACTIVE }.let { a -> a.find { it.id == (meta["focus"] as? JsonPrimitive)?.content } ?: a.firstOrNull() }

    /** What a price means next to the goal. Days are of the pace actually kept, or of the pace needed when there is none yet. */
    private fun purchase(c: JsonObject): JsonElement {
        val a = amount(c); val list = counted(); val g = active(c.str("goal")); val m = month(list)
        return buildJsonObject {
            put("amount", a); put("leftToday", m.long("leftToday")!!); put("monthLeft", m.long("left")!!); put("fitsMonth", budget() > 0 && a <= m.long("left")!!); put("hasBudget", budget() > 0)
            val hourly = (meta["hourly"] as? JsonPrimitive)?.longOrNull ?: 0; if (hourly > 0) put("workMinutes", divUp(a * 60, hourly))
            if (g != null) {
                val p = plan(g, list); val week = p.long("pace")!!.takeIf { it > 0 } ?: p.long("perWeek") ?: 0
                put("goal", g.name); put("goalId", g.id); put("goalPermille", mulDiv(a, 1000, g.target))
                if (week > 0) { put("days", divUp(a * 7, week)); put("fromPace", p.long("pace")!! > 0) }
            }
        }
    }
    private fun required(c: JsonObject): JsonElement {
        val g = c.str("goal")?.let { goals[it] }; val target = c.long("target") ?: g?.target ?: refuse("target", "Which amount?"); val by = c.str("by") ?: g?.by ?: refuse("by", "There is no target date to work from.")
        if (!isDay(by) || by <= today) refuse("by", "Pick a date after today.")
        val saved = c.long("saved") ?: g?.let { balance(it.id) } ?: 0; val left = (target - saved).coerceAtLeast(0); val d = daysBetween(today, by)
        return buildJsonObject { put("target", target); put("saved", saved); put("left", left); put("by", by); put("days", d); put("perDay", divUp(left, d)); put("perWeek", divUp(left * 7, d).coerceAtMost(left)); put("perMonth", divUp(left * 30, d).coerceAtMost(left)) }
    }
    /** Spending less in one category and saving the difference. Hypothetical: it changes nothing. */
    private fun whatIf(c: JsonObject): JsonElement {
        val cat = category(c.str("cat")); val pct = (c.long("percent") ?: 10).coerceIn(1, 100); val list = counted()
        val span = (daysBetween(startDay(), today) + 1).coerceIn(1, 30); val from = addDays(today, 1 - span)
        val spent = list.filter { it.cat == cat && it.day in from..today }.sumOf(::out).coerceAtLeast(0); val month = mulDiv(spent * 30, pct, span * 100)
        val g = active(c.str("goal"))
        return buildJsonObject {
            put("cat", cat); put("percent", pct); put("spent", spent); put("spanDays", span); put("monthly", month); put("hypothetical", true)
            if (g != null) { val p = plan(g, list); val week = p.long("pace")!!; val left = p.long("left")!!; put("goal", g.name)
                val extra = month * 7 / 30
                if (left > 0 && week + extra > 0) { val then = divUp(left * 7, week + extra); put("daysThen", then); if (week > 0) put("sooner", divUp(left * 7, week) - then) } }
        }
    }

    /* ---------- detected transactions: suggestions only ---------- */
    private fun seen(): Set<String> = (meta["seen"] as? JsonArray)?.mapTo(LinkedHashSet()) { (it as JsonPrimitive).content } ?: emptySet()
    private fun remember(prints: List<String>) { val all = (seen() + prints).toList(); putMeta("seen", JsonArray(all.takeLast(4000).map(::JsonPrimitive))) }

    private fun ingest(c: JsonObject): JsonElement {
        val source = Source.entries.find { it.name == c.str("source") }?.takeIf { it != Source.MANUAL } ?: refuse("source", "Unknown source")
        val text = c.str("text") ?: ""
        val print = "t:" + sha256(text.lowercase().filter { !it.isWhitespace() }).take(24)
        val p = parseTransaction(text, today)
        if (p.reason != null) return buildJsonObject { put("status", "IGNORED"); put("reason", p.reason) }
        if (print in seen()) return buildJsonObject { put("status", "DUPLICATE"); put("reason", "This message was already read.") }
        return suggest(p, source, listOf(print), c.long("receivedAt") ?: now)
    }
    private fun suggest(p: Parsed, source: Source, prints: List<String>, at: Long): JsonObject {
        val ref = p.ref?.let { sha256("ref:" + it.uppercase()).take(24) }; val list = counted()
        val mine = if (ref != null) "r:$ref:${if (p.debit) "d" else "c"}" else null
        if (mine != null && mine in seen()) { remember(prints); return buildJsonObject { put("status", "DUPLICATE"); put("reason", "This transaction was already read from another message.") } }
        if (p.currency != currency()) return buildJsonObject { put("status", "IGNORED"); put("reason", "CURRENCY"); put("currency", p.currency) }
        // Same direction, amount and nearly the same day: probably typed in by hand already.
        val outward = listOf(Kind.SPEND, Kind.SAVE, Kind.TRANSFER, Kind.CARD_BILL, Kind.CASH); val inward = listOf(Kind.INCOME, Kind.REFUND, Kind.WITHDRAW, Kind.TRANSFER)
        val similar = list.find { it.amount == p.amount && it.kind in (if (p.debit) outward else inward) && !it.opening && abs(daysBetween(it.day, p.day)) <= 1 }
        // Out of one account and into another on the same day: likely the person's own transfer.
        val pair = candidates.values.find { it.amount == p.amount && it.debit != p.debit && abs(daysBetween(it.day, p.day)) <= 1 && it.acct != null && p.acct != null && it.acct != p.acct && it.guess != Kind.REFUND && p.kind != Kind.REFUND }
        val link = if (p.kind == Kind.REFUND) list.filter { it.kind == Kind.SPEND && it.amount >= p.amount && it.day <= p.day }.sortedByDescending { it.day }
            .let { s -> s.find { ref != null && it.ref == ref } ?: s.find { it.amount == p.amount && (p.merchant.isEmpty() || it.note.contains(p.merchant, true) || p.merchant.contains(it.note.ifEmpty { "\u0000" }, true)) } } else null
        val x = putCandidate(Candidate(
            nextId("c"), p.amount, p.currency, p.debit, p.merchant, p.cat, p.method, p.acct, ref, p.day, at, source, if (pair != null) Kind.TRANSFER else p.kind,
            p.confidence, p.recurring, similar?.id, pair?.id, link?.id,
        ))
        if (pair != null) putCandidate(pair.copy(guess = Kind.TRANSFER, pair = x.id))
        remember(prints + listOfNotNull(mine))
        return buildJsonObject { put("status", "PENDING_USER_APPROVAL"); put("candidate", x.json()) }
    }
    private fun ingestStatement(c: JsonObject): JsonElement {
        val rows = parseStatement(c.str("text") ?: "", currency(), today); if (rows.isEmpty()) refuse("statement", "No transactions found. Use a CSV statement with date, description and amount columns.")
        var added = 0; var dup = 0; val count = HashMap<String, Int>()
        for (r in rows.take(500)) {
            val key = "${r.day}/${r.amount}/${r.debit}/${r.merchant.lowercase()}/${r.ref ?: ""}"; val n = (count[key] ?: 0) + 1; count[key] = n
            val print = "s:" + sha256("$key/$n").take(24)
            if (r.day > today || print in seen()) { dup++; continue }
            if (suggest(r, Source.STATEMENT, listOf(print), now).str("status") == "PENDING_USER_APPROVAL") added++ else dup++
        }
        return buildJsonObject { put("added", added); put("duplicates", dup) }
    }
    /** The only way a detected transaction reaches the ledger. */
    private fun confirm(c: JsonObject): JsonElement {
        val idem = c.str("idem") ?: "confirm:" + c.str("id")
        entries.values.find { it.idem == idem }?.let { return it.json() }
        val x = candidate(c.str("id")); val kind = c.str("kind") ?: refuse("kind", "Say what this was first.")
        val amount = if ("amount" in c || "amountText" in c) amount(c) else x.amount; val day = c.str("day") ?: x.day
        val inward = kind in listOf("INCOME", "REFUND", "WITHDRAW"); val same = amount == x.amount && day == x.day && (kind == "TRANSFER" || inward == !x.debit)
        // A second alert for something already typed in would be counted twice.
        if (x.similar != null && !c.bool("anyway") && counted().any { it.id == x.similar }) refuse("similar", "This looks like an entry you already have.")
        val e = record(buildJsonObject {
            put("kind", kind); put("amount", amount); put("day", day); put("cat", c.str("cat") ?: x.cat); put("note", c.str("note") ?: x.merchant); put("idem", idem)
            c.str("goal")?.let { put("goal", it) }; if (kind == "REFUND") (c.str("link") ?: x.link)?.let { put("link", it) }
        }, if (same) x.source else Source.MANUAL, x.ref, x.acct)
        drop(x)
        // The other half of a transfer between own accounts is the same money.
        if (kind == "TRANSFER") candidates[x.pair]?.let(::drop)
        return e.json()
    }

    /* ---------- waiting on a purchase ---------- */
    private fun addWant(c: JsonObject): Want {
        val days = (c.long("days") ?: 3).coerceIn(0, 60)
        return putWant(Want(nextId("w"), clean(c.str("name"), 40).ifEmpty { "Something" }, amount(c), now, addDays(today, days), if (c.bool("passed")) "passed" else "waiting", if (c.bool("passed")) today else null, null, null))
    }
    /** Buying records the spending. Passing records nothing: the money is only saved once it's moved. */
    private fun decideWant(c: JsonObject): JsonElement {
        val w = wants[c.str("id")] ?: refuse("missing", "That item is gone."); val state = c.str("state")
        if (w.state != "waiting") return w.json()
        if (state == "bought") { val e = record(buildJsonObject { put("kind", "SPEND"); put("amount", w.amount); put("cat", c.str("cat") ?: "Shopping"); put("note", w.name); put("idem", "want:${w.id}") }); return putWant(w.copy(state = "bought", doneDay = today, entry = e.id)).json() }
        if (state != "passed") refuse("state", "Pick one of the answers.")
        return putWant(w.copy(state = "passed", doneDay = today)).json()
    }

    /* ---------- backup, restore, older versions ---------- */
    fun rows(): JsonArray = buildJsonArray {
        fun row(t: String, id: String, v: JsonElement) = addJsonObject { put("t", t); put("id", id); put("v", v) }
        entries.values.forEach { row("entry", it.id, it.json()) }; goals.values.forEach { row("goal", it.id, it.json()) }
        candidates.values.forEach { row("candidate", it.id, it.json()) }; wants.values.forEach { row("want", it.id, it.json()) }; meta.forEach { (k, v) -> row("meta", k, v) }
    }
    // Suggestions waiting for review stay out of backups: they are not the person's records yet.
    private fun export() = JsonArray(rows().filter { (it as JsonObject).str("t") != "candidate" })
    private fun wipe() {
        for (id in entries.keys.toList()) { set(entries, id, null); mark("entry", id, null) }; for (id in goals.keys.toList()) { set(goals, id, null); mark("goal", id, null) }
        for (x in candidates.values.toList()) drop(x); for (id in wants.keys.toList()) { set(wants, id, null); mark("want", id, null) }; for (k in meta.keys.toList()) putMeta(k, null)
    }
    private fun eraseAll(): JsonElement { wipe(); return JsonPrimitive(true) }
    private fun restore(c: JsonObject): JsonElement {
        val rows = c["rows"] as? JsonArray ?: refuse("backup", "That file isn't a Timberline backup.")
        val other = Engine(rows); if (rows.isNotEmpty() && other.entries.isEmpty() && other.goals.isEmpty() && other.meta.isEmpty()) refuse("backup", "That file isn't a Timberline backup.")
        val list = other.counted(); if ((other.goals.keys + POOL).any { other.balance(it, list) < 0 }) refuse("backup", "The amounts in that backup don't add up.")
        wipe()
        other.entries.values.sortedBy { it.seq }.forEach { putEntry(it) }; other.goals.values.forEach { putGoal(it) }; other.wants.values.forEach { putWant(it) }; other.meta.forEach { (k, v) -> putMeta(k, v) }
        return buildJsonObject { put("entries", entries.size); put("goals", goals.size) }
    }
    /** Brings in a version 3 to 6 save. Its amounts were decimals, so they are read from their text. */
    private fun migrate(c: JsonObject): JsonElement {
        if (entries.isNotEmpty() || goals.isNotEmpty()) refuse("full", "There is already data here.")
        val o = c.obj("state") ?: refuse("backup", "Nothing to bring in.")
        fun money(x: JsonObject, k: String): Long = x.str(k)?.let { t -> toMinor(t) ?: t.toDoubleOrNull()?.takeIf { it > 0 && it < 1e11 }?.let { (it * 100 + 0.5).toLong() } } ?: 0
        putMeta("currency", JsonPrimitive(o.str("currency")?.takeIf { it in CURRENCIES } ?: "INR")); putMeta("budget", JsonPrimitive(money(o, "budget")))
        putMeta("startDay", JsonPrimitive(o.str("startDay")?.takeIf(::isDay) ?: today)); o.str("goalId")?.let { putMeta("focus", JsonPrimitive(it)) }
        var kept = 0; var skipped = 0
        for (g in o.arr("goals")) { g as JsonObject; val t = money(g, "target"); val id = g.str("id"); if (t <= 0 || id == null) { skipped++; continue }
            val created = g.long("createdAt") ?: now; val done = g.long("doneAt")
            putGoal(Goal(id, clean(g.str("name"), 40).ifEmpty { "Savings goal" }, t, g.str("by")?.takeIf(::isDay), created, dayFrom(created.floorDiv(86_400_000L)).coerceAtMost(today), if (done != null) GoalStatus.COMPLETED else GoalStatus.ACTIVE, done, done?.let { dayFrom(it.floorDiv(86_400_000L)) }))
            val base = money(g, "base"); if (base > 0) putEntry(Entry(nextId("e"), seq(), Kind.SAVE, base, goals.getValue(id).day, created, note = "Saved before Timberline", goal = id, opening = true)); kept++ }
        for (e in o.arr("entries")) { e as JsonObject; val a = money(e, "amount"); val d = e.str("day"); if (a <= 0 || !isDay(d)) { skipped++; continue }
            val save = e.str("type") == "save"
            putEntry(Entry(nextId("e"), seq(), if (save) Kind.SAVE else Kind.SPEND, a, d!!, e.long("at") ?: 0, category(e.str("cat")), clean(e.str("note"), 60), if (save) e.str("goalId")?.takeIf { it in goals } ?: POOL else null)); kept++ }
        for (w in o.arr("wants")) { w as JsonObject; val a = money(w, "amount"); val d = w.str("until"); if (a <= 0 || !isDay(d)) { skipped++; continue }
            putWant(Want(w.str("id") ?: nextId("w"), clean(w.str("name"), 40).ifEmpty { "Something" }, a, w.long("at") ?: 0, d!!, w.str("state")?.takeIf { it in Want.STATES } ?: "waiting", w.str("doneDay")?.takeIf(::isDay), null, null)); kept++ }
        return buildJsonObject { put("kept", kept); put("skipped", skipped) }
    }
}

/** The one door into the engine: JSON text in, JSON text out. */
class Host(rows: String) {
    private val engine = Engine(if (rows.isBlank()) JsonArray(emptyList()) else JSON.parseToJsonElement(rows).jsonArray)
    fun call(command: String): String = engine.handle(JSON.parseToJsonElement(command).jsonObject).toString()
    fun rollback() = engine.rollback()
}
