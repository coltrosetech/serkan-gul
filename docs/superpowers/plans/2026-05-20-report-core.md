# Rapor Üretim Çekirdeği Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the first working web milestone for customer reports: customer data, report editor, process items, earnings snapshot, web preview, DOCX download, and audit log.

**Architecture:** Create a Next.js App Router full-stack monolith in the existing empty project directory. Server actions and route handlers own writes, Prisma owns persistence, and focused feature folders keep UI/domain code bounded.

**Tech Stack:** Next.js, TypeScript, PostgreSQL, Prisma, Tailwind CSS, `docx`, Vitest, React Testing Library, Playwright, Docker Compose.

---

## Execution Notes

- Current directory is not a git repository. Do not run `git commit` unless the user explicitly asks for git initialization and commits.
- Use checkpoints after each task: run the listed verification commands and report changed files.
- Do not implement real AI, inbound mail, OCR, export zip, or PWA push in this milestone.
- Preserve the selected visual direction from `mockups/02-rapor-editoru-sade.html`: Poppins only, no italic, lacivert/white/light gray with controlled gold accents.

## File Structure Map

Create or modify these files:

- `package.json`: scripts and dependencies.
- `tsconfig.json`, `next-env.d.ts`, `next.config.ts`: TypeScript and Next.js config.
- `postcss.config.mjs`, `tailwind.config.ts`: Tailwind setup.
- `.env.example`, `docker-compose.yml`: local PostgreSQL setup.
- `app/layout.tsx`, `app/page.tsx`, `app/globals.css`: root app shell.
- `app/customers/page.tsx`, `app/customers/[customerId]/page.tsx`: customer list/detail.
- `app/reports/[reportId]/page.tsx`: report editor route.
- `app/reports/[reportId]/preview/page.tsx`: web preview route.
- `app/reports/[reportId]/docx/route.ts`: DOCX download route.
- `app/settings/page.tsx`: category/status settings entry.
- `app/audit/page.tsx`: audit list.
- `components/app-shell.tsx`, `components/button.tsx`, `components/badge.tsx`, `components/panel.tsx`: shared UI.
- `features/customers/actions.ts`, `features/customers/customer-form.tsx`, `features/customers/customer-list.tsx`.
- `features/reports/actions.ts`, `features/reports/report-editor.tsx`, `features/reports/report-preview.tsx`, `features/reports/report-tabs.tsx`.
- `features/settings/settings-tables.tsx`.
- `features/audit/audit-table.tsx`.
- `lib/db/client.ts`: Prisma client singleton.
- `lib/domain/constants.ts`: statuses, categories, source labels, color tokens.
- `lib/domain/format.ts`: date, currency, slug helpers.
- `lib/domain/validation.ts`: Zod schemas.
- `lib/audit/audit.ts`: append-only audit helper.
- `lib/reports/report-number.ts`: `YYYY-MM-NNN` report numbers.
- `lib/reports/snapshot.ts`: earning snapshot logic.
- `lib/docx/build-report-docx.ts`: DOCX generation.
- `prisma/schema.prisma`, `prisma/seed.ts`: database schema and seed data.
- `tests/**/*.test.ts`: unit/integration tests.
- `e2e/report-core.spec.ts`, `playwright.config.ts`: smoke test.

## Verification Commands

Run these before saying the milestone passes:

```bash
npm run lint
npm run typecheck
npm test
npm run test:e2e
```

Expected final result: all commands exit `0`.

---

### Task 1: Project Scaffold and Tooling

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `next-env.d.ts`
- Create: `next.config.ts`
- Create: `postcss.config.mjs`
- Create: `tailwind.config.ts`
- Create: `.env.example`
- Create: `docker-compose.yml`
- Create: `vitest.config.ts`
- Create: `tests/setup.ts`
- Create: `playwright.config.ts`
- Create: `.gitignore`

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "serkan-gul-report-core",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:e2e": "playwright test",
    "prisma:generate": "prisma generate",
    "prisma:migrate": "prisma migrate dev",
    "prisma:seed": "tsx prisma/seed.ts",
    "db:up": "docker compose up -d db",
    "db:down": "docker compose down"
  },
  "dependencies": {
    "@prisma/client": "^5.22.0",
    "docx": "^9.1.1",
    "next": "^15.0.3",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "zod": "^3.23.8"
  },
  "devDependencies": {
    "@playwright/test": "^1.49.0",
    "@testing-library/jest-dom": "^6.6.3",
    "@testing-library/react": "^16.1.0",
    "@types/node": "^22.9.0",
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "autoprefixer": "^10.4.20",
    "eslint": "^9.15.0",
    "eslint-config-next": "^15.0.3",
    "jsdom": "^25.0.1",
    "postcss": "^8.4.49",
    "prisma": "^5.22.0",
    "tailwindcss": "^3.4.15",
    "tsx": "^4.19.2",
    "typescript": "^5.6.3",
    "vitest": "^2.1.5"
  },
  "prisma": {
    "seed": "tsx prisma/seed.ts"
  }
}
```

- [ ] **Step 2: Create TypeScript and Next.js config files**

`tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2017",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": false,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

`next-env.d.ts`:

```ts
/// <reference types="next" />
/// <reference types="next/image-types/global" />
```

`next.config.ts`:

```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {};

export default nextConfig;
```

- [ ] **Step 3: Create Tailwind config files**

`postcss.config.mjs`:

```js
const config = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};

export default config;
```

`tailwind.config.ts`:

```ts
import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./features/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-poppins)", "Poppins", "sans-serif"],
      },
      colors: {
        brand: {
          navy: "#17345f",
          blue: "#2e5ba8",
          gold: "#e8a020",
          bg: "#f5f7fb",
          panel: "#ffffff",
          line: "#dfe6f2",
          text: "#1f2937",
          muted: "#6b778a",
          green: "#207a59",
          amber: "#b77812",
          red: "#b94b4b"
        }
      },
      borderRadius: {
        panel: "1.25rem"
      }
    },
  },
  plugins: [],
};

export default config;
```

- [ ] **Step 4: Create env and Docker files**

`.env.example`:

```env
DATABASE_URL="postgresql://serkan:serkan@localhost:5432/serkan_gul?schema=public"
```

`docker-compose.yml`:

```yaml
services:
  db:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER: serkan
      POSTGRES_PASSWORD: serkan
      POSTGRES_DB: serkan_gul
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data

volumes:
  postgres_data:
```

- [ ] **Step 5: Create test config files**

`vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./tests/setup.ts"],
  },
  resolve: {
    alias: {
      "@": new URL(".", import.meta.url).pathname,
    },
  },
});
```

`tests/setup.ts`:

```ts
import "@testing-library/jest-dom/vitest";
```

`playwright.config.ts`:

```ts
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  retries: 0,
  use: {
    baseURL: "http://127.0.0.1:3000",
    trace: "on-first-retry",
  },
  webServer: {
    command: "npm run dev",
    url: "http://127.0.0.1:3000",
    reuseExistingServer: true,
    timeout: 120_000,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
```

- [ ] **Step 6: Create `.gitignore`**

```gitignore
node_modules
.next
coverage
playwright-report
test-results
.env
.env.local
.superpowers
postgres_data
```

- [ ] **Step 7: Install dependencies**

Run: `npm install`

Expected: `package-lock.json` is created and install exits `0`.

- [ ] **Step 8: Verify scaffold config**

Run: `npm run typecheck`

Expected: exits `0` once app files exist in Task 2. If run before Task 2, expect Next.js missing app file errors.

Checkpoint: do not commit because this workspace is not a git repo and no commit was requested.

---

### Task 2: App Shell and Shared UI

**Files:**
- Create: `app/globals.css`
- Create: `app/layout.tsx`
- Create: `app/page.tsx`
- Create: `components/app-shell.tsx`
- Create: `components/button.tsx`
- Create: `components/badge.tsx`
- Create: `components/panel.tsx`

- [ ] **Step 1: Create global styles**

`app/globals.css`:

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  --font-poppins: "Poppins";
}

* {
  box-sizing: border-box;
}

html,
body {
  margin: 0;
  min-height: 100%;
  background: #f5f7fb;
  color: #1f2937;
  font-family: var(--font-poppins), Poppins, sans-serif;
}

body {
  font-style: normal;
}

a {
  color: inherit;
  text-decoration: none;
}

button,
input,
select,
textarea {
  font: inherit;
}
```

- [ ] **Step 2: Create root layout with Poppins**

`app/layout.tsx`:

```tsx
import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";

const poppins = Poppins({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-poppins",
});

export const metadata: Metadata = {
  title: "Serkan Gül Sistemi",
  description: "Teşvik ve destek danışmanlığı rapor otomasyonu",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" className={poppins.variable}>
      <body>{children}</body>
    </html>
  );
}
```

- [ ] **Step 3: Create shared components**

`components/button.tsx`:

```tsx
import type { ButtonHTMLAttributes } from "react";

type ButtonVariant = "primary" | "secondary" | "gold" | "danger";

const variantClass: Record<ButtonVariant, string> = {
  primary: "bg-brand-navy text-white border-brand-navy",
  secondary: "bg-white text-brand-navy border-brand-line",
  gold: "bg-brand-gold text-[#322405] border-brand-gold",
  danger: "bg-[#fff0f0] text-brand-red border-[#f2caca]",
};

