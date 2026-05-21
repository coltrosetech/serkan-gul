# Editör CRUD ve Güvenli Sıralama Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the report editor, customer earnings panel, and settings tables truly editable with audit-safe CRUD and button-based ordering.

**Architecture:** Keep the existing Next.js App Router monolith and server-action write path. Add focused feature actions and small UI components; keep mutation plus audit in the same Serializable Prisma transaction; keep revalidation outside transactions.

**Tech Stack:** Next.js App Router, TypeScript, Prisma, PostgreSQL, Tailwind CSS, Zod, Vitest, React Testing Library, Playwright.

---

## Execution Notes

- The workspace is not a git repository. Do not run `git commit`, do not initialize git, and do not add commit steps.
- Follow TDD for every behavior change: write failing tests, run them and confirm the failure, implement minimal code, rerun tests.
- Preserve the selected visual direction: Poppins only, no italic, lacivert/white/light gray with controlled gold accents.
- Do not add drag-and-drop, auto-save, AI, mail ingest, or inline spreadsheet editing in this milestone.
- Keep `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, and `npm run test:e2e` green before completion.

## File Structure Map

Modify existing files:

- `lib/domain/constants.ts`: add safe status color options.
- `lib/domain/validation.ts`: add schemas for process update, earnings, categories, statuses, and move direction.
- `features/reports/actions.ts`: add process item update/delete/move actions and finalized guard.
- `features/reports/report-editor.tsx`: render process row actions, edit forms, finalized disabled state, and expanded table columns.
- `app/reports/[reportId]/page.tsx`: verify ordered process items and active category/status filters support new editor UI.
- `app/customers/[customerId]/page.tsx`: replace inline earnings display with an editable earnings panel.
- `features/settings/settings-tables.tsx`: render category/status create/update/soft-delete controls.
- `app/settings/page.tsx`: verify full category/status rows are passed to the editable settings component.
- `e2e/report-core.spec.ts`: extend smoke coverage for editable flows.

Create new files:

- `features/customers/earnings-actions.ts`: earning create/update/delete/move server actions.
- `features/customers/earnings-panel.tsx`: customer earnings CRUD UI.
- `features/settings/actions.ts`: category/status create/update/soft-delete server actions.
- `tests/customers/earnings-actions.test.ts`: earning action tests.
- `tests/customers/earnings-panel.test.tsx`: earnings UI tests.
- `tests/settings/actions.test.ts`: settings action tests.

Extend existing tests:

- `tests/domain/validation.test.ts`: new schema behavior.
- `tests/reports/actions.test.ts`: process item edit/delete/move and finalized guard.
- `tests/reports/report-editor.test.tsx`: process row actions and finalized disabled state.
- `tests/settings/settings-tables.test.tsx`: settings forms and soft-deleted state.

---

### Task 1: Validation Schemas and Safe Color Constants

**Files:**
- Modify: `lib/domain/constants.ts`
- Modify: `lib/domain/validation.ts`
- Modify: `tests/domain/validation.test.ts`

- [ ] **Step 1: Write failing validation tests**

Add these imports in `tests/domain/validation.test.ts`:

```ts
import {
  categorySchema,
  customerSchema,
  earningSchema,
  moveDirectionSchema,
  processItemSchema,
  reportSchema,
  statusSchema,
} from "@/lib/domain/validation";
```

Append these tests:

```ts
describe("moveDirectionSchema", () => {
  it("accepts only up or down", () => {
    expect(moveDirectionSchema.safeParse("up").success).toBe(true);
    expect(moveDirectionSchema.safeParse("down").success).toBe(true);
    expect(moveDirectionSchema.safeParse("left").success).toBe(false);
  });
});

describe("categorySchema", () => {
  it("requires a label", () => {
    expect(categorySchema.safeParse({ label: "" }).success).toBe(false);
    expect(categorySchema.safeParse({ label: "Başvuru" }).success).toBe(true);
  });
});

describe("statusSchema", () => {
  it("requires a safe status color", () => {
    expect(statusSchema.safeParse({ label: "Tamamlandı", color: "green" }).success).toBe(true);
    expect(statusSchema.safeParse({ label: "Bilinmeyen", color: "magenta" }).success).toBe(false);
  });
});
```

- [ ] **Step 2: Run validation tests and verify RED**

Run: `npm test -- tests/domain/validation.test.ts`

Expected: FAIL because `categorySchema`, `statusSchema`, and `moveDirectionSchema` are not exported.

- [ ] **Step 3: Add safe color constants**

Append to `lib/domain/constants.ts`:

```ts
export const STATUS_COLOR_OPTIONS = ["green", "amber", "blue", "red", "gray"] as const;

export type StatusColorOption = (typeof STATUS_COLOR_OPTIONS)[number];
```

- [ ] **Step 4: Add validation schemas**

Update the imports and append schemas in `lib/domain/validation.ts`:

```ts
import { z } from "zod";
import { STATUS_COLOR_OPTIONS } from "@/lib/domain/constants";
```

Add after `earningSchema`:

```ts
export const moveDirectionSchema = z.enum(["up", "down"]);

export const categorySchema = z.object({
  label: z.string().trim().min(1, "Kategori adı zorunludur"),
});

export const statusSchema = z.object({
  label: z.string().trim().min(1, "Durum adı zorunludur"),
  color: z.enum(STATUS_COLOR_OPTIONS),
});
```

- [ ] **Step 5: Run validation tests and verify GREEN**

Run: `npm test -- tests/domain/validation.test.ts`

Expected: PASS.

---

### Task 2: Process Item Update, Delete, and Move Actions

**Files:**
- Modify: `features/reports/actions.ts`
- Modify: `tests/reports/actions.test.ts`

- [ ] **Step 1: Extend Prisma mocks for process item actions**

In `tests/reports/actions.test.ts`, update the import from report actions:

```ts
import {
  addProcessItem,
  createReport,
  deleteProcessItem,
  finalizeReport,
  moveProcessItem,
  resnapshotReport,
  setReportAsPrimary,
  updateProcessItem,
} from "@/features/reports/actions";
```

Extend the mocked `processItem` shape:

```ts
processItem: {
  create: vi.fn(),
  delete: vi.fn(),
  findFirst: vi.fn(),
  findUnique: vi.fn(),
  findUniqueOrThrow: vi.fn(),
  update: vi.fn(),
},
```

Add constants near the current mock constants:

```ts
const processItemDelete = vi.mocked(prisma.processItem.delete);
const processItemFindFirst = vi.mocked(prisma.processItem.findFirst);
const processItemFindUnique = vi.mocked(prisma.processItem.findUnique);
const processItemFindUniqueOrThrow = vi.mocked(prisma.processItem.findUniqueOrThrow);
const processItemUpdate = vi.mocked(prisma.processItem.update);
```

Update `tx()`:

```ts
processItem: {
  create: processItemCreate,
  delete: processItemDelete,
  findFirst: processItemFindFirst,
  findUnique: processItemFindUnique,
  findUniqueOrThrow: processItemFindUniqueOrThrow,
  update: processItemUpdate,
},
```

- [ ] **Step 2: Write failing tests for update/delete/move/finalized guard**

Append these tests inside `describe("report actions", () => { ... })`:

```ts
it("updates a process item with audit in a serializable transaction", async () => {
  const before = { id: "item_1", reportId: "report_1", categoryId: "category_1", statusId: "status_1", title: "Eski", description: null, dueDate: null, appliedDate: null, expectedDate: null, report: { finalizedAt: null } };
  const after = { ...before, title: "Yeni", description: "Açıklama" };
  transaction.mockImplementationOnce(async (callback) => callback(tx() as never) as never);
  processItemFindUniqueOrThrow.mockResolvedValueOnce(before as never);
  processItemUpdate.mockResolvedValueOnce(after as never);
  const formData = new FormData();
  formData.set("processItemId", "item_1");
  formData.set("reportId", "report_1");
  formData.set("categoryId", "category_1");
  formData.set("statusId", "status_2");
  formData.set("title", "Yeni");
  formData.set("description", "Açıklama");
  formData.set("dueDate", "");

  await updateProcessItem(formData);

  expect(transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  expect(processItemUpdate).toHaveBeenCalledWith({
    where: { id: "item_1" },
    data: expect.objectContaining({ title: "Yeni", statusId: "status_2", dueDate: null }),
  });
  expect(auditCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "update", entityType: "ProcessItem", entityId: "item_1" }) });
  expect(revalidate).toHaveBeenCalledWith("/reports/report_1");
});

