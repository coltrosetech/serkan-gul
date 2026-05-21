# Mail Ingest Temeli Tasarım Spec'i

Tarih: 2026-05-21

Kaynaklar:

- `project.md`
- `docs/superpowers/specs/2026-05-20-report-core-design.md`
- `docs/superpowers/specs/2026-05-20-editor-crud-safe-ordering-design.md`

## Amaç

Bu milestone, gerçek mail provider ve gerçek AI entegrasyonuna geçmeden önce mail ingest omurgasını kurar. Sistem local/test webhook üzerinden raw mail alır, arşivler, deterministic stub parser ile öneri üretir, Serkan'a onay kuyruğunda gösterir ve onaylanan öneriyi gerçek rapor verisine yazar.

Ana değer hattı: `mail geldi -> raw kayıt -> suggestion -> onay/düzelt/red -> rapor satırı veya kazanım -> audit`.

## Kapsam

Kapsama girenler:

- `POST /api/ingest/email` local/test webhook.
- Raw mail kaydı: gönderen, konu, text/html body, receivedAt, provider payload.
- Duplicate provider message id davranışı.
- Basit attachment metadata kaydı; gerçek dosya storage yok.
- Deterministic stub parser.
- `IngestedEmail` modeli.
- `Suggestion` modeli.
- Suggestion durumları: `pending`, `accepted`, `rejected`, `edited`.
- Suggestion tipleri: süreç kalemi ve kazanım.
- Müşteri eşleşmezse atanamayan suggestion üretimi.
- Suggestion onay/red/düzeltme server actions.
- Onaylanmış süreç suggestion'ının `ProcessItem` oluşturması.
- Onaylanmış kazanım suggestion'ının `Earning` oluşturması.
- Hedef rapor tespiti; hedef dönemde uygun açık rapor yoksa yeni rapor oluşturma.
- Finalize edilmiş rapora yazmama; hedef rapor finalize edilmişse aynı müşteri/dönem için yeni rapor versiyonu açma.
- `/ingest` ekranı: özet kartları, bekleyen öneriler, gelen mailler, test webhook payload örneği.
- Dashboard'a küçük giriş: bekleyen öneri ve bugün gelen mail sayısı/link'i.
- Audit log: ingest create, suggestion update/reject/accept, gerçek entity create.
- Playwright smoke: webhook POST, suggestion görünümü, onay, rapor editörde `Mail Stub` badge.

Kapsama girmeyenler:

- Gerçek mail provider, DNS veya inbound mailbox ayarı.
- Gerçek AI API.
- OCR veya vision parse.
- Gerçek attachment storage.
- Daily digest e-postası.
- Auto-apply mode.
- Çoklu müşteri belirsizliğini gelişmiş UI ile çözme.
- Spam/çöp kuyruğu için ayrı gelişmiş ekran.

Başarı kriteri:

- Test webhook'a gönderilen örnek mail raw olarak kaydedilir, suggestion oluşturur, `/ingest` ekranında görünür, Serkan suggestion'ı onaylar ve ilgili raporda `Mail Stub` kaynak badge'iyle süreç satırı veya müşteri detayında kazanım oluşur.

## Yaklaşım

Seçilen yaklaşım: **Local/test webhook + suggestion inbox**.

Bu yaklaşım gerçek provider ve gerçek AI kararlarını erteleyerek ingest veri modelini, onay kuyruğunu, audit semantiğini ve rapora yazma akışını hızlı ve güvenli şekilde doğrular. Stub parser deterministic olduğu için TDD ve Playwright akışları stabil kalır.

Değerlendirilen alternatifler:

- Webhook + auto-apply ağırlıklı: Daha AI-native hisseder, ancak yanlış yazım ve rollback/audit karmaşıklığını bu aşamada artırır.
- Gerçek inbound provider entegrasyonu: Üretime daha yakındır, ancak domain, DNS, secrets ve provider payload kararları milestone hızını düşürür.
- Local/test webhook + suggestion inbox: Önerilen yoldur; uçtan uca kullanıcı değerini provider bağımlılığı olmadan gösterir.

## Veri Modeli

Yeni enumlar:

- `IngestedEmailStatus`: `QUEUED`, `PARSED`, `FAILED`.
- `SuggestionType`: `PROCESS_ITEM`, `EARNING`.
- `SuggestionSource`: `INGESTED_EMAIL`.
- `SuggestionStatus`: `PENDING`, `ACCEPTED`, `REJECTED`, `EDITED`.

Yeni modeller:

### IngestedEmail