export function Button({
  className = "",
  variant = "primary",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return (
    <button
      className={`inline-flex items-center justify-center rounded-xl border px-4 py-2.5 text-sm font-extrabold transition hover:opacity-90 ${variantClass[variant]} ${className}`}
      {...props}
    />
  );
}
```

`components/badge.tsx`:

```tsx
type BadgeTone = "blue" | "green" | "amber" | "red" | "gray";

const toneClass: Record<BadgeTone, string> = {
  blue: "bg-[#eaf1ff] text-brand-navy",
  green: "bg-[#eaf8f2] text-brand-green",
  amber: "bg-[#fff5df] text-brand-amber",
  red: "bg-[#fff0f0] text-brand-red",
  gray: "bg-[#f1f4f8] text-brand-muted",
};

export function Badge({ children, tone = "blue" }: { children: React.ReactNode; tone?: BadgeTone }) {
  return (
    <span className={`inline-flex w-fit items-center rounded-full px-2.5 py-1 text-xs font-extrabold ${toneClass[tone]}`}>
      {children}
    </span>
  );
}
```

`components/panel.tsx`:

```tsx
export function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <section className={`overflow-hidden rounded-panel border border-brand-line bg-white ${className}`}>{children}</section>;
}

export function PanelHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <header className="flex items-center justify-between gap-3 border-b border-brand-line px-5 py-4">
      <div>
        <h2 className="m-0 text-lg font-extrabold tracking-[-0.02em] text-brand-navy">{title}</h2>
        {subtitle ? <p className="mt-1 text-xs font-bold text-brand-muted">{subtitle}</p> : null}
      </div>
      {action}
    </header>
  );
}
```

`components/app-shell.tsx`:

```tsx
import Link from "next/link";

const navItems = [
  { href: "/", label: "Dashboard" },
  { href: "/customers", label: "Müşteriler" },
  { href: "/settings", label: "Ayarlar" },
  { href: "/audit", label: "Denetim" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen grid-cols-[248px_1fr] bg-brand-bg max-lg:grid-cols-1">
      <aside className="flex flex-col gap-7 bg-brand-navy p-6 text-white">
        <div>
          <strong className="block text-xl font-extrabold tracking-[-0.02em]">Serkan Gül Sistemi</strong>
          <span className="text-xs font-semibold text-[#b9c7dc]">Teşvik ve destek raporları</span>
        </div>
        <nav className="grid gap-2">
          {navItems.map((item) => (
            <Link key={item.href} href={item.href} className="rounded-xl px-3 py-2.5 text-sm font-bold text-[#dce6f6] hover:bg-white/10 hover:text-white">
              {item.label}
            </Link>
          ))}
        </nav>
      </aside>
      <main className="p-7 max-md:p-4">{children}</main>
    </div>
  );
}
```

- [ ] **Step 4: Create temporary dashboard page**

`app/page.tsx`:

```tsx
import { AppShell } from "@/components/app-shell";
import { Panel, PanelHeader } from "@/components/panel";

export default function HomePage() {
  return (
    <AppShell>
      <div className="grid gap-5">
        <div>
          <h1 className="m-0 text-3xl font-extrabold tracking-[-0.04em] text-brand-navy">Mayıs 2026 Kontrol Paneli</h1>
          <p className="mt-1 text-sm font-semibold text-brand-muted">Rapor üretim çekirdeği kuruluyor.</p>
        </div>
        <Panel>
          <PanelHeader title="Milestone Durumu" subtitle="DB ve rapor modülleri sonraki görevlerde bağlanacak" />
          <div className="p-5 text-sm font-semibold text-brand-muted">Müşteri, rapor, DOCX ve audit akışı bu ekrana bağlanacak.</div>
        </Panel>
      </div>
    </AppShell>
  );
}
```

- [ ] **Step 5: Verify UI scaffold**

Run: `npm run typecheck`

Expected: exits `0`.

Run: `npm run lint`

Expected: exits `0`.

Checkpoint: report changed files; do not commit unless explicitly requested.

---

### Task 3: Prisma Schema and Seed Data

**Files:**
- Create: `prisma/schema.prisma`
- Create: `prisma/seed.ts`
- Modify: `.env` local copy from `.env.example`

- [ ] **Step 1: Create Prisma schema**

`prisma/schema.prisma`:

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum CustomerStatus {
  AKTIF
  PASIF
}

enum SourceType {
  MANUAL
  STUB_AI
  STUB_INGEST
  DOCX
  UI
}

enum ActorType {
  USER
  AI
}

enum EarningApprovalStatus {
  ONAYLANDI
  DEGERLENDIRMEDE
  BEKLEMEDE
  REDDEDILDI
  KAPSAM_DISI
  IPTAL
}

model User {
  id        String   @id @default(cuid())
  email     String   @unique
  name      String
  role      String   @default("owner")
  createdAt DateTime @default(now())

  auditEntries AuditLog[]
}

model Customer {
  id                    String         @id @default(cuid())
  companyName           String
  contactName           String?
  email                 String?
  phone                 String?
  sector                String?
  taxNumber             String?
  registryNumber        String?
  contractStartDate     DateTime?
  status                CustomerStatus @default(AKTIF)
  matchingHints         Json?
  archivedAt            DateTime?
  hardDeleteScheduledAt DateTime?
  createdAt             DateTime       @default(now())
  updatedAt             DateTime       @updatedAt

  reports   Report[]
  earnings  Earning[]
  documents Document[]

  @@index([status])
  @@index([archivedAt])
}

model Report {
  id              String    @id @default(cuid())
  customerId      String
  period          String
  reportNo        String    @unique
  reportDate      DateTime
  reportingPeriod String    @default("Aylık")
  advisorNote     String?
  isPrimary       Boolean   @default(false)
  version         Int       @default(1)
  finalizedAt     DateTime?
  earningSnapshot Json?
  archivedAt      DateTime?
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt

  customer     Customer      @relation(fields: [customerId], references: [id], onDelete: Cascade)
  processItems ProcessItem[]
  nextSteps    NextStep[]
  documents    Document[]

  @@index([customerId, period])
  @@index([isPrimary])
}

model ProcessItem {
  id           String     @id @default(cuid())
  reportId     String
  categoryId   String
  statusId     String
  title        String
  description  String?
  order        Int        @default(0)
  dueDate      DateTime?
  appliedDate  DateTime?
  expectedDate DateTime?
  source       SourceType @default(MANUAL)
  aiSourceRef  String?
  createdAt    DateTime   @default(now())
  updatedAt    DateTime   @updatedAt

  report   Report            @relation(fields: [reportId], references: [id], onDelete: Cascade)
  category ProcessCategory   @relation(fields: [categoryId], references: [id])
  status   ProcessStatusType @relation(fields: [statusId], references: [id])

  @@index([reportId, order])
  @@index([statusId])
}

model Earning {
  id                String                @id @default(cuid())
  customerId        String
  programName       String
  applicationDate   DateTime?
  approvalStatus    EarningApprovalStatus
  amount            Decimal?              @db.Decimal(14, 2)
  currency          String                @default("TRY")
  description       String?
  order             Int                   @default(0)
  createdAt         DateTime              @default(now())
  updatedAt         DateTime              @updatedAt

  customer Customer @relation(fields: [customerId], references: [id], onDelete: Cascade)

  @@index([customerId, order])
}

model NextStep {
  id          String    @id @default(cuid())
  reportId    String
  description String
  order       Int       @default(0)
  dueDate     DateTime?
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt

  report Report @relation(fields: [reportId], references: [id], onDelete: Cascade)

  @@index([reportId, order])
}

model ProcessCategory {
  id        String    @id @default(cuid())
  key       String    @unique
  label     String
  order     Int       @default(0)
  isSystem  Boolean   @default(false)
  deletedAt DateTime?
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt

  processItems ProcessItem[]
}

model ProcessStatusType {
  id        String    @id @default(cuid())
  key       String    @unique
  label     String
  color     String
  icon      String?
  order     Int       @default(0)
  isSystem  Boolean   @default(false)
  deletedAt DateTime?
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt

  processItems ProcessItem[]
}

model Document {
  id            String     @id @default(cuid())
  customerId    String?
  reportId      String?
  filename      String
  contentType   String
  sizeBytes     Int
  storageRef    String
  sourceType    SourceType @default(MANUAL)
  extractedText String?
  archivedAt    DateTime?
  uploadedAt    DateTime   @default(now())

  customer Customer? @relation(fields: [customerId], references: [id], onDelete: SetNull)
  report   Report?   @relation(fields: [reportId], references: [id], onDelete: SetNull)
}

model AuditLog {
  id         String    @id @default(cuid())
  timestamp  DateTime  @default(now())
  actorType  ActorType
  actorId    String?
  action     String
  entityType String
  entityId   String
  beforeJson Json?
  afterJson  Json?
  sourceType SourceType
  sourceRef  String?

  actor User? @relation(fields: [actorId], references: [id], onDelete: SetNull)

  @@index([timestamp])
  @@index([entityType, entityId])
  @@index([actorType])
}
```

- [ ] **Step 2: Create seed data**

`prisma/seed.ts`:

```ts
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
      },
      {
        customerId: customer.id,
        programName: "TÜBİTAK 1507",
        approvalStatus: EarningApprovalStatus.DEGERLENDIRMEDE,
        amount: "750000",
        description: "Kurul değerlendirmesi devam etmektedir.",
        order: 2,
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
```

- [ ] **Step 3: Start DB and migrate**

Run: `cp .env.example .env`

Expected: `.env` exists locally and is ignored by git.

Run: `npm run db:up`

Expected: Postgres container starts.

