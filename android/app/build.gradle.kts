import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.ksp)
}

// Release signing comes from android/keystore.properties (never committed) or from environment
// variables in CI. Without either, release builds are left unsigned.
val signingProps = Properties().apply {
    val f = rootProject.file("keystore.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}
fun signingValue(key: String, env: String): String? = signingProps.getProperty(key) ?: System.getenv(env)
val storePath = signingValue("storeFile", "TIMBERLINE_KEYSTORE")

android {
    namespace = "io.github.dehshat.timberline"
    compileSdk = 37

    defaultConfig {
        applicationId = "io.github.dehshat.timberline.trail"
        minSdk = 26
        targetSdk = 36
        versionCode = 21
        versionName = "9.0.0"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"

        // The Together server. The key is the public "publishable" one, which is safe to ship: the database decides
        // what each person may see. Never put a service-role key here. Empty values build an app with Together switched off.
        val netUrl = signingValue("netUrl", "TIMBERLINE_NET_URL").orEmpty()
        val netKey = signingValue("netKey", "TIMBERLINE_NET_KEY").orEmpty()
        val inviteHost = signingValue("inviteHost", "TIMBERLINE_INVITE_HOST").orEmpty()
        require(!netKey.startsWith("sb_secret_") && "service_role" !in netKey) { "That is a secret key. Use the publishable key." }
        buildConfigField("String", "NET_URL", "\"$netUrl\"")
        buildConfigField("String", "NET_KEY", "\"$netKey\"")
        buildConfigField("String", "INVITE_HOST", "\"$inviteHost\"")
        manifestPlaceholders["inviteHost"] = inviteHost.ifEmpty { "timberline.invalid" }
    }

    signingConfigs {
        if (storePath != null) {
            create("release") {
                storeFile = rootProject.file(storePath)
                storePassword = signingValue("storePassword", "TIMBERLINE_KEYSTORE_PASSWORD")
                keyAlias = signingValue("keyAlias", "TIMBERLINE_KEY_ALIAS")
                keyPassword = signingValue("keyPassword", "TIMBERLINE_KEY_PASSWORD")
            }
        }
    }

    // Two builds of the same app. "standard" has no SMS code or permission. "sms" can notice bank messages, and may only be
    // published after Google Play approves its permissions declaration.
    flavorDimensions += "messages"
    productFlavors {
        create("standard") { dimension = "messages"; isDefault = true }
        create("sms") { dimension = "messages"; versionNameSuffix = "-sms" }
    }

    // The money engine is shared with the web build, so its source is compiled straight in.
    sourceSets["main"].kotlin.directories.add("../../core/src/commonMain/kotlin")

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfigs.findByName("release")?.let { signingConfig = it }
        }
        debug {
            applicationIdSuffix = ".debug"
            versionNameSuffix = "-debug"
        }
    }

    // Pip's language model, fetched by tools/ai/fetch.sh and built by tools/ai/native.sh. -Ppip=apk puts the model inside the
    // APK, -Ppip=pack puts it in an install-time AI pack for Google Play, and without either Pip says he has no model.
    val pip = providers.gradleProperty("pip").orNull
    if (pip != null) {
        val made = rootProject.file(".pip")
        require(File(made, "assets/pip/model.gguf").exists() && File(made, "jniLibs").exists()) { "Run tools/ai/fetch.sh and tools/ai/native.sh first." }
        sourceSets["main"].jniLibs.directories.add("../.pip/jniLibs")
        if (pip == "apk") sourceSets["main"].assets.directories.add("../.pip/assets") else assetPacks += ":pip_pack"
    }

    buildFeatures {
        buildConfig = true
    }

    androidResources {
        // Read straight from the APK, so it must not be compressed.
        noCompress += "gguf"
        // The app is English only; drop the translations bundled by AndroidX libraries.
        localeFilters += setOf("en")
    }

    lint {
        // targetSdk 36 meets Google Play's current target API requirement. Raise it to 37
        // after testing on an Android 17 device.
        disable += "OldTargetApi"
        abortOnError = true
        warningsAsErrors = false
        checkReleaseBuilds = true
    }

    packaging {
        resources.excludes += setOf("META-INF/*.version", "META-INF/**/LICENSE*", "kotlin/**", "DebugProbesKt.bin")
    }

    dependenciesInfo {
        // No dependency metadata blob in the APK; it is only readable by Google Play anyway.
        includeInApk = false
        includeInBundle = true
    }
}

// The web app in ../web is the single source of truth. It is copied into the APK's assets at build time.
abstract class SyncWebAssets : DefaultTask() {
    @get:InputDirectory
    @get:PathSensitive(PathSensitivity.RELATIVE)
    abstract val webDir: DirectoryProperty

    @get:OutputDirectory
    abstract val outputDir: DirectoryProperty

    @get:Inject
    abstract val fs: FileSystemOperations

    @TaskAction
    fun sync() {
        fs.sync {
            from(webDir)
            into(outputDir.dir("www"))
            // Android runs the Kotlin engine, so its JavaScript twin stays out.
            exclude("**/.DS_Store", "**/*.map", "js/core/engine.mjs")
        }
    }
}

val syncWebAssets = tasks.register<SyncWebAssets>("syncWebAssets") {
    webDir.set(rootProject.layout.projectDirectory.dir("../web"))
}

androidComponents {
    onVariants { variant ->
        variant.sources.assets?.addGeneratedSourceDirectory(syncWebAssets, SyncWebAssets::outputDir)
    }
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.activity.ktx)
    implementation(libs.androidx.webkit)
    implementation(libs.androidx.room.runtime)
    ksp(libs.androidx.room.compiler)
    implementation(libs.androidx.datastore)
    implementation(libs.kotlinx.serialization.json)
    implementation(libs.mlkit.text)
    androidTestImplementation(libs.androidx.test.runner)
    androidTestImplementation(libs.androidx.test.junit)
    androidTestImplementation(libs.androidx.test.core)
}
