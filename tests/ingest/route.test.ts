import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/ingest/email/route";
import { ingestEmailPayload } from "@/features/ingest/service";

vi.mock("@/features/ingest/service", () => ({
  ingestEmailPayload: vi.fn(),
}));

const ingest = vi.mocked(ingestEmailPayload);

describe("POST /api/ingest/email", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 200 with ingest result", async () => {
    ingest.mockResolvedValueOnce({ status: "parsed", emailId: "email_1", suggestionCount: 1 });
    const request = new Request("http://test.local/api/ingest/email", {
      method: "POST",
      body: JSON.stringify({ from: "tesvik@abc.com.tr", subject: "KOSGEB", bodyText: "ABC Teknoloji başvurusu onaylandı" }),
    });

    const response = await POST(request);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ status: "parsed", emailId: "email_1", suggestionCount: 1 });
  });

  it("returns 400 for invalid payload", async () => {
    ingest.mockRejectedValueOnce(new Error("Unexpected service call"));
    const request = new Request("http://test.local/api/ingest/email", {
      method: "POST",
      body: JSON.stringify({ subject: "Eksik payload" }),
    });

    const response = await POST(request);

    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBe("Invalid ingest payload");
    expect(ingest).not.toHaveBeenCalled();
  });

  it("returns 400 for malformed JSON", async () => {
    ingest.mockRejectedValueOnce(new Error("Unexpected service call"));
    const request = new Request("http://test.local/api/ingest/email", {
      method: "POST",
      body: "{",
    });

    const response = await POST(request);

    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBe("Invalid ingest payload");
    expect(ingest).not.toHaveBeenCalled();
  });
});
