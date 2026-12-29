pluginManagement { repositories { gradlePluginPortal(); maven("https://maven-central.storage-download.googleapis.com/maven2/"); mavenCentral() } }
dependencyResolutionManagement {
    // The Kotlin/JS plugin adds its own Node and npm repositories, so project repositories must be allowed here.
    repositories { maven("https://maven-central.storage-download.googleapis.com/maven2/"); mavenCentral() }
}
rootProject.name = "timberline-core"
