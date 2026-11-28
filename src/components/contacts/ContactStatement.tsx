import { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import type { ContactBalanceData, ContactStatementData } from '../../api/generated';
import { request } from '../../api/client';
import { useAuthText } from '../auth/text';
import { useLocale } from '../../i18n/locale';
import { DateFilters, PaginatedTable, RequestState } from '../shared/Contracts';
import { useResource } from '../shared/useResource';
import { downloadPrivate } from './downloadPrivate';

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
      <>
        {showTitle && (
          <Typography variant="subtitle1" sx={{ mb: 1, fontWeight: 600 }}>
            {title}
          </Typography>
        )}
      </>
      {rows.length ? (
        <TableContainer
          sx={{
            border: 1,
            borderColor: 'divider',
            borderRadius: '12px',
            '& th': { bgcolor: 'action.hover', color: 'text.secondary', fontSize: 13 },
            '& td': { py: 1.5, fontVariantNumeric: 'tabular-nums' },
            '& tr:last-child td': { borderBottom: 0 },
          }}
        >
          <Table size="small" aria-label={title}>
            <TableHead>
              <TableRow>
                {(['rolesLabel', 'financeCurrency', 'receivable', 'payable'] as const).map((key) => (
                  <TableCell
                    align={key === 'receivable' || key === 'payable' ? 'right' : undefined}
                    key={key}
                  >
                    {t(key)}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.role + row.currency}>
                  <TableCell>{t(row.role === 'agent' ? 'agent' : 'customer')}</TableCell>
                  <TableCell>{row.currency}</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 600 }}>
                    <bdi>{row.receivable}</bdi>
                  </TableCell>
                  <TableCell align="right" sx={{ fontWeight: 600 }}>
                    <bdi>{row.payable}</bdi>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      ) : (
        <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
          {t('financeNoPostedBalances')}
        </Typography>
      )}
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
  const [retry, setRetry] = useState(0);
  const [exportError, setExportError] = useState('');
  const [downloading, setDownloading] = useState(false);
  const version = revision + retry;
  const balances = useResource<ContactBalanceData[]>(path + '/balances', version);
  const query = new URLSearchParams();
  if (dates.from) query.set('date_from', dates.from);
  if (dates.to) query.set('date_to', dates.to);
  const endpoint = path + '/statement?' + query;
  const size = 25;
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
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} sx={{ alignItems: { md: 'center' } }}>
        <DateFilters
          from={dates.from}
          to={dates.to}
          onChange={(from, to) => {
            setDates({ from, to });
            setPage(0);
            setCurrency('');
          }}
        />
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField
            select
            label={t('financeCurrency')}
            sx={{ minWidth: 160 }}
            value={currency}
            onChange={(event) => {
              setCurrency(event.target.value);
              setPage(0);
            }}
          >
            <MenuItem value="">{t('financeAll')}</MenuItem>
            {codes.map((code) => (
              <MenuItem key={code} value={code}>
                {code}
              </MenuItem>
            ))}
          </TextField>
          {canExport && (
            <Button
              disabled={downloading}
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
        </Stack>
      </Stack>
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
          <Typography variant="h6">{t('contactMovements')}</Typography>
          {movements?.length === 0 && page === 0 ? (
            <Typography color="text.secondary" variant="body2">
              {ui('empty')}
            </Typography>
          ) : movements ? (
            <PaginatedTable
              headers={[
                t('financeDay'),
                t('financeEntry'),
                t('rolesLabel'),
                t('contactDirection'),
                t('financeAmount'),
                t('financeBook'),
                t('financeReason'),
              ]}
              count={currency ? (matched?.rows?.length ?? 0) : first.total_movements}
              page={page}
              onPage={setPage}
              rows={movements.map((row) => ({
                key: String(row.line_id),
                cells: [
                  new Date(row.created_at).toLocaleDateString(locale, { timeZone: 'Asia/Kabul' }),
                  row.entry_id,
                  t(row.role === 'agent' ? 'agent' : 'customer'),
                  t(row.direction === 'payable' ? 'payable' : 'receivable'),
                  <bdi>
                    {row.amount} {row.currency}
                  </bdi>,
                  <bdi>{row.book_afn} AFN</bdi>,
                  row.reason,
                ],
              }))}
            />
          ) : (
            !error && <RequestState loading />
          )}
          {!!visible(first.closing_balances).length && (
            <Balances title={t('closingBalance')} rows={visible(first.closing_balances)} />
          )}
        </>
      )}
    </Stack>
  );
}
