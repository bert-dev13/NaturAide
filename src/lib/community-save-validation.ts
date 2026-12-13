/**
 * Strict input validation for POST /api/community/save.
 *
 * Rejects missing, null, empty/whitespace, non-primitive (object/array/boolean),
 * negative, zero, decimal, and malformed IDs before any database operation.
 */

export type SaveTargetType = "plant" | "guide" | "product";

export type ValidatedSavePayload =
  | { valid: true; type: "plant"; id: string }
  | { valid: true; type: "product"; id: string }
  | { valid: true; type: "guide"; id: number }
  | { valid: false; error: string };

export function validateSavePayload(body: unknown): ValidatedSavePayload {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, error: "Invalid request payload" };
  }

  const { type, id } = body as { type?: unknown; id?: unknown };

  if (type !== "plant" && type !== "guide" && type !== "product") {
    return { valid: false, error: "Invalid type" };
  }

  if (id === null || id === undefined) {
    return { valid: false, error: "Missing required parameters" };
  }

  // Strictly reject objects, arrays, booleans, functions, symbols
  if (typeof id !== "string" && typeof id !== "number") {
    return { valid: false, error: "Invalid ID format" };
  }

  if (typeof id === "number" && !Number.isFinite(id)) {
    return { valid: false, error: "Invalid ID format" };
  }

  if (type === "guide") {
    if (typeof id === "number") {
      if (!Number.isInteger(id) || id <= 0) {
        return { valid: false, error: "Invalid guide ID" };
      }
      return { valid: true, type: "guide", id };
    }

    const trimmed = id.trim();
    if (!/^[1-9]\d*$/.test(trimmed)) {
      return { valid: false, error: "Invalid guide ID" };
    }
    const parsed = Number(trimmed);
    if (!Number.isSafeInteger(parsed) || parsed <= 0) {
      return { valid: false, error: "Invalid guide ID" };
    }
    return { valid: true, type: "guide", id: parsed };
  }

  // Plant & product IDs: non-empty trimmed string (or positive integer coerced safely)
  if (typeof id === "number") {
    if (!Number.isInteger(id) || id <= 0) {
      return { valid: false, error: "Invalid item ID" };
    }
    return { valid: true, type, id: String(id) };
  }

  const trimmed = id.trim();
  if (!trimmed || trimmed.length > 191) {
    return { valid: false, error: "Invalid item ID" };
  }

  return { valid: true, type, id: trimmed };
}
