plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}
android {
    namespace = "com.vibex.app"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.vibex.app"
        minSdk = 23
        targetSdk = 35
        versionCode = 1
        versionName = "WakeWord-1.0"
    }
    buildFeatures { buildConfig = true }
}
dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("ai.picovoice:porcupine-android:4.0.2")
}
