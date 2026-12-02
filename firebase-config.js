/**
 * =====================================================================
 * Dide Sare Ödev ve Rutin Takip — Firebase Yapılandırma Dosyası
 * =====================================================================
 *
 * NASIL YAPILANDIRILIR?
 * 1. https://console.firebase.google.com adresine gidin.
 * 2. Projenizde "Project Settings" (Proje Ayarları) -> "Your apps" -> Web (</>) bölümüne girin.
 * 3. Orada verilen `firebaseConfig` bilgilerini aşağıdaki alanlara yapıştırın.
 *
 * NOT: Bu alanlar boş / varsayılan bırakılırsa uygulama hata vermeden
 * otomatik olarak tarayıcı içi "Yerel Mod (localStorage)" ile çalışır.
 * İki telefon arasında anlık senkronizasyon için Firebase bilgilerini girmeniz yeterlidir.
 */

window.APP_DEFAULTS = {
  familyCode: '2026',
  parentPin: '1234',
  studentName: 'Dide Sare',
  parentName: 'Sertaç'
};

window.FIREBASE_CONFIG = {
  apiKey: 'AIzaSyB_HC1WhWOKmNkdFb6xv8JpPkuDvRmNRjs',
  authDomain: 'dide-odev.firebaseapp.com',
  projectId: 'dide-odev',
  storageBucket: 'dide-odev.firebasestorage.app',
  messagingSenderId: '423775952367',
  appId: '1:423775952367:web:3063f454deb9ab6bb6aa1a'
};

/**
 * Firebase bilgilerinin doldurulup doldurulmadığını kontrol eder.
 */
window.isFirebaseConfigured = function () {
  const cfg = window.FIREBASE_CONFIG;
  if (!cfg || !cfg.apiKey || !cfg.projectId) return false;
  if (
    cfg.apiKey.includes('BURAYA_') ||
    cfg.projectId.includes('BURAYA_') ||
    cfg.apiKey.trim() === '' ||
    cfg.projectId.trim() === ''
  ) {
    return false;
  }
  return true;
};