Run: `npm run prisma:migrate -- --name init`

Expected: migration is created and Prisma Client generated.

Run: `npm run prisma:seed`

Expected: seed exits `0`.

- [ ] **Step 4: Verify Prisma schema**

Run: `npx prisma validate`

Expected: `The schema at prisma/schema.prisma is valid`.

Checkpoint: report changed files and DB status; do not commit unless explicitly requested.

---

### Task 4: Domain Constants, Formatters, and Validation

**Files:**
- Create: `lib/db/client.ts`
- Create: `lib/domain/constants.ts`
- Create: `lib/domain/format.ts`
- Create: `lib/domain/validation.ts`
- Create: `tests/domain/format.test.ts`
- Create: `tests/domain/validation.test.ts`

- [ ] **Step 1: Create Prisma client singleton**

`lib/db/client.ts`:

```ts
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
```

- [ ] **Step 2: Create constants**

`lib/domain/constants.ts`:

```ts
export const SOURCE_LABELS = {
  MANUAL: "Manuel",
  STUB_AI: "AI Stub",
  STUB_INGEST: "Mail Stub",
  DOCX: "DOCX",
  UI: "UI",
} as const;

export const STATUS_COLOR_TO_BADGE_TONE = {
  green: "green",
  amber: "amber",
  blue: "blue",
  red: "red",
  gray: "gray",
} as const;

export const DOCX_PALETTE = {
  navy: "1B3A6B",
  navyLight: "2E5BA8",
  gold: "E8A020",
  lightBg: "EEF3FB",
  white: "FFFFFF",
  altRow: "F5F8FF",
  grayText: "5A6070",
  green: "1F9D66",
  amber: "C78214",
  blue: "2E5BA8",
  red: "C84B4B",
  gray: "8A94A6",
} as const;
```

- [ ] **Step 3: Create format helpers**

`lib/domain/format.ts`:

```ts
const trDateFormatter = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium" });
const trMoneyFormatter = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 });

export function formatDate(value: Date | string | null | undefined) {
  if (!value) return "-";
  return trDateFormatter.format(new Date(value));
}

export function formatMoney(value: number | string | null | undefined) {
  if (value === null || value === undefined || value === "") return "Boş";
  return trMoneyFormatter.format(Number(value));
}

export function slugifyTurkish(input: string) {
  const map: Record<string, string> = {
    ç: "c",
    Ç: "C",
    ğ: "g",
    Ğ: "G",
    ı: "i",
    I: "I",
    İ: "I",
    ö: "o",
    Ö: "O",
    ş: "s",
    Ş: "S",
    ü: "u",
    Ü: "U",
  };

  return input
    .split("")
    .map((char) => map[char] ?? char)
    .join("")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
```

- [ ] **Step 4: Create Zod validation schemas**

`lib/domain/validation.ts`:

```ts
import { z } from "zod";

export const customerSchema = z.object({
  companyName: z.string().trim().min(1, "Şirket adı zorunludur"),
  contactName: z.string().trim().optional(),
  email: z.string().trim().email("Geçerli e-posta girin").optional().or(z.literal("")),
  phone: z.string().trim().optional(),
  sector: z.string().trim().optional(),
  taxNumber: z.string().trim().optional(),
  registryNumber: z.string().trim().optional(),
});

export const reportSchema = z.object({
  customerId: z.string().min(1),
  period: z.string().regex(/^\d{4}-\d{2}$/, "Dönem YYYY-MM formatında olmalıdır"),
  reportDate: z.coerce.date(),
  advisorNote: z.string().optional(),
});

export const processItemSchema = z.object({
  reportId: z.string().min(1),
  categoryId: z.string().min(1, "Kategori zorunludur"),
  statusId: z.string().min(1, "Durum zorunludur"),
  title: z.string().trim().min(1, "Başlık zorunludur"),
  description: z.string().trim().optional(),
  dueDate: z.coerce.date().optional().or(z.literal("")),
  appliedDate: z.coerce.date().optional().or(z.literal("")),
  expectedDate: z.coerce.date().optional().or(z.literal("")),
});

export const earningSchema = z.object({
  customerId: z.string().min(1),
  programName: z.string().trim().min(1, "Program adı zorunludur"),
  approvalStatus: z.enum(["ONAYLANDI", "DEGERLENDIRMEDE", "BEKLEMEDE", "REDDEDILDI", "KAPSAM_DISI", "IPTAL"]),
  amount: z.string().trim().optional(),
  currency: z.string().default("TRY"),
  description: z.string().trim().optional(),
});
```

- [ ] **Step 5: Add formatter tests**

`tests/domain/format.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { formatMoney, slugifyTurkish } from "@/lib/domain/format";

describe("formatMoney", () => {
  it("distinguishes empty and zero amounts", () => {
    expect(formatMoney(null)).toBe("Boş");
    expect(formatMoney(0)).toBe("₺0");
  });
});

describe("slugifyTurkish", () => {
  it("converts Turkish company names to ASCII slugs", () => {
    expect(slugifyTurkish("ABC Teknoloji A.Ş.")).toBe("abc-teknoloji-a-s");
  });
});
```

`tests/domain/validation.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { customerSchema, reportSchema } from "@/lib/domain/validation";

describe("customerSchema", () => {
  it("requires companyName", () => {
    const result = customerSchema.safeParse({ companyName: "" });
    expect(result.success).toBe(false);
  });
});

describe("reportSchema", () => {
  it("requires YYYY-MM period", () => {
    const result = reportSchema.safeParse({ customerId: "c1", period: "Mayıs", reportDate: "2026-05-20" });
    expect(result.success).toBe(false);
  });
});
```

- [ ] **Step 6: Run domain tests**

Run: `npm test -- tests/domain/format.test.ts tests/domain/validation.test.ts`

Expected: all tests pass.

Checkpoint: report changed files; do not commit unless explicitly requested.

---

### Task 5: Audit Helper

**Files:**
- Create: `lib/audit/audit.ts`
- Create: `tests/audit/audit.test.ts`

- [ ] **Step 1: Write audit helper test**

`tests/audit/audit.test.ts`:

```ts
import { describe, expect, it, vi } from "vitest";
import { buildAuditPayload } from "@/lib/audit/audit";

describe("buildAuditPayload", () => {
  it("creates append-only audit payload with before and after JSON", () => {
    const payload = buildAuditPayload({
      actorType: "USER",
      actorId: "user_1",
      action: "update",
      entityType: "Customer",
      entityId: "customer_1",
      beforeJson: { companyName: "Old" },
      afterJson: { companyName: "New" },
      sourceType: "UI",
    });

    expect(payload).toMatchObject({
      actorType: "USER",
      actorId: "user_1",
      action: "update",
      entityType: "Customer",
      entityId: "customer_1",
      beforeJson: { companyName: "Old" },
      afterJson: { companyName: "New" },
      sourceType: "UI",
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/audit/audit.test.ts`

Expected: FAIL with missing module or missing export.

- [ ] **Step 3: Implement audit helper**

`lib/audit/audit.ts`:

```ts
import type { ActorType, Prisma, SourceType } from "@prisma/client";
import { prisma } from "@/lib/db/client";

type AuditInput = {
  actorType: ActorType;
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  beforeJson?: unknown;
  afterJson?: unknown;
  sourceType: SourceType;
  sourceRef?: string | null;
};

function toAuditJson(value: unknown): Prisma.InputJsonValue | undefined {
  if (value === undefined || value === null) return undefined;
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

export function buildAuditPayload(input: AuditInput) {
  return {
    actorType: input.actorType,
    actorId: input.actorId ?? null,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    beforeJson: toAuditJson(input.beforeJson),
    afterJson: toAuditJson(input.afterJson),
    sourceType: input.sourceType,
    sourceRef: input.sourceRef ?? null,
  };
}

export async function writeAudit(input: AuditInput) {
  return prisma.auditLog.create({ data: buildAuditPayload(input) });
}
```

- [ ] **Step 4: Run audit test**

Run: `npm test -- tests/audit/audit.test.ts`

Expected: PASS.

Checkpoint: report changed files; do not commit unless explicitly requested.

---

### Task 6: Report Numbering and Snapshot Services

**Files:**
- Create: `lib/reports/report-number.ts`
- Create: `lib/reports/snapshot.ts`
- Create: `tests/reports/report-number.test.ts`
- Create: `tests/reports/snapshot.test.ts`

- [ ] **Step 1: Add report number tests**

`tests/reports/report-number.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { nextReportNo } from "@/lib/reports/report-number";

describe("nextReportNo", () => {
  it("generates the first number for a period", () => {
    expect(nextReportNo("2026-05", [])).toBe("2026-05-001");
  });

  it("increments existing period numbers", () => {
    expect(nextReportNo("2026-05", ["2026-05-001", "2026-05-014"])).toBe("2026-05-015");
  });
});
```

- [ ] **Step 2: Implement report number helper**

`lib/reports/report-number.ts`:

```ts
export function nextReportNo(period: string, existingReportNos: string[]) {
  const max = existingReportNos.reduce((currentMax, reportNo) => {
    const match = reportNo.match(new RegExp(`^${period}-(\\d{3})$`));
    if (!match) return currentMax;
    return Math.max(currentMax, Number(match[1]));
  }, 0);

  return `${period}-${String(max + 1).padStart(3, "0")}`;
}
```

- [ ] **Step 3: Add snapshot tests**

