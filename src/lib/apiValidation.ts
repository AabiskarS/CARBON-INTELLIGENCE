export interface ChatMessagePayload {
  role: "user" | "bot" | "assistant";
  content: string;
}

export function isValidInvoiceUploadPayload(fileData: unknown, mimeType: unknown): boolean {
  const allowedMimeTypes = new Set(["application/pdf", "image/png", "image/jpeg"]);
  return typeof fileData === "string" &&
    fileData.length > 0 &&
    fileData.length <= 20_000_000 &&
    typeof mimeType === "string" &&
    allowedMimeTypes.has(mimeType);
}

export function isValidInsightsPayload(company: unknown, activities: unknown): boolean {
  if (!company || typeof company !== "object" || !activities || typeof activities !== "object") return false;
  const name = (company as Record<string, unknown>).name;
  return typeof name === "string" && name.trim().length > 0 && name.length <= 200;
}

export function isValidChatMessages(messages: unknown): messages is ChatMessagePayload[] {
  return Array.isArray(messages) &&
    messages.length > 0 &&
    messages.length <= 40 &&
    messages.every((message) =>
      !!message &&
      typeof message === "object" &&
      typeof (message as Record<string, unknown>).content === "string" &&
      ((message as Record<string, unknown>).content as string).length > 0 &&
      ((message as Record<string, unknown>).content as string).length <= 6_000 &&
      ["user", "bot", "assistant", "model"].includes(String((message as Record<string, unknown>).role))
    );
}
