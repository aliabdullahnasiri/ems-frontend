import { PrintStatement } from './PrintStatement';
import { WorkspaceTable } from '../shared/WorkspaceTable';
import { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Box,
  Stack,
  Typography,
} from '@mui/material';
import type { ContactBalanceData, ContactMovementData, ContactStatementData } from '../../api/generated';
import { request } from '../../api/client';
import { useAuthText } from '../auth/text';
import { useLocale } from '../../i18n/locale';
import { RequestState } from '../shared/Contracts';
import ReceiptLongOutlined from '@mui/icons-material/ReceiptLongOutlined';
import { FinanceSummary } from '../shared/FinanceSummary';
import { TableFilters } from '../shared/TableFilters';
import { useResource } from '../shared/useResource';
import { downloadPrivate } from './downloadPrivate';

const balanceId = (row: ContactBalanceData) => row.role + ':' + row.currency;
const movementId = (row: ContactMovementData) => row.line_id;

function Balances({
  title,
  rows,
  showTitle = true,
}: {
  title: string;
  rows: ContactBalanceData[];
  showTitle?: boolean;
}) {
  const t = useAuthText();
  return (
    <div>
      {showTitle && <Typography variant="subtitle1" sx={{ mb: 1, fontWeight: 600 }}>{title}</Typography>}
      <WorkspaceTable label={title} rows={rows} compact getRowId={balanceId} emptyLabel={t('financeNoPostedBalances')}
        columns={[
          { field: 'role', headerName: t('rolesLabel'), minWidth: 115, flex: 1, valueGetter: (_, row) => t(row.role === 'agent' ? 'agent' : 'customer') },
          { field: 'currency', headerName: t('financeCurrency'), minWidth: 100, flex: 1 },
          ...(['receivable', 'payable'] as const).map(field => ({
            field, headerName: t(field), minWidth: 110, flex: 1, type: 'number' as const,
            renderCell: ({ row }: { row: ContactBalanceData }) => <bdi dir="ltr">{row[field]}</bdi>,
          })),
        ]}/>
    </div>
  );
}

