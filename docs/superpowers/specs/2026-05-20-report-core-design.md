# Rapor Üretim Çekirdeği Tasarım Spec'i

Tarih: 2026-05-20

Kaynak doküman: `project.md`

Seçilen mockup: `mockups/02-rapor-editoru-sade.html`

## Amaç

İlk milestone, Serkan'ın bir müşteriyi sisteme alıp aylık ilerleme raporunu gerçek veriyle düzenleyebilmesi, web'de önizleyebilmesi ve Word'de açılan gerçek `.docx` olarak indirebilmesini sağlar.

Bu milestone ürünün ana değer hattını doğrular: müşteri verisi, rapor editörü, süreç kalemleri, kazanımlar, snapshot, web önizleme, DOCX indirme ve audit izi.

## Kapsam

Kapsama girenler:

- Müşteri listeleme, ekleme, düzenleme, arşivleme, geri yükleme ve 30 günlük grace ile kalıcı silme planlama.
- Rapor oluşturma, düzenleme, silme ve dönem/versiyon yönetimi.
- Aynı müşteri ve dönem için çoklu rapor oluşturma.
- Bir raporu açık kullanıcı aksiyonuyla primary yapma.
- Süreç kalemi ekleme, düzenleme, silme ve sıralama.
- Dinamik süreç kategorileri ve dinamik süreç durumları.
- Müşteri seviyesinde kazanım yönetimi.
- Rapor finalize ve `earningSnapshot` davranışı.
- Web rapor önizleme.
- Gerçek DOCX üretimi ve indirme.
- Audit log temeli.
- Seed kategori/durumlar ve sınırlı renk paleti.
- Basit dashboard girişleri: rapor durumu, yaklaşan deadline, takılı kalemler.
- AI/mail kaynaklı veri için gerçek entegrasyon olmadan `source` alanları ve badge görünürlüğü.

Kapsama girmeyenler:

- Gerçek AI sohbet paneli.
- Gerçek inbound mail webhook.
- OCR veya vision parse.
- Eski Word raporlarını AI ile import.
- Daily digest e-postası.
- Tam export zip.
- PWA offline veya push notification.
- Çoklu kullanıcı ve ekip yönetimi.
- Müşteri portalı.

Başarı kriteri:

- Demo akışında bir müşteri oluşturulur, Mayıs raporu açılır, süreç kalemleri ve kazanımlar girilir, rapor preview edilir, DOCX indirilir, ilk indirmede snapshot alınır ve audit kayıtları görülebilir.

## Yaklaşım

Seçilen yaklaşım: Next.js tabanlı full-stack monolith.

Bu milestone için tek uygulama içinde frontend, server-side işlemler, DB erişimi ve DOCX üretimi birlikte ilerler. Bu yaklaşım ürün çekirdeğini hızlı kurar, veri modelini erken doğrular ve DOCX gibi riskli parçayı ayrı servis karmaşasına girmeden test etmeyi sağlar.

Alternatifler değerlendirildi:

- Ayrı frontend + backend: sınırları temizdir ama ilk milestone için API contract, CORS, deploy ve tip uyumu yükünü artırır.
- Prototype-first UI app: görsel hız sağlar ama gerçek DB, snapshot ve DOCX risklerini geç doğrular.
- Full-stack monolith: bu milestone için önerilen ve onaylanan yaklaşımdır.

## Stack

- Next.js App Router.
- TypeScript.
- PostgreSQL.
- Prisma.
- Tailwind CSS.
- Programatik DOCX üretimi için başlangıç tercihi `docx` kütüphanesi.
- Lokal geliştirme için Docker Compose ile Postgres.
- Bu milestone'da kontrollü React form state'i kullanılır; ayrı form library eklenmez.
- Test altyapısı: Vitest, React Testing Library ve Playwright smoke testleri.

## Dosya ve Katman Organizasyonu

Önerilen yapı:

- `app/`: route'lar, sayfalar ve layout'lar.
- `components/`: genel UI bileşenleri.
- `features/customers/`: müşteri liste/detay/form ekranları.
- `features/reports/`: rapor editörü, rapor önizleme ve DOCX aksiyonları.
- `features/settings/`: kategori ve durum yönetimi.
- `features/audit/`: audit görünümü ve yardımcı bileşenler.
- `lib/db/`: Prisma client ve DB yardımcıları.
- `lib/audit/`: audit helper.
- `lib/report-preview/`: web preview mapper.
- `lib/docx/`: DOCX üretim kodu.
- `prisma/`: schema, migrations ve seed.
- `docs/`: kararlar ve spec belgeleri.

