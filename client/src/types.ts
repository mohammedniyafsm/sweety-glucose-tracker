export const READING_SLOTS = [
  "Morning (fasting)",
  "After breakfast",
  "After lunch",
  "After dinner",
] as const;

export type ReadingSlotLabel = (typeof READING_SLOTS)[number];

export type UserRole = "PATIENT" | "DOCTOR";

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
}

export interface AssignedPatient {
  id: number;
  name: string;
  email: string;
  readingCount: number;
}

export interface Reading {
  id: number;
  date: string;
  slot: ReadingSlotLabel;
  value: number;
  createdAt: string;
  updatedAt: string;
}

export interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ReportSummary {
  startDate: string;
  endDate: string;
  count: number;
  highest: number | null;
  lowest: number | null;
  average: number | null;
  readings: Reading[];
}

export interface ReportsResponse {
  selectedDate: string;
  daily: ReportSummary;
  monthToDate: ReportSummary;
  monthly: ReportSummary;
  last15Days: ReportSummary;
  last30Days: ReportSummary;
}

export interface ReadingFilters {
  date: string;
  month: string;
  range: "" | "15d" | "30d";
  status: "" | "low" | "normal" | "elevated";
}
