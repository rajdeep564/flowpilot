import { useState } from 'react';

// Splits a list that is already loaded into pages.
export function usePagination(items, pageSize) {
  const [wantedPage, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  // The list can get shorter while a later page is open.
  const page = Math.min(wantedPage, pageCount);
  return { page, pageCount, setPage, pageItems: items.slice((page - 1) * pageSize, page * pageSize) };
}
