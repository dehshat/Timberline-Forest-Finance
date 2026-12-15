import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
}

// Release signing comes from android/keystore.properties (never committed) or from environment
// variables in CI. Without either, release builds are left unsigned.
val signingProps = Properties().apply {
    val f = rootProject.file("keystore.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}
fun signingValue(key: String, env: String): String? = signingProps.getProperty(key) ?: System.getenv(env)
val storePath = signingValue("storeFile", "TIMBERLINE_KEYSTORE")

val previewBuild = providers.gradleProperty("timberlinePreview").orNull == "true"

android {
    namespace = "io.github.dehshat.timberline"
    compileSdk = 37

    defaultConfig {
        applicationId = if (previewBuild) "io.github.dehshat.timberline.trail" else "io.github.dehshat.timberline"
        manifestPlaceholders["launcherTitle"] = if (previewBuild) "Timberline Trail" else "@string/app_name"
        minSdk = 26
        targetSdk = 36
        versionCode = 13
        versionName = "2.5.0"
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

    buildFeatures {
        buildConfig = true
    }

    androidResources {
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
            exclude("**/.DS_Store", "**/*.map")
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
}
