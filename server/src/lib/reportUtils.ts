import { formatIsoDateOnly } from "./dateUtils.js";

export interface ReportSummary {
  startDate: string;
  endDate: string;
  count: number;
  highest: number | null;
  lowest: number | null;
  average: number | null;
}

export interface ReportDateRanges {
  daily: { start: Date; end: Date };
  monthToDate: { start: Date; end: Date };
  monthly: { start: Date; end: Date };
}

/**
 * Computes UTC date ranges for Daily, Month-to-date, and Previous-Month reports.
 */
export function computeReportRanges(selectedDate: Date): ReportDateRanges {
  const year = selectedDate.getUTCFullYear();
  const month = selectedDate.getUTCMonth();

  const daily = {
    start: selectedDate,
    end: selectedDate,
  };

  const monthToDate = {
    start: new Date(Date.UTC(year, month, 1)),
    end: selectedDate,
  };

  // Day 0 of current month gives the last day of the previous month.
  const prevMonthStart = new Date(Date.UTC(year, month - 1, 1));
  const prevMonthEnd = new Date(Date.UTC(year, month, 0));

  const monthly = {
    start: prevMonthStart,
    end: prevMonthEnd,
  };

  return { daily, monthToDate, monthly };
}

/**
 * Computes count, highest, lowest, and 1-decimal average for a list of values.
 */
export function summarizeValues(
  values: number[],
  start: Date,
  end: Date,
): ReportSummary {
  const startDate = formatIsoDateOnly(start);
  const endDate = formatIsoDateOnly(end);

  if (values.length === 0) {
    return {
      startDate,
      endDate,
      count: 0,
      highest: null,
      lowest: null,
      average: null,
    };
  }

  let highest = values[0]!;
  let lowest = values[0]!;
  let sum = 0;

  for (const val of values) {
    if (val > highest) highest = val;
    if (val < lowest) lowest = val;
    sum += val;
  }

  const average = Math.round((sum / values.length) * 10) / 10;

  return {
    startDate,
    endDate,
    count: values.length,
    highest,
    lowest,
    average,
  };
}
