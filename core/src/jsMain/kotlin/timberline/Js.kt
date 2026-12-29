@file:OptIn(kotlin.js.ExperimentalJsExport::class)

package timberline

@JsExport
@JsName("createEngine")
fun createEngine(rows: String): JsEngine = JsEngine(rows)

@JsExport
class JsEngine(rows: String) {
    private val host = Host(rows)
    fun call(command: String): String = host.call(command)
    fun rollback() = host.rollback()
}
