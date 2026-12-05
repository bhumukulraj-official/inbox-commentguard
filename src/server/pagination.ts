export const MAX_PAGE_SIZE = 100;
export const MAX_PAGE_NUMBER = 10_000;

export interface Page {
  page: number;
  pageSize: number;
  skip: number;
  take: number;
}

export function parsePage(params: URLSearchParams, defaultSize = 50): Page {
  const page = clampInt(params.get("page"), 1, MAX_PAGE_NUMBER, 1);
  const pageSize = clampInt(
    params.get("pageSize"),
    1,
    MAX_PAGE_SIZE,
    Math.min(defaultSize, MAX_PAGE_SIZE),
  );
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}

function clampInt(raw: string | null, min: number, max: number, fallback: number): number {
  if (raw === null || !/^\d{1,6}$/.test(raw)) return fallback;
  return Math.min(Math.max(Number(raw), min), max);
}
