export const WALL_BOOKS_PER_PAGE = 6;

export interface PaginatedWallResult<T> {
  pageItems: T[];
  currentPage: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
  totalItems: number;
}

/**
 * Pure pagination helper ensuring the 3D Confession Wall never mounts more than
 * `pageSize` (default 6) 3D books at once, even when the community wall holds 50+ books.
 * Kept Three.js-free so the main entry bundle stays ultra-light for instant mobile FCP.
 */
export function paginateWallBooks<T>(
  items: readonly T[],
  requestedPage: number,
  pageSize: number = WALL_BOOKS_PER_PAGE
): PaginatedWallResult<T> {
  const safePageSize = Math.max(1, Math.floor(pageSize));
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const clampedPage = Math.max(0, Math.min(totalPages - 1, Math.floor(requestedPage || 0)));
  const startIndex = clampedPage * safePageSize;
  const endIndex = Math.min(totalItems, startIndex + safePageSize);
  const pageItems = items.slice(startIndex, endIndex);

  return {
    pageItems,
    currentPage: clampedPage,
    totalPages,
    startIndex,
    endIndex,
    totalItems,
  };
}