`tests/reports/snapshot.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { buildEarningSnapshot } from "@/lib/reports/snapshot";

describe("buildEarningSnapshot", () => {
  it("serializes earnings for report freezing", () => {
    const snapshot = buildEarningSnapshot([
      {
        id: "e1",
        programName: "KOSGEB",
        approvalStatus: "ONAYLANDI",
        amount: "500000",
        currency: "TRY",
        description: "Onaylandı",
        order: 1,
      },
    ]);

    expect(snapshot).toEqual([
      {
        id: "e1",
        programName: "KOSGEB",
        approvalStatus: "ONAYLANDI",
        amount: "500000",
        currency: "TRY",
        description: "Onaylandı",
        order: 1,
      },
    ]);
  });
});
```

- [ ] **Step 4: Implement snapshot helper**

`lib/reports/snapshot.ts`:

```ts
import type { EarningApprovalStatus } from "@prisma/client";

export type EarningSnapshotItem = {
  id: string;
  programName: string;
  approvalStatus: EarningApprovalStatus | string;
  amount: string | null;
  currency: string;
  description: string | null;
  order: number;
};

export function buildEarningSnapshot(earnings: EarningSnapshotItem[]) {
  return earnings
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((earning) => ({
      id: earning.id,
      programName: earning.programName,
      approvalStatus: earning.approvalStatus,
      amount: earning.amount,
      currency: earning.currency,
      description: earning.description,
      order: earning.order,
    }));
}
```

- [ ] **Step 5: Run report service tests**

Run: `npm test -- tests/reports/report-number.test.ts tests/reports/snapshot.test.ts`

Expected: PASS.

Checkpoint: report changed files; do not commit unless explicitly requested.

---

### Task 7: Customer CRUD and Pages

**Files:**
- Create: `features/customers/actions.ts`
- Create: `features/customers/customer-form.tsx`
- Create: `features/customers/customer-list.tsx`
- Create: `app/customers/page.tsx`
- Create: `app/customers/[customerId]/page.tsx`

- [ ] **Step 1: Create customer actions**

`features/customers/actions.ts`:

```ts
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/client";
import { customerSchema } from "@/lib/domain/validation";
import { writeAudit } from "@/lib/audit/audit";

const actorId = null;

export async function createCustomer(formData: FormData) {
  const parsed = customerSchema.parse(Object.fromEntries(formData));
  const customer = await prisma.customer.create({ data: parsed });
  await writeAudit({ actorType: "USER", actorId, action: "create", entityType: "Customer", entityId: customer.id, afterJson: customer, sourceType: "UI" });
  revalidatePath("/customers");
  return customer.id;
}

export async function updateCustomer(customerId: string, formData: FormData) {
  const parsed = customerSchema.parse(Object.fromEntries(formData));
  const before = await prisma.customer.findUniqueOrThrow({ where: { id: customerId } });
  const customer = await prisma.customer.update({ where: { id: customerId }, data: parsed });
  await writeAudit({ actorType: "USER", actorId, action: "update", entityType: "Customer", entityId: customer.id, beforeJson: before, afterJson: customer, sourceType: "UI" });
  revalidatePath("/customers");
  revalidatePath(`/customers/${customerId}`);
}

export async function archiveCustomer(customerId: string) {
  const before = await prisma.customer.findUniqueOrThrow({ where: { id: customerId } });
  const archivedAt = new Date();
  const customer = await prisma.customer.update({
    where: { id: customerId },
    data: { archivedAt, hardDeleteScheduledAt: new Date(archivedAt.getTime() + 30 * 24 * 60 * 60 * 1000) },
  });
  await writeAudit({ actorType: "USER", actorId, action: "archive", entityType: "Customer", entityId: customer.id, beforeJson: before, afterJson: customer, sourceType: "UI" });
  revalidatePath("/customers");
}

export async function restoreCustomer(customerId: string) {
  const before = await prisma.customer.findUniqueOrThrow({ where: { id: customerId } });
  const customer = await prisma.customer.update({ where: { id: customerId }, data: { archivedAt: null, hardDeleteScheduledAt: null } });
  await writeAudit({ actorType: "USER", actorId, action: "restore", entityType: "Customer", entityId: customer.id, beforeJson: before, afterJson: customer, sourceType: "UI" });
  revalidatePath("/customers");
}
```

- [ ] **Step 2: Create customer form and list components**

`features/customers/customer-form.tsx`:

```tsx
import { Button } from "@/components/button";

export function CustomerForm({ action }: { action: (formData: FormData) => Promise<unknown> }) {
  return (
    <form action={action} className="grid gap-3 rounded-panel border border-brand-line bg-white p-4">
      <input name="companyName" required placeholder="Şirket adı" className="rounded-xl border border-brand-line px-3 py-2 text-sm font-semibold" />
      <input name="contactName" placeholder="Yetkili kişi" className="rounded-xl border border-brand-line px-3 py-2 text-sm font-semibold" />
      <input name="email" placeholder="E-posta" className="rounded-xl border border-brand-line px-3 py-2 text-sm font-semibold" />
      <input name="sector" placeholder="Sektör" className="rounded-xl border border-brand-line px-3 py-2 text-sm font-semibold" />
      <Button type="submit">Müşteri Ekle</Button>
    </form>
  );
}
```

`features/customers/customer-list.tsx`:

```tsx
import Link from "next/link";
import { Badge } from "@/components/badge";

type CustomerRow = {
  id: string;
  companyName: string;
  sector: string | null;
  archivedAt: Date | null;
  reports: { period: string; finalizedAt: Date | null }[];
};

export function CustomerList({ customers }: { customers: CustomerRow[] }) {
  return (
    <div className="overflow-hidden rounded-panel border border-brand-line bg-white">
      <table className="w-full border-collapse text-left text-sm">
        <thead className="bg-[#fbfdff] text-xs font-extrabold uppercase tracking-[0.06em] text-brand-muted">
          <tr><th className="p-4">Müşteri</th><th className="p-4">Son Rapor</th><th className="p-4">Durum</th></tr>
        </thead>
        <tbody>
          {customers.map((customer) => {
            const latest = customer.reports[0];
            return (
              <tr key={customer.id} className="border-t border-brand-line">
                <td className="p-4"><Link href={`/customers/${customer.id}`} className="font-extrabold text-brand-text">{customer.companyName}</Link><div className="text-xs font-semibold text-brand-muted">{customer.sector ?? "Sektör yok"}</div></td>
                <td className="p-4 font-semibold text-brand-muted">{latest?.period ?? "Rapor yok"}</td>
                <td className="p-4"><Badge tone={customer.archivedAt ? "gray" : latest?.finalizedAt ? "green" : "amber"}>{customer.archivedAt ? "Arşiv" : latest?.finalizedAt ? "DOCX indi" : "Aktif"}</Badge></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
```

- [ ] **Step 3: Create customers page**

`app/customers/page.tsx`:

```tsx
import { AppShell } from "@/components/app-shell";
import { prisma } from "@/lib/db/client";
import { createCustomer } from "@/features/customers/actions";
import { CustomerForm } from "@/features/customers/customer-form";
import { CustomerList } from "@/features/customers/customer-list";

export default async function CustomersPage() {
  const customers = await prisma.customer.findMany({
    orderBy: { companyName: "asc" },
    include: { reports: { orderBy: { reportDate: "desc" }, take: 1 } },
  });

  return (
    <AppShell>
      <div className="grid gap-5">
        <div><h1 className="text-3xl font-extrabold tracking-[-0.04em] text-brand-navy">Müşteriler</h1><p className="text-sm font-semibold text-brand-muted">Müşteri ekle, raporlara geç ve arşiv durumunu izle.</p></div>
        <CustomerForm action={createCustomer} />
        <CustomerList customers={customers} />
      </div>
    </AppShell>
  );
}
```

- [ ] **Step 4: Create customer detail page**

`app/customers/[customerId]/page.tsx`:

```tsx
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { Badge } from "@/components/badge";
import { Button } from "@/components/button";
import { Panel, PanelHeader } from "@/components/panel";
import { prisma } from "@/lib/db/client";
import { formatMoney } from "@/lib/domain/format";

export default async function CustomerDetailPage({ params }: { params: Promise<{ customerId: string }> }) {
  const { customerId } = await params;
  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
    include: { reports: { orderBy: [{ period: "desc" }, { version: "desc" }] }, earnings: { orderBy: { order: "asc" } } },
  });
  if (!customer) notFound();

  return (
    <AppShell>
      <div className="grid gap-5">
        <header className="flex items-start justify-between gap-4">
          <div><p className="text-xs font-extrabold uppercase tracking-[0.06em] text-brand-muted">Aktif müşteri</p><h1 className="text-3xl font-extrabold tracking-[-0.04em] text-brand-navy">{customer.companyName}</h1><p className="text-sm font-semibold text-brand-muted">{customer.sector ?? "Sektör girilmedi"}</p></div>
          <span className="rounded-xl border border-brand-line bg-white px-4 py-2.5 text-sm font-extrabold text-brand-navy">Yeni rapor aksiyonu Task 8'de bağlanır</span>
        </header>
        <div className="grid grid-cols-[1fr_1fr] gap-5 max-lg:grid-cols-1">
          <Panel><PanelHeader title="Raporlar" /><div className="grid gap-3 p-4">{customer.reports.map((report) => <Link key={report.id} href={`/reports/${report.id}`} className="rounded-2xl border border-brand-line p-4"><div className="flex items-center justify-between"><strong>{report.period} v{report.version}</strong><Badge tone={report.finalizedAt ? "green" : "amber"}>{report.finalizedAt ? "DOCX indi" : "Finalize değil"}</Badge></div><p className="mt-1 text-xs font-semibold text-brand-muted">{report.reportNo}</p></Link>)}</div></Panel>
          <Panel><PanelHeader title="Kazanımlar" /><div className="grid gap-3 p-4">{customer.earnings.map((earning) => <div key={earning.id} className="rounded-2xl border border-brand-line p-4"><div className="flex justify-between gap-3"><strong>{earning.programName}</strong><span className="font-extrabold text-brand-navy">{formatMoney(earning.amount?.toString())}</span></div><p className="mt-1 text-xs font-semibold text-brand-muted">{earning.approvalStatus}</p></div>)}</div></Panel>
        </div>
      </div>
    </AppShell>
  );
}
```

