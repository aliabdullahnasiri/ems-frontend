import { useMemo, useState, type ReactNode } from 'react';
import { Box, Stack } from '@mui/material';
import { DataGrid, type GridColDef, type GridValidRowModel } from '@mui/x-data-grid';
import { faIR } from '@mui/x-data-grid/locales';
import { useAuthText } from '../auth/text';
import { useLocale } from '../../i18n/locale';

import { TableFilters, type FilterField } from './TableFilters';

type TableFacet<Row> = Extract<FilterField, { type: 'select' }> & { matches: (row: Row, value: string) => boolean };

const rowId = (row: GridValidRowModel) => row.uuid;

export function WorkspaceTable<Row extends GridValidRowModel>({ label, rows, columns, renderHeader, fallback, externalPageSize, facets = [], hideSearch = false }: {
  label: string;
  rows?: Row[];
  columns: GridColDef<Row>[];
  renderHeader: (search?: ReactNode, advanced?: ReactNode) => ReactNode;
  fallback?: ReactNode;
  externalPageSize?: number;
  facets?: TableFacet<Row>[];
  hideSearch?: boolean;
}) {
  const t = useAuthText();
  const { t: ui, locale } = useLocale();
  const [filters, setFilters] = useState<Record<string, string>>({});
  const query = filters.search ?? '';
  const visibleRows = rows?.filter(row => facets.every(facet => !filters[facet.key] || facet.matches(row, filters[facet.key])));
  const [pagination, setPagination] = useState({ page: 0, pageSize: 10 });
  const filterModel = useMemo(() => ({ items: [], quickFilterValues: query.trim().split(/\s+/).filter(Boolean) }), [query]);
  const search = { key: 'search', type: 'search', label: ui('search') } as const;
  function applyFilters(values: Record<string, string>) {
    setFilters(values);
    setPagination(current => ({ ...current, page: 0 }));
  }
  return <Stack spacing={2}>
    {renderHeader(
      rows && !externalPageSize && !hideSearch && <TableFilters label={label + ' ' + ui('search')} showActive={facets.length === 0} fields={[search]}
        values={filters} onChange={applyFilters}/>,
      rows && facets.length > 0 && <TableFilters advanced label={label} fields={[search, ...facets]}
        values={filters} onChange={applyFilters}/>,
    )}
    {rows ? <Box sx={{ display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 240, maxHeight: 640 }}>
      <DataGrid<Row> aria-label={label} rows={visibleRows ?? []} columns={columns} getRowId={rowId}
        rowHeight={64} columnHeaderHeight={48} disableRowSelectionOnClick disableColumnMenu
        paginationModel={externalPageSize ? { page: 0, pageSize: externalPageSize } : pagination}
        onPaginationModelChange={externalPageSize ? undefined : setPagination}
        pageSizeOptions={externalPageSize ? [externalPageSize] : [10, 25, 50]} hideFooter={!!externalPageSize}
        filterModel={filterModel} ignoreDiacritics
        localeText={{
          ...(locale === 'fa' ? faIR.components.MuiDataGrid.defaultProps.localeText : {}),
          noRowsLabel: t(facets.some(facet => filters[facet.key]) ? 'noMatchingRows' : 'noRows'), noResultsOverlayLabel: t('noMatchingRows'),
          paginationRowsPerPage: t('rowsPerPage'),
          paginationDisplayedRows: ({ from, to, count }) => `${from}–${to} / ${count}`,
          paginationItemAriaLabel: type => t(type === 'next' ? 'nextPage' : 'previousPage'),
          columnHeaderSortIconLabel: t('sortColumn'),
          columnHeaderSortIconAriaLabel: name => t('sortByColumn').replace('{name}', name),
        }}
        sx={{ borderColor: 'divider', borderRadius: '12px',
          '& .MuiDataGrid-columnHeader': { bgcolor: 'action.hover' },
          '& .MuiDataGrid-columnHeaderTitle': { fontWeight: 600 },
          '& .MuiDataGrid-cell': { display: 'flex', alignItems: 'center' },
          '& .MuiDataGrid-cell[data-field="actions"]': { justifyContent: 'flex-end' },
          '& .MuiDataGrid-cell:focus-within, & .MuiDataGrid-columnHeader:focus-within': { outlineOffset: -2 },
        }} />
    </Box> : fallback}
  </Stack>;
}
