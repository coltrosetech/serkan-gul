type ParserCustomer = { id: string; companyName: string; email: string | null; matchingHints: unknown };
type ParserCategory = { id: string; key: string; label: string; order: number };
type ParserStatus = { id: string; key: string; label: string; color: string; order: number };

type ParserSuggestion = {
  type: "PROCESS_ITEM" | "EARNING";
  payload: Record<string, unknown>;
  confidenceScores: Record<string, number>;
  targetCustomerId: string | null;
  targetReportId: string | null;
};

export type ParserResult = {
  parsedCustomerId: string | null;
  confidenceScores: Record<string, number>;
  suggestions: ParserSuggestion[];
  errorMessage?: string;
};

type ParseIngestedEmailInput = {
  from: string;
  subject: string;
  bodyText: string;
  receivedAt: Date;
  customers: ParserCustomer[];
  categories: ParserCategory[];
  statuses: ParserStatus[];
};

const ERROR_MESSAGE = "Mail içeriğinden öneri üretilemedi";

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  KOSGEB: ["kosgeb"],
  TUBITAK: ["tubitak", "1501", "1507"],
  TEKNOPARK: ["teknopark", "arge"],
};

const STATUS_KEYWORDS: Array<{ keys: string[]; keywords: string[] }> = [
  { keys: ["ONAYLANDI", "TAMAMLANDI"], keywords: ["onay", "tamamlandi", "kabul"] },
  { keys: ["DEGERLENDIRMEDE", "DEVAM_EDIYOR"], keywords: ["degerlendirme", "inceleme", "devam"] },
  { keys: ["REDDEDILDI", "IPTAL"], keywords: ["red", "reddedildi", "iptal"] },
];

export function parseIngestedEmail(input: ParseIngestedEmailInput): ParserResult {
  const normalizedSubject = normalizeText(input.subject);
  const normalizedBody = normalizeText(input.bodyText);
  const normalizedText = `${normalizedSubject} ${normalizedBody}`;
  const customerMatch = matchCustomer(input.from, normalizedText, input.customers);
  const categoryMatch = matchCategory(normalizedText, input.categories);
  const statusMatch = matchStatus(normalizedText, input.statuses);
  const amount = extractAmount(`${input.subject} ${input.bodyText}`);
  const suggestions: ParserSuggestion[] = [];
  const canCreateProcess = /[a-z0-9]{3,}/.test(normalizedText) && categoryMatch.category && statusMatch.status;

  if (canCreateProcess) {
    suggestions.push({
      type: "PROCESS_ITEM",
      targetCustomerId: customerMatch.customer?.id ?? null,
      targetReportId: null,
      confidenceScores: {
        customer: customerMatch.confidence,
        category: categoryMatch.confidence,
        status: statusMatch.confidence,
      },
      payload: {
        categoryId: categoryMatch.category.id,
        statusId: statusMatch.status.id,
        title: input.subject,
        description: input.bodyText,
        dueDate: null,
        appliedDate: input.receivedAt.toISOString().slice(0, 10),
        expectedDate: null,
      },
    });
  }

  if (amount || hasEarningCue(normalizedText)) {
    suggestions.push({
      type: "EARNING",
      targetCustomerId: customerMatch.customer?.id ?? null,
      targetReportId: null,
      confidenceScores: {
        customer: customerMatch.confidence,
        amount: amount ? 0.85 : 0.55,
      },
      payload: {
        programName: input.subject,
        amount: amount ?? "",
        currency: "TRY",
      },
    });
  }

  const result: ParserResult = {
    parsedCustomerId: customerMatch.customer?.id ?? null,
    confidenceScores: { customer: customerMatch.confidence },
    suggestions,
  };

  if (suggestions.length === 0) {
    result.errorMessage = ERROR_MESSAGE;
  }

  return result;
}

function normalizeText(value: string): string {
  return value
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c");
}

function matchCustomer(from: string, normalizedText: string, customers: ParserCustomer[]) {
  const fromDomain = getEmailDomain(from);

  for (const customer of customers) {
    const customerDomain = customer.email ? getEmailDomain(customer.email) : null;
    const hintDomains = getStringArrayHint(customer.matchingHints, "emailDomains").map(normalizeEmailDomainHint);

    if (fromDomain && (fromDomain === customerDomain || hintDomains.includes(fromDomain))) {
      return { customer, confidence: 0.95 };
    }
  }

  for (const customer of customers) {
    const names = [customer.companyName, ...getStringArrayHint(customer.matchingHints, "aliases")];
    if (names.some((name) => normalizeText(name).trim().length > 0 && normalizedText.includes(normalizeText(name)))) {
      return { customer, confidence: 0.75 };
    }
  }

  return { customer: null, confidence: 0.2 };
}

function matchCategory(normalizedText: string, categories: ParserCategory[]) {
  const tokens = tokenize(normalizedText);

  for (const category of [...categories].sort(byOrder)) {
    const label = normalizeText(category.label);
    const key = normalizeText(category.key);
    const keywords = CATEGORY_KEYWORDS[category.key] ?? [];

    if (normalizedText.includes(label) || tokens.includes(key) || keywords.some((keyword) => tokens.includes(normalizeText(keyword)))) {
      return { category, confidence: 0.8 };
    }
  }

  return { category: [...categories].sort(byOrder)[0] ?? null, confidence: 0.35 };
}

function matchStatus(normalizedText: string, statuses: ParserStatus[]) {
  const orderedStatuses = [...statuses].sort(byOrder);
  const tokens = tokenize(normalizedText);

  for (const group of STATUS_KEYWORDS) {
    const status = orderedStatuses.find((candidate) => group.keys.includes(candidate.key));
    if (status && group.keywords.some((keyword) => hasStatusKeyword(tokens, keyword))) {
      return { status, confidence: 0.8 };
    }
  }

  return { status: orderedStatuses[0] ?? null, confidence: 0.35 };
}

function extractAmount(text: string): string | null {
  const amountMatch = text.match(/(?:₺\s*([0-9][0-9.]*)|([0-9][0-9.]*)\s*TL)/i);
  const amount = amountMatch?.[1] ?? amountMatch?.[2];

  return amount ? amount.replace(/\./g, "") : null;
}

function hasEarningCue(normalizedText: string): boolean {
  return ["hibe", "destek tutari", "onay tutari", "odeme"].some((cue) => normalizedText.includes(cue));
}

function getEmailDomain(email: string): string | null {
  const domain = email.split("@")[1]?.trim().toLocaleLowerCase("tr-TR");

  return domain || null;
}

function normalizeEmailDomainHint(domain: string): string {
  return domain.trim().toLocaleLowerCase("tr-TR").replace(/^@/, "");
}

function tokenize(normalizedText: string): string[] {
  return normalizedText.match(/[a-z0-9]+/g) ?? [];
}

function hasStatusKeyword(tokens: string[], keyword: string): boolean {
  if (keyword === "red") {
    return tokens.includes(keyword);
  }

  return tokens.some((token) => token === keyword || token.startsWith(keyword));
}

function getStringArrayHint(value: unknown, key: string): string[] {
  if (!value || typeof value !== "object" || !(key in value)) {
    return [];
  }

  const hintedValue = (value as Record<string, unknown>)[key];

  return Array.isArray(hintedValue) ? hintedValue.filter((item): item is string => typeof item === "string") : [];
}

function byOrder<T extends { order: number }>(left: T, right: T): number {
  return left.order - right.order;
}
