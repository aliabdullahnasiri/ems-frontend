import { useEffect, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { Alert, Button } from '@mui/material';
import { request, sessionVersion } from '../../api/client';
import type { ContactStatementData } from '../../api/generated';
import { useLocale } from '../../i18n/locale';
import { useAuthText } from '../auth/text';

export function PrintStatement({ endpoint, currency = '' }: { endpoint: string; currency?: string }) {
  const t = useAuthText();
  const { locale, direction, t: ui } = useLocale();
  const active = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sheet, setSheet] = useState<ContactStatementData>();
  useEffect(() => {
    const clear = () => setSheet(undefined);
    window.addEventListener('afterprint', clear);
    return () => {
      active.current?.abort();
      window.removeEventListener('afterprint', clear);
    };
  }, []);
  async function print() {
    if (active.current && !active.current.signal.aborted) return;
    const controller = new AbortController();
    active.current = controller;
    const version = sessionVersion();
    setError('');
    setBusy(true);
    try {
      const load = (offset: number) => request<ContactStatementData>(
        endpoint + '&limit=1000&offset=' + offset, { signal: controller.signal, cache: 'no-store' });
      const first = await load(0);
      const rows = [...first.movements];
      while (rows.length < first.total_movements) {
        const page = await load(rows.length);
        if (!page.movements.length || page.offset !== rows.length || page.total_movements !== first.total_movements ||
            page.contact_uuid !== first.contact_uuid || JSON.stringify(page.closing_balances) !== JSON.stringify(first.closing_balances))
          throw new Error(t('statementChanged'));
        rows.push(...page.movements);
      }
      if (new Set(rows.map(row => row.line_id)).size !== first.total_movements) throw new Error(t('statementChanged'));
      if (controller.signal.aborted || sessionVersion() !== version) return;
      flushSync(() => setSheet({ ...first, movements: rows.filter(row => !currency || row.currency === currency) }));
      await document.fonts.ready;
      if (!controller.signal.aborted && sessionVersion() === version) window.print();
    } catch (failure) {
      if (!controller.signal.aborted) setError((failure as Error).message);
    } finally {
      if (!controller.signal.aborted) {
        active.current = null;
        setBusy(false);
      }
    }
  }
  return <>
    <Button variant="outlined" loading={busy} onClick={print}>{t('printStatement')}</Button>
    {error && <Alert severity="error">{error}</Alert>}
    {sheet && createPortal(<article className="statement-paper" lang={locale} dir={direction}>
      <h1>{t('contactStatement')}</h1>
      <p><bdi>{sheet.shop_name}</bdi> · <bdi>{sheet.contact_name}</bdi></p>
      <p><bdi>{sheet.contact_uuid}</bdi> · {new Date(sheet.generated_at).toLocaleString(locale, { timeZone: 'Asia/Kabul' })}</p>
      {sheet.date_from && <p>{ui('from')} <bdi>{sheet.date_from}</bdi></p>}
      {sheet.date_to && <p>{ui('to')} <bdi>{sheet.date_to}</bdi></p>}
      {(['opening_balances', 'movements', 'closing_balances'] as const).map(part => part === 'movements' ?
        <table key={part}><caption>{t('contactMovements')}</caption>
          <thead><tr>{(['financeDay','financeEntry','rolesLabel','contactDirection','financeAmount','financeBook','financeReason'] as const)
            .map(key => <th key={key}>{t(key)}</th>)}</tr></thead>
          <tbody>{sheet.movements.map(row => <tr key={row.line_id}>
            <td>{new Date(row.created_at).toLocaleDateString(locale, { timeZone: 'Asia/Kabul' })}</td><td>{row.entry_id}</td>
            <td>{t(row.role === 'agent' ? 'agent' : 'customer')}</td><td>{t(row.direction === 'payable' ? 'payable' : 'receivable')}</td>
            <td><bdi dir="ltr">{row.amount} {row.currency}</bdi></td><td><bdi dir="ltr">{row.book_afn} AFN</bdi></td><td><bdi>{row.reason}</bdi></td>
          </tr>)}</tbody></table> :
        <table key={part}><caption>{t(part === 'opening_balances' ? 'financeOpeningEntry' : 'closingBalance')}</caption>
          <thead><tr>{(['rolesLabel', 'financeCurrency', 'receivable', 'payable'] as const).map(key => <th key={key}>{t(key)}</th>)}</tr></thead>
          <tbody>{sheet[part].filter(row => !currency || row.currency === currency).map(row => <tr key={row.role+row.currency}>
            <td>{t(row.role === 'agent' ? 'agent' : 'customer')}</td><td>{row.currency}</td>
            <td><bdi dir="ltr">{row.receivable}</bdi></td><td><bdi dir="ltr">{row.payable}</bdi></td>
          </tr>)}</tbody></table>
      )}
    </article>, document.body)}
  </>;
}