Raw mail arşivi ve işleme sonucunu tutar.

Alanlar:

- `id`
- `providerMessageId`: provider/test message id; duplicate önleme için unique nullable alan.
- `rawFromAddress`
- `rawSubject`
- `rawBodyText`
- `rawBodyHtml`
- `receivedAt`
- `providerPayload`
- `processingStatus`
- `parsedCustomerId`
- `confidenceScores`
- `errorMessage`
- `createdAt`, `updatedAt`

İlişkiler:

- `parsedCustomer` nullable `Customer` ilişkisi.
- `suggestions`.

Index/constraint:

- `providerMessageId` unique nullable olur.
- `processingStatus` ve `receivedAt` indexlenir.

### Suggestion

Onay kuyruğu kaydıdır.

Alanlar:

- `id`
- `type`
- `source`
- `ingestedEmailId`
- `payload`
- `confidenceScores`
- `targetCustomerId`
- `targetReportId`
- `status`
- `resolvedEntityType`
- `resolvedEntityId`
- `createdAt`, `updatedAt`
- `resolvedAt`

İlişkiler:

- `ingestedEmail`.
- `targetCustomer` nullable.
- `targetReport` nullable.

Index/constraint:

- `status`, `createdAt`, `ingestedEmailId`, `targetCustomerId` indexlenir.

Status semantiği:

- `PENDING`: yeni öneri, aksiyon bekler.
- `EDITED`: Serkan tarafından düzeltilmiş öneri, aksiyon beklemeye devam eder.
- `ACCEPTED`: gerçek entity oluşturulmuştur; `resolvedEntityType`, `resolvedEntityId`, `resolvedAt` doludur.
- `REJECTED`: öneri reddedilmiştir; `resolvedAt` doludur.

Mevcut modellere eklemeler:

- `ProcessItem` için mevcut `source` alanı `STUB_INGEST`, mevcut `aiSourceRef` alanı `suggestion.id` olarak kullanılır.
- `Earning` modeline `source SourceType @default(MANUAL)` ve `sourceRef String?` eklenir; ingest kazanımlarında `source = STUB_INGEST`, `sourceRef = suggestion.id` yazılır.
- `Document` modeli bu dilimde sadece attachment metadata stub için kullanılır. Dosya içeriği storage'a yazılmaz; `sourceType = STUB_INGEST`, `storageRef = ingested-email:<emailId>:<index>:<filename>` olur. `customerId`, parser müşteri eşleştirirse doldurulur; `reportId` bu milestone'da boş kalır.

## Webhook Payload

Endpoint: `POST /api/ingest/email`

Beklenen JSON:

```json
{
  "providerMessageId": "test-abc-001",
  "from": "tesvik@abc.com.tr",
  "subject": "KOSGEB başvuru sonucu onaylandı",
  "bodyText": "ABC Teknoloji için KOSGEB başvurusu onaylandı. Tutar 500000 TL.",
  "bodyHtml": "<p>...</p>",
  "receivedAt": "2026-05-21T09:00:00.000Z",
  "attachments": [
    { "filename": "karar.pdf", "contentType": "application/pdf", "sizeBytes": 12345 }
  ],
  "providerPayload": { "source": "local-test" }
}
```

Validation:

- `from`, `subject`, `bodyText` zorunludur.
- `receivedAt` yoksa server zamanı kullanılır.
- `providerMessageId` varsa duplicate davranışı devreye girer.
- Attachment metadata için `filename`, `contentType`, `sizeBytes` gerekir.

## Stub Parser

Parser deterministic ve kural bazlıdır.

Müşteri eşleme:

- Önce `from` domain'i müşteri `email` domain'i veya `matchingHints.emailDomains` ile eşleştirilir.
- Sonra subject/body içinde müşteri şirket adı veya `matchingHints.aliases` aranır.
- Eşleşme yoksa `targetCustomerId = null`, müşteri confidence `0.20` yazılır.

Kategori eşleme:

- Subject/body içinde kategori label veya basit keyword aranır.
- Örnek: `kosgeb`, `başvuru`, `teşvik` kelimeleri ilgili kategoriye yönlenir.
- Eşleşme yoksa ilk aktif kategori fallback seçilir ve kategori confidence `0.35` yazılır.

Durum eşleme:

- `onay`, `tamamlandı`, `kabul` -> yeşil/tamamlandı benzeri aktif durum.
- `değerlendirme`, `inceleme` -> değerlendirmede/devam ediyor.
- `red`, `reddedildi` -> red durumu.
- Eşleşme yoksa ilk aktif durum fallback seçilir ve durum confidence `0.35` yazılır.