it("rejects process item updates when the report is finalized", async () => {
  const before = { id: "item_1", reportId: "report_1", categoryId: "category_1", statusId: "status_1", title: "Eski", description: null, dueDate: null, appliedDate: null, expectedDate: null, report: { finalizedAt: new Date("2026-05-20T00:00:00.000Z") } };
  transaction.mockImplementationOnce(async (callback) => callback(tx() as never) as never);
  processItemFindUniqueOrThrow.mockResolvedValueOnce(before as never);
  const formData = new FormData();
  formData.set("processItemId", "item_1");
  formData.set("reportId", "report_1");
  formData.set("categoryId", "category_1");
  formData.set("statusId", "status_1");
  formData.set("title", "Yeni");

  await expect(updateProcessItem(formData)).rejects.toThrow("Finalize edilmiş rapor düzenlenemez");
  expect(processItemUpdate).not.toHaveBeenCalled();
  expect(auditCreate).not.toHaveBeenCalled();
});

it("deletes a process item with audit", async () => {
  const before = { id: "item_1", reportId: "report_1", report: { finalizedAt: null } };
  transaction.mockImplementationOnce(async (callback) => callback(tx() as never) as never);
  processItemFindUniqueOrThrow.mockResolvedValueOnce(before as never);
  processItemDelete.mockResolvedValueOnce(before as never);

  await deleteProcessItem("item_1");

  expect(processItemDelete).toHaveBeenCalledWith({ where: { id: "item_1" } });
  expect(auditCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "delete", entityType: "ProcessItem", entityId: "item_1" }) });
  expect(revalidate).toHaveBeenCalledWith("/reports/report_1");
});

it("moves a process item by swapping order with its neighbor", async () => {
  const current = { id: "item_2", reportId: "report_1", categoryId: "category_1", order: 20, report: { finalizedAt: null } };
  const neighbor = { id: "item_1", reportId: "report_1", categoryId: "category_1", order: 10 };
  transaction.mockImplementationOnce(async (callback) => callback(tx() as never) as never);
  processItemFindUniqueOrThrow.mockResolvedValueOnce(current as never);
  processItemFindFirst.mockResolvedValueOnce(neighbor as never);
  processItemUpdate.mockResolvedValueOnce({ ...current, order: 10 } as never);
  processItemUpdate.mockResolvedValueOnce({ ...neighbor, order: 20 } as never);

  await moveProcessItem("item_2", "up");

  expect(processItemFindFirst).toHaveBeenCalledWith({
    where: { reportId: "report_1", categoryId: "category_1", order: { lt: 20 } },
    orderBy: { order: "desc" },
  });
  expect(processItemUpdate).toHaveBeenCalledWith({ where: { id: "item_2" }, data: { order: 10 } });
  expect(processItemUpdate).toHaveBeenCalledWith({ where: { id: "item_1" }, data: { order: 20 } });
  expect(auditCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "move", entityType: "ProcessItem", entityId: "item_2" }) });
});

