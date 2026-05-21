import { PrismaClient, EarningApprovalStatus, SourceType } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const user = await prisma.user.upsert({
    where: { email: "serkan@example.com" },
    update: {},
    create: { email: "serkan@example.com", name: "Serkan Gül" },
  });

  const categories = [
    ["GENEL", "Genel"],
    ["TEKNOPARK", "Teknopark"],
    ["KOSGEB", "KOSGEB"],
    ["TUBITAK", "TÜBİTAK"],
    ["AB", "AB"],
    ["TICARET_BAKANLIGI", "Ticaret Bakanlığı"],
    ["SANAYI_BAKANLIGI", "Sanayi Bakanlığı"],
    ["EKONOMI_BAKANLIGI", "Ekonomi Bakanlığı"],
  ] as const;

  for (const [index, [key, label]] of categories.entries()) {
    await prisma.processCategory.upsert({
      where: { key },
      update: { label, order: index, isSystem: true },
      create: { key, label, order: index, isSystem: true },
    });
  }

  const statuses = [
    ["TAMAMLANDI", "Tamamlandı", "green", "check"],
    ["ONAYLANDI", "Onaylandı", "green", "check"],
    ["BASVURU_YAPILDI", "Başvuru Yapıldı", "green", "check"],
    ["DEVAM_EDIYOR", "Devam Ediyor", "amber", "hourglass"],
    ["DEGERLENDIRMEDE", "Değerlendirmede", "amber", "hourglass"],
    ["PLANLANDI", "Planlandı", "blue", "calendar"],
    ["BILGI_ALINDI", "Bilgi Alındı", "blue", "info"],
    ["KAPSAM_DISI", "Kapsam Dışı", "gray", "minus"],
    ["IPTAL", "İptal", "red", "x"],
  ] as const;

  for (const [index, [key, label, color, icon]] of statuses.entries()) {
    await prisma.processStatusType.upsert({
      where: { key },
      update: { label, color, icon, order: index, isSystem: true },
      create: { key, label, color, icon, order: index, isSystem: true },
    });
  }

  const customer = await prisma.customer.upsert({
    where: { id: "seed_customer_abc" },
    update: {},
    create: {
      id: "seed_customer_abc",
      companyName: "ABC Teknoloji A.Ş.",
      contactName: "Ahmet Yılmaz",
      email: "ahmet@abc.com.tr",
      sector: "Bilişim",
      taxNumber: "1234567890",
      matchingHints: { emailDomains: ["@abc.com.tr"], aliases: ["ABC", "ABC Teknoloji"] },
    },
  });

  const report = await prisma.report.upsert({
    where: { reportNo: "2026-05-014" },
    update: {},
    create: {
      customerId: customer.id,
      period: "2026-05",
      reportNo: "2026-05-014",
      reportDate: new Date("2026-05-20T00:00:00.000Z"),
      isPrimary: true,
      version: 1,
      advisorNote: "KOSGEB tarafındaki kurul değerlendirmesi bu ayın ana takip konusudur.",
    },
  });

  const kosgeb = await prisma.processCategory.findUniqueOrThrow({ where: { key: "KOSGEB" } });
  const degerlendirmede = await prisma.processStatusType.findUniqueOrThrow({ where: { key: "DEGERLENDIRMEDE" } });
  const devam = await prisma.processStatusType.findUniqueOrThrow({ where: { key: "DEVAM_EDIYOR" } });

  await prisma.processItem.createMany({
    data: [
      {
        reportId: report.id,
        categoryId: kosgeb.id,
        statusId: degerlendirmede.id,
        title: "KOSGEB İşletme Geliştirme Başvurusu",
        description: "Başvuru dosyası tamamlandı. Kurul değerlendirmesi bekleniyor.",
        dueDate: new Date("2026-05-22T00:00:00.000Z"),
        order: 1,
        source: SourceType.MANUAL,
      },
      {
        reportId: report.id,
        categoryId: kosgeb.id,
        statusId: devam.id,
        title: "Makine ekipman desteği evrakları",
        description: "Eksik proforma faturalar müşteriden talep edildi.",
        dueDate: new Date("2026-05-24T00:00:00.000Z"),
        order: 2,
        source: SourceType.STUB_INGEST,
        aiSourceRef: "seed-mail-001",
      },
    ],
    skipDuplicates: true,
  });

  await prisma.earning.createMany({
    data: [
      {
        customerId: customer.id,
        programName: "KOSGEB İşletme Geliştirme",
        approvalStatus: EarningApprovalStatus.ONAYLANDI,
        amount: "500000",
        description: "Onay kararı alınmıştır.",
        order: 1,
        source: SourceType.MANUAL,
      },
      {
        customerId: customer.id,
        programName: "TÜBİTAK 1507",
        approvalStatus: EarningApprovalStatus.DEGERLENDIRMEDE,
        amount: "750000",
        description: "Kurul değerlendirmesi devam etmektedir.",
        order: 2,
        source: SourceType.MANUAL,
      },
    ],
    skipDuplicates: true,
  });

  await prisma.auditLog.create({
    data: {
      actorType: "USER",
      actorId: user.id,
      action: "seed",
      entityType: "Report",
      entityId: report.id,
      sourceType: "UI",
      afterJson: { reportNo: report.reportNo, period: report.period },
    },
  });
}

main()
  .finally(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