Payload çıkarımı:

- `title`: subject'ten türetilir.
- `description`: body text'in kısa özeti veya ilk anlamlı cümleleri.
- `amount`: `500000 TL`, `500.000 TL`, `₺500000` gibi basit regex ile çıkarılır.
- `dates`: body/receivedAt üzerinden temel tarih alanları.

Suggestion tipi:

- Tutar regex'i eşleşirse veya metinde `hibe`, `destek tutarı`, `onay tutarı`, `ödeme` keyword'lerinden biri varsa `EARNING` suggestion üretilir.
- Subject/body normalize edildiğinde en az 3 harf veya rakam içeriyorsa ve en az bir aktif kategori ile bir aktif durum varsa `PROCESS_ITEM` suggestion üretilir; kategori/durum confidence `0.35` olsa bile suggestion inbox'a düşer.
- Aynı mail hem süreç hem kazanım koşullarını sağlıyorsa iki suggestion birlikte üretilir.
- Hiç suggestion üretilemezse email `FAILED` olur. Örnek nedenler: normalize metin anlamsızdır, aktif kategori/durum yoktur ve kazanım koşulları da eşleşmemiştir.

## İş Akışı

1. Webhook payload Zod ile validate edilir.
2. `providerMessageId` daha önce geldiyse mevcut `IngestedEmail` ve suggestion özeti döner; yeni kayıt açılmaz.
3. Transaction içinde `IngestedEmail` `QUEUED` olarak kaydedilir.
4. Stub parser çalışır.
5. Attachment metadata varsa parser sonucu bilinen `parsedCustomerId` ile `Document` stub kayıtları oluşturulur.
6. Parser suggestion çıkarırsa `Suggestion` kayıtları oluşturulur ve email `PARSED` olur.
7. Parser suggestion çıkaramazsa email `FAILED` olur ve `errorMessage` yazılır.
8. `/ingest` ekranında `PENDING` / `EDITED` suggestion'lar ve son mailler listelenir.
9. Serkan suggestion'ı onaylar, reddeder veya düzeltir.
10. Onay sırasında hedef rapor bulunur veya oluşturulur.
11. Gerçek `ProcessItem` veya `Earning` oluşturulur.
12. Suggestion `ACCEPTED` olur ve audit kayıtları yazılır.

## Hedef Rapor Tespiti

Hedef dönem varsayılan olarak `receivedAt` ayıdır (`YYYY-MM`).

Onay sırasında:

1. `targetReportId` varsa ve rapor finalize değilse kullanılır.
2. `targetReportId` varsa ama rapor finalize ise seçilen raporun müşteri/dönemi için yeni versiyon açılır.
3. `targetReportId` yoksa müşteri+dönem için primary ve finalize olmayan rapor aranır.
4. Yoksa `createReport(customerId, period, reportDate)` kullanılarak yeni rapor açılır; `reportDate = receivedAt` olur.

Finalize rapora hiçbir ingest suggestion doğrudan yazılmaz.
`targetReportId` seçilmişse raporun `customerId` değeri suggestion `targetCustomerId` ile aynı olmalıdır; farklıysa onay kontrollü hata verir.

## UI Tasarımı

Route: `/ingest`

Başlık: `Mail Ingest`

Üst özet kartları:

- Bekleyen öneri.
- Atanmamış mail.
- Son 24 saat mail.
- Parse hatası.

Bekleyen öneriler:

- Mail subject/from.
- Suggestion tipi: `Süreç Kalemi` veya `Kazanım`.
- Hedef müşteri ve rapor bilgisi.
- Confidence rozetleri.
- Payload özeti.
- Aksiyonlar: `Onayla`, `Reddet`, `Düzelt`.

Düzeltme formu:

- Müşteri seçimi.
- Rapor seçimi opsiyonel.
- Süreç suggestion için kategori, durum, başlık, açıklama, tarih.
- Kazanım suggestion için program adı, onay durumu, tutar, açıklama.
- Kaydettiğinde suggestion `EDITED` olur, payload ve target alanları güncellenir.
- `EDITED` suggestion kartları pending listesinde kalır ve `Onayla` / `Reddet` aksiyonlarını göstermeye devam eder.

Gelen Mailler:

- Subject.
- From.
- ReceivedAt.
- Processing status.
- Suggestion sayısı.
- Hata mesajı varsa kısa gösterim.

Test webhook yardımcı kutusu:

