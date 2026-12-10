plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// GitHub Actions'ta her derlemede sürüm numarası artar; böylece yeni APK eskisinin üzerine kurulur (veriler korunur).
val buildNumber = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()

// İmza bilgileri ortam değişkenlerinden gelir (bkz. aşağıdaki signingConfigs).
val imzaDosyasi: File? = System.getenv("DT_IMZA_DOSYASI")?.takeIf { it.isNotBlank() }?.let { file(it) }?.takeIf { it.isFile }
val imzaSifresi: String? = System.getenv("DT_IMZA_SIFRESI")?.takeIf { it.isNotEmpty() }
val imzaAdi: String = System.getenv("DT_IMZA_ADI")?.takeIf { it.isNotBlank() } ?: "donortakip"
val imzaVar = imzaDosyasi != null && imzaSifresi != null

android {
    namespace = "com.oabkm.donortakip"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.oabkm.donortakip"
        minSdk = 26
        targetSdk = 35
        versionCode = buildNumber
        versionName = "1.0.$buildNumber"
        // Ekran görüntüsü okuma (ML Kit, modeli uygulamanın içinde): yalnızca telefon işlemcileri
        ndk {
            abiFilters += listOf("arm64-v8a", "armeabi-v7a")
        }
    }

    // İmza anahtarı depoda DEĞİL. GitHub'da derlenirken Settings › Secrets and variables › Actions'taki
    // DT_IMZA_ANAHTARI ve DT_IMZA_SIFRESI kullanılır (iş akışı anahtarı geçici bir dosyaya açıp yolunu verir).
    // Her derlemede aynı anahtar kullanıldığı için yeni APK eskisinin üzerine kurulur, veriler korunur.
    // Bu değişkenler yoksa (ör. Android Studio'da yerel derleme) APK hata ayıklama anahtarıyla imzalanır;
    // o APK, GitHub'dan kurulan uygulamanın üzerine kurulmaz.
    signingConfigs {
        if (imzaVar) {
            create("donortakip") {
                storeFile = imzaDosyasi
                storePassword = imzaSifresi
                keyAlias = imzaAdi
                keyPassword = imzaSifresi
            }
        }
    }

    buildTypes {
        debug {
            if (imzaVar) signingConfig = signingConfigs.getByName("donortakip")
        }
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName(if (imzaVar) "donortakip" else "debug")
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
    // Ekran görüntüsündeki yazıyı telefonda okur (internet gerekmez; model uygulamanın içinde)
    implementation("com.google.mlkit:text-recognition:16.0.1")
}