it("treats process item move without a neighbor as a no-op", async () => {
  const current = { id: "item_1", reportId: "report_1", categoryId: "category_1", order: 10, report: { finalizedAt: null } };
  transaction.mockImplementationOnce(async (callback) => callback(tx() as never) as never);
  processItemFindUniqueOrThrow.mockResolvedValueOnce(current as never);
  processItemFindFirst.mockResolvedValueOnce(null);

  await moveProcessItem("item_1", "up");

  expect(processItemUpdate).not.toHaveBeenCalled();
  expect(auditCreate).not.toHaveBeenCalled();
  expect(revalidate).toHaveBeenCalledWith("/reports/report_1");
});
```

- [ ] **Step 3: Run action tests and verify RED**

Run: `npm test -- tests/reports/actions.test.ts`

Expected: FAIL because `updateProcessItem`, `deleteProcessItem`, and `moveProcessItem` are not exported.

- [ ] **Step 4: Implement process item actions**

Update imports in `features/reports/actions.ts`:

```ts
import { moveDirectionSchema, processItemSchema } from "@/lib/domain/validation";
```

Add this helper after `buildReportEarningSnapshot`:

```ts
function assertReportEditable(report: { finalizedAt: Date | null }) {
  if (report.finalizedAt) {
    throw new Error("Finalize edilmiş rapor düzenlenemez");
  }
}
```

Append these actions after `addProcessItem`:

```ts
export async function updateProcessItem(formData: FormData) {
  const processItemId = String(formData.get("processItemId") ?? "");
  if (!processItemId) throw new Error("Süreç kalemi bulunamadı");
  const parsed = processItemSchema.parse(Object.fromEntries(formData));

  await prisma.$transaction(
    async (tx) => {
      const before = await tx.processItem.findUniqueOrThrow({
        where: { id: processItemId },
        include: { report: { select: { finalizedAt: true } } },
      });
      assertReportEditable(before.report);
      const item = await tx.processItem.update({
        where: { id: processItemId },
        data: {
          categoryId: parsed.categoryId,
          statusId: parsed.statusId,
          title: parsed.title,
          description: parsed.description,
          dueDate: parsed.dueDate instanceof Date ? parsed.dueDate : null,
          appliedDate: parsed.appliedDate instanceof Date ? parsed.appliedDate : null,
          expectedDate: parsed.expectedDate instanceof Date ? parsed.expectedDate : null,
        },
      });
      await writeAuditInTransaction(tx, { actorType: "USER", actorId, action: "update", entityType: "ProcessItem", entityId: item.id, beforeJson: before, afterJson: item, sourceType: "UI" });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
  revalidatePath(`/reports/${parsed.reportId}`);
}

export async function deleteProcessItem(processItemId: string) {
  let reportId = "";
  await prisma.$transaction(
    async (tx) => {
      const before = await tx.processItem.findUniqueOrThrow({
        where: { id: processItemId },
        include: { report: { select: { finalizedAt: true } } },
      });
      assertReportEditable(before.report);
      reportId = before.reportId;
      const item = await tx.processItem.delete({ where: { id: processItemId } });
      await writeAuditInTransaction(tx, { actorType: "USER", actorId, action: "delete", entityType: "ProcessItem", entityId: processItemId, beforeJson: before, afterJson: item, sourceType: "UI" });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
  revalidatePath(`/reports/${reportId}`);
}

export async function moveProcessItem(processItemId: string, rawDirection: unknown) {
  const direction = moveDirectionSchema.parse(rawDirection);
  let reportId = "";
  await prisma.$transaction(
    async (tx) => {
      const current = await tx.processItem.findUniqueOrThrow({
        where: { id: processItemId },
        include: { report: { select: { finalizedAt: true } } },
      });
      assertReportEditable(current.report);
      reportId = current.reportId;
      const neighbor = await tx.processItem.findFirst({
        where: {
          reportId: current.reportId,
          categoryId: current.categoryId,
          order: direction === "up" ? { lt: current.order } : { gt: current.order },
        },
        orderBy: { order: direction === "up" ? "desc" : "asc" },
      });
      if (!neighbor) return;
      const updatedCurrent = await tx.processItem.update({ where: { id: current.id }, data: { order: neighbor.order } });
      const updatedNeighbor = await tx.processItem.update({ where: { id: neighbor.id }, data: { order: current.order } });
      await writeAuditInTransaction(tx, {
        actorType: "USER",
        actorId,
        action: "move",
        entityType: "ProcessItem",
        entityId: current.id,
        beforeJson: { current, neighbor },
        afterJson: { current: updatedCurrent, neighbor: updatedNeighbor },
        sourceType: "UI",
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
  revalidatePath(`/reports/${reportId}`);
}
```

- [ ] **Step 5: Run action tests and verify GREEN**

Run: `npm test -- tests/reports/actions.test.ts`

Expected: PASS.

---

### Task 3: Report Editor Process Row UI

**Files:**
- Modify: `features/reports/report-editor.tsx`
- Modify: `tests/reports/report-editor.test.tsx`

- [ ] **Step 1: Update report editor action mocks**

In `tests/reports/report-editor.test.tsx`, update the actions mock:

```ts
vi.mock("@/features/reports/actions", () => ({
  addProcessItem: vi.fn(),
  deleteProcessItem: vi.fn(),
  moveProcessItem: vi.fn(),
  setReportAsPrimary: vi.fn(),
  updateProcessItem: vi.fn(),
}));
```

- [ ] **Step 2: Write failing UI tests**

Add a local fixture helper in `tests/reports/report-editor.test.tsx`:

```tsx
function renderEditor(overrides: Partial<React.ComponentProps<typeof ReportEditor>["report"]> = {}) {
  return render(
    <ReportEditor
      report={{
        id: "report_1",
        period: "2026-05",
        reportNo: "2026-05-001",
        isPrimary: false,
        finalizedAt: null,
        customer: { companyName: "Acme A.Ş.", earnings: [] },
        processItems: [
          {
            id: "item_1",
            categoryId: "category_1",
            title: "Başvuru takibi",
            description: "Evrak bekleniyor",
            dueDate: null,
            appliedDate: null,
            expectedDate: null,
            source: "MANUAL",
            statusId: "status_1",
            status: { label: "Açık", color: "blue" },
          },
        ],
        nextSteps: [],
        ...overrides,
      }}
      categories={[{ id: "category_1", label: "Başvuru", count: 1 }]}
      statuses={[{ id: "status_1", label: "Açık", color: "blue" }]}
      activeCategoryId="category_1"
    />,
  );
}
```

Replace the existing `does not expose inert global save controls` test with this scoped-control test, then append the new row-control tests:

```tsx
it("does not expose inert global save controls", () => {
  renderEditor();

  expect(screen.queryByText(/Ctrl\+S: kaydet/i)).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Kaydet" })).toBeInTheDocument();
  expect(screen.getAllByText("Süreç Kalemi Ekle")).toHaveLength(2);
  expect(screen.getByText("DOCX İndir")).toBeInTheDocument();
  expect(screen.getByText("Önizleme")).toBeInTheDocument();
});

it("renders process row edit, delete, and ordering controls", () => {
  renderEditor();

  expect(screen.getByText("Düzenle")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Kaydet" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Sil" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Yukarı" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Aşağı" })).toBeInTheDocument();
  expect(screen.getByDisplayValue("Başvuru takibi")).toBeInTheDocument();
});

it("disables process mutations for finalized reports", () => {
  renderEditor({ finalizedAt: new Date("2026-05-20T00:00:00.000Z") });

  expect(screen.getByText("Finalize edilmiş rapor düzenlenemez.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Düzenle" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Sil" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Yukarı" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Aşağı" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Süreç Kalemi Ekle" })).toBeDisabled();
});
```

- [ ] **Step 3: Run report editor tests and verify RED**

Run: `npm test -- tests/reports/report-editor.test.tsx`

Expected: FAIL because row controls and finalized message are not rendered.

- [ ] **Step 4: Add report item fields and action imports**

In `features/reports/report-editor.tsx`, update action imports:

```ts
import { addProcessItem, deleteProcessItem, moveProcessItem, setReportAsPrimary, updateProcessItem } from "@/features/reports/actions";
```

Update `ReportEditorItem`:

```ts
type ReportEditorItem = {
  id: string;
  categoryId: string;
  statusId: string;
  title: string;
  description: string | null;
  dueDate: Date | string | null;
  appliedDate: Date | string | null;
  expectedDate: Date | string | null;
  source: SourceKey;
  status: { label: string; color: string };
};
```

Add inside `ReportEditor` after `filledCategoryCount`:

```ts
const isFinalized = Boolean(report.finalizedAt);
```

- [ ] **Step 5: Add server action wrappers for row controls**

Inside `ReportEditor`, after `makePrimary`, add:

```tsx
async function deleteItem(formData: FormData) {
  "use server";
  await deleteProcessItem(String(formData.get("processItemId") ?? ""));
}

async function moveItem(formData: FormData) {
  "use server";
  await moveProcessItem(String(formData.get("processItemId") ?? ""), String(formData.get("direction") ?? ""));
}
```

- [ ] **Step 6: Expand the process table**

In the process table header, add an `Aksiyonlar` column after `Kaynak`:

```tsx
<th className="border-b border-brand-line bg-white px-4 py-3 text-left text-[11px] font-extrabold uppercase tracking-[0.06em] text-brand-muted">Aksiyonlar</th>
```

Change empty-state `colSpan` from `4` to `5`.

- [ ] **Step 7: Render per-row edit forms and controls**

Inside each process item row, add this `td` after the source cell:

```tsx
<td className="border-b border-brand-line px-4 py-3 align-top text-sm">
  {isFinalized ? (
    <Button type="button" disabled className="px-2 py-1 text-xs">Düzenle</Button>
  ) : (
  <details className="grid gap-2">
    <summary className="cursor-pointer text-xs font-extrabold text-brand-navy">Düzenle</summary>
    <form action={updateProcessItem} className="mt-2 grid min-w-72 gap-2 rounded-xl border border-brand-line bg-[#fbfdff] p-3">
      <input type="hidden" name="processItemId" value={item.id} />
      <input type="hidden" name="reportId" value={report.id} />
      <input type="hidden" name="categoryId" value={item.categoryId} />
      <input name="title" defaultValue={item.title} required className="rounded-lg border border-brand-line bg-white px-2 py-1.5 text-xs font-semibold outline-none" />
      <select name="statusId" defaultValue={item.statusId} required className="rounded-lg border border-brand-line bg-white px-2 py-1.5 text-xs font-semibold outline-none">
        {statuses.map((status) => (
          <option key={status.id} value={status.id}>{status.label}</option>
        ))}
      </select>
      <input name="dueDate" type="date" defaultValue={typeof item.dueDate === "string" ? item.dueDate.slice(0, 10) : item.dueDate?.toISOString().slice(0, 10) ?? ""} className="rounded-lg border border-brand-line bg-white px-2 py-1.5 text-xs font-semibold outline-none" />
      <input name="appliedDate" type="date" defaultValue={typeof item.appliedDate === "string" ? item.appliedDate.slice(0, 10) : item.appliedDate?.toISOString().slice(0, 10) ?? ""} className="rounded-lg border border-brand-line bg-white px-2 py-1.5 text-xs font-semibold outline-none" />
      <input name="expectedDate" type="date" defaultValue={typeof item.expectedDate === "string" ? item.expectedDate.slice(0, 10) : item.expectedDate?.toISOString().slice(0, 10) ?? ""} className="rounded-lg border border-brand-line bg-white px-2 py-1.5 text-xs font-semibold outline-none" />
      <textarea name="description" defaultValue={item.description ?? ""} className="min-h-16 rounded-lg border border-brand-line bg-white px-2 py-1.5 text-xs font-semibold outline-none" />
      <Button type="submit">Kaydet</Button>
    </form>
  </details>
  )}
  <div className="mt-2 flex flex-wrap gap-1.5">
    <form action={deleteItem}>
      <input type="hidden" name="processItemId" value={item.id} />
      <Button type="submit" variant="danger" disabled={isFinalized} className="px-2 py-1 text-xs">Sil</Button>
    </form>
    <form action={moveItem}>
      <input type="hidden" name="processItemId" value={item.id} />
      <input type="hidden" name="direction" value="up" />
      <Button type="submit" variant="secondary" disabled={isFinalized} className="px-2 py-1 text-xs">Yukarı</Button>
    </form>
    <form action={moveItem}>
      <input type="hidden" name="processItemId" value={item.id} />
      <input type="hidden" name="direction" value="down" />
      <Button type="submit" variant="secondary" disabled={isFinalized} className="px-2 py-1 text-xs">Aşağı</Button>
    </form>
  </div>
</td>
```

- [ ] **Step 8: Render finalized guard and disable add form**

Above the process table, render:

```tsx
{isFinalized ? (
  <div className="border-b border-brand-line bg-[#fff5df] px-[18px] py-3 text-sm font-extrabold text-[#6f4b0b]">Finalize edilmiş rapor düzenlenemez.</div>
) : null}
```

Update the add form inputs, select, textarea, and submit button to include `disabled={isFinalized}`; the submit button disabled condition should be:

```tsx
disabled={isFinalized || !activeCategory || !defaultStatusId}
```

- [ ] **Step 9: Run report editor tests and verify GREEN**

Run: `npm test -- tests/reports/report-editor.test.tsx`

Expected: PASS.

---

### Task 4: Earning Actions

**Files:**
- Create: `features/customers/earnings-actions.ts`
- Create: `tests/customers/earnings-actions.test.ts`

- [ ] **Step 1: Write failing earning action tests**

Create `tests/customers/earnings-actions.test.ts`:

```ts
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createEarning, deleteEarning, moveEarning, updateEarning } from "@/features/customers/earnings-actions";
import { prisma } from "@/lib/db/client";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("@/lib/db/client", () => ({
  prisma: {
    earning: {
      create: vi.fn(),
      delete: vi.fn(),
      findFirst: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      update: vi.fn(),
    },
    auditLog: { create: vi.fn() },
    $transaction: vi.fn(),
  },
}));

const earningCreate = vi.mocked(prisma.earning.create);
const earningDelete = vi.mocked(prisma.earning.delete);
const earningFindFirst = vi.mocked(prisma.earning.findFirst);
const earningFindUniqueOrThrow = vi.mocked(prisma.earning.findUniqueOrThrow);
const earningUpdate = vi.mocked(prisma.earning.update);
const auditCreate = vi.mocked(prisma.auditLog.create);
const transaction = vi.mocked(prisma.$transaction);
const revalidate = vi.mocked(revalidatePath);

function tx() {
  return {
    earning: { create: earningCreate, delete: earningDelete, findFirst: earningFindFirst, findUniqueOrThrow: earningFindUniqueOrThrow, update: earningUpdate },
    auditLog: { create: auditCreate },
  };
}

function earningForm(overrides: Record<string, string> = {}) {
  const formData = new FormData();
  formData.set("customerId", "customer_1");
  formData.set("programName", "KOSGEB Destek");
  formData.set("approvalStatus", "ONAYLANDI");
  formData.set("amount", "1000");
  formData.set("currency", "TRY");
  formData.set("description", "Onaylandı");
  for (const [key, value] of Object.entries(overrides)) formData.set(key, value);
  return formData;
}

describe("earning actions", () => {
  beforeEach(() => vi.clearAllMocks());

  it("creates an earning with audit in a serializable transaction", async () => {
    transaction.mockImplementationOnce(async (callback) => callback(tx() as never) as never);
    earningFindFirst.mockResolvedValueOnce({ order: 20 } as never);
    earningCreate.mockResolvedValueOnce({ id: "earning_1", customerId: "customer_1" } as never);

    await createEarning(earningForm());

    expect(transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    expect(earningCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ customerId: "customer_1", programName: "KOSGEB Destek", amount: "1000", order: 30 }) });
    expect(auditCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "create", entityType: "Earning", entityId: "earning_1" }) });
    expect(revalidate).toHaveBeenCalledWith("/customers/customer_1");
  });

  it("updates an earning with before and after audit", async () => {
    const before = { id: "earning_1", customerId: "customer_1", programName: "Eski", order: 10 };
    const after = { ...before, programName: "KOSGEB Destek" };
    transaction.mockImplementationOnce(async (callback) => callback(tx() as never) as never);
    earningFindUniqueOrThrow.mockResolvedValueOnce(before as never);
    earningUpdate.mockResolvedValueOnce(after as never);

    await updateEarning("earning_1", earningForm());

    expect(earningUpdate).toHaveBeenCalledWith({ where: { id: "earning_1" }, data: expect.objectContaining({ programName: "KOSGEB Destek" }) });
    expect(auditCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "update", entityType: "Earning", entityId: "earning_1" }) });
  });

  it("deletes an earning with audit", async () => {
    const before = { id: "earning_1", customerId: "customer_1", programName: "KOSGEB", order: 10 };
    transaction.mockImplementationOnce(async (callback) => callback(tx() as never) as never);
    earningFindUniqueOrThrow.mockResolvedValueOnce(before as never);
    earningDelete.mockResolvedValueOnce(before as never);

    await deleteEarning("earning_1");

    expect(earningDelete).toHaveBeenCalledWith({ where: { id: "earning_1" } });
    expect(auditCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "delete", entityType: "Earning", entityId: "earning_1" }) });
  });

  it("moves an earning by swapping order with its neighbor", async () => {
    const current = { id: "earning_2", customerId: "customer_1", order: 20 };
    const neighbor = { id: "earning_1", customerId: "customer_1", order: 10 };
    transaction.mockImplementationOnce(async (callback) => callback(tx() as never) as never);
    earningFindUniqueOrThrow.mockResolvedValueOnce(current as never);
    earningFindFirst.mockResolvedValueOnce(neighbor as never);
    earningUpdate.mockResolvedValueOnce({ ...current, order: 10 } as never);
    earningUpdate.mockResolvedValueOnce({ ...neighbor, order: 20 } as never);

    await moveEarning("earning_2", "up");

    expect(earningFindFirst).toHaveBeenCalledWith({ where: { customerId: "customer_1", order: { lt: 20 } }, orderBy: { order: "desc" } });
    expect(earningUpdate).toHaveBeenCalledWith({ where: { id: "earning_2" }, data: { order: 10 } });
    expect(earningUpdate).toHaveBeenCalledWith({ where: { id: "earning_1" }, data: { order: 20 } });
    expect(auditCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "move", entityType: "Earning", entityId: "earning_2" }) });
  });
});
```

- [ ] **Step 2: Run earning tests and verify RED**

Run: `npm test -- tests/customers/earnings-actions.test.ts`

Expected: FAIL because `features/customers/earnings-actions.ts` does not exist.

- [ ] **Step 3: Implement earning actions**

Create `features/customers/earnings-actions.ts`:

```ts
"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { writeAudit } from "@/lib/audit/audit";
import { prisma } from "@/lib/db/client";
import { earningSchema, moveDirectionSchema } from "@/lib/domain/validation";

