plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.eclipse.legal"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.eclipse.legal"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.1.0"
    }

    signingConfigs {
        create("release") {
            // The key lives outside git. Set the env vars on a new machine.
            val store = System.getenv("ECLIPSE_KEYSTORE") ?: "${rootDir}/eclipse.jks"
            if (file(store).exists()) {
                storeFile = file(store)
                storePassword = System.getenv("ECLIPSE_STORE_PASS") ?: "eclipse-legal"
                keyAlias = System.getenv("ECLIPSE_KEY_ALIAS") ?: "eclipse"
                keyPassword = System.getenv("ECLIPSE_KEY_PASS") ?: "eclipse-legal"
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            isShrinkResources = false
            if (file(System.getenv("ECLIPSE_KEYSTORE") ?: "${rootDir}/eclipse.jks").exists()) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    // The web build is copied into assets/www; nothing is compressed twice.
    androidResources {
        noCompress += listOf("woff2", "woff", "json")
    }
}

dependencies {
    implementation("androidx.webkit:webkit:1.14.0")
}
