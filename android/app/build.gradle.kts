import com.android.build.gradle.internal.api.BaseVariantOutputImpl

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val extensionRoot = rootProject.projectDir.parentFile
val iconPng = extensionRoot.resolve("icons/icon128.png")
val releaseKeystorePath = System.getenv("MORPHYOU_KEYSTORE_FILE")?.takeIf { it.isNotBlank() }

android {
    namespace = "com.steveknowsweb.morphyou"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.steveknowsweb.morphyou"
        minSdk = 26
        targetSdk = 35
        versionCode = 113
        versionName = "1.1.3"
    }

    signingConfigs {
        create("release") {
            if (releaseKeystorePath != null) {
                storeFile = file(releaseKeystorePath)
                storePassword = System.getenv("MORPHYOU_KEYSTORE_PASSWORD").orEmpty()
                keyAlias = System.getenv("MORPHYOU_KEY_ALIAS").orEmpty().ifBlank { "morphyou" }
                keyPassword = System.getenv("MORPHYOU_KEY_PASSWORD").orEmpty()
                enableV1Signing = true
                enableV2Signing = true
                enableV3Signing = true
            }
        }
    }

    buildTypes {
        debug {
            isDebuggable = true
        }
        release {
            isMinifyEnabled = false
            isShrinkResources = false
            val releaseSigning = signingConfigs.getByName("release")
            if (releaseSigning.storeFile?.isFile == true) {
                signingConfig = releaseSigning
            }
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

gradle.taskGraph.whenReady {
    val releasing = allTasks.any { task ->
        task.name == "assembleRelease" || task.name == "packageRelease" || task.name == "bundleRelease"
    }
    if (releasing && releaseKeystorePath == null) {
        throw GradleException(
            "Release builds need MORPHYOU_KEYSTORE_FILE, MORPHYOU_KEYSTORE_PASSWORD, MORPHYOU_KEY_ALIAS, and MORPHYOU_KEY_PASSWORD. See android/README.md."
        )
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20240303")
}
