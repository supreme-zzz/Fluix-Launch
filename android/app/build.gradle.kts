plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val fluixRepo = System.getenv("FLUIX_REPO") ?: ""
val fluixCommitSha = System.getenv("FLUIX_COMMIT_SHA") ?: ""
val fluixBuildNumber = System.getenv("FLUIX_BUILD_NUMBER")?.toIntOrNull() ?: 1

android {
    namespace = "com.fluix.launcher"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.fluix.launcher"
        minSdk = 26
        targetSdk = 35
        versionCode = fluixBuildNumber
        versionName = "1.0.$fluixBuildNumber"

        buildConfigField("String", "FLUIX_REPO", "\"$fluixRepo\"")
        buildConfigField("String", "FLUIX_COMMIT_SHA", "\"$fluixCommitSha\"")
        buildConfigField("int", "FLUIX_BUILD_NUMBER", "$fluixBuildNumber")
    }

    buildFeatures {
        buildConfig = true
    }

    buildTypes {
        release {
            isMinifyEnabled = false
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

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
}
