import com.android.build.gradle.internal.api.BaseVariantOutputImpl

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val extensionRoot = rootProject.projectDir.parentFile
val iconPng = extensionRoot.resolve("icons/icon128.png")

android {
    namespace = "com.steveknowsweb.morphyou"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.steveknowsweb.morphyou"
        minSdk = 26
        targetSdk = 35
        versionCode = 110
        versionName = "1.1.0"
    }

    buildTypes {
        debug {
            isDebuggable = true
        }
        release {
            isMinifyEnabled = false
            isShrinkResources = false
            signingConfig = signingConfigs.getByName("debug")
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures {
        buildConfig = true
    }

    testOptions {
        unitTests.isReturnDefaultValues = true
    }

    lint {
        abortOnError = true
        disable += "UnusedAttribute"
    }

    applicationVariants.configureEach {
        val apkVersion = versionName
        outputs.configureEach {
            (this as BaseVariantOutputImpl).outputFileName = "MorphYou-$apkVersion.apk"
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17)
    }
}

androidComponents {
    onVariants { variant ->
        val cap = variant.name.replaceFirstChar { it.uppercaseChar() }
        val syncAssets = tasks.register<SyncMorphYouAssetsTask>("sync${cap}MorphYouAssets") {
            srcDir.set(extensionRoot.resolve("src"))
            iconsDir.set(extensionRoot.resolve("icons"))
            manifestFile.set(extensionRoot.resolve("manifest.json"))
        }
        variant.sources.assets?.addGeneratedSourceDirectory(syncAssets, SyncMorphYouAssetsTask::getOutputDirectory)

        val icons = tasks.register<GenerateLauncherIconsTask>("generate${cap}LauncherIcons") {
            sourceIcon.set(iconPng)
        }
        variant.sources.res?.addGeneratedSourceDirectory(icons, GenerateLauncherIconsTask::getOutputDirectory)
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20240303")
}
