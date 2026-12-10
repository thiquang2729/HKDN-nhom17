import * as React from 'react';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination';

export type PaginationToken = number | 'ellipsis-start' | 'ellipsis-end';

export function getPaginationTokens(
  currentPage: number,
  totalPages: number,
): PaginationToken[] {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const tokens: PaginationToken[] = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (start > 2) {
    tokens.push('ellipsis-start');
  }

  for (let page = start; page <= end; page += 1) {
    tokens.push(page);
  }

  if (end < totalPages - 1) {
    tokens.push('ellipsis-end');
  }

  tokens.push(totalPages);
  return tokens;
}

export function usePagination<T>(items: readonly T[], pageSize = 5) {
  const safePageSize = Math.max(1, pageSize);
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const [page, setPage] = React.useState(1);

  React.useEffect(() => {
    setPage((prev) => Math.min(Math.max(1, prev), totalPages));
  }, [totalPages]);

  const currentPage = Math.min(Math.max(1, page), totalPages);
  const startIndex = (currentPage - 1) * safePageSize;
  const endIndex = Math.min(startIndex + safePageSize, totalItems);
  const pageItems = React.useMemo(
    () => items.slice(startIndex, endIndex),
    [items, startIndex, endIndex],
  );

  return {
    currentPage,
    totalPages,
    totalItems,
    startIndex,
    endIndex,
    pageItems,
    setPage,
  };
}

interface TablePaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  startIndex: number;
  endIndex: number;
  itemLabel?: string;
  showSummary?: boolean;
  onPageChange: (page: number) => void;
}

export function TablePagination({
  currentPage,
  totalPages,
  totalItems,
  startIndex,
  endIndex,
  itemLabel = 'mục',
  showSummary = true,
  onPageChange,
}: TablePaginationProps) {
  if (totalItems === 0 || (!showSummary && totalPages <= 1)) {
    return null;
  }

  const tokens = getPaginationTokens(currentPage, totalPages);
  const rangeStart = startIndex + 1;
  const rangeEnd = endIndex;

  const handleSelect = (
    event: React.MouseEvent<HTMLAnchorElement>,
    targetPage: number,
  ) => {
    event.preventDefault();
    if (targetPage >= 1 && targetPage <= totalPages && targetPage !== currentPage) {
      onPageChange(targetPage);
    }
  };

  return (
    <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-border pt-4">
      {showSummary && (
        <p className="text-xs text-muted-foreground tabular-nums">
          Hiển thị <span className="font-medium text-foreground">{rangeStart}–{rangeEnd}</span> /{' '}
          <span className="font-medium text-foreground">{totalItems}</span> {itemLabel}
        </p>
      )}

      <Pagination className="mr-0 ml-auto w-auto justify-end">
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              href={`#page-${Math.max(1, currentPage - 1)}`}
              disabled={currentPage <= 1}
              onClick={(event) => handleSelect(event, currentPage - 1)}
            />
          </PaginationItem>

          {tokens.map((token) =>
            typeof token === 'number' ? (
              <PaginationItem key={token}>
                <PaginationLink
                  href={`#page-${token}`}
                  size="icon-sm"
                  isActive={token === currentPage}
                  onClick={(event) => handleSelect(event, token)}
                >
                  {token}
                </PaginationLink>
              </PaginationItem>
            ) : (
              <PaginationItem key={token}>
                <PaginationEllipsis className="size-8" />
              </PaginationItem>
            ),
          )}

          <PaginationItem>
            <PaginationNext
              href={`#page-${Math.min(totalPages, currentPage + 1)}`}
              disabled={currentPage >= totalPages}
              onClick={(event) => handleSelect(event, currentPage + 1)}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  );
}