- [ ] **Step 5: Verify customer pages**

Run: `npm run typecheck`

Expected: PASS.

Run: `npm run lint`

Expected: PASS.

Checkpoint: manually open `/customers`; do not commit unless explicitly requested.

---

### Task 8: Report Actions and Report Editor Route

**Files:**
- Create: `features/reports/actions.ts`
- Create: `features/reports/report-tabs.tsx`
- Create: `features/reports/report-editor.tsx`
- Create: `app/reports/[reportId]/page.tsx`

- [ ] **Step 1: Create report actions**

`features/reports/actions.ts`:

```ts
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/client";
import { processItemSchema } from "@/lib/domain/validation";
import { writeAudit } from "@/lib/audit/audit";
import { nextReportNo } from "@/lib/reports/report-number";

const actorId = null;

export async function createReport(customerId: string, period: string, reportDate: Date) {
  const existingReports = await prisma.report.findMany({ where: { period }, select: { reportNo: true } });
  const customerReportsForPeriod = await prisma.report.findMany({ where: { customerId, period }, select: { version: true } });
  const report = await prisma.report.create({
    data: {
      customerId,
      period,
      reportDate,
      reportNo: nextReportNo(period, existingReports.map((item) => item.reportNo)),
      version: Math.max(0, ...customerReportsForPeriod.map((item) => item.version)) + 1,
      isPrimary: customerReportsForPeriod.length === 0,
    },
  });
  await writeAudit({ actorType: "USER", actorId, action: "create", entityType: "Report", entityId: report.id, afterJson: report, sourceType: "UI" });
  revalidatePath(`/customers/${customerId}`);
  return report.id;
}

export async function setReportAsPrimary(reportId: string) {
  const report = await prisma.report.findUniqueOrThrow({ where: { id: reportId } });
  await prisma.$transaction([
    prisma.report.updateMany({ where: { customerId: report.customerId, period: report.period }, data: { isPrimary: false } }),
    prisma.report.update({ where: { id: reportId }, data: { isPrimary: true } }),
  ]);
  await writeAudit({ actorType: "USER", actorId, action: "set_primary", entityType: "Report", entityId: reportId, beforeJson: report, afterJson: { ...report, isPrimary: true }, sourceType: "UI" });
  revalidatePath(`/reports/${reportId}`);
}

export async function addProcessItem(formData: FormData) {
  const parsed = processItemSchema.parse(Object.fromEntries(formData));
  const item = await prisma.processItem.create({
    data: {
      reportId: parsed.reportId,
      categoryId: parsed.categoryId,
      statusId: parsed.statusId,
      title: parsed.title,
      description: parsed.description,
      dueDate: parsed.dueDate instanceof Date ? parsed.dueDate : null,
      appliedDate: parsed.appliedDate instanceof Date ? parsed.appliedDate : null,
      expectedDate: parsed.expectedDate instanceof Date ? parsed.expectedDate : null,
    },
  });
  await writeAudit({ actorType: "USER", actorId, action: "create", entityType: "ProcessItem", entityId: item.id, afterJson: item, sourceType: "UI" });
  revalidatePath(`/reports/${parsed.reportId}`);
}
```

- [ ] **Step 2: Bind customer detail `Yeni Rapor` action**

Modify `app/customers/[customerId]/page.tsx` import lines:

```tsx
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createReport } from "@/features/reports/actions";
```

Add this server action after `if (!customer) notFound();`:

```tsx
  async function createMayReport() {
    "use server";
    const reportId = await createReport(customer.id, "2026-05", new Date("2026-05-20T00:00:00.000Z"));
    redirect(`/reports/${reportId}`);
  }
```

Replace the placeholder action in the page header with:

```tsx
          <form action={createMayReport}>
            <Button type="submit">Yeni Rapor</Button>
          </form>
```

- [ ] **Step 3: Create report tabs component**

`features/reports/report-tabs.tsx`:

```tsx
type CategoryTab = { id: string; label: string; count: number };

export function ReportTabs({ categories, activeCategoryId }: { categories: CategoryTab[]; activeCategoryId: string }) {
  return (
    <nav className="mt-5 grid gap-2">
      {categories.map((category) => (
        <a key={category.id} href={`?categoryId=${category.id}`} className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-extrabold ${category.id === activeCategoryId ? "bg-[#eaf1ff] text-brand-navy" : "text-brand-text"}`}>
          {category.label}<span className="text-xs text-brand-muted">{category.count}</span>
        </a>
      ))}
    </nav>
  );
}
```

- [ ] **Step 4: Create report editor component**

`features/reports/report-editor.tsx`:

```tsx
import Link from "next/link";
import { Badge } from "@/components/badge";
import { Button } from "@/components/button";
import { Panel } from "@/components/panel";
import { SOURCE_LABELS } from "@/lib/domain/constants";
import { formatDate, formatMoney } from "@/lib/domain/format";
import { addProcessItem, setReportAsPrimary } from "@/features/reports/actions";
import { ReportTabs } from "@/features/reports/report-tabs";

type ReportEditorProps = {
  report: any;
  categories: { id: string; label: string; count: number }[];
  statuses: { id: string; label: string; color: string }[];
  activeCategoryId: string;
};

export function ReportEditor({ report, categories, statuses, activeCategoryId }: ReportEditorProps) {
  const activeItems = report.processItems.filter((item: any) => item.categoryId === activeCategoryId);
  const activeCategory = categories.find((category) => category.id === activeCategoryId);

  return (
    <div className="grid min-h-screen grid-rows-[auto_1fr] bg-brand-bg">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-brand-line bg-white px-6 py-4 max-lg:flex-col max-lg:items-start">
        <div><p className="text-xs font-extrabold uppercase tracking-[0.06em] text-brand-muted">Müşteriler / {report.customer.companyName} / Rapor</p><h1 className="mt-1 text-2xl font-extrabold tracking-[-0.03em] text-brand-navy">{report.period} İlerleme Raporu</h1></div>
        <div className="flex flex-wrap gap-2"><Link href={`/reports/${report.id}/preview`}><Button variant="secondary">Önizleme</Button></Link><form action={setReportAsPrimary.bind(null, report.id)}><Button variant="secondary">Primary Yap</Button></form><Link href={`/reports/${report.id}/docx`}><Button variant="gold">DOCX İndir</Button></Link><Button>Kaydet</Button></div>
      </header>
      <main className="grid grid-cols-[236px_1fr_360px] gap-4 p-4 max-xl:grid-cols-1">
        <aside className="rounded-panel border border-brand-line bg-white p-4"><h2 className="text-base font-extrabold text-brand-navy">Rapor Bilgileri</h2><div className="mt-3 grid gap-2 text-sm"><div className="rounded-xl border border-brand-line p-3"><small className="font-extrabold uppercase text-brand-muted">Müşteri</small><strong className="block">{report.customer.companyName}</strong></div><div className="rounded-xl border border-brand-line p-3"><small className="font-extrabold uppercase text-brand-muted">Rapor No</small><strong className="block">{report.reportNo}</strong></div><div className="rounded-xl border border-brand-line p-3"><small className="font-extrabold uppercase text-brand-muted">Durum</small><strong className="block">{report.isPrimary ? "Primary" : "Versiyon"}, {report.finalizedAt ? "finalize" : "finalize değil"}</strong></div></div><ReportTabs categories={categories} activeCategoryId={activeCategoryId} /></aside>
        <Panel><div className="flex items-center justify-between gap-3 border-b border-brand-line p-5"><div><h2 className="m-0 text-xl font-extrabold text-brand-navy">{activeCategory?.label} Süreç Kalemleri</h2><p className="text-xs font-bold uppercase tracking-[0.06em] text-brand-muted">n: yeni satır, Ctrl+S: kaydet, Esc: iptal</p></div><Badge tone="green">Kaydedildi</Badge></div><div className="border-b border-brand-line bg-[#fbfdff] p-4"><form action={addProcessItem} className="grid grid-cols-[1fr_180px_180px_auto] gap-2 max-lg:grid-cols-1"><input type="hidden" name="reportId" value={report.id} /><select name="categoryId" defaultValue={activeCategoryId} className="rounded-xl border border-brand-line px-3 py-2 text-sm font-semibold">{categories.map((category) => <option key={category.id} value={category.id}>{category.label}</option>)}</select><select name="statusId" className="rounded-xl border border-brand-line px-3 py-2 text-sm font-semibold">{statuses.map((status) => <option key={status.id} value={status.id}>{status.label}</option>)}</select><input name="title" required placeholder="Başlık" className="rounded-xl border border-brand-line px-3 py-2 text-sm font-semibold" /><Button type="submit">Ekle</Button></form></div><table className="w-full border-collapse text-left text-sm"><thead className="text-xs font-extrabold uppercase tracking-[0.06em] text-brand-muted"><tr><th className="p-4">Başlık</th><th className="p-4">Durum</th><th className="p-4">Tarih</th><th className="p-4">Kaynak</th></tr></thead><tbody>{activeItems.map((item: any) => <tr key={item.id} className="border-t border-brand-line"><td className="p-4"><strong>{item.title}</strong><p className="text-xs font-semibold text-brand-muted">{item.description}</p></td><td className="p-4"><Badge tone={item.status.color === "amber" ? "amber" : item.status.color === "green" ? "green" : "blue"}>{item.status.label}</Badge></td><td className="p-4">{formatDate(item.dueDate)}</td><td className="p-4"><Badge>{SOURCE_LABELS[item.source as keyof typeof SOURCE_LABELS]}</Badge></td></tr>)}</tbody></table></Panel>
        <aside className="rounded-panel border border-brand-line bg-white p-4"><h2 className="text-base font-extrabold text-brand-navy">Rapor Önizleme</h2><div className="mt-3 rounded-2xl bg-[#fff5df] p-3 text-xs font-bold text-[#6f4b0b]">{report.finalizedAt ? "Bu rapor snapshot'tan geliyor." : "Bu rapor henüz finalize edilmedi. İlk DOCX indirmede snapshot alınacak."}</div><div className="mt-4 grid gap-3 rounded-2xl border border-brand-line bg-[#fbfdff] p-4"><strong>{report.customer.companyName}</strong><div className="flex justify-between text-sm"><span>Kazanım toplamı</span><strong>{formatMoney(report.customer.earnings.reduce((sum: number, earning: any) => sum + Number(earning.amount ?? 0), 0))}</strong></div><div className="flex justify-between text-sm"><span>Dolu kategori</span><strong>{categories.filter((category) => category.count > 0).length}</strong></div></div><Link href={`/reports/${report.id}/docx`} className="mt-4 block"><Button variant="gold" className="w-full">DOCX İndir ve Snapshot Al</Button></Link></aside>
      </main>
    </div>
  );
}
```

- [ ] **Step 5: Create report editor route**

`app/reports/[reportId]/page.tsx`:

```tsx
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db/client";
import { ReportEditor } from "@/features/reports/report-editor";

