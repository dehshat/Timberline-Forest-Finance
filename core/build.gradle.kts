import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    kotlin("multiplatform") version "2.4.21"
    kotlin("plugin.serialization") version "2.4.21"
}

group = "io.github.dehshat.timberline"
version = "9.0.0"

// One implementation of the money rules and the bank message parser. Android uses the JVM build,
// and the web app uses the JavaScript build that `./gradlew webCore` writes to web/js/core/engine.mjs.
kotlin {
    jvm { compilerOptions { jvmTarget.set(JvmTarget.JVM_17) } }
    js {
        outputModuleName.set("timberline-core")
        useEsModules()
        nodejs()
        binaries.library()
        compilerOptions { target.set("es2015") }
    }
    sourceSets {
        commonMain.dependencies { implementation("org.jetbrains.kotlinx:kotlinx-serialization-json:1.11.0") }
        commonTest.dependencies { implementation(kotlin("test")) }
    }
}
