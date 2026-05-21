# Editör CRUD ve Güvenli Sıralama Tasarım Spec'i

Tarih: 2026-05-20

Kaynaklar:

- `project.md`
- `docs/superpowers/specs/2026-05-20-report-core-design.md`

## Amaç

Bu milestone, mevcut rapor üretim çekirdeğini günlük kullanıma daha yakın hale getirir. Serkan, rapor ekranında süreç kalemlerini sadece eklemekle kalmaz; düzenler, siler ve sırasını değiştirir. Müşteri detayında kazanımları yönetir. Ayarlar ekranında kategori ve durum seed verileri artık sadece okunur değildir; kontrollü şekilde yönetilebilir.

Ana hedef, drag-and-drop veya auto-save gibi daha yüksek UX karmaşıklığına geçmeden önce güvenilir CRUD, audit ve sıralama omurgasını tamamlamaktır.

## Kapsam

Kapsama girenler:

- Süreç kalemi düzenleme.
- Süreç kalemi silme.
- Süreç kalemi `Yukarı` / `Aşağı` taşıma.
- Müşteri kazanımı ekleme, düzenleme, silme.
- Müşteri kazanımı `Yukarı` / `Aşağı` taşıma.
- Kategori ekleme, düzenleme ve soft delete.
- Durum ekleme, düzenleme ve soft delete.
- Durum renklerini mevcut güvenli rozet/DOCX paletinden seçme.
- Tüm yazma işlemleri için audit log.
- Mutation ve audit yazımını aynı transaction içinde tutma.
- Finalize edilmiş raporlarda süreç mutation'larını engelleme.
- Mevcut rapor preview, DOCX ve snapshot davranışını koruma.

Kapsama girmeyenler:

- Drag-and-drop sıralama.
- Auto-save.
- Inline spreadsheet editörü.
- AI ile açıklama üretimi.
- Mail ingest.
- Çoklu kullanıcı veya concurrent edit çözümü.
- Gerçek modal sistemi veya kompleks optimistic UI.

Başarı kriteri:

- Serkan tek müşteride kazanımları yönetebilir, raporda süreç satırlarını düzenleyip silebilir, satır sırasını butonlarla değiştirebilir, kategori/durum ayarlarını yönetebilir ve tüm yazma işlemlerini `/audit` ekranında görebilir.

## Yaklaşım

Seçilen yaklaşım: **CRUD + güvenli sıralama**.

Bu yaklaşım mevcut Next.js App Router, Prisma, server action ve Tailwind yapısını korur. Yeni client-side state mimarisi kurmadan, server action merkezli formlar ve küçük bileşenlerle ilerlenir. Drag-and-drop yerine komşu kayıtla `order` swap eden `Yukarı` / `Aşağı` aksiyonları kullanılır.

Değerlendirilen alternatifler:

- Tam editör deneyimi: inline edit, auto-save ve kaydetme state'leriyle daha iyi UX sağlar, ancak bu dilim için scope'u gereksiz büyütür.
- Ayarlar önce: kategori/durum yönetimini temiz izole eder, ancak Serkan'ın rapor düzenleme akışındaki eksikleri geciktirir.
- CRUD + güvenli sıralama: günlük kullanım değerini hızlı verir, veri bütünlüğünü güçlendirir ve sonraki drag-and-drop/auto-save işleri için sağlam zemin oluşturur.

## Veri Modeli

Yeni büyük tablo eklenmez. Mevcut alanlar kullanılır:

- `ProcessItem.order`: süreç satırı sıralaması.
- `Earning.order`: kazanım sıralaması.
- `ProcessCategory.deletedAt`: kategori soft delete.
- `ProcessStatusType.deletedAt`: durum soft delete.
- `AuditLog`: tüm yazma işlemleri.

Mevcut Prisma modelindeki zorunlu alanlar için `ProcessItem`, `Earning`, `ProcessCategory` ve `ProcessStatusType` form validasyonları eklenir veya genişletilir. Şema kırıcı migration hedeflenmez.

## Server Actions

Süreç kalemi aksiyonları:

- `updateProcessItem(formData)`
- `deleteProcessItem(processItemId)`
- `moveProcessItem(processItemId, direction)`

Kazanım aksiyonları:

- `createEarning(formData)`
- `updateEarning(earningId, formData)`
- `deleteEarning(earningId)`
- `moveEarning(earningId, direction)`

Kategori aksiyonları:

- `createCategory(formData)`
- `updateCategory(categoryId, formData)`
- `softDeleteCategory(categoryId)`

Durum aksiyonları:

- `createStatus(formData)`
- `updateStatus(statusId, formData)`
- `softDeleteStatus(statusId)`

Action kuralları:

