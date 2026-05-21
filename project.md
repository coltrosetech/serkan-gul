# Teşvik & Destek Danışmanlık Otomasyon Sistemi

**Konsept Mimarisi ve Ürün Spesifikasyonu**

| | |
|---|---|
| **Versiyon** | 2.0 (AI-Native, Tech-Stack Agnostic) |
| **Tarih** | Mayıs 2026 |
| **Durum** | Geliştirme Hazır — Ekip Stack Seçimi Bekliyor |
| **Hedef Kullanıcı** | Serkan Gül (eski Vergi Müfettişi, SMMM, MBA, Danışman) |
| **Müşteri Sayısı (Faz 1)** | 50+ aktif müşteri |
| **Dil** | Türkçe (UI ve veri) |

> Bu doküman **kavramsal mimari** ve ürün davranışlarını tanımlar. Spesifik framework, kütüphane, veritabanı sürümü, hosting, model adı gibi teknik tercihler **kasıtlı olarak boş bırakılmıştır** — bunlar geliştirme ekibinin kararıdır. Ekip bu dokümandaki davranışları sağlayan teknolojiyi serbestçe seçer.

---

## İçindekiler

1. [Vizyon ve Problem](#1-vizyon-ve-problem)
2. [Tasarım Felsefesi](#2-tasarım-felsefesi)
3. [Kullanıcı Profili: Serkan](#3-kullanıcı-profili-serkan)
4. [Sistem Bileşenleri (Üst Seviye)](#4-sistem-bileşenleri-üst-seviye)
5. [Çekirdek Kullanıcı Yolculukları](#5-çekirdek-kullanıcı-yolculukları)
6. [Kavramsal Veri Modeli](#6-kavramsal-veri-modeli)
7. [AI Mimarisi](#7-ai-mimarisi)
8. [E-posta Alım (Mail Ingest) Pipeline'ı](#8-e-posta-alım-mail-ingest-pipelineı)
9. [AI Sohbet Asistanı](#9-ai-sohbet-asistanı)
10. [Aylık Devir (Carry-Forward) Mantığı](#10-aylık-devir-carry-forward-mantığı)
11. [Süreç Durumu ve Kategori Yönetimi](#11-süreç-durumu-ve-kategori-yönetimi)
12. [Kazanımlar Modeli (Snapshot)](#12-kazanımlar-modeli-snapshot)
13. [Cross-Client Dashboard](#13-cross-client-dashboard)
14. [DOCX Rapor Üretimi](#14-docx-rapor-üretimi)
15. [Onboarding ve İlk Gün Deneyimi](#15-onboarding-ve-i̇lk-gün-deneyimi)
16. [Soft Delete ve Arşivleme](#16-soft-delete-ve-arşivleme)
17. [Bildirimler](#17-bildirimler)
18. [Denetim Kayıtları (Audit Log)](#18-denetim-kayıtları-audit-log)
19. [Belge Arşivi](#19-belge-arşivi)
20. [Veri Export ve Taşınabilirlik](#20-veri-export-ve-taşınabilirlik)
21. [Mobil ve Cihaz Yaklaşımı](#21-mobil-ve-cihaz-yaklaşımı)
22. [Kabul Kriterleri](#22-kabul-kriterleri)
23. [Faz 1 / Faz 2 Scope Ayrımı](#23-faz-1--faz-2-scope-ayrımı)
24. [Ekibe Bırakılan Teknik Kararlar](#24-ekibe-bırakılan-teknik-kararlar)
25. [Geliştirme Sırasında Netleşecek Konular](#25-geliştirme-sırasında-netleşecek-konular)

---

## 1. Vizyon ve Problem

### Problem

Serkan 50+ müşteriye teşvik ve devlet desteği danışmanlığı veriyor (KOSGEB, TÜBİTAK, Teknopark, AB fonları, Bakanlık destekleri). Her müşteri için aylık ilerleme raporu üretiyor — şu an tamamen manuel: veriler dağınık, Word şablonu elle dolduruluyor, çapraz görünüm yok. Müşteri sayısı arttıkça unutma riski, tutarsızlık ve zaman kaybı katlanarak büyüyor.

### Çözüm

Müşteri, süreç ve kazanım verisini merkezi tutan, **e-posta ve sohbet üzerinden AI ile sürekli beslenebilen**, ay sonunda neredeyse hazır raporları DOCX olarak üreten **AI-native** bir web uygulaması.

### Başarı Metriği

Serkan'ın aylık rapor üretmeye ayırdığı sürenin **müşteri başına 10 dakikanın altına** inmesi (mevcut ~1-2 saat/müşteri). Ölçüm: aylık ortalama "ilk açılış → DOCX indirme" süresi.

---

## 2. Tasarım Felsefesi

Sistem boyunca alınan her kararın geri dönüp dayandığı dört prensip:

**1. Serkan'ı yorma — sistemi yor.**
Bir özellik "Serkan tıklamalı / yazmalı / hatırlamalı" diyorsa önce sor: "AI bunu yapabilir mi?" Yapabiliyorsa AI yapar, Serkan onaylar. Form doldurma asla **tek yol** olmamalı.

**2. Üç giriş kanalı, tek beyin.**
Aynı veri (Mail forward / AI sohbet / Manuel form) üç farklı kanaldan akabilir. Hangisi geldiyse aynı veri yapısına yazar, aynı dashboard'da görünür, aynı rapora çıkar.

**3. AI eylem alır, ama izi kalır.**
AI sadece öneri sunan bir yardımcı değil — gerçek aksiyon alır (rapor oluşturur, satır ekler, durum günceller). Ancak her AI eylemi audit log'a düşer ve UI'da "AI tarafından" badge'i ile **geriye dönük olarak görünür kalır**. Bu Serkan'ın mesleki sorumluluğu (SMMM, eski müfettiş hassasiyeti) açısından kritiktir.

**4. Sürekli besleme > Toplu çalışma.**
Geleneksel rapor sistemleri "ay sonunda otur doldur" modelidir. Bu sistem "olay anında akıt, ay sonunda derle" modelidir. Mail geldiyse hemen sisteme akar; ay sonunda Serkan zaten %90 dolu raporları görür.

---

## 3. Kullanıcı Profili: Serkan

Tasarım kararlarını şekillendiren Serkan'ın gerçek profilidir:

- **Mesleki arka plan:** Eski Vergi Müfettişi, SMMM, MBA. Veriyi, yapıyı, formal süreçleri ve denetim izlerini doğal olarak anlar.
- **Müşteri sayısı:** 50+ aktif. Her birinin geçmişini kafada tutması imkansız — sistem **harici belleği** olmalı.
- **Zaman baskısı:** Çok yüksek. Süslemelik özellik, gereksiz tıklama, "tutoriall'ı geç" diye hızlıca tıklayacağı tipte kullanıcı.
- **Yetkinlik:** Yüksek. Tabloyu, filtreyi, klavye kısayolunu, gelişmiş sohbet sorgusunu doğal kullanır. "Basit hali görünsün" değil "yoğun ama hızlı" UI ister.
- **Sesli arayüz:** İstemiyor — yazılı/forward'lı çalışma tarzı.
- **Açık olduğu kanallar:** Mail forward, AI ile sohbet, klasik form.
- **KVKK ve müşteri sırrı:** Müşteri sözleşmelerinde üçüncü taraf veri işleyici maddesi mevcut. Yine de sistem audit log ve veri taşınabilirlik açısından temiz tutulmalı.

---

## 4. Sistem Bileşenleri (Üst Seviye)

```
┌─────────────────────────────────────────────────────────────────┐
│                         WEB UYGULAMASI                          │
│                  (Responsive — masaüstü + mobil)                │
│                                                                 │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐  │
│  │  Form/UI     │  │ AI Sohbet    │  │ Cross-Client         │  │
│  │  Katmanı     │  │ Asistanı     │  │ Dashboard            │  │
│  └──────┬───────┘  └──────┬───────┘  └──────────┬───────────┘  │
└─────────┼─────────────────┼─────────────────────┼──────────────┘
          │                 │                     │
          └─────────────────┴─────────────────────┘
                            │
              ┌─────────────▼─────────────┐
              │     UYGULAMA API'Sİ        │
              │  (Auth + Yetkilendirme)   │
              └─────────────┬─────────────┘
                            │
        ┌───────────────────┼───────────────────┐
        │                   │                   │
┌───────▼────────┐  ┌───────▼────────┐  ┌──────▼─────────┐
│ VERİTABANI     │  │ AI ORKESTRASYON│  │ ARKA PLAN İŞLER│
│ (Müşteri,      │  │ KATMANI        │  │ (Job Queue)    │
│  rapor, audit, │  │ (Tool-use, log)│  │                │
│  belge meta)   │  │                │  │ - Mail parse   │
└────────────────┘  └───────┬────────┘  │ - Carry-forward│
                            │           │ - Export jobs  │
                    ┌───────▼───────┐   │ - Cron'lar     │
                    │ HARİCİ AI     │   └────────────────┘
                    │ API (LLM tier │            │
                    │  A/B/C)       │            │
                    └───────────────┘   ┌────────▼───────┐
                                        │ DOSYA DEPOSU   │
                                        │ (Ekler, DOCX,  │
┌──────────────────┐                    │  export zip'ler)│
│ INBOUND EMAIL    │ ───────────────►   └────────────────┘
│ WEBHOOK SERVİSİ  │
└──────────────────┘
```

Bileşenlerin tek tek ne yaptığı sonraki bölümlerde detaylanmıştır.

---

## 5. Çekirdek Kullanıcı Yolculukları

Sistemin nasıl çalıştığını en hızlı anlatan şey, Serkan'ın gerçek hayatta yapacağı altı yolculuktur.

### 5.1 "Mail Geldi" Yolculuğu (Mail Ingest)

```
Serkan'ın gelen kutusu              Sistem ingest e-postası
┌────────────────────────┐          ┌──────────────────────────┐
│ KOSGEB'den:            │          │ ingest@serkangul.app     │
│ "İşletme Geliştirme    │ ───────► │ Subject: "ABC Tek için"  │
│  başvurunuz onaylandı" │ Forward  │ Body: orijinal mail      │
│  + attachment.pdf      │          │ Attachment: korunur      │
└────────────────────────┘          └────────────┬─────────────┘
                                                 │
                              ┌──────────────────▼──────────────────┐
                              │ AI Parse Pipeline (Tier A — hızlı)  │
                              │ • Müşteri tespit                    │
                              │ • Kategori sınıflandır              │
                              │ • Durum çıkar (kapalı liste eşle)   │
                              │ • Açıklama draft'la (resmi ton)     │
                              │ • Tarihler, tutarlar yapılandır     │
                              │ • Ekleri vision/OCR ile oku        │
                              │ • Confidence skorla                 │
                              └──────────────────┬──────────────────┘
                                                 │
                              ┌──────────────────▼─────────────────┐
                              │  Otomatik mi, onayla mı?           │
                              │  (Serkan'ın global + per-tool      │
                              │   ayarına bakar)                   │
                              └─┬───────────────────────────────┬──┘
                  Otomatik mod   │                               │ Manuel mod
                                 ▼                               ▼
                ┌────────────────────────────┐  ┌────────────────────────────┐
                │ Doğrudan ilgili müşterinin │  │ "Öneriler Inbox'ı"na düşer │
                │ AÇIK ayındaki raporuna     │  │ Serkan inceleyip:          │
                │ eklenir. Audit log'a       │  │  • Onayla                  │
                │ "AI tarafından (mail-id)"  │  │  • Düzelt + onayla         │
                │ kaydedilir. Daily digest'e │  │  • Sil                     │
                │ tek satır olarak girer.    │  │ yapar. Düzeltme = öğrenme. │
                └────────────────────────────┘  └────────────────────────────┘
```

**Düşük güvenlikli durumlar:**
- Müşteri tespiti %70 altında confidence → "Atanmamış" kuyruğuna düşer, Serkan elle müşteri seçer.
- Kategori belirsizse → "Genel" kategorisine düşer, Serkan değiştirebilir.

**Öğrenme:** Serkan bir öneriyi düzelterek onaylarsa sistem bunu kalıcı eşleme olarak kaydeder. Örnek: "@xyz-firma.com.tr alanından gelen mailler XYZ A.Ş. müşterisine bağlanır." Bir sonraki forward'da bu öneri %99 güvenle gelir.

### 5.2 "Sohbet Üzerinden İş Hallet" Yolculuğu

Her sayfada sağda açılabilen bir AI asistanı paneli. Serkan tarafından açıldığında **tüm verisine read erişimi** ve **toggle'a bağlı write erişimi** vardır.

**Tipik konuşmalar:**

> *"ABC Teknoloji'nin Mart ve Nisan raporlarını birleştirip son durumunu özetle."*
> AI: ABC'nin son iki ayını okur, kategoriler bazında özet sunar. (read-only, audit'e konuşma kaydolur)

> *"Bu ay 50 müşteri için raporları aç."*
> AI: 50 yeni rapor draft'ı oluşturur (carry-forward ile dolu). Serkan'ın onay modu açıksa önce "Eminim 50'yi de açayım mı?" diye sorar.

> *"Hangi müşterilerde 60 gündür Devam Ediyor olan kalem var?"*
> AI: Veritabanı sorgular, listeler, tek tıkla o müşterilere gitme linkleri verir.

> *"XYZ için danışman notu yaz — KOSGEB tarafını öne çıkar, TÜBİTAK'ı kısa geç."*
> AI: O ayın verisini okur, profesyonel tonda taslak yazar, Serkan düzenler.

**Sohbet history'si:** Her sohbet kalıcıdır, ayrı thread'lere ayrılabilir, geçmiş konuşmalardan referans alınabilir.

**Multi-thread:** Serkan eş zamanlı birden fazla konuşma açabilir (örn. "ABC'ye odaklı thread", "Toplu işlemler thread'i").

### 5.3 "Aylık Devir" Yolculuğu (Carry-Forward)

Her ay başlangıcında klasik "boş forma bak" deneyimi yerine:

1. Serkan herhangi bir zaman (1. günde değil de 15'inde de olabilir) "Mayıs raporlarını oluştur" der — sohbetten ya da dashboard'dan.
2. Her müşteri için sistem o müşterinin **bir önceki ayın primary raporu**na bakar.
3. Yeni rapor şu kurallarla oluşturulur:
   - Süreç kalemleri: TAMAMLANDI / ONAYLANDI / IPTAL durumundaki satırlar düşer.
   - Devam Ediyor / Planlandı / Başvuru Yapıldı durumundaki satırlar **taşınır**, durumları korunur, açıklamaları "bu ay için" sıfırlanır (bir önceki ayın açıklaması "geçmiş bağlam" olarak metadata'da saklanır, AI sohbet referans alabilir).
   - Sonraki adımlar: Önceki ayın "sonraki adımları" yeni ayın **devralınan yapılacaklar**ı olur.
   - Kazanımlar: snapshot mantığıyla yönetilir (bkz. Bölüm 12).
4. AI Tier C (sentez tier'ı) yeni ay açıklamaları için **mantıklı bir başlangıç noktası** önerir ("Geçen ay panel tarihi bekleniyordu, bu ay 'panel sonucu bekleniyor' diye yazıldı").
5. Serkan rapora girer, %50-70 dolu görür.

**Geri sync:**
Yeni ay açıldıktan sonra Serkan eski ayda değişiklik yaparsa:
- Yeni ayda **henüz dokunulmamış** satırlar otomatik senkronize olur.
- Yeni ayda **değiştirilmiş** satırlar dokunulmaz (Serkan'ın bilinçli güncel ay kararı kazanır).
- UI'da küçük bir uyarı: "Geçen ayda 3 satır değişti, 2'si bu aya yansıdı, 1 satır manuel değiştirilmiş olduğu için atlandı. Detay aç."

### 5.4 "Form ile Çalış" Yolculuğu

AI gerek olmayan/istemediği zamanlar için klasik CRUD. Power-user dostu:

- Sekme yapısı (Dönem / Kazanımlar / 8 Süreç Kategorisi / Sonraki Adımlar / Danışman Notu)
- Her tabloda klavye kısayolları: `n` yeni satır, `Cmd/Ctrl+S` kaydet, `Esc` iptal, `Shift+↑↓` sürükle-bırak alternatifi
- Bulk düzenleme: birden çok satırı seç → toplu durum güncelle
- Otomatik kaydet (her 30 saniyede arka planda) + belirgin "Kaydet" butonu
- Sayfadan ayrılırken kaydedilmemiş değişiklik uyarısı

### 5.5 "Dashboard'a Bak" Yolculuğu

Serkan günde 1-2 kere ana dashboard'a göz atar. Burada görmesi gerekenler (Bölüm 13'te detaylı):
- 14+ gün hareketsiz müşteriler
- 60+ gün takılı süreç kalemleri
- Bu hafta deadline'ı olan kalemler
- Onay bekleyen toplam kazanım tutarı (₺)
- Bugün gelen mail ingest digest'i
- Her widget tek tıkla detayına gider.

### 5.6 "İlk Gün" Yolculuğu (Onboarding)

İlk açılışta boş bir sistem yerine, Serkan'a 3 adımlı bir akış:
1. Profil + giriş bilgilerini ayarla (1 dakika)
2. Müşterileri sisteme al — Excel/CSV upload veya manuel ekleme (10-15 dakika)
3. Mevcut Word raporlarını (varsa) sürükle-bırak → AI parse edip geçmiş timeline'ı oluştursun

İlk gün sonunda Serkan 50 müşterisi + geçmiş raporlarıyla dolu bir sisteme bakar, boşa değil.

---

## 6. Kavramsal Veri Modeli

Bu bölüm **kavramsal**dır — entity'lerin ne olduğunu ve nasıl ilişkilendiğini anlatır. Veritabanı tipi, ORM, indeksleme stratejisi ekibin kararıdır.

### 6.1 Ana Entity'ler

**User**
Sistemde işlem yapan kişi. Şu an tek (Serkan), şema gelecekteki ekip için hazır.
- Temel alanlar: id, email, ad, şifre hash'i, rol, oluşturma tarihi
- İlişkiler: customers, reports, chatConversations, auditEntries (actor)

**Customer (Müşteri)**
- Temel alanlar: id, şirketAdı, yetkiliKişi, email, telefon, sektör, vergiNo, sicilNo, sözleşmeBaşlangıcı, durum (aktif/pasif), oluşturma tarihi, archivedAt (soft delete için), hardDeleteScheduledAt
- İlişkiler: reports, earnings, documents, ingestedEmails, matchingHints (AI eşleme ipuçları için)

**Customer.matchingHints**
AI'nın bu müşteriye e-posta atfederken kullandığı ipuçları. Serkan düzeltmeleri buraya birikir. Örnek: `{ emailDomains: ["@abc.com.tr"], aliases: ["ABC Tek", "ABC Teknoloji A.Ş.", "ABC"] }`

**Report (Rapor)**
- Temel alanlar: id, customerId, period (YYYY-MM), reportNo, reportDate, reportingPeriod (aylık/3 aylık), advisorNote, isPrimary (true ise carry-forward kaynağı), version (aynı dönemde birden fazla varsa otomatik artar)
- İlişkiler: processItems, nextSteps, earningSnapshot (snapshot'lanmış kazanım hali)
- **Aynı (customerId, period) için birden çok rapor** olabilir — biri `isPrimary` olarak işaretlidir.

**ProcessItem (Süreç Kalemi)**
- Temel alanlar: id, reportId, categoryId (dinamik), statusId (dinamik), title, description, order, dueDate, appliedDate, expectedDate, createdAt, source (manuel/ai/ingest), aiSourceRef (varsa ingest mail-id veya chat-message-id)
- Yapısal tarih alanları **opsiyonel**dir — Serkan girip girmeme kararını verir; dashboard widget'ları doluysa kullanır.

**Earning (Kazanım)**
- **Müşteri seviyesinde** entity (Hibrit C modeli — bkz. Bölüm 12)
- Temel alanlar: id, customerId, programName, applicationDate, approvalStatus (kapalı enum: Onaylandı / Değerlendirmede / Beklemede / Reddedildi / Kapsam Dışı / İptal), amount, currency (varsayılan TRY), description, order, createdAt, updatedAt
- İlişki: customer (1:n)

**Report.earningSnapshot**
Bir rapor "finalize" edildiğinde (ilk DOCX indirme veya manuel "kilitle" eylemi), o anki müşteri kazanım listesi rapor kaydında JSON olarak donar. Sonradan müşteri seviyesinde kazanım değişse de bu rapor eski halini gösterir.

**NextStep (Sonraki Adım)**
- Temel alanlar: id, reportId, description, order, dueDate (opsiyonel), createdAt

**ProcessCategory (Kategori — Dinamik)**
- Temel alanlar: id, key (sistem internal — değişmez), label (Serkan görüntü adı — değiştirilebilir), order, isSystem, deletedAt
- Seed: Genel, Teknopark, KOSGEB, TÜBİTAK, AB, Ticaret Bakanlığı, Sanayi Bakanlığı, Ekonomi Bakanlığı

**ProcessStatusType (Durum Tipi — Dinamik)**
- Temel alanlar: id, key, label, color (sınırlı palet — bkz. Bölüm 11), icon (opsiyonel emoji/SVG ref), order, isSystem, deletedAt
- Seed: Tamamlandı, Devam Ediyor, Planlandı, Onaylandı, Başvuru Yapıldı, Değerlendirmede, Bilgi Alındı, Kapsam Dışı, İptal

**IngestedEmail (Gelen Mail Kaydı)**
- Temel alanlar: id, rawFromAddress, rawSubject, rawBodyText, rawBodyHtml, receivedAt, attachments (referans listesi)
- İşleme sonuçları: parsedCustomerId (varsa), parsedCategoryId, parsedStatusId, parsedDescription, parsedAmount, parsedDates, confidenceScores, processingStatus (queued/parsed/applied/failed)
- İlişki: belki bir suggestion veya doğrudan bir processItem oluşturdu

**Suggestion (AI Önerisi — Onay Kuyruğunda)**
- Temel alanlar: id, type (processItem/earning/nextStep/note), source (ingestedEmail/chat/carryForward), payload (önerilen veri JSON'ı), targetCustomerId, targetReportId, status (pending/accepted/rejected/edited), createdAt, resolvedAt, resolvedByUserId
- Serkan onaylarsa karşılığı gerçek entity oluşur, audit log "AI tarafından, suggestion-id" ile bağlanır.

**Document (Arşivlenen Belge)**
- Temel alanlar: id, customerId (genelde), reportId (varsa), filename, contentType, sizeBytes, storageRef, sourceType (ingestedEmail/manual/wordImport), extractedText (AI vision/OCR çıktısı, aranabilirlik için), uploadedAt, archivedAt
- Müşteri sayfasında "Belgeler" sekmesinde listelenir, arama yapılabilir.

**AuditLog (Denetim Kaydı)**
- Temel alanlar: id, timestamp, actorType (user/ai), actorId, action (create/update/delete/generate/login), entityType, entityId, beforeJson, afterJson, sourceType (ui/ingest/chat/cron), sourceRef
- Hiçbir audit log silinemez. Export'a tam dahildir.

**ChatConversation (Sohbet Thread'i)**
- Temel alanlar: id, userId, title, startedAt, lastMessageAt, isPinned, archivedAt

**ChatMessage**
- Temel alanlar: id, conversationId, role (user/assistant/system/tool), content, toolCalls, toolResults, tokensIn, tokensOut, createdAt
- Her tool call (AI'nın aksiyon alma çağrısı) audit log'a da bağlanır.

**Notification (Bildirim)**
- Temel alanlar: id, userId, type, title, body, link, readAt, createdAt, deliveredViaEmail (bool)

**ExportJob (Veri Export İşi)**
- Temel alanlar: id, userId, requestedAt, status (queued/processing/completed/failed), resultFileRef, completedAt, expiresAt (örn. 7 gün sonra dosya silinir)

### 6.2 İlişki Özeti

```
User ──< Customer ──< Report ──< ProcessItem ──> ProcessCategory
                  │           ──< NextStep   ──> ProcessStatusType
                  │           ──> earningSnapshot (JSON)
                  ├──< Earning (müşteri seviyesinde)
                  ├──< Document
                  ├──< IngestedEmail
                  └──< matchingHints

User ──< ChatConversation ──< ChatMessage
User ──< Notification
User ──< AuditLog (actor)
User ──< ExportJob

Suggestion ──> Customer / Report (target)
            ──> IngestedEmail / ChatMessage (source)
```

### 6.3 Önemli Veri Davranışları

- **Aynı dönemde birden çok rapor:** `isPrimary` flag'i ile yönetilir. Yeni rapor oluşturulduğunda eski primary'nin flag'i otomatik kapanmaz — Serkan açıkça "bunu primary yap" demeli. Carry-forward hep primary'den çalışır.
- **Tarih alanları:** ProcessItem ve NextStep'te opsiyonel structured date alanları. Dashboard "deadline yaklaşıyor" widget'ı bunları kullanır. Boş bırakıldıysa o satır deadline takibinde yer almaz.
- **Confidence skor:** AI parse sonuçlarında her alan için ayrı (müşteri eşleme, kategori eşleme, durum eşleme). Eşik değerleri ekipte ayarlanabilir konfigürasyon — başlangıç önerisi: customer ≥ 0.85 auto-accept, category ≥ 0.75 default, status ≥ 0.70 default, hepsi auto-mode açıksa.

---

## 7. AI Mimarisi

### 7.1 Üç Model Tier'ı

Sistem boyunca AI çağrıları üç tier'a ayrılır. Ekibin hangi spesifik modeli kullanacağı **kendi seçimidir** — ancak her tier'ın **rolü** sabittir.

**Tier A — Hızlı Yapısal Çıkarım**
- Kullanım: e-posta parse, kısa metinden alan çıkarma, attachment OCR sonrası yapılandırma
- Karakteristik: düşük gecikme, ucuz, structured output (JSON schema) zorunlu
- Volume: Yüksek (günde 50-200 çağrı)

**Tier B — Sohbet ve Eylem**
- Kullanım: Serkan'ın AI asistanıyla diyaloğu, tool-use ile aksiyon alma
- Karakteristik: orta gecikme, akıcı Türkçe, tool calling desteği güçlü
- Volume: Orta (günde 50-150 mesaj)

**Tier C — Karmaşık Sentez ve Yaratım**
- Kullanım: danışman notu draft'lama, aylık devirde mantıklı açıklama önerme, eski Word raporlarını parse edip yapılandırma, dashboard insight'ları üretme
- Karakteristik: uzun bağlam, derin akıl yürütme, yüksek Türkçe akışkanlığı
- Volume: Düşük (günde 10-50 çağrı)

### 7.2 Tool-Use Yüzeyi (AI'nın Yapabilecekleri)

AI sohbet asistanına aşağıdaki tool'lar verilir. Her tool çağrısı audit log'a düşer.

**Okuma (her zaman açık, onay gerekmez):**
- `getCustomers(filter?)` — müşteri listele
- `getCustomer(id)` — müşteri detay
- `getReports(customerId?, period?)` — rapor listele
- `getReport(id)` — rapor tam detayı (tüm alt entity'lerle)
- `getProcessItems(filter)` — süreç kalemleri sorgula (durum, kategori, müşteri, tarih aralığı)
- `getEarnings(customerId?)`
- `getDashboardSnapshot()` — dashboard widget'larının verisi
- `searchDocuments(query)` — arşivde tam metin arama
- `getAuditLog(filter)` — denetim kayıtları (Serkan'ın kendi audit'ini sorgulayabilmesi için)

**Yazma (Serkan'ın `aiAutonomy` ayarına göre auto/ask):**
- `createCustomer(data)`
- `updateCustomer(id, patch)`
- `archiveCustomer(id)` — soft delete (30 gün grace)
- `createReport(customerId, period, options)` — carry-forward seçenekli
- `updateReport(id, patch)`
- `setReportAsPrimary(id)`
- `addProcessItem(reportId, data)`
- `updateProcessItem(id, patch)`
- `removeProcessItem(id)`
- `addEarning(customerId, data)`
- `updateEarning(id, patch)`
- `addNextStep(reportId, data)`
- `setAdvisorNote(reportId, text)`
- `generateDocx(reportId)` → indirme linki
- `bulkCreateReportsForPeriod(period, customerIds?)` — toplu açma

**Sistem (her zaman ask):**
- `deleteHard(entityType, id)` — 30 günlük grace'i atlama
- `updateProcessStatusType(...)` veya `updateProcessCategory(...)` — sistem-default'lara dokunma

### 7.3 Otonomi Kontrolleri

Serkan **Ayarlar > AI Davranışı** ekranından şunları yönetir:

**Global mod:** "Her aksiyon için onay iste" / "Güvenli aksiyonları otomatik yap" / "Tümüyle otonom"

**Per-tool override:** Her tool için ayrı `ask | auto | block` ayarı. Varsayılan değerler:
- Okuma tool'ları: `auto`
- Düşük riskli yazma (ör. `addProcessItem`): `auto` (global "otomatik" modundayken)
- Yüksek riskli yazma (ör. `bulkCreateReports`, `archiveCustomer`, `setReportAsPrimary`): hep `ask`
- Sistem tool'ları: hep `ask`

**Audit ayrımı:** Otonomi modunda yapılan AI eylemleri audit log'da `auto: true` flag'iyle ayrıca işaretlenir — Serkan istediğinde "hangileri sormadan yapıldı?" sorgusu çekebilir.

### 7.4 AI İşaretleme ve Geri Dönük Görünürlük

Her entity'de `source` ve `aiSourceRef` alanları var. UI'da:
- AI tarafından oluşturulan/güncellenen satırlar yanında **küçük yıldız ikonu** ve hover'da tooltip ("AI tarafından eklendi — 12 Mayıs, mail-ingest")
- Serkan filtreleyebilir: "Sadece AI tarafından oluşturulanları göster" / "Sadece manuel olanları göster"
- Bu işaretleme **kalıcı**dır — Serkan manuel düzenlerse "AI + Serkan düzeltti" olur, ilk kaynağı silmez.

### 7.5 AI API Altyapı Notu

Sistem **harici AI API üzerinden** çalışır (Anthropic API ile entegre edilecek). Maliyet izleme dahili gerekli değildir — bu başka bir yerden monitör edilir. Sistemin sorumluluğu sadece API çağrılarını güvenli, audit'li, retry'lı şekilde yapmaktır.

---

## 8. E-posta Alım (Mail Ingest) Pipeline'ı

### 8.1 Akış

```
Serkan kendi mail kutusundan forward eder
      │
      ▼
ingest@<sistem-domain> adresine ulaşır
      │
      ▼
Inbound webhook → API'ye POST
      │
      ▼
IngestedEmail kaydı oluşur (raw veri korunur — orijinal mail asla silinmez)
      │
      ▼
Job queue'ya parse görevi düşer
      │
      ├─ Ekleri storage'a yaz (Document kayıtları oluştur)
      ├─ PDF/image ekler için vision+OCR ile metin çıkar
      │
      ▼
AI Tier A çağrısı (structured output):
  • Subject + body + Serkan'ın eklediği açıklama notu
  • Ek metin içerikleri
  • Bilinen müşteri listesi + matchingHints
  • Mevcut kategori ve durum listesi
       │
       ▼
Sonuç JSON:
  {
    "customerId": "...",
    "customerConfidence": 0.94,
    "categoryId": "...",
    "categoryConfidence": 0.88,
    "statusId": "...",
    "statusConfidence": 0.91,
    "title": "KOSGEB İşletme Geliştirme Başvurusu Onayı",
    "description": "Onay kararı alındı. ...",
    "amount": 500000,
    "amountConfidence": 0.97,
    "dates": { "approvalDate": "2026-05-12" },
    "summary": "..."
  }
       │
       ▼
Routing kararı:
  • Tüm confidence > eşik VE Serkan auto-mod'da → doğrudan ilgili müşterinin aktif raporuna yaz
  • Confidence düşük VEYA Serkan ask-mod'da → Suggestion oluştur, "Öneriler Inbox'ı"na düşür
  • Müşteri confidence < eşik → "Atanmamış" kuyruğa düşür
       │
       ▼
Daily digest'e satır eklenir, sabah 8:00 e-posta digest'inde Serkan'a gider
```

### 8.2 Hedef Rapor Tespiti (Açık Bir Karar)

Mailin hangi ay raporuna düşeceği soru işaretiydi. **Karar:** varsayılan olarak mailin **geliş tarihinin ay**ına düşer. Ancak AI parse aşamasında e-postanın **olay tarihini** de çıkarır; geliş ayından farklı bir aya işaret ediyorsa Suggestion içine flag düşer:

> "Bu mail Mart başvuru sonucuna ait görünüyor. Mart raporuna da eklemek ister misin?"

Serkan: (a) sadece güncel ay, (b) sadece ilgili eski ay, (c) ikisine de seçeneklerinden birini seçer.

Bu davranış generic ve esnektir — Serkan ilk haftalarda kullanımdan sonra geri bildirim verir, eşikler ayarlanır.

### 8.3 Aktif Rapor Tespiti

Bir müşteri için "aktif rapor" şu sırayla belirlenir:
1. O ay (mailin hedef ayı) için açık bir rapor varsa onu kullan
2. Yoksa oluştur (kullanıcının onayını beklemeden — yeni rapor "boş açılış" değil, ingest tetiklediği için legitim)
3. Aynı ayda birden çok rapor varsa `isPrimary` olanı kullan

### 8.4 Ekler ve Belge Arşivi

Forward edilen mailin tüm ekleri:
- Storage'a yazılır
- `Document` kaydı oluşur, ilgili müşteriye bağlanır
- AI vision/OCR ile metni çıkarılır → `Document.extractedText` (arama için)
- Ay sonu raporu (DOCX) üretilirken ekler doğrudan dahil edilmez — sadece açıklama metnine referans verilir. (Eklerin DOCX'e gömülmesi Faz 2.)

### 8.5 Ingest Edge Case'leri

- **Aynı mailde birden çok süreç:** AI parse aşamasında çoklu entry çıkarabilir → birden çok Suggestion oluşur.
- **Aynı mailde birden çok müşteri:** Belirsizse "Atanmamış" kuyruğa, Serkan elle ayırır.
- **Spam/alakasız mail:** AI "ilgisiz" diye işaretler → çöp kuyruğuna düşer (silinmez, ama Serkan'ı rahatsız etmez). Yanlışlıkla buraya düşmüş bir mail Serkan tarafından "ilgili" diye geri çekilebilir.
- **Çok büyük ek:** Üst limit (örn. 25MB) aşılırsa Document kaydı oluşur ama AI parse atlanır, Serkan'a "ek manuel kontrol gerekli" diye flag düşer.

---

## 9. AI Sohbet Asistanı

### 9.1 Konum ve Erişim

- Her sayfada sağdan açılabilen sticky panel
- Klavye kısayolu: `Cmd/Ctrl + K`
- Mobilde tam ekran chat
- Konuşma thread'leri solda listelenir, yeni thread / arşiv mümkün

### 9.2 Bağlam Yönetimi

AI her mesajda **dinamik bağlam** alır:
- Serkan'ın o anda baktığı sayfa (örn. ABC Teknoloji detay sayfasındaysa, ABC bağlamı baştan yüklü)
- Konuşma geçmişi (aynı thread)
- Sistem prompt (sistem davranışı, Türkçe kuralları, tool tanımları)

AI doğrudan tüm 50 müşteri verisini bağlama yüklemez — tool çağrıları üzerinden ihtiyaç duydukça çeker. Bu hem bağlam pencere kullanımını optimize eder hem audit izi bırakır (hangi veriyi okudu?).

### 9.3 Tool Onayı UI Davranışı

Ask modunda AI tool çağırınca:
- Sohbette inline bir kart belirir: "Şunu yapmak istiyorum: `addProcessItem(reportId=..., title=..., status=...)`"
- [Onayla] [Düzenle] [İptal] butonları
- Düzenle: payload'ı edit edip onaylayabilir
- Auto mod'da kart yine görünür ama doğrudan yürütülür — "Yapıldı ✓" badge'iyle

### 9.4 Konuşma Şablonları (Hızlı Erişim)

Serkan sık kullandığı promptları thread içinde "favoriler"e ekleyebilir:
- "Bu hafta yaklaşan deadline'ları listele"
- "60+ gün takılı kalemleri çıkar"
- "Mayıs raporlarını oluştur"
- "Bu ayki kazanım toplamını göster"

### 9.5 Konuşma Geçmişi ve Arama

- Tüm thread'ler kalıcı
- Thread başlığı AI tarafından otomatik (ilk 1-2 mesajdan)
- Thread içinde tam metin arama
- Arşivleme (görünmez ama silinmez)

---

## 10. Aylık Devir (Carry-Forward) Mantığı

### 10.1 Tetikleme

- Manuel: Serkan dashboard veya sohbet üzerinden tetikler ("Mayıs raporlarını oluştur" / "ABC için Mayıs aç")
- Otomatik tetik **yok** (Serkan'ın kontrolünde kalsın diye karar)

### 10.2 Kaynak Seçimi

Carry-forward kaynağı = müşterinin bir önceki aydaki **primary** raporu (her ay için 1 primary). Eğer önceki ayda hiç rapor yoksa boş rapor açılır (sadece müşteri bilgisi + dönem + boş tablolar).

### 10.3 Devredilen ve Düşen Veriler

| Veri Türü | Davranış |
|---|---|
| TAMAMLANDI / ONAYLANDI / IPTAL durumundaki ProcessItem | Devredilmez (geçen ay kapanmış) |
| DEVAM_EDIYOR / PLANLANDI / BASVURU_YAPILDI / DEGERLENDIRMEDE durumlar | Devredilir, durum korunur, **açıklama sıfırlanır**, önceki açıklama metadata'da saklanır |
| NextStep (önceki ayın "sonraki adımları") | Yeni ayın ProcessItem'larına veya NextStep'lerine dönüştürülür (AI sentez tier'ı karar verir) |
| Earning | Müşteri seviyesinde olduğu için zaten devamlıdır — yeni rapor finalize edilince güncel snapshot alır |
| Danışman Notu | Devredilmez, boş başlar (her ay özgün notu olmalı) |

### 10.4 AI Sentez Adımı

Devir esnasında AI Tier C devreye girer:
- Devredilen her satır için "bu ay için" mantıklı bir başlangıç açıklaması önerir
- Örnek: önceki açıklama "Harcama belgesi sunuldu, inceleme devam ediyor (15 Nisan)" → AI bu ay için önerir: "İnceleme süreci devam etmektedir; sonuç bekleniyor."
- Bu sadece **başlangıç draft**'ı — Serkan değiştirir veya tutar.

### 10.5 Geri Sync (Önceki Ay Değişirse)

Yeni ay açıldıktan sonra Serkan eski ayda bir satırı düzenlerse:
- Yeni ayda **manuel değiştirilmemiş** karşılığı varsa otomatik senkronize edilir
- Yeni ayda Serkan zaten o satırı düzenlediyse atlanır (Serkan'ın kararı kazanır)
- UI'da uyarı: "Geçen ayda 3 değişiklik oldu — 2'si bu aya yansıtıldı. Detay aç."

---

## 11. Süreç Durumu ve Kategori Yönetimi

### 11.1 Dinamik Yapı

Hem `ProcessStatusType` hem `ProcessCategory` veritabanı tablosudur, hardcoded enum değildir. Serkan **Ayarlar > Etiketler** ekranından yönetir.

### 11.2 Default Seed Veriler

**Durumlar (renk + ikon önerileriyle):**
| Key | Label | Renk | İkon |
|---|---|---|---|
| TAMAMLANDI | Tamamlandı | Yeşil | ✔ |
| ONAYLANDI | Onaylandı | Yeşil | ✔ |
| BASVURU_YAPILDI | Başvuru Yapıldı | Yeşil | ✔ |
| DEVAM_EDIYOR | Devam Ediyor | Turuncu | ⏳ |
| DEGERLENDIRMEDE | Değerlendirmede | Turuncu | ⏳ |
| PLANLANDI | Planlandı | Mavi | 📅 |
| BILGI_ALINDI | Bilgi Alındı | Mavi | ℹ |
| KAPSAM_DISI | Kapsam Dışı | Gri | — |
| IPTAL | İptal | Kırmızı | ✘ |

**Kategoriler:** Genel, Teknopark, KOSGEB, TÜBİTAK, AB, Ticaret Bakanlığı, Sanayi Bakanlığı, Ekonomi Bakanlığı

### 11.3 Yönetim Davranışları

- **Yeni ekleme:** Tam serbest. Yeni durum/kategori istediği gibi adlandırır, renk ve ikon seçer.
- **Rename:** Serkan label'ı değiştirebilir. **Internal key değişmez** (sistem mantığının kırılmaması için).
- **Silme (system default değilse):** Soft delete. O durum/kategoride satırı olan kayıtlar yine görünür, ama "deprecated" badge'i alır. Yeni satırlarda bu seçenek seçilemez.
- **Silme (system default ise):** Engellenmez ama Serkan'a "Bu sistem varsayılanı, silinirse geri yüklenemez" diye **çift onay** istenir.
- **Kullanılmakta olan bir durumu silme:** "Bu durumda 12 satır var. Silmeden önce başka bir duruma taşımak ister misin? [Taşı] [Yine de sil — deprecated kalsın] [İptal]"

### 11.4 Sınırlı Renk Paleti

Free color picker yerine 12 pre-defined renk (markaya uyumlu, DOCX'te güzel render eden). Palet:
- 3 ton yeşil (açık/orta/koyu)
- 3 ton turuncu/amber
- 3 ton mavi
- Kırmızı, Mor, Gri

DOCX renderer paletteki renkleri tam tanır, render güvenliği sağlanır.

---

## 12. Kazanımlar Modeli (Snapshot)

### 12.1 Hibrit Yaklaşım (Karar: Seçenek C)

Kazanım entity'si **müşteri seviyesinde** yaşar — bir KOSGEB hibesi süreç boyunca aynı kazanım kaydıdır, durumu ve tutarı zamanla güncellenir.

Bir rapor "finalize" olduğunda (ilk DOCX indirme veya manuel kilitleme), o anki kazanım listesi rapora **JSON snapshot** olarak donar (`Report.earningSnapshot`). Sonradan kazanım entity'si güncellense de bu rapor eski halini gösterir.

### 12.2 Kazanım Yaşam Döngüsü

```
Yeni başvuru
    │
    ▼
Earning oluşturulur: programName="KOSGEB...", approvalStatus="Değerlendirmede", amount=null
    │
    ▼ (zaman geçer, mail ingest veya manuel güncelleme)
approvalStatus="Onaylandı", amount=500000
    │
    ▼ (Mayıs raporu finalize edildi)
Report.earningSnapshot = [şu anki kazanım listesi - JSON]
    │
    ▼ (Haziran'da yeni bir kazanım eklendi)
Müşteri kazanım listesi büyüdü, ama Mayıs raporu hâlâ snapshot'lı eski hali gösterir
```

### 12.3 Aktif Rapor Görünümü

Bir rapor henüz finalize olmadıysa (henüz DOCX indirilmediyse), kazanım tablosu **canlı** olarak müşteri kazanım listesini gösterir. Finalize sonrası snapshot'a dönüşür.

### 12.4 Re-Snapshot

Serkan bir raporu manuel olarak "yeniden snapshot al" butonuyla güncelleyebilir — örneğin rapor yanlış zamanda finalize edildiyse veya kazanımda kritik güncelleme yapıldıysa.

### 12.5 approvalStatus Enum

Kazanımın onay durumu — bu kapalı enum olarak kararlaştırıldı (ProcessStatusType gibi dinamik değil):
- Onaylandı, Değerlendirmede, Beklemede, Reddedildi, Kapsam Dışı, İptal

Bu liste sınırlı tutuluyor çünkü daha az olası değer var ve raporlama tutarlılığı için kritik.

### 12.6 Tutar Boş ya da Sıfır Durumu

Serkan'ın opsiyonelliğine bırakılır — boş ise DOCX'te boş hücre, sıfır ise "0 ₺" gösterir. Sistem zorlamaz.

---

## 13. Cross-Client Dashboard

### 13.1 Ana Ekran Widget'ları

Serkan giriş yapınca veya `/dashboard`'a gidince:

**1. Bugünkü Özet**
- Bugün gelen mail ingest sayısı + onay bekleyen suggestion'lar
- Bu hafta deadline'ı olan kalem sayısı
- 14+ gün hareketsiz müşteri sayısı

**2. Onay Bekleyenler (AI Önerileri Inbox'ı)**
- Son 7 günde gelen suggestion'ların listesi
- Toplu onay/red mümkün

**3. Riskli Kalemler**
- 60+ gündür Devam Ediyor / Değerlendirmede olan ProcessItem'lar
- Müşteri + kategori + son güncelleme tarihi
- "Müşteriye git" hızlı linki

**4. Yaklaşan Deadline'lar (7 gün)**
- ProcessItem.dueDate olan kalemler
- Tarih + müşteri + başlık + durum
- Sıralama: en yakın tarih önce

**5. Hareketsiz Müşteriler**
- 14+ gün içinde herhangi bir aktivite (rapor düzenleme, mail ingest, AI ile bahsetme) olmayan müşteriler
- Kırmızı = 30+ gün

**6. Kazanım Hattı**
- Onaylanmış toplam (₺) — son 30 gün, son 90 gün, toplam
- Bekleyen toplam (Değerlendirmede + Beklemede)
- Müşteri bazlı top-10 listesi

**7. Bu Ay'ın Rapor Durumu**
- 50 müşterinin Mayıs raporu kapsamında:
  - Açılmamış: X müşteri
  - Açıldı, dokunulmadı: Y
  - Düzenleniyor: Z
  - İndirildi: W
- Tek tıkla "tümünü aç" mümkün

### 13.2 "Hareketsizlik" Tanımı

Bir müşteri için "aktivite" şunlardan biri:
- Müşterinin herhangi bir raporunda düzenleme
- O müşteriye bağlı mail ingest
- AI sohbette o müşteriden bahis
- Manuel rapor görüntüleme **sayılmaz** (aksiyon yok)

### 13.3 Widget Tıklanabilirliği

Her widget tek tıkla detayına gider — Serkan dashboard'ı bir "uyarı paneli" gibi kullanır, "okuma sayfası" değil.

---

## 14. DOCX Rapor Üretimi

### 14.1 Yaklaşım: Programatik Üretim

Mevcut şablon DOCX (`aylik_ilerleme_raporu_taslagi.docx`) **tasarım referansıdır** — kod sıfırdan DOCX üretir, şablonu doldurmaz. Sebep: dinamik kategori/durum, esnek renkler, koşullu bölüm gizleme (boş bölümler atlansın diye).

### 14.2 Bölüm Sırası

1. Kapak (rapor başlığı, müşteri adı, dönem, tarih)
2. Müşteri Bilgileri Tablosu
3. Dönem Bilgileri Tablosu
4. Şimdiye Kadar Sağlanan Kazançlar (snapshot tablosu + TOPLAM satırı)
5-N. **Sadece dolu kategori bölümleri** — boş kategoriler atlanır (karar netti)
N+1. Sonraki Adımlar (madde listesi)
N+2. Danışman Notu (kutuda)
N+3. İmza Bloğu (Danışman + Müşteri Yetkilisi)

### 14.3 Tasarım Spesifikasyonları

Şablondan referans alınır:
- **Renk Paleti:** Lacivert (#1B3A6B), Lacivert Light (#2E5BA8), Altın (#E8A020), Açık BG (#EEF3FB), Beyaz, Alt Row (#F5F8FF), Gri Metin (#5A6070)
- **Tipografi:** Arial, başlık 14pt, tablo 10pt, footer 8pt
- **Header:** Sol "Serkan Gül" / Sağ "Aylık İlerleme Raporu"
- **Footer:** "Gizli — Yalnızca Müşteri Kullanımına Mahsustur | Sayfa X / Y"
- **Durum renkleri:** ProcessStatusType.color değerinden DOCX'e map'lenir

### 14.4 Dosya Adı

```
{şirketAdıSlug}_{YYYY-MM}_IlerlemeRaporu_{v?}.docx
```
- Slug: Türkçe karakter ASCII dönüşümü, özel karakter temizleme
- `v?`: birden fazla rapor varsa `_v2`, `_v3`

### 14.5 İndirme Davranışı

- İlk indirme: rapor "finalize" olur (earning snapshot alınır, audit log'a indirme kaydedilir)
- Sonraki indirmeler: aynı snapshot'tan yeniden üretilir (kazanım değişmiş bile olsa rapor değişmez)
- Serkan "yeniden snapshot al" derse en güncel haliyle yenilenir

### 14.6 Dosya Yaratma

DOCX bellekte üretilir, diskte cache'lenmez (her indirme talebinde anlık üretim). Sebep: rapor bir editleme sonrası "yeniden indir" denildiğinde stale dosya gelmesin.

---

## 15. Onboarding ve İlk Gün Deneyimi

### 15.1 Hedef

Serkan'ın ilk gün sisteme girip "boş ekran" görmemesi. Minimum girdi ile maksimum dolu sistem.

### 15.2 Adımlar

**Adım 1 — Hoşgeldin + Profil**
- "Merhaba Serkan, sistemini birlikte kuralım"
- E-posta, şirket bilgileri, profil fotoğrafı (opsiyonel)
- Süre: 1-2 dk

**Adım 2 — Müşterileri Sisteme Al**
Üç seçenek sunulur:
- **A) Excel/CSV yükle:** Şablon dosya indirilir, Serkan kendi listesini formata uydurup yükler. AI parse edip eşleştirir, eksikleri Serkan tamamlar. → 50 müşteri için ~10-15 dk.
- **B) Manuel ekle:** Form ile tek tek. (5+ müşteri için yorucu)
- **C) Karışık:** Önce CSV'den ana kütleyi al, sonra eksikleri manuel ekle.

İlk açılışta Serkan'a hangi yöntemi seçeceği sorulur, önerilen: A.

**Adım 3 — Mevcut Word Raporları (Opsiyonel)**
- Serkan elinde eski Word raporları varsa sürükle-bırak ekranına atar
- AI Tier C bunları parse eder:
  - Müşteri eşleştirir (yukarıda zaten yüklenen kütüphaneye)
  - Geçmiş raporları sisteme atar (her biri eski dönem etiketiyle)
  - Kazanımları müşteri seviyesine işler
- 10 müşteri x 6 ay = 60 rapor işleme alabilir, arka planda ilerler, Serkan diğer şeylere geçebilir
- İşlem bitince dashboard'a "60 rapor başarıyla işlendi, 3 tanesi gözden geçirme gerekiyor" gibi sonuç

**Adım 4 — Mail Ingest Adresini Ayarla**
- Sistem Serkan'a benzersiz `ingest@<sistem-domain>` adresi verir
- Talimat: "Bu adresi kontağına ekle, müşteri yazışmalarını forward'la"
- (Opsiyonel) Test maili göndertme tutorial'ı

**Adım 5 — AI Davranışı Ayarla**
- "AI sana sormadan aksiyon alabilsin mi?" → Global mod seçimi
- "Önerilen başlangıç ayarları" + custom yapma seçeneği
- Sonradan değiştirilebilir

### 15.3 Gelişmiş Onboarding: AI Sohbet ile Görüşme

Bir alternatif yöntem: AI ile sohbet ederek müşteri ekleme.
> AI: "Bana müşterilerini anlat. Hangi şirketlerle çalışıyorsun?"
> Serkan: "ABC Teknoloji, sektörü bilişim, yetkilisi Ahmet Yılmaz..."

AI structured çıkarım yapıp form doldurur. Bu daha eğlenceli ama 50 müşteri için verimsiz. CSV önerisi default kalsın, AI sohbet "şu son birkaç tanesini ekle" gibi taç kullanım için olsun.

---

## 16. Soft Delete ve Arşivleme

### 16.1 İki Aşamalı Silme

**Aşama 1 — Soft Delete (Arşivle)**
- Customer (veya Report, Document) UI'da "Arşivle" butonu
- `archivedAt` timestamp set edilir
- Entity ana listelerden gizlenir, "Arşivlenmiş" filtresinden erişilir
- Tüm verisi durur, geri yüklenebilir

**Aşama 2 — Hard Delete**
- Sadece arşivlenmiş entity için "Kalıcı Sil" butonu
- 30 günlük grace period: `hardDeleteScheduledAt = archivedAt + 30 days`
- Cron job bu tarihte gerçek silme yapar
- Serkan manuel olarak grace'i kısaltabilir (örn. "şimdi sil" — ekstra double confirmation)
- Grace içinde geri çağrılabilir ("Restore")

### 16.2 Cascade Davranışı

Müşteri arşivlenirse:
- Müşteriye bağlı tüm raporlar da archived olur
- Earning'ler, Document'lar da
- AuditLog **silinmez** (kalıcı denetim izi)
- IngestedEmail kayıtları **silinmez** (kanıt)

Hard delete olduğunda:
- Customer + Report + Earning + Document tablolarından silinir
- AuditLog kalır ama referans entity'ler "silindi" placeholder gösterir
- IngestedEmail orijinal raw verisi kalır (yasal kanıt için)

### 16.3 Bireysel Silmeler

ProcessItem, NextStep gibi alt entity'lerin silinmesi anlık (soft delete yok bu seviyede gereksiz). Audit'e değişiklik kaydı düşer.

---

## 17. Bildirimler

### 17.1 Kanallar

**In-App (Anlık):**
- Sağ üstte zil ikonu, badge sayacı
- Yeni mail ingest geldiğinde, yaklaşan deadline'da, AI işlemi tamamlandığında
- Tıklama → ilgili sayfaya

**E-posta Digest (Günlük):**
- Default: her sabah 08:00 (Serkan ayarlayabilir)
- Geçen 24 saat özeti:
  - X yeni mail ingest geldi (özet linkler)
  - Y onay bekleyen suggestion
  - Bu hafta Z deadline
  - W hareketsiz müşteri (alert seviyesinde)
- HTML mail, marka renkleri, mobile-friendly

### 17.2 Bildirim Tipleri

- `ingest_received` — yeni mail ingest
- `suggestion_pending` — AI onay bekliyor
- `deadline_approaching` — 3/7 gün kala
- `customer_inactive` — 14/30 gün hareketsiz
- `export_ready` — büyük export işi tamamlandı
- `system_alert` — kritik sistem mesajları (rare)

### 17.3 Kontroller

Serkan **Ayarlar > Bildirimler** ekranında:
- Her tip için in-app açık/kapalı
- Her tip için e-posta açık/kapalı
- Digest zamanı ayarlanabilir
- "Sessize al" — geçici (saat/gün bazlı)

---

## 18. Denetim Kayıtları (Audit Log)

### 18.1 Neden Önemli

Serkan eski Vergi Müfettişi + SMMM. Müşteri verisi profesyonel sorumluluk altında. "Bu satırı kim ne zaman değiştirdi?" sorusu cevabı her zaman alınabilmeli.

### 18.2 Ne Loglanır

**Her** veri yazma işlemi:
- Kim (User veya AI + tool adı)
- Ne zaman
- Hangi entity
- Önceki hal (before JSON)
- Sonraki hal (after JSON)
- Kaynak (UI / Mail ingest / Chat / Cron / Carry-forward / Export job)
- Eğer AI ise: hangi konuşma, hangi tool call, otomatik mi onaylı mı

### 18.3 Görüntüleme

- Müşteri detay sayfasında "Geçmiş" sekmesi → o müşteri için tüm audit
- Rapor detayında "Değişiklik Geçmişi" → o rapora özel
- Genel audit ekranı (Ayarlar > Denetim) → filtreli sorgulama
- Sohbetten: "ABC Teknoloji'de son 1 hafta hangi değişiklikler oldu?" → AI audit'i sorgular, listeler

### 18.4 Değişmezlik

Audit log **silinmez** ve **düzenlenmez**. Sadece eklenir. Hard delete bile audit kayıtlarını silmez; sadece referans entity'ler "silindi" işaretiyle görünür.

### 18.5 Export Dahil

Tam veri export'a audit log dahildir. KVKK/yasal denetim için Serkan'ın elinde kalır.

---

## 19. Belge Arşivi

### 19.1 Kapsam

Sistemde tutulan dosyalar:
- Mail ingest ekleri (otomatik)
- Serkan'ın manuel yüklediği dosyalar (müşteri detay sayfasından)
- Onboarding sırasında yüklenen eski Word raporları
- Üretilen DOCX raporlar (cache amaçlı değil, ama Serkan istediğinde tarih bazlı arşivden çekebilir)

### 19.2 Müşteri Belge Sekmesi

Her müşteri sayfasında "Belgeler" sekmesi:
- Liste: dosya adı, tip, boyut, yüklenme tarihi, kaynak (mail/manuel)
- Arama: dosya adı + extractedText üzerinde tam metin
- Filtreleme: tipe göre (PDF/resim/Word/Excel), tarih aralığı
- Önizleme + indirme

### 19.3 AI Sohbet Erişimi

Sohbet asistanı `searchDocuments(query)` tool'u ile belge içeriklerinde arama yapabilir.
> "ABC'nin KOSGEB başvuru evrakını göster" → AI extractedText'lerde arar, ilgili belgeyi gösterir

### 19.4 Depolama

- Belgeler harici dosya storage'a yazılır (ekibin seçeceği teknoloji)
- DB'de sadece metadata + storage referansı
- extractedText DB'de aranabilir alan olarak tutulur

---

## 20. Veri Export ve Taşınabilirlik

### 20.1 Kapsam: Tam Export

Serkan **Ayarlar > Veri Export** ekranından "Tüm Verimi İndir" diyebilir. Üretilen zip içeriği:

```
serkangul_export_2026-05-19.zip
├── manifest.json              ← Export metadata + dosya listesi
├── customers/
│   ├── customer_<id>.json     ← Her müşterinin tam verisi
│   └── ...
├── reports/
│   ├── <customerSlug>/
│   │   ├── <reportId>.json    ← Yapısal rapor verisi
│   │   └── <reportId>.docx    ← Aynı raporun DOCX'i
│   └── ...
├── earnings/
│   └── all_earnings.json
├── documents/
│   ├── original/              ← Tüm orijinal yüklenen/forward edilen dosyalar
│   └── metadata.json
├── ingested_emails/
│   └── <id>.eml + .json       ← Raw mail + parse sonuçları
├── audit_log/
│   └── audit_full.jsonl       ← Satır-satır JSON log
├── settings/
│   ├── process_categories.json
│   ├── process_statuses.json
│   ├── matching_hints.json
│   └── user_preferences.json
└── README.md                  ← İçeriği açıklayan doküman
```

### 20.2 Akış

- Serkan "İndirme Talep Et" der
- Sistem `ExportJob` oluşturur, kuyruğa alır
- Arka planda dosya derleme (büyükse 10+ dakika sürebilir)
- Tamamlanınca: in-app bildirim + e-posta ("Export'unuz hazır, 7 gün boyunca indirilebilir")
- İndirme linki süresi: 7 gün, sonra dosya silinir
- İmzalı/şifreli download (sadece Serkan'ın oturumu)

### 20.3 Kısmi Export

Serkan tek müşterinin verisini de export edebilir (müşteri detay sayfasından). Aynı yapı, sadece o müşteri.

### 20.4 KVKK Bilgi Talep Hakkı

Müşterilerden biri "verilerimi paylaşır mısın" derse Serkan o müşterinin kısmi export'unu alır, müşteriye iletir. Bu KVKK 11. madde haklarını karşılar.

---

## 21. Mobil ve Cihaz Yaklaşımı

### 21.1 Responsive Web

Tek codebase, responsive tasarım. Native mobil app **yok**. Sebep: Serkan'ın çoğu işi masaüstünden olur, mobil "kontrol/onaylama/hızlı bakma" rolünde — PWA bunu fazlasıyla karşılar.

### 21.2 Mobil Önceliklendirme

Mobilde küçük ekranda görünmesi gereken kritik özellikler:
- Dashboard (özet + uyarılar)
- AI sohbet (tam ekran)
- Suggestion'lara onay verme
- Rapor görüntüleme (read-only)
- Belge görüntüleme

Mobilde **ikincil** (çalışır ama optimize edilmemiş):
- Detaylı rapor düzenleme (uzun formlar)
- Toplu işlemler

### 21.3 PWA

- Add to homescreen
- Offline cache: sadece okuma için son verilere (yazma offline değil)
- Push bildirim (isteğe bağlı, browser destekliyorsa)

### 21.4 Senkronizasyon

Basit "son yazan kazanır" modeli. Concurrent edit detection yok (tek kullanıcı, çatışma nadir). Otomatik kaydet + sayfa yenileme uyarısı yeterli.

---

## 22. Kabul Kriterleri

Faz 1 teslimatında **her birinin** çalışıyor olması zorunlu:

### 22.1 Temel CRUD ve Form

| # | Kriter |
|---|---|
| 1 | Serkan email + şifre ile giriş yapabilir |
| 2 | Müşteri ekleme / düzenleme / arşivleme / hard delete (30 gün grace ile) çalışır |
| 3 | Rapor oluşturma / düzenleme / silme çalışır |
| 4 | Aynı dönem için birden çok rapor açılabilir, biri primary işaretlenebilir |
| 5 | Süreç kalemleri tüm kategorilerde ekle/sil/düzenle çalışır |
| 6 | Sürükle-bırak sıralama çalışır ve kaydedilir |
| 7 | Form auto-save (30 saniyede bir) çalışır |
| 8 | Kazanım tablosu çalışır, toplam otomatik hesaplanır |
| 9 | Sayfa yenilemesi sonrası tüm veriler korunur |

### 22.2 Dinamik Yapılar

| # | Kriter |
|---|---|
| 10 | Yeni durum/kategori eklenebilir, rename edilebilir, soft delete olabilir |
| 11 | Sistem default'ları çift onay ile silinebilir |
| 12 | Renk paletinden seçim yapılır, DOCX render'da doğru gözükür |

### 22.3 DOCX

| # | Kriter |
|---|---|
| 13 | DOCX indirildiğinde Word'de açılır, tüm veri görünür |
| 14 | Boş kategori bölümleri DOCX'e dahil edilmez |
| 15 | Durum renkleri doğru uygulanır |
| 16 | İlk indirmede earning snapshot alınır |
| 17 | Dosya adı format'a uyar |

### 22.4 Mail Ingest

| # | Kriter |
|---|---|
| 18 | Forward edilen mail ingest adresine ulaşır, IngestedEmail kaydı oluşur |
| 19 | AI parse çalışır, suggestion oluşur |
| 20 | Yüksek confidence + auto mode: doğrudan rapora yazar |
| 21 | Düşük confidence: "Atanmamış" kuyruğuna düşer |
| 22 | PDF ve resim ekler vision/OCR ile parse edilir |
| 23 | Ekler Document arşivine yazılır |
| 24 | AI suggestion'ı Serkan onaylar/düzeltir/reddeder; düzeltme öğrenmeye yansır |

### 22.5 AI Sohbet

| # | Kriter |
|---|---|
| 25 | Sohbet paneli her sayfadan açılabilir |
| 26 | Read tool'lar her zaman çalışır |
| 27 | Write tool'lar Serkan'ın ayarına göre auto/ask davranır |
| 28 | Her AI eylemi audit log'a düşer ve UI'da "AI tarafından" badge'li görünür |
| 29 | Thread'ler kalıcı, başlık otomatik, arşivlenebilir |

### 22.6 Carry-Forward

| # | Kriter |
|---|---|
| 30 | "Yeni ay oluştur" tetiklenince primary önceki ay raporundan devir yapılır |
| 31 | Kapanmış durumlar düşer, aktif olanlar taşınır |
| 32 | AI başlangıç açıklamaları öneriyor |
| 33 | Geri sync çalışıyor, manuel değiştirilmiş satırlar overwrite olmuyor |

### 22.7 Dashboard

| # | Kriter |
|---|---|
| 34 | 7 widget doğru veriyi gösteriyor |
| 35 | Tek tıkla detaya gidiş çalışıyor |
| 36 | Hareketsiz müşteri / 60+ gün takılı kalem mantığı doğru filtreliyor |

### 22.8 Onboarding

| # | Kriter |
|---|---|
| 37 | CSV upload ile toplu müşteri yükleme çalışıyor |
| 38 | Eski Word raporları parse edilip sisteme yazılıyor |

### 22.9 Audit ve Export

| # | Kriter |
|---|---|
| 39 | Tüm yazma işlemleri audit log'a düşüyor |
| 40 | Tam export zip oluşturulup indiriliyor |
| 41 | Müşteri bazlı kısmi export çalışıyor |

### 22.10 Bildirim ve Mobil

| # | Kriter |
|---|---|
| 42 | Daily digest e-postası günde 1 kez gönderiliyor |
| 43 | In-app bildirim zil ikonu doğru sayaç tutuyor |
| 44 | Mobil tarayıcıda (375px viewport) form ve dashboard kullanılabilir |
| 45 | PWA olarak homescreen'e eklenebiliyor |

---

## 23. Faz 1 / Faz 2 Scope Ayrımı

### 23.1 Faz 1 — Zorunlu (Yukarıdaki 45 Kabul Kriteri)

Hepsi tek seferde teslim edilir. Bunlardan biri eksikse sistem "kullanılabilir" sayılmaz çünkü her biri akışın bir noktasını destekliyor.

### 23.2 Faz 1 — Opsiyonel (İyi Olur Ama Engel Değil)

- Dark mode
- Detaylı kullanıcı analitiği (Serkan'ın kendi kullanım istatistikleri)
- Klavye kısayolları katalog/help ekranı
- Onboarding sırasında AI sohbet ile müşteri ekleme alternatifi
- Sohbet konuşmalarını sesli okuma (TTS) — bu sesli **giriş** değil sadece **okuma**

### 23.3 Faz 2

- Müşteri portalı (müşterinin kendi raporlarına erişimi)
- E-posta otomatik gönderim (rapor hazır olunca müşteriye yollama)
- PDF export
- Çoklu kullanıcı + ekip yönetimi + müşteri-danışman atama
- Eski mail backfill (Gmail/Outlook entegrasyonu, geçmiş yazışmaları toplu import)
- E-imza entegrasyonu
- Devlet portal monitoring agent'ı (KOSGEB/TÜBİTAK portallarını AI ile periyodik tarayıp yeni güncellemeleri otomatik tespit)
- Resmî Gazete bildirim agent'ı (yeni teşvik programı çıktığında ilgili müşterilere alert)
- Gelir-gider/komisyon hesaplaması modülü
- Müşteri bazlı sözleşme yönetimi
- API public — Serkan'ın muhasebe yazılımıyla entegrasyon

### 23.4 Faz 2.5 (Daha İleri Vizyon)

- Tahminsel analiz: "Bu başvurunun onay olasılığı geçmiş veriye göre %X"
- Otomatik başvuru asistanı: Belirli destek programları için form alanlarını AI tamamen doldursun
- Müşteri seviyesinde "danışmanlık paneli" — Serkan'ın değer katımını metric'lerle gösteren sayfa

---

## 24. Ekibe Bırakılan Teknik Kararlar

Bu dokümanda kasıtlı belirtilmeyen, ekibin kendi uzmanlığıyla seçeceği konular:

**Frontend**
- Framework, build tool, CSS yaklaşımı, state management
- Component library / kütüphane seçimi
- Form library
- Tablo/grid library (drag-drop sıralama için)
- Chat UI library

**Backend**
- Dil + framework (Node, Python, Go — fark etmez)
- API yapısı (REST, tRPC, GraphQL — her biri çalışır)
- Authentication library
- Job queue / background worker
- Cron job runner

**Veritabanı**
- DB engine (Postgres / MySQL / etc.)
- ORM / query builder seçimi
- Migration tooling
- Full-text search yaklaşımı (DB native veya Elasticsearch/Meilisearch)

**AI Entegrasyonu**
- Anthropic API kullanımı (Claude family)
- Spesifik model adı/sürümü (ekip Tier A/B/C tanımlarına göre seçer)
- Vision/OCR yaklaşımı (Claude vision yeter mi, yoksa ayrı OCR servisi mi)
- Embedding kullanımı (gerek var mı? 50 müşteri scale'inde defer edilebilir)

**Email Ingest**
- Inbound email service provider (Postmark, SendGrid, SES, Mailgun, vs.)
- Webhook signature doğrulama
- Spam filtreleme yaklaşımı

**Dosya Depolama**
- S3-compatible storage
- CDN gerekli mi
- Encryption-at-rest

**Hosting**
- Cloud sağlayıcı
- Deployment yaklaşımı (Docker, serverless, VPS)
- CI/CD pipeline

**Observability**
- Error tracking
- APM
- Log aggregation

**Test**
- Unit / integration / e2e test stratejisi
- Test framework

Tüm bu kararlarda ekibin tek kısıtı: bu dokümandaki davranışlar sağlanmalı. Bunun ötesinde teknik seçim ekibin uzmanlığına bırakılır.

---

## 25. Geliştirme Sırasında Netleşecek Konular

Bunlar şimdi cevaplanmadı, geliştirme süreci başlayıp Serkan ilk versiyonu kullandıktan sonra ayarlanacak:

1. **Confidence eşikleri:** AI parse sonuçlarında customer/category/status confidence için "auto-accept" eşikleri — başlangıç önerileri yukarıda; Serkan'ın gerçek kullanımına göre ekip ayarlar.

2. **Daily digest içerik formatı:** İlk versiyonda basit bullet-list, Serkan geri bildirim verince zenginleştirilir.

3. **Renk paleti tam değerleri:** 12 renk kararı verildi ama tam hex kodları tasarım aşamasında DOCX renderer ile uyumlu test edilerek netleşecek.

4. **Mobil ergonomi:** PWA notification permission flow'u Serkan'la birlikte test ederek refine edilecek.

5. **Sohbet asistanı sistem prompt'u:** İlk versiyon hazırlanır, Serkan kullanımına göre revize edilir (örn. "asistan çok formal, biraz daha pratik olsun").

6. **Onboarding'in tam akış optimizasyonu:** İlk gerçek kullanıcı (Serkan) feedback'ine göre adım sırası, atlayıp geçme noktaları netleşir.

7. **Suggestion inbox UI detayları:** Tek tek mi onay, toplu mu, gibi kararlar prototype sonrası ayarlanır.

8. **Export zip büyüklüğü ve süre limitleri:** İlk büyük export deneyimi sonrası optimize edilir.

---

## Ek A — Hızlı Referans Tablosu

| Konu | Karar |
|---|---|
| Rapor numarası | Global `YYYY-MM-NNN` |
| Aynı dönem birden çok rapor | İzinli, `isPrimary` flag'i ile |
| Carry-forward kaynağı | Primary rapor |
| Müşteri silme | Soft delete + 30 gün grace + hard delete |
| Firma marka | "Serkan Gül Sistemi", kodda sabit |
| Boş DOCX bölümleri | Atlanır, gösterilmez |
| Kazanım modeli | Hibrit C (müşteri seviyesi + rapor snapshot) |
| Süreç durumu enum | Dinamik (rename + ekle + soft delete) |
| Renk paleti | Sınırlı palette (12 renk) |
| Süreç kalemi tarihleri | Yapısal opsiyonel alanlar (dueDate, appliedDate, expectedDate) |
| Rapor düzenlenebilirliği | Sürekli açık (kilit yok) |
| Maliyet izleme | Sistem dışı (harici) |
| Veri export | Kapsamlı (her şey, zip) |
| Mail ingest hedef ay | Mailin geliş ayı (varsayılan), AI farklı tespit ederse Serkan'a sorar |
| AI sesli giriş | YOK |
| AI yetkisi | Read serbest, write Serkan'ın toggle'ına göre |
| AI etiketleme | Her aksiyon "AI tarafından" badge'i, geriye dönük kalır |
| Audit log | Her şey loglanır, silinmez |
| Eski mail backfill | Faz 2 |
| Mobil app | Native yok, PWA var |
| Bildirim | In-app + daily email digest |

---

## Ek B — Kavramsal Akış Diyagramı (Mail Ingest)

```
[Serkan'ın Gelen Kutusu]
        │
        │ Forward + açıklama notu
        ▼
[ingest@<sistem>] ──► [Inbound Webhook]
                             │
                             ▼
                  [IngestedEmail kaydı oluştur]
                  [Ekleri Document arşivine yaz]
                             │
                             ▼
                     [Job queue'ya al]
                             │
                             ▼
                ┌────────────────────────┐
                │ AI Parse Pipeline      │
                │ (Tier A — yapısal)     │
                │ + Vision/OCR (ekler)   │
                └───────────┬────────────┘
                            │
                  Output: JSON + confidence skorları
                            │
                            ▼
            ┌───────────────┴──────────────┐
            │      Routing kararı           │
            └───┬──────────────────────┬────┘
                │                      │
        Auto mod                 Ask mod / düşük conf
                │                      │
                ▼                      ▼
       [Rapora doğrudan      [Suggestion kuyruğa]
        yaz, audit log]              │
                │                    ▼
                │            [Serkan onaylar/düzeltir]
                │                    │
                │                    ▼
                └────────► [Rapora yaz, öğrenme uygula]
                                     │
                                     ▼
                            [Daily digest'e ekle]
                                     │
                                     ▼
                           [Sabah 8'de Serkan'a e-mail]
```

---

## Ek C — Kavramsal Akış Diyagramı (AI Sohbet Tool-Use)

```
[Serkan AI sohbet panelinde]
        │
        │ "Mayıs için ABC raporunu aç ve KOSGEB sürecini öne çıkar"
        ▼
[Mesaj backend'e gelir]
        │
        ▼
[Bağlam toplama: aktif sayfa + konuşma geçmişi + sistem prompt + tool şemaları]
        │
        ▼
┌────────────────────────────────┐
│ AI Tier B (sohbet + tool-use) │
└──────────────┬─────────────────┘
               │
   AI yanıtı: tool çağrıları + text
               │
               ▼
        Tool çağrısı: createReport(customerId, period="2026-05", ...)
               │
               ├── Otonomi ayarı: ask mı auto mu?
               │
        ┌──────┴──────┐
        │             │
       Ask           Auto
        │             │
        ▼             ▼
[Onay kartı UI'da]  [Çağrıyı yürüt]
        │             │
        ▼             │
    Serkan onayla     │
        │             │
        └──────┬──────┘
               │
               ▼
        [API endpoint çağrılır]
               │
               ▼
        [Veritabanı yazımı + Audit log]
               │
               ▼
        [Tool sonucu AI'ya döner]
               │
               ▼
        [AI tek mesajda çoklu tool çağırabilir — devam]
               │
               ▼
        [Final mesaj Serkan'a gösterilir]
               │
               ▼
        [Konuşma kaydı + audit referansı]
```

---

**Doküman Sonu**

Sorular, netleşmeyen konular ve geri bildirimler için iterasyon: bu dokümanın yaşayan bir çalışma kağıdı olarak değerlendirilmesi gerekir. Geliştirme başladıktan sonra ortaya çıkacak gerçek dünya feedback'i ile v2.1, v2.2 olarak güncellenmesi beklenir.
