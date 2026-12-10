plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Antalya Transfer · GitHub Actions'ta her derlemede sürüm numarası artar; böylece yeni APK eskisinin üzerine kurulur (veriler korunur).
val buildNumber = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()

// İmza bilgileri ortam değişkenlerinden gelir (bkz. aşağıdaki signingConfigs).
val imzaDosyasi: File? = System.getenv("DT_IMZA_DOSYASI")?.takeIf { it.isNotBlank() }?.let { file(it) }?.takeIf { it.isFile }
val imzaSifresi: String? = System.getenv("DT_IMZA_SIFRESI")?.takeIf { it.isNotEmpty() }
val imzaAdi: String = System.getenv("DT_IMZA_ADI")?.takeIf { it.isNotBlank() } ?: "donortakip"
val imzaVar = imzaDosyasi != null && imzaSifresi != null

android {
    namespace = "com.oabkm.antalyatransfer"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.oabkm.antalyatransfer"
        minSdk = 26
        targetSdk = 35
        versionCode = buildNumber
        versionName = "1.0.$buildNumber"
    }

    // Donör Takip ile aynı imza anahtarı. Anahtar depoda DEĞİL: GitHub'da derlenirken
    // Settings › Secrets and variables › Actions'taki DT_IMZA_ANAHTARI ve DT_IMZA_SIFRESI kullanılır.
    // Bu değişkenler yoksa (yerel derleme) APK hata ayıklama anahtarıyla imzalanır ve kurulu uygulamanın üzerine kurulmaz.
    signingConfigs {
        if (imzaVar) {
            create("imza") {
                storeFile = imzaDosyasi
                storePassword = imzaSifresi
                keyAlias = imzaAdi
                keyPassword = imzaSifresi
            }
        }
    }

    buildTypes {
        debug {
            if (imzaVar) signingConfig = signingConfigs.getByName("imza")
        }
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName(if (imzaVar) "imza" else "debug")
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }
    lint {
        checkReleaseBuilds = false
        abortOnError = false
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
    buildFeatures {
        buildConfig = true
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
}
