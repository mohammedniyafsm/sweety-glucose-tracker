import { ReadingSlot } from "../generated/prisma/client.js";

/**
 * Canonical slot labels exposed in the API and UI, mapped to Prisma enum values.
 */
export const SLOT_LABEL_TO_ENUM: Record<string, ReadingSlot> = {
  "Morning (fasting)": ReadingSlot.MORNING_FASTING,
  "After breakfast": ReadingSlot.AFTER_BREAKFAST,
  "After lunch": ReadingSlot.AFTER_LUNCH,
  "After dinner": ReadingSlot.AFTER_DINNER,
};

export const SLOT_ENUM_TO_LABEL: Record<ReadingSlot, string> = {
  [ReadingSlot.MORNING_FASTING]: "Morning (fasting)",
  [ReadingSlot.AFTER_BREAKFAST]: "After breakfast",
  [ReadingSlot.AFTER_LUNCH]: "After lunch",
  [ReadingSlot.AFTER_DINNER]: "After dinner",
};

export const VALID_SLOT_LABELS = Object.keys(SLOT_LABEL_TO_ENUM);

export const SLOT_ORDER: ReadingSlot[] = [
  ReadingSlot.MORNING_FASTING,
  ReadingSlot.AFTER_BREAKFAST,
  ReadingSlot.AFTER_LUNCH,
  ReadingSlot.AFTER_DINNER,
];