- Örnek JSON payload gösterilir.
- Endpoint bilgisi: `POST /api/ingest/email`.
- Bu kutu sadece geliştirici/test kolaylığıdır; gerçek provider ayarı değildir.

Dashboard girişi:

- Ana dashboard'da `Bekleyen öneri` ve `Bugün gelen mail` stat/link'i gösterilir.
- `Bekleyen öneri` sayısı `PENDING` ve `EDITED` suggestion'ları kapsar; `Bugün gelen mail` server local gününde alınan `IngestedEmail` kayıtlarını kapsar.
- Dashboard sadece özet ve link verir; ana operasyon `/ingest` ekranındadır.

## Audit Semantiği

Audit kayıtları transaction içinde yazılır.

- Raw ingest create: `entityType = IngestedEmail`, `action = create`, `sourceType = STUB_INGEST`.
- Suggestion create: `entityType = Suggestion`, `action = create`, `sourceType = STUB_INGEST`, `sourceRef = ingestedEmail.id`.
- Suggestion edit: `entityType = Suggestion`, `action = edit`, `sourceType = UI`.
- Suggestion reject: `entityType = Suggestion`, `action = reject`, `sourceType = UI`.
- Suggestion accept: `entityType = Suggestion`, `action = accept`, `sourceType = UI`.
- Accepted process create: `entityType = ProcessItem`, `action = create`, `sourceType = STUB_INGEST`, `sourceRef = suggestion.id`; entity üzerinde `source = STUB_INGEST`, `aiSourceRef = suggestion.id`.
- Accepted earning create: `entityType = Earning`, `action = create`, `sourceType = STUB_INGEST`, `sourceRef = suggestion.id`; entity üzerinde `source = STUB_INGEST`, `sourceRef = suggestion.id`.

## Hata Yönetimi

- Invalid webhook payload `400` döner.
- Duplicate provider message id `200` döner ve mevcut kayıt bilgisiyle idempotent cevap verir.
- Müşteri eşleşmezse hata değildir; suggestion `PENDING` ve atanamamış olur.
- Parser hiç suggestion çıkaramazsa email `FAILED` olur.
- Suggestion accept için `targetCustomerId` yoksa hata verilir: önce düzeltme gerekir.
- Suggestion accept için `targetReportId` seçilmişse raporun müşterisi `targetCustomerId` ile aynı olmalıdır.
- Suggestion accept sırasında aktif kategori/durum yoksa kontrollü hata verilir.
- Finalize rapora yazılmaya çalışılırsa yeni rapor versiyonu açılır.
- Transaction içindeki audit başarısız olursa mutation rollback olur.

## Test Planı

Unit testleri:

- Webhook payload validation.
- Stub parser müşteri/domain/alias eşleşmesi.
- Stub parser kategori/durum eşleşmesi.
- Tutar ve tarih çıkarımı.
- Target period detection.
- Duplicate provider message id davranışı.

Route/action testleri:

- Webhook raw email + suggestion oluşturur.
- Attachment metadata `Document` stub oluşturur.
- Unmatched customer suggestion oluşturur.
- Parse failed status yazar.
- Suggestion edit payload/target günceller.
- Suggestion reject audit yazar.
- Suggestion accept `ProcessItem` oluşturur ve `source = STUB_INGEST` yazar.
- Suggestion accept `Earning` oluşturur ve `source = STUB_INGEST` yazar.
- Finalize report guard yeni rapor/versiyon açar.

Component testleri:

- Pending/edited suggestion cards.
- Edited suggestion cards pending aksiyonlarını korur.
- Correction form.
- Ingested email list.
- Empty states.
- Test webhook helper payload.

Playwright smoke:

- `POST /api/ingest/email` ile test mail gönderilir.
- `/ingest` ekranında suggestion görünür.
- Suggestion onaylanır.
- Rapor editörde `Mail Stub` badge ile satır görünür.

Final doğrulamalar:

- `npm run lint`
- `npm run typecheck`
- `npm test`
- `npm run build`
- `npm run test:e2e`

## Sonraki Milestone'lara Hazırlık

Bu milestone gerçek provider ve gerçek AI için arayüzleri hazırlar:

- Gerçek inbound provider ileride sadece webhook payload mapper değiştirerek bağlanabilir.
- Gerçek AI parser, deterministic stub parser ile aynı parser result contract'ını üretir.
- Auto-apply mode, mevcut suggestion accept servisinin otomatik çağrılmasıyla eklenebilir.
- OCR/storage, `Document` stub kayıtlarının gerçek storageRef/extractedText ile genişletilmesiyle eklenebilir.