export default async function ReportPage({ params, searchParams }: { params: Promise<{ reportId: string }>; searchParams: Promise<{ categoryId?: string }> }) {
  const { reportId } = await params;
  const { categoryId } = await searchParams;
  const report = await prisma.report.findUnique({
    where: { id: reportId },
    include: {
      customer: { include: { earnings: { orderBy: { order: "asc" } } } },
      processItems: { include: { category: true, status: true }, orderBy: { order: "asc" } },
      nextSteps: { orderBy: { order: "asc" } },
    },
  });
  if (!report) notFound();
  const rawCategories = await prisma.processCategory.findMany({ where: { deletedAt: null }, orderBy: { order: "asc" } });
  const categories = rawCategories.map((category) => ({ id: category.id, label: category.label, count: report.processItems.filter((item) => item.categoryId === category.id).length }));
  const statuses = await prisma.processStatusType.findMany({ where: { deletedAt: null }, orderBy: { order: "asc" } });
  const activeCategoryId = categoryId ?? categories[0]?.id;

  return <ReportEditor report={report} categories={categories} statuses={statuses} activeCategoryId={activeCategoryId} />;
}
```

- [ ] **Step 6: Verify report editor**

Run: `npm run typecheck`

Expected: PASS.

Run: `npm run lint`

Expected: PASS.

Manual: open seeded report URL from DB and confirm layout matches `mockups/02-rapor-editoru-sade.html` direction.

Checkpoint: report changed files; do not commit unless explicitly requested.

---

### Task 9: Report Preview and Snapshot Finalization

**Files:**
- Create: `features/reports/report-preview.tsx`
- Create: `app/reports/[reportId]/preview/page.tsx`
- Modify: `features/reports/actions.ts`

- [ ] **Step 1: Add finalize/resnapshot actions**

Append to `features/reports/actions.ts`:

```ts
import { buildEarningSnapshot } from "@/lib/reports/snapshot";

export async function finalizeReport(reportId: string) {
  const report = await prisma.report.findUniqueOrThrow({ where: { id: reportId }, include: { customer: { include: { earnings: { orderBy: { order: "asc" } } } } } });
  if (report.finalizedAt && report.earningSnapshot) return report;
  const snapshot = buildEarningSnapshot(report.customer.earnings.map((earning) => ({
    id: earning.id,
    programName: earning.programName,
    approvalStatus: earning.approvalStatus,
    amount: earning.amount?.toString() ?? null,
    currency: earning.currency,
    description: earning.description,
    order: earning.order,
  })));
  const updated = await prisma.report.update({ where: { id: reportId }, data: { finalizedAt: new Date(), earningSnapshot: snapshot } });
  await writeAudit({ actorType: "USER", actorId, action: "finalize", entityType: "Report", entityId: reportId, beforeJson: report, afterJson: updated, sourceType: "DOCX" });
  revalidatePath(`/reports/${reportId}`);
  revalidatePath(`/reports/${reportId}/preview`);
  return updated;
}

export async function resnapshotReport(reportId: string) {
  const report = await prisma.report.findUniqueOrThrow({ where: { id: reportId }, include: { customer: { include: { earnings: { orderBy: { order: "asc" } } } } } });
  const snapshot = buildEarningSnapshot(report.customer.earnings.map((earning) => ({
    id: earning.id,
    programName: earning.programName,
    approvalStatus: earning.approvalStatus,
    amount: earning.amount?.toString() ?? null,
    currency: earning.currency,
    description: earning.description,
    order: earning.order,
  })));
  const updated = await prisma.report.update({ where: { id: reportId }, data: { finalizedAt: new Date(), earningSnapshot: snapshot } });
  await writeAudit({ actorType: "USER", actorId, action: "resnapshot", entityType: "Report", entityId: reportId, beforeJson: report, afterJson: updated, sourceType: "UI" });
  revalidatePath(`/reports/${reportId}`);
  revalidatePath(`/reports/${reportId}/preview`);
}
```

- [ ] **Step 2: Create preview component**

`features/reports/report-preview.tsx`:

```tsx
import Link from "next/link";
import { Button } from "@/components/button";
import { Badge } from "@/components/badge";
import { formatMoney } from "@/lib/domain/format";

export function ReportPreview({ report }: { report: any }) {
  const earnings = report.finalizedAt && Array.isArray(report.earningSnapshot) ? report.earningSnapshot : report.customer.earnings;
  const categoriesWithItems = report.processItems.reduce((map: Record<string, any[]>, item: any) => {
    map[item.category.label] = map[item.category.label] ?? [];
    map[item.category.label].push(item);
    return map;
  }, {});

  return (
    <main className="grid min-h-screen grid-cols-[310px_1fr] gap-5 bg-[#eef3fb] p-5 max-lg:grid-cols-1">
      <aside className="rounded-panel border border-brand-line bg-white p-5"><h1 className="text-2xl font-extrabold tracking-[-0.03em] text-brand-navy">{report.period} Raporu</h1><p className="mt-2 text-sm font-semibold text-brand-muted">{report.customer.companyName}</p><div className="mt-4 rounded-2xl bg-[#fff5df] p-3 text-xs font-bold text-[#6f4b0b]">{report.finalizedAt ? "Bu rapor snapshot'tan gösteriliyor." : "Bu rapor canlı kazanım listesinden gösteriliyor."}</div><Link href={`/reports/${report.id}/docx`} className="mt-4 block"><Button variant="gold" className="w-full">DOCX İndir</Button></Link><Link href={`/reports/${report.id}`} className="mt-2 block"><Button variant="secondary" className="w-full">Editöre Dön</Button></Link></aside>
      <article className="mx-auto w-full max-w-[880px] overflow-hidden rounded-xl border border-brand-line bg-white shadow-xl"><header className="flex justify-between gap-5 bg-brand-navy p-7 text-white"><div><strong className="text-xl">Serkan Gül</strong><span className="block text-xs font-semibold text-[#dce7f6]">Teşvik ve Destek Danışmanlığı</span></div><div><strong>Aylık İlerleme Raporu</strong><span className="block text-xs font-semibold text-[#dce7f6]">Gizli, yalnızca müşteri kullanımı için</span></div></header><div className="grid gap-7 p-8"><section className="border-b-4 border-brand-gold pb-5"><h2 className="text-3xl font-extrabold tracking-[-0.04em] text-brand-navy">{report.customer.companyName}</h2><p className="mt-2 text-sm font-semibold text-brand-muted">{report.period} dönemi teşvik ve destek süreçleri ilerleme raporu</p></section><section><h3 className="mb-3 text-lg font-extrabold text-brand-navy">Şimdiye Kadar Sağlanan Kazanımlar</h3><table className="w-full border-collapse overflow-hidden rounded-xl border border-brand-line text-sm"><tbody>{earnings.map((earning: any) => <tr key={earning.id} className="border-b border-brand-line"><td className="p-3 font-bold">{earning.programName}</td><td className="p-3"><Badge tone="amber">{earning.approvalStatus}</Badge></td><td className="p-3 text-right font-extrabold">{formatMoney(earning.amount)}</td></tr>)}</tbody></table></section>{Object.entries(categoriesWithItems).map(([label, items]) => <section key={label}><h3 className="mb-3 text-lg font-extrabold text-brand-navy">{label}</h3><table className="w-full border-collapse rounded-xl border border-brand-line text-sm"><tbody>{(items as any[]).map((item) => <tr key={item.id} className="border-b border-brand-line"><td className="p-3 font-bold">{item.title}</td><td className="p-3 text-brand-muted">{item.description}</td></tr>)}</tbody></table></section>)}</div></article>
    </main>
  );
}
```

- [ ] **Step 3: Create preview route**

`app/reports/[reportId]/preview/page.tsx`:

```tsx
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db/client";
import { ReportPreview } from "@/features/reports/report-preview";

