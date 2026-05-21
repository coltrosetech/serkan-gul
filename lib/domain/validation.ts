import { z } from "zod";

import { STATUS_COLOR_OPTIONS } from "@/lib/domain/constants";

const requiredDateSchema = z.preprocess((value) => {
  if (value === null || value === undefined || value === "") return undefined;
  return value;
}, z.coerce.date());

const optionalDateSchema = z.preprocess((value) => {
  if (value === null || value === "") return undefined;
  return value;
}, z.coerce.date().optional());

const optionalAmountSchema = z.preprocess((value) => {
  if (value === "") return undefined;
  return value;
}, z.string().trim().regex(/^\d+(\.\d+)?$/).optional());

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
  reportDate: requiredDateSchema,
  advisorNote: z.string().optional(),
});

export const processItemSchema = z.object({
  reportId: z.string().min(1),
  categoryId: z.string().min(1, "Kategori zorunludur"),
  statusId: z.string().min(1, "Durum zorunludur"),
  title: z.string().trim().min(1, "Başlık zorunludur"),
  description: z.string().trim().optional(),
  dueDate: optionalDateSchema,
  appliedDate: optionalDateSchema,
  expectedDate: optionalDateSchema,
});

export const moveDirectionSchema = z.enum(["up", "down"]);

export const categorySchema = z.object({
  label: z.string().trim().min(1, "Etiket zorunludur"),
});

export const statusSchema = z.object({
  label: z.string().trim().min(1, "Etiket zorunludur"),
  color: z.enum(STATUS_COLOR_OPTIONS),
});

export const earningSchema = z.object({
  customerId: z.string().min(1),
  programName: z.string().trim().min(1, "Program adı zorunludur"),
  approvalStatus: z.enum(["ONAYLANDI", "DEGERLENDIRMEDE", "BEKLEMEDE", "REDDEDILDI", "KAPSAM_DISI", "IPTAL"]),
  amount: optionalAmountSchema,
  currency: z.string().default("TRY"),
  description: z.string().trim().optional(),
});