const actorId = null;
const orderStep = 10;

function earningDataFrom(formData: FormData) {
  const parsed = earningSchema.parse(Object.fromEntries(formData));
  return {
    customerId: parsed.customerId,
    programName: parsed.programName,
    approvalStatus: parsed.approvalStatus,
    amount: parsed.amount ?? null,
    currency: parsed.currency,
    description: parsed.description,
  };
}

export async function createEarning(formData: FormData) {
  const data = earningDataFrom(formData);
  await prisma.$transaction(
    async (tx) => {
      const last = await tx.earning.findFirst({ where: { customerId: data.customerId }, orderBy: { order: "desc" } });
      const earning = await tx.earning.create({ data: { ...data, order: (last?.order ?? 0) + orderStep } });
      await writeAudit({ actorType: "USER", actorId, action: "create", entityType: "Earning", entityId: earning.id, afterJson: earning, sourceType: "UI" }, tx);
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
  revalidatePath(`/customers/${data.customerId}`);
}

export async function updateEarning(earningId: string, formData: FormData) {
  const data = earningDataFrom(formData);
  await prisma.$transaction(
    async (tx) => {
      const before = await tx.earning.findUniqueOrThrow({ where: { id: earningId } });
      const earning = await tx.earning.update({ where: { id: earningId }, data });
      await writeAudit({ actorType: "USER", actorId, action: "update", entityType: "Earning", entityId: earning.id, beforeJson: before, afterJson: earning, sourceType: "UI" }, tx);
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
  revalidatePath(`/customers/${data.customerId}`);
}

export async function deleteEarning(earningId: string) {
  let customerId = "";
  await prisma.$transaction(
    async (tx) => {
      const before = await tx.earning.findUniqueOrThrow({ where: { id: earningId } });
      customerId = before.customerId;
      const earning = await tx.earning.delete({ where: { id: earningId } });
      await writeAudit({ actorType: "USER", actorId, action: "delete", entityType: "Earning", entityId: earningId, beforeJson: before, afterJson: earning, sourceType: "UI" }, tx);
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
  revalidatePath(`/customers/${customerId}`);
}

export async function moveEarning(earningId: string, rawDirection: unknown) {
  const direction = moveDirectionSchema.parse(rawDirection);
  let customerId = "";
  await prisma.$transaction(
    async (tx) => {
      const current = await tx.earning.findUniqueOrThrow({ where: { id: earningId } });
      customerId = current.customerId;
      const neighbor = await tx.earning.findFirst({
        where: { customerId: current.customerId, order: direction === "up" ? { lt: current.order } : { gt: current.order } },
        orderBy: { order: direction === "up" ? "desc" : "asc" },
      });
      if (!neighbor) return;
      const updatedCurrent = await tx.earning.update({ where: { id: current.id }, data: { order: neighbor.order } });
      const updatedNeighbor = await tx.earning.update({ where: { id: neighbor.id }, data: { order: current.order } });
      await writeAudit({ actorType: "USER", actorId, action: "move", entityType: "Earning", entityId: current.id, beforeJson: { current, neighbor }, afterJson: { current: updatedCurrent, neighbor: updatedNeighbor }, sourceType: "UI" }, tx);
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
  revalidatePath(`/customers/${customerId}`);
}
```

- [ ] **Step 4: Run earning action tests and verify GREEN**

Run: `npm test -- tests/customers/earnings-actions.test.ts`

Expected: PASS.

---

### Task 5: Customer Earnings Panel UI

**Files:**
- Create: `features/customers/earnings-panel.tsx`
- Create: `tests/customers/earnings-panel.test.tsx`
- Modify: `app/customers/[customerId]/page.tsx`

- [ ] **Step 1: Write failing earnings panel tests**

Create `tests/customers/earnings-panel.test.tsx`:

```tsx
import { render, screen } from "@testing-library/react";
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { EarningsPanel } from "@/features/customers/earnings-panel";

vi.mock("@/features/customers/earnings-actions", () => ({
  createEarning: vi.fn(),
  deleteEarning: vi.fn(),
  moveEarning: vi.fn(),
  updateEarning: vi.fn(),
}));

vi.mock("@/components/button", () => ({
  Button: ({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => <button {...props}>{children}</button>,
}));

vi.mock("@/components/panel", () => ({
  Panel: ({ children }: { children: React.ReactNode }) => <section>{children}</section>,
  PanelHeader: ({ title }: { title: string }) => <h2>{title}</h2>,
}));

describe("EarningsPanel", () => {
  it("renders create, edit, delete, and ordering controls", () => {
    render(
      <EarningsPanel
        customerId="customer_1"
        earnings={[{ id: "earning_1", programName: "KOSGEB", approvalStatus: "ONAYLANDI", amount: "1000", currency: "TRY", description: "Onaylandı" }]}
      />,
    );

    expect(screen.getByRole("heading", { name: "Kazanımlar" })).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Program adı")).toBeInTheDocument();
    expect(screen.getByDisplayValue("KOSGEB")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Kazanım Ekle" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Düzenle" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sil" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Yukarı" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Aşağı" })).toBeInTheDocument();
  });

  it("renders an empty state", () => {
    render(<EarningsPanel customerId="customer_1" earnings={[]} />);

    expect(screen.getByText("Henüz kazanım yok."));
  });
});
```

- [ ] **Step 2: Run earnings panel tests and verify RED**

Run: `npm test -- tests/customers/earnings-panel.test.tsx`

Expected: FAIL because `features/customers/earnings-panel.tsx` does not exist.

- [ ] **Step 3: Implement earnings panel**

Create `features/customers/earnings-panel.tsx`:

```tsx
import { Button } from "@/components/button";
import { Panel, PanelHeader } from "@/components/panel";
import { createEarning, deleteEarning, moveEarning, updateEarning } from "@/features/customers/earnings-actions";
import { formatMoney } from "@/lib/domain/format";

type EarningRow = {
  id: string;
  programName: string;
  approvalStatus: string;
  amount: string | number | { toString(): string } | null;
  currency: string;
  description: string | null;
};

const approvalOptions = ["ONAYLANDI", "DEGERLENDIRMEDE", "BEKLEMEDE", "REDDEDILDI", "KAPSAM_DISI", "IPTAL"];

export function EarningsPanel({ customerId, earnings }: { customerId: string; earnings: EarningRow[] }) {
  async function deleteAction(formData: FormData) {
    "use server";
    await deleteEarning(String(formData.get("earningId") ?? ""));
  }

  async function moveAction(formData: FormData) {
    "use server";
    await moveEarning(String(formData.get("earningId") ?? ""), String(formData.get("direction") ?? ""));
  }

  async function updateAction(formData: FormData) {
    "use server";
    await updateEarning(String(formData.get("earningId") ?? ""), formData);
  }

  return (
    <Panel>
      <PanelHeader title="Kazanımlar" />
      <div className="grid gap-4 p-4">
        <form action={createEarning} className="grid gap-3 rounded-2xl border border-brand-line bg-[#fbfdff] p-4">
          <input type="hidden" name="customerId" value={customerId} />
          <div className="grid grid-cols-[1fr_180px_140px] gap-3 max-lg:grid-cols-1">
            <input name="programName" required placeholder="Program adı" className="rounded-xl border border-brand-line bg-white px-3 py-2.5 text-sm font-semibold outline-none" />
            <select name="approvalStatus" defaultValue="ONAYLANDI" className="rounded-xl border border-brand-line bg-white px-3 py-2.5 text-sm font-semibold outline-none">
              {approvalOptions.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
            <input name="amount" inputMode="decimal" placeholder="Tutar" className="rounded-xl border border-brand-line bg-white px-3 py-2.5 text-sm font-semibold outline-none" />
          </div>
          <input type="hidden" name="currency" value="TRY" />
          <textarea name="description" placeholder="Açıklama" className="min-h-16 rounded-xl border border-brand-line bg-white px-3 py-2.5 text-sm font-semibold outline-none" />
          <div className="flex justify-end"><Button type="submit">Kazanım Ekle</Button></div>
        </form>

        {earnings.length === 0 ? <p className="rounded-xl border border-brand-line p-3 text-sm font-semibold text-brand-muted">Henüz kazanım yok.</p> : null}

        {earnings.map((earning) => (
          <div key={earning.id} className="rounded-2xl border border-brand-line p-4">
            <div className="flex justify-between gap-3">
              <strong>{earning.programName}</strong>
              <span className="font-extrabold text-brand-navy">{formatMoney(earning.amount?.toString())}</span>
            </div>
            <p className="mt-1 text-xs font-semibold text-brand-muted">{earning.approvalStatus}</p>
            <details className="mt-3">
              <summary className="cursor-pointer text-xs font-extrabold text-brand-navy">Düzenle</summary>
              <form action={updateAction} className="mt-2 grid gap-2 rounded-xl border border-brand-line bg-[#fbfdff] p-3">
                <input type="hidden" name="earningId" value={earning.id} />
                <input type="hidden" name="customerId" value={customerId} />
                <input name="programName" defaultValue={earning.programName} required className="rounded-lg border border-brand-line bg-white px-2 py-1.5 text-xs font-semibold outline-none" />
                <select name="approvalStatus" defaultValue={earning.approvalStatus} className="rounded-lg border border-brand-line bg-white px-2 py-1.5 text-xs font-semibold outline-none">
                  {approvalOptions.map((option) => <option key={option} value={option}>{option}</option>)}
                </select>
                <input name="amount" defaultValue={earning.amount?.toString() ?? ""} inputMode="decimal" className="rounded-lg border border-brand-line bg-white px-2 py-1.5 text-xs font-semibold outline-none" />
                <input type="hidden" name="currency" value={earning.currency} />
                <textarea name="description" defaultValue={earning.description ?? ""} className="min-h-16 rounded-lg border border-brand-line bg-white px-2 py-1.5 text-xs font-semibold outline-none" />
                <Button type="submit">Düzenle</Button>
              </form>
            </details>
            <div className="mt-3 flex flex-wrap gap-2">
              <form action={deleteAction}><input type="hidden" name="earningId" value={earning.id} /><Button type="submit" variant="danger">Sil</Button></form>
              <form action={moveAction}><input type="hidden" name="earningId" value={earning.id} /><input type="hidden" name="direction" value="up" /><Button type="submit" variant="secondary">Yukarı</Button></form>
              <form action={moveAction}><input type="hidden" name="earningId" value={earning.id} /><input type="hidden" name="direction" value="down" /><Button type="submit" variant="secondary">Aşağı</Button></form>
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}
```

- [ ] **Step 4: Wire the customer detail page**

In `app/customers/[customerId]/page.tsx`, remove `formatMoney` import and add:

```tsx
import { EarningsPanel } from "@/features/customers/earnings-panel";
```

Replace the current kazanımlar `<Panel>...</Panel>` block with:

```tsx
<EarningsPanel customerId={customer.id} earnings={customer.earnings} />
```

- [ ] **Step 5: Run earnings UI tests and verify GREEN**

Run: `npm test -- tests/customers/earnings-panel.test.tsx`

Expected: PASS.

---

### Task 6: Settings Actions

**Files:**
- Create: `features/settings/actions.ts`
- Create: `tests/settings/actions.test.ts`

- [ ] **Step 1: Write failing settings action tests**

Create `tests/settings/actions.test.ts`:

```ts
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createCategory, createStatus, softDeleteCategory, softDeleteStatus, updateCategory, updateStatus } from "@/features/settings/actions";
import { prisma } from "@/lib/db/client";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("@/lib/db/client", () => ({
  prisma: {
    auditLog: { create: vi.fn() },
    processCategory: { create: vi.fn(), findFirst: vi.fn(), findUniqueOrThrow: vi.fn(), update: vi.fn() },
    processStatusType: { create: vi.fn(), findFirst: vi.fn(), findUniqueOrThrow: vi.fn(), update: vi.fn() },
    $transaction: vi.fn(),
  },
}));

const auditCreate = vi.mocked(prisma.auditLog.create);
const categoryCreate = vi.mocked(prisma.processCategory.create);
const categoryFindFirst = vi.mocked(prisma.processCategory.findFirst);
const categoryFindUniqueOrThrow = vi.mocked(prisma.processCategory.findUniqueOrThrow);
const categoryUpdate = vi.mocked(prisma.processCategory.update);
const statusCreate = vi.mocked(prisma.processStatusType.create);
const statusFindFirst = vi.mocked(prisma.processStatusType.findFirst);
const statusFindUniqueOrThrow = vi.mocked(prisma.processStatusType.findUniqueOrThrow);
const statusUpdate = vi.mocked(prisma.processStatusType.update);
const transaction = vi.mocked(prisma.$transaction);
const revalidate = vi.mocked(revalidatePath);

function tx() {
  return {
    auditLog: { create: auditCreate },
    processCategory: { create: categoryCreate, findFirst: categoryFindFirst, findUniqueOrThrow: categoryFindUniqueOrThrow, update: categoryUpdate },
    processStatusType: { create: statusCreate, findFirst: statusFindFirst, findUniqueOrThrow: statusFindUniqueOrThrow, update: statusUpdate },
  };
}

describe("settings actions", () => {
  beforeEach(() => vi.clearAllMocks());

  it("creates a category with normalized key, order, and audit", async () => {
    transaction.mockImplementationOnce(async (callback) => callback(tx() as never) as never);
    categoryFindFirst.mockResolvedValueOnce({ order: 20 } as never);
    categoryCreate.mockResolvedValueOnce({ id: "category_1", key: "tesvik_takibi", label: "Teşvik Takibi" } as never);
    const formData = new FormData();
    formData.set("label", "Teşvik Takibi");

    await createCategory(formData);

    expect(categoryCreate).toHaveBeenCalledWith({ data: { key: "tesvik-takibi", label: "Teşvik Takibi", order: 30 } });
    expect(auditCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "create", entityType: "ProcessCategory", entityId: "category_1" }) });
    expect(revalidate).toHaveBeenCalledWith("/settings");
  });

  it("updates a category with audit", async () => {
    const before = { id: "category_1", label: "Eski" };
    const after = { id: "category_1", label: "Yeni" };
    transaction.mockImplementationOnce(async (callback) => callback(tx() as never) as never);
    categoryFindUniqueOrThrow.mockResolvedValueOnce(before as never);
    categoryUpdate.mockResolvedValueOnce(after as never);
    const formData = new FormData();
    formData.set("label", "Yeni");

    await updateCategory("category_1", formData);

    expect(categoryUpdate).toHaveBeenCalledWith({ where: { id: "category_1" }, data: { label: "Yeni" } });
    expect(auditCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "update", entityType: "ProcessCategory" }) });
  });

  it("soft deletes a category with audit", async () => {
    const before = { id: "category_1", label: "Başvuru", deletedAt: null };
    const after = { ...before, deletedAt: new Date("2026-05-20T00:00:00.000Z") };
    transaction.mockImplementationOnce(async (callback) => callback(tx() as never) as never);
    categoryFindUniqueOrThrow.mockResolvedValueOnce(before as never);
    categoryUpdate.mockResolvedValueOnce(after as never);

    await softDeleteCategory("category_1");

    expect(categoryUpdate).toHaveBeenCalledWith({ where: { id: "category_1" }, data: { deletedAt: expect.any(Date) } });
    expect(auditCreate).toHaveBeenCalledWith({ data: expect.objectContaining({ action: "soft_delete", entityType: "ProcessCategory" }) });
  });

  it("creates, updates, and soft deletes a status with safe color validation", async () => {
    transaction.mockImplementation(async (callback) => callback(tx() as never) as never);
    statusFindFirst.mockResolvedValueOnce({ order: 10 } as never);
    statusCreate.mockResolvedValueOnce({ id: "status_1", key: "beklemede", label: "Beklemede", color: "amber" } as never);
    const createForm = new FormData();
    createForm.set("label", "Beklemede");
    createForm.set("color", "amber");

    await createStatus(createForm);

    expect(statusCreate).toHaveBeenCalledWith({ data: { key: "beklemede", label: "Beklemede", color: "amber", order: 20 } });

    const before = { id: "status_1", label: "Beklemede", color: "amber", deletedAt: null };
    const after = { ...before, label: "Tamamlandı", color: "green" };
    statusFindUniqueOrThrow.mockResolvedValueOnce(before as never);
    statusUpdate.mockResolvedValueOnce(after as never);
    const updateForm = new FormData();
    updateForm.set("label", "Tamamlandı");
    updateForm.set("color", "green");

    await updateStatus("status_1", updateForm);

    expect(statusUpdate).toHaveBeenCalledWith({ where: { id: "status_1" }, data: { label: "Tamamlandı", color: "green" } });

    statusFindUniqueOrThrow.mockResolvedValueOnce(after as never);
    statusUpdate.mockResolvedValueOnce({ ...after, deletedAt: new Date("2026-05-20T00:00:00.000Z") } as never);
    await softDeleteStatus("status_1");

    expect(statusUpdate).toHaveBeenCalledWith({ where: { id: "status_1" }, data: { deletedAt: expect.any(Date) } });
  });
});
```

- [ ] **Step 2: Run settings action tests and verify RED**

Run: `npm test -- tests/settings/actions.test.ts`

Expected: FAIL because `features/settings/actions.ts` does not exist.

- [ ] **Step 3: Implement settings actions**

Create `features/settings/actions.ts`:

```ts
"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { writeAudit } from "@/lib/audit/audit";
import { prisma } from "@/lib/db/client";
import { categorySchema, statusSchema } from "@/lib/domain/validation";
import { slugifyTurkish } from "@/lib/domain/format";

const actorId = null;
const orderStep = 10;

export async function createCategory(formData: FormData) {
  const parsed = categorySchema.parse(Object.fromEntries(formData));
  await prisma.$transaction(async (tx) => {
    const last = await tx.processCategory.findFirst({ orderBy: { order: "desc" } });
    const category = await tx.processCategory.create({ data: { key: slugifyTurkish(parsed.label), label: parsed.label, order: (last?.order ?? 0) + orderStep } });
    await writeAudit({ actorType: "USER", actorId, action: "create", entityType: "ProcessCategory", entityId: category.id, afterJson: category, sourceType: "UI" }, tx);
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  revalidatePath("/settings");
}

export async function updateCategory(categoryId: string, formData: FormData) {
  const parsed = categorySchema.parse(Object.fromEntries(formData));
  await prisma.$transaction(async (tx) => {
    const before = await tx.processCategory.findUniqueOrThrow({ where: { id: categoryId } });
    const category = await tx.processCategory.update({ where: { id: categoryId }, data: { label: parsed.label } });
    await writeAudit({ actorType: "USER", actorId, action: "update", entityType: "ProcessCategory", entityId: categoryId, beforeJson: before, afterJson: category, sourceType: "UI" }, tx);
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  revalidatePath("/settings");
}

export async function softDeleteCategory(categoryId: string) {
  await prisma.$transaction(async (tx) => {
    const before = await tx.processCategory.findUniqueOrThrow({ where: { id: categoryId } });
    const category = await tx.processCategory.update({ where: { id: categoryId }, data: { deletedAt: new Date() } });
    await writeAudit({ actorType: "USER", actorId, action: "soft_delete", entityType: "ProcessCategory", entityId: categoryId, beforeJson: before, afterJson: category, sourceType: "UI" }, tx);
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  revalidatePath("/settings");
}

export async function createStatus(formData: FormData) {
  const parsed = statusSchema.parse(Object.fromEntries(formData));
  await prisma.$transaction(async (tx) => {
    const last = await tx.processStatusType.findFirst({ orderBy: { order: "desc" } });
    const status = await tx.processStatusType.create({ data: { key: slugifyTurkish(parsed.label), label: parsed.label, color: parsed.color, order: (last?.order ?? 0) + orderStep } });
    await writeAudit({ actorType: "USER", actorId, action: "create", entityType: "ProcessStatusType", entityId: status.id, afterJson: status, sourceType: "UI" }, tx);
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  revalidatePath("/settings");
}

export async function updateStatus(statusId: string, formData: FormData) {
  const parsed = statusSchema.parse(Object.fromEntries(formData));
  await prisma.$transaction(async (tx) => {
    const before = await tx.processStatusType.findUniqueOrThrow({ where: { id: statusId } });
    const status = await tx.processStatusType.update({ where: { id: statusId }, data: { label: parsed.label, color: parsed.color } });
    await writeAudit({ actorType: "USER", actorId, action: "update", entityType: "ProcessStatusType", entityId: statusId, beforeJson: before, afterJson: status, sourceType: "UI" }, tx);
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  revalidatePath("/settings");
}

export async function softDeleteStatus(statusId: string) {
  await prisma.$transaction(async (tx) => {
    const before = await tx.processStatusType.findUniqueOrThrow({ where: { id: statusId } });
    const status = await tx.processStatusType.update({ where: { id: statusId }, data: { deletedAt: new Date() } });
    await writeAudit({ actorType: "USER", actorId, action: "soft_delete", entityType: "ProcessStatusType", entityId: statusId, beforeJson: before, afterJson: status, sourceType: "UI" }, tx);
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  revalidatePath("/settings");
}
```

- [ ] **Step 4: Run settings action tests and verify GREEN**

Run: `npm test -- tests/settings/actions.test.ts`

Expected: PASS.

---

### Task 7: Editable Settings Tables UI

**Files:**
- Modify: `features/settings/settings-tables.tsx`
- Modify: `tests/settings/settings-tables.test.tsx`

- [ ] **Step 1: Write failing settings UI tests**

Update the action mocks at the top of `tests/settings/settings-tables.test.tsx`:

```tsx
vi.mock("@/features/settings/actions", () => ({
  createCategory: vi.fn(),
  createStatus: vi.fn(),
  softDeleteCategory: vi.fn(),
  softDeleteStatus: vi.fn(),
  updateCategory: vi.fn(),
  updateStatus: vi.fn(),
}));
```

Append assertions to the first test:

```tsx
expect(screen.getByRole("button", { name: "Kategori Ekle" })).toBeInTheDocument();
expect(screen.getByRole("button", { name: "Durum Ekle" })).toBeInTheDocument();
expect(screen.getAllByRole("button", { name: "Düzenle" }).length).toBeGreaterThanOrEqual(2);
expect(screen.getAllByRole("button", { name: "Soft Delete" }).length).toBeGreaterThanOrEqual(2);
expect(screen.getByText("Pasif")).toBeInTheDocument();
```

- [ ] **Step 2: Run settings UI tests and verify RED**

Run: `npm test -- tests/settings/settings-tables.test.tsx`

Expected: FAIL because create/update/delete controls do not render.

- [ ] **Step 3: Implement settings forms and controls**

Update imports in `features/settings/settings-tables.tsx`:

```tsx
import React from "react";
import { Badge } from "@/components/badge";
import { Button } from "@/components/button";
import { createCategory, createStatus, softDeleteCategory, softDeleteStatus, updateCategory, updateStatus } from "@/features/settings/actions";
import { STATUS_COLOR_OPTIONS } from "@/lib/domain/constants";
```

Update `SettingsStatus`:

```ts
type SettingsStatus = {
  id: string;
  label: string;
  color: string;
  deletedAt: Date | null;
};
```

Add action wrappers inside `SettingsTables` before `return`:

```tsx
async function updateCategoryAction(formData: FormData) {
  "use server";
  await updateCategory(String(formData.get("categoryId") ?? ""), formData);
}

async function deleteCategoryAction(formData: FormData) {
  "use server";
  await softDeleteCategory(String(formData.get("categoryId") ?? ""));
}

async function updateStatusAction(formData: FormData) {
  "use server";
  await updateStatus(String(formData.get("statusId") ?? ""), formData);
}

async function deleteStatusAction(formData: FormData) {
  "use server";
  await softDeleteStatus(String(formData.get("statusId") ?? ""));
}
```

In the categories section, add this create form under the heading:

```tsx
<form action={createCategory} className="mt-3 flex gap-2 max-sm:flex-col">
  <input name="label" required placeholder="Yeni kategori" className="min-w-0 flex-1 rounded-xl border border-brand-line bg-white px-3 py-2 text-sm font-semibold outline-none" />
  <Button type="submit">Kategori Ekle</Button>
</form>
```

Replace category row content with:

```tsx
<div key={category.id} className="grid gap-3 rounded-xl border border-brand-line p-3 opacity-100 data-[deleted=true]:opacity-60" data-deleted={Boolean(category.deletedAt)}>
  <div className="flex justify-between gap-3">
    <strong>{category.label}</strong>
    <div className="flex gap-2"><Badge tone={category.deletedAt ? "gray" : "blue"}>{category.isSystem ? "Sistem" : "Özel"}</Badge>{category.deletedAt ? <Badge tone="gray">Pasif</Badge> : null}</div>
  </div>
  <form action={updateCategoryAction} className="flex gap-2 max-sm:flex-col">
    <input type="hidden" name="categoryId" value={category.id} />
    <input name="label" defaultValue={category.label} required className="min-w-0 flex-1 rounded-lg border border-brand-line bg-white px-2 py-1.5 text-xs font-semibold outline-none" />
    <Button type="submit" variant="secondary" disabled={Boolean(category.deletedAt)}>Düzenle</Button>
  </form>
  <form action={deleteCategoryAction}>
    <input type="hidden" name="categoryId" value={category.id} />
    <Button type="submit" variant="danger" disabled={Boolean(category.deletedAt)}>Soft Delete</Button>
  </form>
</div>
```

In the statuses section, add this create form under the heading:

```tsx
<form action={createStatus} className="mt-3 grid grid-cols-[1fr_130px_auto] gap-2 max-sm:grid-cols-1">
  <input name="label" required placeholder="Yeni durum" className="min-w-0 rounded-xl border border-brand-line bg-white px-3 py-2 text-sm font-semibold outline-none" />
  <select name="color" defaultValue="blue" className="rounded-xl border border-brand-line bg-white px-3 py-2 text-sm font-semibold outline-none">
    {STATUS_COLOR_OPTIONS.map((color) => <option key={color} value={color}>{color}</option>)}
  </select>
  <Button type="submit">Durum Ekle</Button>
</form>
```

Replace status row content with:

```tsx
<div key={status.id} className="grid gap-3 rounded-xl border border-brand-line p-3 opacity-100 data-[deleted=true]:opacity-60" data-deleted={Boolean(status.deletedAt)}>
  <div className="flex justify-between gap-3">
    <strong>{status.label}</strong>
    <div className="flex gap-2"><Badge tone={getBadgeTone(status.color)}>{status.color}</Badge>{status.deletedAt ? <Badge tone="gray">Pasif</Badge> : null}</div>
  </div>
  <form action={updateStatusAction} className="grid grid-cols-[1fr_130px_auto] gap-2 max-sm:grid-cols-1">
    <input type="hidden" name="statusId" value={status.id} />
    <input name="label" defaultValue={status.label} required className="min-w-0 rounded-lg border border-brand-line bg-white px-2 py-1.5 text-xs font-semibold outline-none" />
    <select name="color" defaultValue={status.color} className="rounded-lg border border-brand-line bg-white px-2 py-1.5 text-xs font-semibold outline-none">
      {STATUS_COLOR_OPTIONS.map((color) => <option key={color} value={color}>{color}</option>)}
    </select>
    <Button type="submit" variant="secondary" disabled={Boolean(status.deletedAt)}>Düzenle</Button>
  </form>
  <form action={deleteStatusAction}>
    <input type="hidden" name="statusId" value={status.id} />
    <Button type="submit" variant="danger" disabled={Boolean(status.deletedAt)}>Soft Delete</Button>
  </form>
</div>
```

- [ ] **Step 4: Update tests to pass status deletedAt**

In `tests/settings/settings-tables.test.tsx`, update statuses fixtures:

```tsx
statuses={[
  { id: "status_1", label: "Tamamlandı", color: "green", deletedAt: null },
  { id: "status_2", label: "Bilinmeyen", color: "magenta", deletedAt: new Date("2026-05-20") },
]}
```

- [ ] **Step 5: Run settings UI tests and verify GREEN**

Run: `npm test -- tests/settings/settings-tables.test.tsx`

Expected: PASS.

---

### Task 8: Page Wiring and Active Data Guards

**Files:**
- Inspect: `app/settings/page.tsx`
- Inspect: `app/reports/[reportId]/page.tsx`
- Test: `tests/reports/report-editor.test.tsx`

- [ ] **Step 1: Confirm settings page type flow**

Run: `npm run typecheck`

Expected: PASS because `app/settings/page.tsx` fetches full `ProcessCategory` and `ProcessStatusType` rows, including `deletedAt`.

- [ ] **Step 2: Keep report editor active lists filtered**

Verify `app/reports/[reportId]/page.tsx` still uses:

```ts
const rawCategories = await prisma.processCategory.findMany({ where: { deletedAt: null }, orderBy: { order: "asc" } });
const statuses = await prisma.processStatusType.findMany({ where: { deletedAt: null }, orderBy: { order: "asc" } });
```

No code change is needed if these filters are present.

- [ ] **Step 3: Run affected tests**

Run: `npm test -- tests/reports/report-editor.test.tsx tests/settings/settings-tables.test.tsx`

Expected: PASS.

---

### Task 9: Expanded Playwright Smoke Flow

**Files:**
- Modify: `e2e/report-core.spec.ts`

- [ ] **Step 1: Add failing e2e coverage for new UI presence**

Append these assertions after the report editor heading assertion in `e2e/report-core.spec.ts`:

```ts
await expect(page.getByRole("button", { name: "Düzenle" }).first()).toBeVisible();
await expect(page.getByRole("button", { name: "Sil" }).first()).toBeVisible();
await expect(page.getByRole("button", { name: "Yukarı" }).first()).toBeVisible();
await expect(page.getByRole("button", { name: "Aşağı" }).first()).toBeVisible();
```

Add settings coverage before the preview navigation:

```ts
await page.goto("/settings");
await expect(page.getByRole("heading", { name: "Ayarlar" })).toBeVisible();
await expect(page.getByRole("button", { name: "Kategori Ekle" })).toBeVisible();
await expect(page.getByRole("button", { name: "Durum Ekle" })).toBeVisible();
```

Then navigate back to the report preview using the original report link flow:

```ts
await page.goto("/customers");
await page.getByText("ABC Teknoloji A.Ş.").click();
await page.getByText("2026-05 v1").click();
await page.getByRole("link", { name: "Önizleme", exact: true }).click();
await expect(page.getByText("Aylık İlerleme Raporu")).toBeVisible();
```

- [ ] **Step 2: Run e2e test after UI tasks are complete**

Run: `npm run test:e2e`

Expected: PASS with `1 passed`.

- [ ] **Step 3: Keep the smoke test as a final regression check**

Run: `npm run test:e2e`

Expected: PASS with `1 passed`.

---

### Task 10: Final Verification and Review

**Files:**
- No new files.

- [ ] **Step 1: Run targeted test groups**

Run:

```bash
npm test -- tests/domain/validation.test.ts tests/reports/actions.test.ts tests/reports/report-editor.test.tsx tests/customers/earnings-actions.test.ts tests/customers/earnings-panel.test.tsx tests/settings/actions.test.ts tests/settings/settings-tables.test.tsx
```

Expected: PASS.

- [ ] **Step 2: Run lint**

Run: `npm run lint`

Expected: exits `0`.

- [ ] **Step 3: Run typecheck**

Run: `npm run typecheck`

Expected: exits `0`.

- [ ] **Step 4: Run all unit/integration tests**

Run: `npm test`

Expected: exits `0`; Vite CJS deprecation warning may print but must not fail.

- [ ] **Step 5: Run production build**

Run: `npm run build`

Expected: exits `0`; Prisma-backed routes remain dynamic.

- [ ] **Step 6: Run Playwright smoke**

Run: `npm run test:e2e`

Expected: exits `0`; Next `allowedDevOrigins` warning may print but must not fail.

- [ ] **Step 7: Manual acceptance checklist**

Check in browser:

- `/customers` shows seeded `ABC Teknoloji A.Ş.`.
- Customer detail shows editable kazanım create/edit/delete/order controls.
- Report editor shows process edit/delete/up/down controls.
- Finalize edilmiş raporda process mutation controls are disabled.
- `/settings` shows category/status create/edit/soft-delete controls.
- `/audit` shows entries after mutation actions.

Checkpoint: report changed files, verification outputs, and any residual warnings. Do not commit unless the user explicitly initializes git and requests commits.

---

## Self-Review Checklist

- Spec coverage: process item update/delete/move, earning CRUD/move, category/status CRUD/soft delete, safe color palette, finalized report guard, audit-in-transaction, UI controls, tests, e2e coverage.
- Deferred by spec: drag-and-drop, auto-save, inline spreadsheet editing, AI, mail ingest, concurrent editing.
- Type consistency: `moveDirectionSchema`, `categorySchema`, `statusSchema`, `STATUS_COLOR_OPTIONS`, `updateProcessItem`, `deleteProcessItem`, `moveProcessItem`, `createEarning`, `updateEarning`, `deleteEarning`, `moveEarning`, `createCategory`, `updateCategory`, `softDeleteCategory`, `createStatus`, `updateStatus`, `softDeleteStatus`.
- Verification commands are explicit: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e`.
- Git commits are intentionally excluded because the workspace is not a git repository and commits were not requested.