export default async function ReportPreviewPage({ params }: { params: Promise<{ reportId: string }> }) {
  const { reportId } = await params;
  const report = await prisma.report.findUnique({
    where: { id: reportId },
    include: { customer: { include: { earnings: { orderBy: { order: "asc" } } } }, processItems: { include: { category: true, status: true }, orderBy: { order: "asc" } }, nextSteps: { orderBy: { order: "asc" } } },
  });
  if (!report) notFound();
  return <ReportPreview report={report} />;
}
```

- [ ] **Step 4: Verify preview**

Run: `npm run typecheck`

Expected: PASS.

Manual: open `/reports/<seed-report-id>/preview`, verify empty categories are absent.

Checkpoint: report changed files; do not commit unless explicitly requested.

---

### Task 10: DOCX Generation and Download Route

**Files:**
- Create: `lib/docx/build-report-docx.ts`
- Create: `app/reports/[reportId]/docx/route.ts`
- Create: `tests/docx/build-report-docx.test.ts`

- [ ] **Step 1: Add DOCX unit test**

`tests/docx/build-report-docx.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { buildReportDocx } from "@/lib/docx/build-report-docx";

describe("buildReportDocx", () => {
  it("returns a non-empty docx buffer", async () => {
    const buffer = await buildReportDocx({
      reportNo: "2026-05-014",
      period: "2026-05",
      reportDate: new Date("2026-05-20T00:00:00.000Z"),
      customer: { companyName: "ABC Teknoloji A.Ş.", contactName: "Ahmet Yılmaz" },
      earnings: [{ programName: "KOSGEB", approvalStatus: "ONAYLANDI", amount: "500000", description: "Onaylandı" }],
      categories: [{ label: "KOSGEB", items: [{ title: "Başvuru", status: "Değerlendirmede", description: "Kurul sonucu bekleniyor." }] }],
      nextSteps: [{ description: "Kurul sonucunu takip et", dueDate: "2026-05-22" }],
      advisorNote: "KOSGEB tarafı öne çıkarılmalıdır.",
    });

    expect(buffer.byteLength).toBeGreaterThan(1000);
  });
});
```

- [ ] **Step 2: Implement DOCX builder**

`lib/docx/build-report-docx.ts`:

```ts
import { Document, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from "docx";
import { DOCX_PALETTE } from "@/lib/domain/constants";
import { formatMoney } from "@/lib/domain/format";

type ReportDocxInput = {
  reportNo: string;
  period: string;
  reportDate: Date;
  customer: { companyName: string; contactName: string | null };
  earnings: { programName: string; approvalStatus: string; amount: string | null; description: string | null }[];
  categories: { label: string; items: { title: string; status: string; description: string | null }[] }[];
  nextSteps: { description: string; dueDate: string | null }[];
  advisorNote: string | null;
};

function heading(text: string) {
  return new Paragraph({ spacing: { before: 280, after: 120 }, children: [new TextRun({ text, bold: true, size: 28, color: DOCX_PALETTE.navy })] });
}

function cell(text: string, bold = false) {
  return new TableCell({ children: [new Paragraph({ children: [new TextRun({ text, bold, size: 20 })] })] });
}

export async function buildReportDocx(input: ReportDocxInput) {
  const earningsRows = input.earnings.map((earning) => new TableRow({ children: [cell(earning.programName), cell(earning.approvalStatus), cell(formatMoney(earning.amount)), cell(earning.description ?? "")] }));
  const categoryBlocks = input.categories.filter((category) => category.items.length > 0).flatMap((category) => [
    heading(category.label),
    new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [new TableRow({ children: [cell("Başlık", true), cell("Durum", true), cell("Açıklama", true)] }), ...category.items.map((item) => new TableRow({ children: [cell(item.title), cell(item.status), cell(item.description ?? "")] }))] }),
  ]);

  const doc = new Document({
    sections: [{
      properties: {},
      children: [
        new Paragraph({ children: [new TextRun({ text: "Serkan Gül - Aylık İlerleme Raporu", bold: true, size: 32, color: DOCX_PALETTE.navy })] }),
        new Paragraph({ children: [new TextRun({ text: `${input.customer.companyName} | ${input.period} | ${input.reportNo}`, size: 22 })] }),
        heading("Müşteri Bilgileri"),
        new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [new TableRow({ children: [cell("Müşteri", true), cell(input.customer.companyName)] }), new TableRow({ children: [cell("Yetkili", true), cell(input.customer.contactName ?? "")] })] }),
        heading("Şimdiye Kadar Sağlanan Kazanımlar"),
        new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [new TableRow({ children: [cell("Program", true), cell("Durum", true), cell("Tutar", true), cell("Açıklama", true)] }), ...earningsRows] }),
        ...categoryBlocks,
        heading("Sonraki Adımlar"),
        new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: input.nextSteps.map((step) => new TableRow({ children: [cell(step.description), cell(step.dueDate ?? "")] })) }),
        heading("Danışman Notu"),
        new Paragraph({ children: [new TextRun({ text: input.advisorNote ?? "", size: 22 })] }),
      ],
    }],
  });

  return Packer.toBuffer(doc);
}
```

- [ ] **Step 3: Create DOCX route**

`app/reports/[reportId]/docx/route.ts`:

```ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { slugifyTurkish } from "@/lib/domain/format";
import { buildReportDocx } from "@/lib/docx/build-report-docx";
import { buildEarningSnapshot } from "@/lib/reports/snapshot";
import { writeAudit } from "@/lib/audit/audit";

export async function GET(_: Request, { params }: { params: Promise<{ reportId: string }> }) {
  const { reportId } = await params;
  const report = await prisma.report.findUnique({
    where: { id: reportId },
    include: { customer: { include: { earnings: { orderBy: { order: "asc" } } } }, processItems: { include: { category: true, status: true }, orderBy: { order: "asc" } }, nextSteps: { orderBy: { order: "asc" } } },
  });
  if (!report) return new NextResponse("Rapor bulunamadı", { status: 404 });

  let reportForDownload = report;
  if (!report.finalizedAt || !report.earningSnapshot) {
    const snapshot = buildEarningSnapshot(report.customer.earnings.map((earning) => ({ id: earning.id, programName: earning.programName, approvalStatus: earning.approvalStatus, amount: earning.amount?.toString() ?? null, currency: earning.currency, description: earning.description, order: earning.order })));
    reportForDownload = await prisma.report.update({ where: { id: report.id }, data: { finalizedAt: new Date(), earningSnapshot: snapshot }, include: { customer: { include: { earnings: { orderBy: { order: "asc" } } } }, processItems: { include: { category: true, status: true }, orderBy: { order: "asc" } }, nextSteps: { orderBy: { order: "asc" } } } });
    await writeAudit({ actorType: "USER", actorId: null, action: "finalize", entityType: "Report", entityId: report.id, beforeJson: report, afterJson: reportForDownload, sourceType: "DOCX" });
  }

  const earnings = Array.isArray(reportForDownload.earningSnapshot) ? reportForDownload.earningSnapshot as any[] : reportForDownload.customer.earnings;
  const categories = Object.values(reportForDownload.processItems.reduce((map: Record<string, { label: string; items: any[] }>, item) => {
    map[item.category.label] = map[item.category.label] ?? { label: item.category.label, items: [] };
    map[item.category.label].items.push({ title: item.title, status: item.status.label, description: item.description });
    return map;
  }, {}));
  const buffer = await buildReportDocx({ reportNo: reportForDownload.reportNo, period: reportForDownload.period, reportDate: reportForDownload.reportDate, customer: reportForDownload.customer, earnings, categories, nextSteps: reportForDownload.nextSteps.map((step) => ({ description: step.description, dueDate: step.dueDate?.toISOString().slice(0, 10) ?? null })), advisorNote: reportForDownload.advisorNote });
  await writeAudit({ actorType: "USER", actorId: null, action: "generate_docx", entityType: "Report", entityId: report.id, afterJson: { reportNo: report.reportNo }, sourceType: "DOCX" });

  const filename = `${slugifyTurkish(report.customer.companyName)}_${report.period}_IlerlemeRaporu${report.version > 1 ? `_v${report.version}` : ""}.docx`;
  return new NextResponse(buffer, { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "Content-Disposition": `attachment; filename="${filename}"` } });
}
```

- [ ] **Step 4: Run DOCX test and typecheck**

Run: `npm test -- tests/docx/build-report-docx.test.ts`

Expected: PASS.

Run: `npm run typecheck`

Expected: PASS.

Manual: click DOCX link in report editor; downloaded file opens in Word or Preview-compatible app.

Checkpoint: report changed files; do not commit unless explicitly requested.

---

### Task 11: Dashboard, Settings, and Audit Pages

**Files:**
- Modify: `app/page.tsx`
- Create: `app/settings/page.tsx`
- Create: `app/audit/page.tsx`
- Create: `features/audit/audit-table.tsx`
- Create: `features/settings/settings-tables.tsx`

- [ ] **Step 1: Replace dashboard with report status widgets**

`app/page.tsx`:

```tsx
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { Badge } from "@/components/badge";
import { Panel, PanelHeader } from "@/components/panel";
import { prisma } from "@/lib/db/client";