## Veri Modeli

Bu milestone, `project.md` içindeki kavramsal modelin rapor çekirdeğine indirgenmiş halini kullanır.

Ana entity'ler:

- `User`: şimdilik tek Serkan kullanıcısı için seed veya minimal kayıt.
- `Customer`: şirket bilgileri, iletişim bilgileri, durum, `archivedAt`, `hardDeleteScheduledAt`.
- `Report`: müşteri, dönem, rapor no, rapor tarihi, danışman notu, `isPrimary`, `version`, `finalizedAt`, `earningSnapshot`.
- `ProcessItem`: rapora bağlı süreç satırı; kategori, durum, başlık, açıklama, sıra, opsiyonel tarihler, `source`, `aiSourceRef`.
- `Earning`: müşteri seviyesinde kazanım; program adı, başvuru tarihi, onay durumu, tutar, para birimi, açıklama ve sıra.
- `NextStep`: rapora bağlı sonraki adımlar; açıklama, sıra, opsiyonel tarih.
- `ProcessCategory`: dinamik kategori; seed default'lar, rename, soft delete.
- `ProcessStatusType`: dinamik durum; seed default'lar, renk paleti, ikon, rename, soft delete.
- `AuditLog`: tüm yazma işlemleri için append-only kayıt.
- `Document`: bu milestone'da minimal metadata/stub; gerçek storage ve OCR yok.

## Veri Davranışları

Snapshot:

- Rapor finalize edilmemişse preview ve editor kazanımları canlı `Earning` listesinden gösterir.
- İlk DOCX indirme veya manuel finalize eyleminde mevcut müşteri kazanımları `Report.earningSnapshot` içine JSON olarak yazılır.
- Finalize edilmiş rapor tekrar indirildiğinde snapshot kullanılır.
- `Yeniden snapshot al` aksiyonu milestone'a dahildir ve audit log'a düşer.

Primary ve versiyon:

- Aynı müşteri/dönem için birden çok rapor açılabilir.
- Yeni rapor versiyonu otomatik artar.
- `isPrimary` açıkça kullanıcı aksiyonuyla değişir.
- Bir rapor primary yapıldığında aynı müşteri/dönemde diğer raporların primary flag'i kapanır.

Audit:

- `create`, `update`, `delete`, `archive`, `restore`, `finalize`, `generate_docx`, `set_primary`, `resnapshot` loglanır.
- `actorType`: bu milestone'da çoğunlukla `user`; seed/stub için `ai` gösterilebilir.
- `sourceType`: `ui`, `stub_ai`, `stub_ingest`, `docx`.
- `beforeJson` ve `afterJson` mümkün olan her write için tutulur.
- Audit log append-only kabul edilir; UI'dan silme/düzenleme yapılmaz.

## UI Tasarım Yönü

Seçilen görsel yön: `mockups/02-rapor-editoru-sade.html`.

Tasarım prensipleri:

- Sade, yoğun veriyi hızlı okutan, power-user dostu ekranlar.
- Font: sadece Poppins.
- Italic kullanılmaz.
- Ana renkler: lacivert, beyaz, açık gri ve kontrollü altın vurgu.
- Rapor editörü merkez ekran olarak tasarlanır.
- Eylemler görünür ve net etiketli olur; dekoratif karmaşa eklenmez.

Rapor editörü layout'u:

- Üstte sticky aksiyon bar: `Önizleme`, `Primary Yap`, `DOCX İndir`, `Kaydet`.
- Sol panel: rapor bilgileri, dönem, rapor no, durum ve kategori/sekme navigasyonu.
- Orta panel: aktif kategoriye ait süreç kalemleri tablosu.
- Sağ panel: rapor önizleme özeti, snapshot uyarısı ve DOCX aksiyonları.
- Süreç satırlarında `source` badge görünür: Manuel, AI stub, Mail stub.
- Kaydet durumu görünür: kaydedildi, kaydediliyor, hata.

## Ana Ekranlar

Dashboard:

- İlk milestone'da tam 7 widget yerine çekirdek uyarı paneli yapılır.
- Bu ay rapor durumu: açılmamış, düzenleniyor, DOCX indirildi.
- Yaklaşan deadline'lar.
- 60+ gün takılı süreç kalemleri.
- Hızlı müşteri arama ve rapora geçiş.

