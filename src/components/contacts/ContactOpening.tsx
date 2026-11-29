import { ChoiceToggle } from '../shared/ChoiceToggle';
import { RecordPicker } from '../shared/RecordPicker';
import { useState, type ReactNode } from 'react';
import { Alert, Typography } from '@mui/material';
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
  renderHeader,
}: {
  contact: ContactData;
  shopName: string;
  refresh: () => void;
  renderHeader?: (action?: ReactNode) => ReactNode;
}) {
  const t = useAuthText();
  const currencies = useResource<CurrencyData[]>('/currencies', 0, true);
  const active = currencies?.data?.filter((c) => c.is_active) ?? [];
  const [selected, setSelected] = useState<string>();
  const currency = selected === undefined ? active[0] : active.find(c => String(c.id) === selected);
  const [review, setReview] = useState<ContactOpeningRequest>();
  const [receipt, setReceipt] = useState<number>();
  const roles = (['customer', 'agent'] as const).filter((role) => contact[`is_${role}`]);
  const action = active.length > 0 && (
    <ActionDialog primary={!!renderHeader} title={t('financeOpening')}>
      <Edit
        title={t('financeReview')}
        save={async (form) => {
          const value = (name: string) => String(form.get(name) ?? '').trim();
          if (!currency) throw Error(t('requiredField'));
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
        <ChoiceToggle name="role" label={t('rolesLabel')} defaultValue={roles[0]}
          options={roles.map(role => ({ value: role, label: t(role) }))}/>
        <ChoiceToggle name="direction" label={t('contactDirection')} defaultValue="receivable"
          options={(['receivable', 'payable'] as const).map(value => ({ value, label: t(value) }))}/>
        <RecordPicker required name="currency_id" label={t('financeCurrency')} value={currency ? String(currency.id) : ''} onChange={setSelected}
          options={active.map(c => ({ value: String(c.id), label: c.code, uuid: c.uuid }))}/>
        <WorkspaceField required name="amount" label={t('financeAmount') + (currency ? ' (' + currency.code + ')' : '')} />
        {currency && currency.code !== 'AFN' && <WorkspaceField required name="book_afn" label={t('financeBook')} />}
        <WorkspaceField required name="reason" label={t('financeReason')} maxLength={500} />
      </Edit>
    </ActionDialog>
  );
  return (
    <>
      {renderHeader?.(action)}
      {currencies?.error && <Alert severity="error">{currencies.error}</Alert>}
      {receipt !== undefined && (
        <Alert severity="success">{t('financePosted').replace('{id}', String(receipt))}</Alert>
      )}
      {!renderHeader && action}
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