export function ContactStatement({
  path,
  revision,
  canExport,
  section,
}: {
  path: string;
  revision: number;
  canExport: boolean;
  section: 'balances' | 'details' | 'statement';
}) {
  const t = useAuthText();
  const { locale, t: ui } = useLocale();
  const [dates, setDates] = useState({ from: '', to: '' });
  const [currency, setCurrency] = useState('');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(25);
  const [retry, setRetry] = useState(0);
  const [exportError, setExportError] = useState('');
  const [downloading, setDownloading] = useState(false);
  const version = revision + retry;
  const balances = useResource<ContactBalanceData[]>(path + '/balances', version);
  const query = new URLSearchParams();
  if (dates.from) query.set('date_from', dates.from);
  if (dates.to) query.set('date_to', dates.to);
  const endpoint = path + '/statement?' + query;
  const source = useResource<ContactStatementData>(
    section === 'statement' ? endpoint + '&limit=' + size + '&offset=' + (currency ? 0 : page * size) : '',
    version,
  );
  const first = source?.data;
  const [filtered, setFiltered] = useState<{
    first: ContactStatementData;
    currency: string;
    rows?: ContactStatementData['movements'];
    error?: string;
  }>();
  useEffect(() => {
    if (!currency || !first) return;
    const controller = new AbortController();
    async function load(statement: ContactStatementData) {
      const rows = statement.movements.filter((row) => row.currency === currency);
      let offset = statement.movements.length;
      while (offset < statement.total_movements) {
        const result = await request<ContactStatementData>(endpoint + '&limit=1000&offset=' + offset, {
          signal: controller.signal,
        });
        rows.push(...result.movements.filter((row) => row.currency === currency));
        if (!result.movements.length) break;
        offset += result.movements.length;
      }
      if (!controller.signal.aborted) setFiltered({ first: statement, currency, rows });
    }
    load(first).catch((error) => {
      if (!controller.signal.aborted) setFiltered({ first, currency, error: error.message });
    });
    return () => controller.abort();
  }, [first, currency, endpoint]);
  const matched =
    filtered && filtered.first === first && filtered.currency === currency ? filtered : undefined;
  const movements = currency ? matched?.rows?.slice(page * size, (page + 1) * size) : first?.movements;
  const error = balances?.error || source?.error || matched?.error;
  const visible = (rows: ContactBalanceData[]) =>
    rows.filter((row) => !currency || row.currency === currency);
  const codes = Array.from(
    new Set([...(balances?.data ?? []), ...(first?.closing_balances ?? [])].map((row) => row.currency)),
  ).sort();
  if (section === 'details') return null;
  if (section === 'balances')
    return balances?.error ? (
      <Alert severity="error" action={<Button onClick={() => setRetry((v) => v + 1)}>{t('retry')}</Button>}>
        {balances.error}
      </Alert>
    ) : balances?.data ? (
      <Balances showTitle={false} title={t('contactBalances')} rows={balances.data} />
    ) : (
      <RequestState loading />
    );
  return (
    <Stack spacing={2.5}>
      <FinanceSummary heading="h3" name={t('contactStatement')} icon={<ReceiptLongOutlined />} borderRadius="28px"
        details={<Typography variant="body2" color="text.secondary" sx={{ mt: 1, lineHeight: 1.65 }}>
          {t('contactStatementDescription')}
        </Typography>}
        action={<TableFilters advanced showActive label={t('contactStatement')}
            values={{ ...dates, currency }}
            fields={[
              { key: 'from', type: 'date', label: ui('from') },
              { key: 'to', type: 'date', label: ui('to') },
              { key: 'currency', type: 'select', label: t('financeCurrency'), allLabel: t('financeAll'),
                options: Array.from(new Set([...codes, ...(currency ? [currency] : [])]))
                  .map(code => ({ value: code, label: code })) },
            ]}
            onChange={values => {
              setDates({ from: values.from ?? '', to: values.to ?? '' });
              setCurrency(values.currency ?? '');
              setPage(0);
            }}>
          {canExport && first && <PrintStatement key={endpoint + currency} endpoint={endpoint} currency={currency} />}
          {canExport && (
            <Button
              variant="contained"
              loading={downloading}
              onClick={async () => {
                setDownloading(true);
                setExportError('');
                try {
                  await downloadPrivate(endpoint + '&format=csv', 'contact-statement.csv');
                } catch (error) {
                  setExportError(String((error as Error).message));
                } finally {
                  setDownloading(false);
                }
              }}
            >
              {t('exportStatement')}
            </Button>
          )}
        </TableFilters>} />
      {exportError && <Alert severity="error">{exportError}</Alert>}
      {error && (
        <Alert severity="error" action={<Button onClick={() => setRetry((v) => v + 1)}>{t('retry')}</Button>}>
          {error}
        </Alert>
      )}
      {!source && <RequestState loading />}
      {first && (
        <>
          {!!visible(first.opening_balances).length && (
            <Balances title={t('financeOpeningEntry')} rows={visible(first.opening_balances)} />
          )}
          <Box>
            {movements ? (
              <WorkspaceTable label={t('contactMovements')} rows={movements} getRowId={movementId}
                serverPagination={{ model: { page, pageSize: size },
                  rowCount: currency ? matched?.rows?.length : first.total_movements,
                  hasNextPage: (page + 1) * size < (currency ? matched?.rows?.length ?? 0 : first.total_movements),
                  onChange: model => { setPage(model.page); setSize(model.pageSize); } }}
                columns={[
                  { field: 'created_at', headerName: t('financeDay'), minWidth: 145, flex: 1,
                    valueFormatter: value => new Date(value).toLocaleDateString(locale, { timeZone: 'Asia/Kabul' }) },
                  { field: 'entry_id', headerName: t('financeEntry'), width: 95 },
                  { field: 'role', headerName: t('rolesLabel'), minWidth: 100, valueFormatter: value => t(value === 'agent' ? 'agent' : 'customer') },
                  { field: 'direction', headerName: t('contactDirection'), minWidth: 135, valueFormatter: value => t(value === 'payable' ? 'payable' : 'receivable') },
                  { field: 'amount', headerName: t('financeAmount'), minWidth: 145, renderCell: ({ row }) => <bdi>{row.amount} {row.currency}</bdi> },
                  { field: 'book_afn', headerName: t('financeBook'), minWidth: 165, renderCell: ({ value }) => <bdi>{value} AFN</bdi> },
                  { field: 'reason', headerName: t('financeReason'), minWidth: 150, flex: 1 },
                ]}/>
            ) : (
              !error && <RequestState loading />
            )}
          </Box>
          {!!visible(first.closing_balances).length && (
            <Balances title={t('closingBalance')} rows={visible(first.closing_balances)} />
          )}
        </>
      )}
    </Stack>
  );
}