Müşteri ekranı:

- Liste: şirket adı, sektör, durum, son rapor dönemi, rapor durumu.
- Detay: müşteri bilgileri, raporlar, canlı kazanımlar, belgeler stub, audit sekmesi.
- Aksiyonlar: yeni rapor, düzenle, arşivle, restore, hard delete schedule gösterimi.

Rapor editörü:

- Üstte müşteri, dönem, rapor no, versiyon, primary badge ve finalized durumu.
- Sekmeler: dönem bilgileri, kazanımlar, süreç kategorileri, sonraki adımlar, danışman notu.
- Süreç tablolarında ekle/düzenle/sil, sıra değiştirme, durum/kategori seçimi ve opsiyonel tarihler.
- Kaydet butonu ve 30 saniyelik auto-save dahil edilir; auto-save yalnızca değişiklik olduğunda debounce ile server-side write çalıştırır.

Rapor önizleme:

- Web'de DOCX'e yakın ama birebir Word editörü olmayan rapor görünümü.
- Finalize edilmemiş raporda kazanımların canlı olduğu belirtilir.
- Finalize edilmiş raporda snapshot'tan geldiği belirtilir.
- Boş kategori bölümleri gösterilmez.
- `DOCX İndir`, `Finalize et`, `Yeniden snapshot al` aksiyonları görünür.

## DOCX Akışı

- Kullanıcı rapor önizlemeden veya rapor editörü aksiyon barından DOCX indirir.
- Eğer rapor finalize edilmemişse önce snapshot alınır.
- DOCX bellekte üretilir.
- Dosya adı formatı `{şirketAdıSlug}_{YYYY-MM}_IlerlemeRaporu_{v?}.docx` olur.
- `generate_docx` ve gerekiyorsa `finalize` audit log'a düşer.
- Boş kategori bölümleri DOCX'e dahil edilmez.
- Durum renkleri sınırlı paletten DOCX renderer'a map edilir.

## Validation

- Müşteri için şirket adı zorunludur.
- Rapor için müşteri, dönem ve rapor tarihi zorunludur; rapor no sistem tarafından `YYYY-MM-NNN` formatında üretilir.
- Aynı müşteri/dönemde çoklu rapor olabilir; versiyon otomatik artar.
- Süreç kalemi için başlık, kategori ve durum zorunludur.
- Süreç açıklaması, `dueDate`, `appliedDate`, `expectedDate` opsiyoneldir.
- Kazanımda program adı ve approval status zorunludur.
- Kazanım tutarı boş bırakılabilir; boş ve sıfır farklı anlam taşır.
- DOCX indirme öncesi raporda en az müşteri bilgisi ve dönem bilgisi bulunmalıdır.

## Hata Durumları

- Kaydetme başarısız olursa kullanıcı net hata mesajı ve tekrar dene aksiyonu görür.
- DOCX üretimi başarısız olursa kullanıcı tekrar indirme deneyebilir.
- Snapshot alınıp DOCX üretimi sonra hata verirse snapshot durumu açıkça gösterilir ve sonraki denemede aynı snapshot kullanılır.
- Finalize edilmiş raporda kazanımlar snapshot'tan gösterilir; canlı listeyle fark varsa uyarı verilir.
- Primary değişiminde diğer primary rapor otomatik kapanır ve audit log'a yazılır.
- Arşivlenmiş müşteri veya rapor editlenemez; önce restore gerekir.

## Test Stratejisi

- Veri modeli ve snapshot davranışı için unit/integration test.
- Rapor oluşturma, primary değiştirme, kazanım snapshot alma için integration test.
- DOCX üretim fonksiyonu için dosya oluşumu ve temel içerik testleri.
- UI smoke test: müşteri oluştur, rapor aç, süreç ekle, preview gör, DOCX indir.
- Audit helper için her write action'ın log oluşturduğunu doğrulayan test.
- Validation testleri: zorunlu alanlar, boş tutar/sıfır tutar ayrımı, arşivli kayıt edit kısıtı.

## Milestone Dışı Devam İşleri

Sonraki milestone adayları:

- Gerçek AI sohbet paneli ve tool approval UI.
- Gerçek inbound mail ingest ve suggestion inbox.
- OCR/vision destekli ek parse.
- Onboarding CSV import ve eski Word raporu parse.
- Tam export zip.
- Daily digest e-posta.
- PWA offline okuma ve push notification.