export default async function HomePage() {
  const reports = await prisma.report.findMany({ where: { period: "2026-05" }, include: { customer: true, processItems: { include: { status: true } } }, orderBy: { updatedAt: "desc" } });
  const customers = await prisma.customer.count({ where: { archivedAt: null } });
  const finalized = reports.filter((report) => report.finalizedAt).length;
  const riskyItems = reports.flatMap((report) => report.processItems.filter((item) => ["DEVAM_EDIYOR", "DEGERLENDIRMEDE"].includes(item.status.key)).map((item) => ({ ...item, customer: report.customer, reportId: report.id })));

  return (
    <AppShell>
      <div className="grid gap-5">
        <div><h1 className="m-0 text-3xl font-extrabold tracking-[-0.04em] text-brand-navy">Mayıs 2026 Kontrol Paneli</h1><p className="mt-1 text-sm font-semibold text-brand-muted">Rapor durumu ve kritik süreçler tek ekranda.</p></div>
        <div className="grid grid-cols-4 gap-3 max-lg:grid-cols-2 max-sm:grid-cols-1">{[{ label: "Aktif müşteri", value: customers }, { label: "Rapor açık", value: reports.length }, { label: "DOCX indi", value: finalized }, { label: "Riskli kalem", value: riskyItems.length }].map((stat) => <div key={stat.label} className="rounded-panel border border-brand-line bg-white p-4"><small className="text-xs font-extrabold uppercase tracking-[0.06em] text-brand-muted">{stat.label}</small><strong className="mt-3 block text-3xl font-extrabold text-brand-navy">{stat.value}</strong></div>)}</div>
        <Panel><PanelHeader title="Öncelikli Raporlar" subtitle="Tek tıkla rapora geçiş" /><table className="w-full border-collapse text-left text-sm"><tbody>{reports.slice(0, 8).map((report) => <tr key={report.id} className="border-t border-brand-line"><td className="p-4"><Link href={`/reports/${report.id}`} className="font-extrabold text-brand-text">{report.customer.companyName}</Link><div className="text-xs font-semibold text-brand-muted">{report.reportNo}</div></td><td className="p-4"><Badge tone={report.finalizedAt ? "green" : "amber"}>{report.finalizedAt ? "DOCX indi" : "Düzenleniyor"}</Badge></td></tr>)}</tbody></table></Panel>
      </div>
    </AppShell>
  );
}
```

- [ ] **Step 2: Create settings tables component and page**

`features/settings/settings-tables.tsx`:

```tsx
import { Badge } from "@/components/badge";

export function SettingsTables({ categories, statuses }: { categories: any[]; statuses: any[] }) {
  return (
    <div className="grid grid-cols-2 gap-5 max-lg:grid-cols-1">
      <section className="rounded-panel border border-brand-line bg-white p-4"><h2 className="text-lg font-extrabold text-brand-navy">Kategoriler</h2><div className="mt-3 grid gap-2">{categories.map((category) => <div key={category.id} className="flex justify-between rounded-xl border border-brand-line p-3"><strong>{category.label}</strong><Badge tone={category.deletedAt ? "gray" : "blue"}>{category.isSystem ? "Sistem" : "Özel"}</Badge></div>)}</div></section>
      <section className="rounded-panel border border-brand-line bg-white p-4"><h2 className="text-lg font-extrabold text-brand-navy">Durumlar</h2><div className="mt-3 grid gap-2">{statuses.map((status) => { const tone = (["blue", "green", "amber", "red", "gray"].includes(status.color) ? status.color : "gray") as "blue" | "green" | "amber" | "red" | "gray"; return <div key={status.id} className="flex justify-between rounded-xl border border-brand-line p-3"><strong>{status.label}</strong><Badge tone={tone}>{status.color}</Badge></div>; })}</div></section>
    </div>
  );
}
```

`app/settings/page.tsx`:

```tsx
import { AppShell } from "@/components/app-shell";
import { prisma } from "@/lib/db/client";
import { SettingsTables } from "@/features/settings/settings-tables";

export default async function SettingsPage() {
  const [categories, statuses] = await Promise.all([prisma.processCategory.findMany({ orderBy: { order: "asc" } }), prisma.processStatusType.findMany({ orderBy: { order: "asc" } })]);
  return <AppShell><div className="grid gap-5"><div><h1 className="text-3xl font-extrabold tracking-[-0.04em] text-brand-navy">Ayarlar</h1><p className="text-sm font-semibold text-brand-muted">Kategori ve durum seed verileri.</p></div><SettingsTables categories={categories} statuses={statuses} /></div></AppShell>;
}
```

- [ ] **Step 3: Create audit page**

`features/audit/audit-table.tsx`:

```tsx
import { formatDate } from "@/lib/domain/format";

export function AuditTable({ entries }: { entries: any[] }) {
  return <div className="overflow-hidden rounded-panel border border-brand-line bg-white"><table className="w-full border-collapse text-left text-sm"><thead className="bg-[#fbfdff] text-xs font-extrabold uppercase tracking-[0.06em] text-brand-muted"><tr><th className="p-4">Zaman</th><th className="p-4">Aksiyon</th><th className="p-4">Entity</th><th className="p-4">Kaynak</th></tr></thead><tbody>{entries.map((entry) => <tr key={entry.id} className="border-t border-brand-line"><td className="p-4 font-semibold text-brand-muted">{formatDate(entry.timestamp)}</td><td className="p-4 font-extrabold">{entry.action}</td><td className="p-4">{entry.entityType}</td><td className="p-4">{entry.sourceType}</td></tr>)}</tbody></table></div>;
}
```

`app/audit/page.tsx`:

```tsx
import { AppShell } from "@/components/app-shell";
import { prisma } from "@/lib/db/client";
import { AuditTable } from "@/features/audit/audit-table";

export default async function AuditPage() {
  const entries = await prisma.auditLog.findMany({ orderBy: { timestamp: "desc" }, take: 100 });
  return <AppShell><div className="grid gap-5"><div><h1 className="text-3xl font-extrabold tracking-[-0.04em] text-brand-navy">Denetim Kayıtları</h1><p className="text-sm font-semibold text-brand-muted">Append-only yazma işlemi geçmişi.</p></div><AuditTable entries={entries} /></div></AppShell>;
}
```

- [ ] **Step 4: Verify supporting pages**

Run: `npm run typecheck`

Expected: PASS.

Run: `npm run lint`

Expected: PASS.

Checkpoint: report changed files; do not commit unless explicitly requested.

---

### Task 12: Smoke Test and Final Verification

**Files:**
- Create: `e2e/report-core.spec.ts`

- [ ] **Step 1: Create Playwright smoke test**

`e2e/report-core.spec.ts`:

```ts
import { expect, test } from "@playwright/test";

test("report core smoke flow", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Mayıs 2026 Kontrol Paneli" })).toBeVisible();

  await page.goto("/customers");
  await expect(page.getByRole("heading", { name: "Müşteriler" })).toBeVisible();
  await expect(page.getByText("ABC Teknoloji A.Ş.")).toBeVisible();

  await page.getByText("ABC Teknoloji A.Ş.").click();
  await expect(page.getByRole("heading", { name: "ABC Teknoloji A.Ş." })).toBeVisible();
  await page.getByText("2026-05 v1").click();
  await expect(page.getByRole("heading", { name: "Mayıs 2026 İlerleme Raporu" })).toBeVisible();

  await page.getByRole("link", { name: "Önizleme" }).click();
  await expect(page.getByText("Aylık İlerleme Raporu")).toBeVisible();
});
```

- [ ] **Step 2: Run full verification**

Run: `npm run lint`

Expected: exits `0`.

Run: `npm run typecheck`

Expected: exits `0`.

Run: `npm test`

Expected: exits `0` with all unit/integration tests passing.

Run: `npm run test:e2e`

Expected: exits `0` with smoke test passing.

- [ ] **Step 3: Manual acceptance checklist**

Verify in browser:

- `/customers` shows seeded `ABC Teknoloji A.Ş.`.
- Customer detail shows reports and earnings.
- Report editor follows `mockups/02-rapor-editoru-sade.html`: sticky action bar, left report metadata, center process table, right preview summary.
- `source` badges show `Manuel` and `Mail Stub`.
- Preview hides empty categories.
- DOCX link downloads a `.docx` file.
- First DOCX download finalizes report and writes audit entries.
- `/audit` shows `finalize` and `generate_docx` after download.

Checkpoint: report verification outputs and any gaps; do not commit unless explicitly requested.

---

## Self-Review Checklist

- Spec coverage: customer CRUD, report CRUD base, primary/version behavior, process items, earnings snapshot, preview, DOCX, audit, settings seed data, dashboard entry points, Poppins/no italic visual direction.
- Deferred by spec: real AI chat, real inbound mail, OCR, old Word import, daily digest, export zip, PWA push, multi-user, customer portal.
- Type names used consistently: `Customer`, `Report`, `ProcessItem`, `Earning`, `NextStep`, `ProcessCategory`, `ProcessStatusType`, `AuditLog`.
- Verification commands are explicit: `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:e2e`.
- Git commits are intentionally not part of execution because the workspace is not a git repo and commits were not requested.
