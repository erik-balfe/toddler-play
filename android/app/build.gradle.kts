plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// One source of truth: the web app in the repo root is copied into the APK's assets at build time.
val copyWebAssets by tasks.registering(Copy::class) {
    from(rootProject.projectDir.parentFile) {
        include("index.html", "manifest.webmanifest", "css/**", "js/**", "icons/**", "assets/**")
        exclude("assets/v0.4-candidates/**")
    }
    into(layout.buildDirectory.dir("generated/webassets"))
}

android {
    namespace = "app.toddlerplay"
    compileSdk = 35

    defaultConfig {
        applicationId = "app.toddlerplay"
        minSdk = 26
        targetSdk = 35
        versionCode = (project.findProperty("tp.versionCode") as String).toInt()
        versionName = project.findProperty("tp.versionName") as String
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    // Release signing comes from the environment (CI secrets); locally it falls back to the debug key.
    val ksPath = System.getenv("TP_KEYSTORE")
    signingConfigs {
        if (ksPath != null) {
            create("release") {
                storeFile = file(ksPath)
                storePassword = System.getenv("TP_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("TP_KEY_ALIAS")
                keyPassword = System.getenv("TP_KEY_PASSWORD")
            }
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = if (ksPath != null) signingConfigs.getByName("release") else signingConfigs.getByName("debug")
        }
    }
    sourceSets["main"].assets.srcDir(layout.buildDirectory.dir("generated/webassets"))
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    lint {
        abortOnError = true
        warningsAsErrors = false
        checkReleaseBuilds = false
    }
}

tasks.named("preBuild") { dependsOn(copyWebAssets) }

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")

    testImplementation("junit:junit:4.13.2")
    androidTestImplementation("androidx.test.ext:junit:1.2.1")
    androidTestImplementation("androidx.test:runner:1.6.2")
}
