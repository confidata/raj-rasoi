const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export interface ResolvedDateRange {
  today: string;
  fromDate: string;
  toDate: string;
  fromIso: string;
  toIso: string;
  isToday: boolean;
}

/**
 * Resolves URL `from` and `to` query params into validated ISO day bounds,
 * defaulting to today when no valid date range is supplied.
 */
export function resolveDateRange(params: { from?: string; to?: string }): ResolvedDateRange {
  const today = new Date().toISOString().slice(0, 10);
  const rawFrom = params.from && DATE_PATTERN.test(params.from) ? params.from : "";
  const rawTo = params.to && DATE_PATTERN.test(params.to) ? params.to : "";

  let fromDate = rawFrom || rawTo || today;
  let toDate = rawTo || rawFrom || today;
  if (fromDate > toDate) {
    [fromDate, toDate] = [toDate, fromDate];
  }

  return {
    today,
    fromDate,
    toDate,
    fromIso: `${fromDate}T00:00:00.000Z`,
    toIso: `${toDate}T23:59:59.999Z`,
    isToday: fromDate === today && toDate === today,
  };
}
