import {
  SLOT_ENUM_TO_LABEL,
  SLOT_LABEL_TO_ENUM,
  VALID_SLOT_LABELS,
} from "../constants/slots.js";
import type { Reading, ReadingSlot } from "../generated/prisma/client.js";
import { formatIsoDateOnly, getTodayIsoDate, parseIsoDateOnly } from "./dateUtils.js";
import { HttpError } from "./errors.js";

export interface ValidatedReadingInput {
  date: Date;
  dateStr: string;
  slot: ReadingSlot;
  slotLabel: string;
  value: number;
}

export interface SerializedReading {
  id: number;
  date: string;
  slot: string;
  value: number;
  createdAt: string;
  updatedAt: string;
}

/**
 * Validates and normalizes reading input against all domain rules.
 */
export function validateReadingInput(body: unknown): ValidatedReadingInput {
  if (!body || typeof body !== "object") {
    throw new HttpError(400, "Invalid request body.");
  }

  const record = body as Record<string, unknown>;

  // 1. Date validation
  const rawDate = record.date;
  if (typeof rawDate !== "string" || !rawDate.trim()) {
    throw new HttpError(400, "Please select a date.");
  }
  const dateStr = rawDate.trim();
  const parsedDate = parseIsoDateOnly(dateStr);
  if (!parsedDate) {
    throw new HttpError(400, "Please enter a valid date (YYYY-MM-DD).");
  }
  if (dateStr > getTodayIsoDate()) {
    throw new HttpError(400, "Date cannot be in the future.");
  }

  // 2. Slot validation
  const rawSlot = record.slot;
  if (typeof rawSlot !== "string" || !(rawSlot in SLOT_LABEL_TO_ENUM)) {
    throw new HttpError(
      400,
      `Slot must be one of: ${VALID_SLOT_LABELS.join(", ")}.`,
    );
  }
  const slot = SLOT_LABEL_TO_ENUM[rawSlot]!;

  // 3. Value validation
  const rawValue = record.value;
  if (
    rawValue === undefined ||
    rawValue === null ||
    (typeof rawValue === "string" && rawValue.trim() === "")
  ) {
    throw new HttpError(400, "Please enter a glucose value.");
  }

  const numericValue =
    typeof rawValue === "number" ? rawValue : Number(String(rawValue).trim());

  if (
    !Number.isFinite(numericValue) ||
    !Number.isInteger(numericValue) ||
    numericValue < 40 ||
    numericValue > 600
  ) {
    throw new HttpError(400, "Value must be between 40 and 600 mg/dl.");
  }

  return {
    date: parsedDate,
    dateStr,
    slot,
    slotLabel: rawSlot,
    value: numericValue,
  };
}

export function serializeReading(reading: Reading): SerializedReading {
  return {
    id: reading.id,
    date: formatIsoDateOnly(reading.date),
    slot: SLOT_ENUM_TO_LABEL[reading.slot],
    value: reading.value,
    createdAt: reading.createdAt.toISOString(),
    updatedAt: reading.updatedAt.toISOString(),
  };
}
