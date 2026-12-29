pluginManagement {
    repositories {
        google()
        // Google's mirror of Maven Central. Central itself answers CI with 429s at busy times.
        maven("https://maven-central.storage-download.googleapis.com/maven2/")
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        // Google's mirror of Maven Central. Central itself answers CI with 429s at busy times.
        maven("https://maven-central.storage-download.googleapis.com/maven2/")
        mavenCentral()
    }
}

rootProject.name = "Timberline"
include(":app")
if (providers.gradleProperty("pip").orNull == "pack") include(":pip_pack")
