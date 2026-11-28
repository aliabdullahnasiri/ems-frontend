import { useState } from 'react';
import { Alert, MenuItem, TextField, Typography } from '@mui/material';
import type { ContactData, ContactOpeningRequest, CurrencyData } from '../../api/generated';
import { ApiError } from '../../api/client';
import { useAuthText } from '../auth/text';
import { FinancialPosting } from '../shared/FinancialPosting';
import { positiveDecimal } from '../shared/financeValues';
import { ActionDialog, Edit, WorkspaceField } from '../shared/WorkspaceForms';
import { useResource } from '../shared/useResource';

export function ContactOpening({
  contact,
  shopName,
  refresh,
}: {
  contact: ContactData;
  shopName: string;
  refresh: () => void;
}) {
  const t = useAuthText();
  const currencies = useResource<CurrencyData[]>('/currencies', 0, true);
  const active = currencies?.data?.filter((c) => c.is_active) ?? [];
  const [selected, setSelected] = useState('');
  const currency = active.find((c) => String(c.id) === selected) ?? active[0];
  const [review, setReview] = useState<ContactOpeningRequest>();
  const [receipt, setReceipt] = useState<number>();
  const roles = (['customer', 'agent'] as const).filter((role) => contact[`is_${role}`]);
  return (
    <>
      {currencies?.error && <Alert severity="error">{currencies.error}</Alert>}
      {receipt !== undefined && (
        <Alert severity="success">{t('financePosted').replace('{id}', String(receipt))}</Alert>
      )}
      {currency && (
        <ActionDialog title={t('financeOpening')}>
          <Edit
            title={t('financeReview')}
            save={async (form) => {
              const value = (name: string) => String(form.get(name) ?? '').trim();
              const amount = positiveDecimal(value('amount'), currency.precision);
              const book = currency.code === 'AFN' ? amount : positiveDecimal(value('book_afn'), 2);
              if (!amount || !book)
                throw new ApiError(
                  422,
                  t('financeDecimal').replace('{count}', String(!amount ? currency.precision : 2)),
                );
              setReview({
                role: value('role'),
                direction: value('direction'),
                currency_id: currency.id,
                amount,
                book_afn: book,
                reason: value('reason'),
                owner_approved: true,
              });
            }}
          >
            <TextField select name="role" label={t('rolesLabel')} defaultValue={roles[0]}>
              {roles.map((role) => (
                <MenuItem key={role} value={role}>
                  {t(role)}
                </MenuItem>
              ))}
            </TextField>
            <TextField select name="direction" label={t('contactDirection')} defaultValue="receivable">
              {(['receivable', 'payable'] as const).map((d) => (
                <MenuItem key={d} value={d}>
                  {t(d)}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label={t('financeCurrency')}
              value={currency.id}
              onChange={(e) => setSelected(String(e.target.value))}
            >
              {active.map((c) => (
                <MenuItem key={c.id} value={c.id}>
                  {c.code}
                </MenuItem>
              ))}
            </TextField>
            <WorkspaceField required name="amount" label={t('financeAmount') + ' (' + currency.code + ')'} />
            {currency.code !== 'AFN' && <WorkspaceField required name="book_afn" label={t('financeBook')} />}
            <WorkspaceField required name="reason" label={t('financeReason')} maxLength={500} />
          </Edit>
        </ActionDialog>
      )}
      {review && (
        <FinancialPosting
          path={'/contacts/' + contact.uuid + '/opening-balances'}
          payload={review}
          title={t('financeOpening')}
          close={() => setReview(undefined)}
          posted={(entry) => {
            setReceipt(entry.id);
            setReview(undefined);
            refresh();
          }}
        >
          <Typography>
            {shopName} · {contact.name}
          </Typography>
          <Typography>
            {t(review.role === 'agent' ? 'agent' : 'customer')} ·{' '}
            {t(review.direction === 'payable' ? 'payable' : 'receivable')}
          </Typography>
          <Typography>
            {t('financeAmount')}{' '}
            <bdi>
              {review.amount} {currency?.code}
            </bdi>
          </Typography>
          <Typography>
            {t('financeBook')} <bdi>{review.book_afn} AFN</bdi>
          </Typography>
          <Typography>{review.reason}</Typography>
        </FinancialPosting>
      )}
    </>
  );
}