- Zod validation server action girişinde yapılır.
- Her mutation audit ile aynı Prisma transaction içinde çalışır.
- Revalidation transaction dışında yapılır.
- `beforeJson` ve `afterJson` mümkün olan her write için tutulur.
- `sourceType` varsayılan `UI` olur.
- Finalize edilmiş raporda süreç kalemi update/delete/move hata verir.
- Müşteri kazanımı finalize rapordan bağımsız müşteri seviyesi veri olduğu için düzenlenebilir; finalize raporlar snapshot okumaya devam eder.
- Soft-deleted kategori/durum yeni süreç kalemi seçimlerinde gösterilmez.

## Sıralama Davranışı

Sıralama drag-and-drop olmadan yapılır.

- `Yukarı`: aynı rapor ve kategori içindeki bir önceki süreç satırıyla `order` değerlerini değiştirir.
- `Aşağı`: aynı rapor ve kategori içindeki bir sonraki süreç satırıyla `order` değerlerini değiştirir.
- Kazanımlarda aynı müşteri içindeki komşu kazanımla `order` swap edilir.
- İlk satırda `Yukarı`, son satırda `Aşağı` no-op olur.
- No-op durumunda hata gösterilmez.
- Sıralama action'ları audit log'a `move` aksiyonu olarak yazılır.

## UI Tasarımı

Görsel yön mevcut sade editör DNA'sını korur: Poppins, lacivert/beyaz/açık gri, kontrollü altın vurgu, yoğun veriyi hızlı okutan tablo yapısı.

Rapor editörü:

- Süreç tablosunda her satırda `Düzenle`, `Sil`, `Yukarı`, `Aşağı` aksiyonları görünür.
- Düzenleme ayrı, basit bir form/panel üzerinden yapılır; inline spreadsheet davranışı eklenmez.
- Finalize raporda süreç aksiyonları pasif görünür.
- Finalize raporda açık mesaj gösterilir: `Finalize edilmiş rapor düzenlenemez.`
- Kaynak rozetleri korunur: `Manuel`, `AI Stub`, `Mail Stub`.
- Sağ önizleme paneli ve snapshot uyarısı korunur.

Müşteri detay:

- Kazanımlar paneli ekle/düzenle/sil/taşı aksiyonları kazanır.
- Boş kazanım listesinde kullanıcıya açık boş durum mesajı gösterilir.
- Kazanım toplamı server verisinden yeniden hesaplanır; client-only hesapla kalıcı state tutulmaz.

Ayarlar:

- Kategoriler ve durumlar sadece gösterim olmaktan çıkar.
- Ekleme ve düzenleme formları aynı sayfada basit kartlar olarak sunulur.
- Soft-deleted kayıtlar gri/pasif gösterilir.
- Durum rengi sadece mevcut güvenli paletten seçilir.
- Sistem default'ları için şimdilik kompleks çift onay modalı yoktur; silme soft delete olduğu için basit, net etiketli buton kullanılır.

## Hata Yönetimi

- Validation hataları server action seviyesinde açık hata olarak döner.
- Finalize edilmiş raporda süreç mutation denenirse action hata verir.
- Silinmiş kategori/durum yeni seçimlerde görünmez; geçmiş satırlarda mevcut label gösterilmeye devam eder.
- Transaction içindeki audit yazımı başarısız olursa mutation da rollback olur.
- Taşıma no-op ise sessizce tamamlanır.
- DB kayıt bulunamazsa action kontrollü hata verir.

## Test Planı

Unit/action testleri:

- Süreç kalemi update/delete/move.
- Finalize raporda süreç mutation guard.
- Kazanım create/update/delete/move.
- Kategori create/update/soft delete.
- Durum create/update/soft delete.
- Audit ve mutation'ın aynı transaction içinde çalışması.
- Soft-deleted kategori/durumun yeni süreç formunda gizlenmesi.

Component testleri:

- Süreç satırı aksiyonları render edilir.
- Finalize raporda süreç aksiyonları pasif görünür.
- Kazanım CRUD formları render edilir.
- Ayarlar formları ve soft-deleted state render edilir.

Playwright smoke genişletmesi:

- Müşteri detayında kazanım eklenir.
- Raporda süreç kalemi düzenlenir.
- Ayarlarda yeni kategori veya durum görünür.

Final doğrulamalar:

- `npm run lint`
- `npm run typecheck`
- `npm test`
- `npm run build`
- `npm run test:e2e`

## Sonraki Milestone'lara Hazırlık

Bu dilim, sonraki üç milestone için temel oluşturur:

- Mail ingest temeli, aynı `ProcessItem` ve `Earning` mutation yüzeylerini `sourceType` ve suggestion kabul akışıyla kullanabilir.
- AI sohbet temeli, aynı action sınırlarını tool-use olarak sarabilir.
- Dashboard derinleştirme, bu dilimde güçlenen `order`, `updatedAt`, `deletedAt`, audit ve status verilerini daha doğru filtreleyebilir.
