import { useId, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Alert,
  Button,
  Box,
  Chip,
  Dialog,
  DialogContent,
  Tab,
  Tabs,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import { request, sessionVersion } from '../../api/client';
import type { ContactData, OrganizationData } from '../../api/generated';
import { useSession } from '../../context/Session';
import { workingShop } from '../../context/shopSelection';
import { useAuthText } from '../auth/text';
import { RequestState } from '../shared/Contracts';
import {
  AccountBalanceWalletOutlined,
  StorefrontOutlined,
  VisibilityOutlined,
  PersonOutlineRounded,
  BadgeOutlined,
  CheckCircleOutlineRounded,
  PauseCircleOutlineRounded,
  PersonOffOutlined,
  ArrowForwardRounded,
} from '@mui/icons-material';
import { FinanceSummary } from '../shared/FinanceSummary';
import { TableFilters } from '../shared/TableFilters';
import { CopyableUuid } from '../shared/CopyableUuid';
import { useLocale } from '../../i18n/locale';
import type { FinanceShop } from '../shared/ShopSettings';
import { ActionDialog, Edit, ModalHeader, WorkspaceField } from '../shared/WorkspaceForms';
import { ValidatedForm } from '../shared/ValidatedForm';
import { useResource } from '../shared/useResource';
import { ContactForm, IdentityFiles } from './ContactForms';
import { WorkspaceTable } from '../shared/WorkspaceTable';
import type { GridColDef } from '@mui/x-data-grid';
import { ContactProfile } from './ContactProfile';
import { ContactOpening } from './ContactOpening';
import { ContactStatement } from './ContactStatement';

type DirectoryRole = 'customer' | 'agent';

export default function ContactsPage({ role }: { role: DirectoryRole }) {
  const { direction } = useLocale();
  const t = useAuthText();
  const { context } = useSession();
  const grants = context?.permissions ?? [];
  const version = sessionVersion();
  const canList = grants.includes('settings:read');
  const [retry, setRetry] = useState(0);
  const shops = useResource<FinanceShop[]>(canList ? '/shops' : '', version + retry, true);
  const org = useResource<OrganizationData>(
    grants.includes('opening_balance:create') ? '/auth/organization' : '',
    version + retry,
  );
  const [manual, setManual] = useState('');
  const shop = canList
    ? workingShop(shops?.data ?? [], context?.user_id, context?.organization_id)
    : undefined;
  const uuid = canList ? shop?.uuid : manual;
  return (
    <Stack spacing={2.5} sx={{ minWidth: 0 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' } }}>
        <Box>
          <Typography variant="h4" component="h1">
            {t(role === 'customer' ? 'customersLabel' : 'agentsLabel')}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
            {t('contactsIntro')}
          </Typography>
        </Box>
        <Button component={Link} to="/organizations" variant="contained"
          endIcon={<ArrowForwardRounded sx={{ transform: direction === 'rtl' ? 'rotate(180deg)' : undefined }} />}>
          {t('manageOrganizations')}
        </Button>
      </Stack>
      {org?.error && (
        <Alert severity="error" action={<Button onClick={() => setRetry((n) => n + 1)}>{t('retry')}</Button>}>
          {org.error}
        </Alert>
      )}
      {canList && !shops && <RequestState loading />}
      {shops?.error && (
        <Alert severity="error" action={<Button onClick={() => setRetry((n) => n + 1)}>{t('retry')}</Button>}>
          {shops.error}
        </Alert>
      )}
      {canList && shops?.data && !shop && (
        <Button component={Link} to="/organizations?section=shops">
          {t('chooseWorkingShop')}
        </Button>
      )}
      {!canList && (
        <ValidatedForm
          sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}
          onSubmit={(e) => {
            e.preventDefault();
            setManual(String(new FormData(e.currentTarget).get('uuid')).trim());
          }}
        >
          <WorkspaceField
            required
            name="uuid"
            label={t('shopUuid')}
          />
          <Button type="submit">{t('openShop')}</Button>
        </ValidatedForm>
      )}
      {uuid && (
        <Directory
          key={version + uuid + role}
          role={role}
          shop={uuid}
          shopName={shop?.name ?? uuid}
          grants={grants}
          owner={!!org?.data && org.data.owner_id === context?.user_id}
        />
      )}
    </Stack>
  );
}

function Directory({
  role,
  shop,
  shopName,
  grants,
  owner,
}: {
  role: DirectoryRole;
  shop: string;
  shopName: string;
  grants: string[];
  owner: boolean;
}) {
  const t = useAuthText();
  const label = t(role === 'customer' ? 'customersLabel' : 'agentsLabel');
  const isCustomer = role === 'customer';
  const [ledgerRevision, setLedgerRevision] = useState(0);
  const dialogId = useId();
  const [section, setSection] = useState<'balances' | 'details' | 'statement'>('balances');
  function closeDetails() {
    setSelected('');
    setSection('balances');
  }
  const [selected, setSelected] = useState('');
  const [revision, setRevision] = useState(0);
  const [search, setSearch] = useState('');
  const [pageSize, setPageSize] = useState(10);
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(0);
  const refresh = () => setRevision((v) => v + 1);
  const path = '/contacts/' + selected;
  const detail = useResource<ContactData>(selected ? path : '', revision);
  const query = new URLSearchParams({ shop_uuid: shop, role, limit: String(pageSize + 1), offset: String(page * pageSize) });
  if (search.trim()) query.set('search', search.trim());
  if (status) query.set('active', status);
  const list = useResource<ContactData[]>('/contacts?' + query, revision);
  const manage = grants.includes('contact:manage');
  const identity = grants.includes('settings:update');
  const saved = (contact: ContactData) => {
    setSelected(contact.uuid);
    refresh();
  };
  const contact = detail?.data;
  const balanceHeader = (action?: ReactNode) => (
    <FinanceSummary heading="h3" name={t('contactBalances')} icon={<AccountBalanceWalletOutlined />} borderRadius="28px"
      details={<Typography variant="body2" color="text.secondary" sx={{ mt: 1, lineHeight: 1.65 }}>
        {t('customerBalancesDescription')}
      </Typography>}
      action={action}/>
  );
  const opening = section === 'balances' && contact?.is_active && owner && grants.includes('opening_balance:create')
    ? <ContactOpening contact={contact} shopName={shopName} refresh={() => setLedgerRevision(v => v + 1)}
        renderHeader={isCustomer ? balanceHeader : undefined}/>
    : null;
  const rows = list?.data;
  const hasNext = !!rows && rows.length > pageSize;
  const total = rows && !hasNext ? page * pageSize + rows.length : -1;
  return (
    <Paper sx={{ p: { xs: 2, md: 3 }, minWidth: 0, borderRadius: '24px' }}>
      <Stack spacing={2} sx={{ minWidth: 0 }}>
        <FinanceSummary label={t('workingShop')} name={shopName} icon={<StorefrontOutlined />}
          details={rows && <Chip size="small" variant="outlined" sx={{ mt: .75 }}
            label={label + ' · ' + (hasNext ? (page + 1) * pageSize + '+' : total)} />}
          action={<>
            <TableFilters advanced showActive label={label} values={{ search, status }}
              fields={[
                { key: 'search', type: 'search', label: t('contactSearch') },
                { key: 'status', type: 'select', toggle: true, label: t('statusLabel'), allLabel: t('allTableStatuses'),
                  options: [{ value: 'true', label: t('activeLabel') }, { value: 'false', label: t('inactiveLabel') }] },
              ]}
              onChange={values => {
                setSearch((values.search ?? '').slice(0, 150));
                setStatus(values.status ?? '');
                setPage(0);
              }} />
            {manage && <ContactForm directoryRole={role} shop={shop} identity={identity} saved={saved} />}
          </>} />
        {list?.error ? (
          <Alert severity="error" action={<Button onClick={refresh}>{t('retry')}</Button>}>{list.error}</Alert>
        ) : !rows ? <RequestState loading /> : (
          <WorkspaceTable<ContactData> label={label} rows={rows.slice(0, pageSize)}
            emptyLabel={t(search || status ? 'noMatchingRows' : 'noRows')}
            serverPagination={{ model: { page, pageSize }, hasNextPage: hasNext,
              onChange: model => { setPage(model.page); setPageSize(model.pageSize); } }}
            columns={[
              { field: 'uuid', headerName: 'UUID', minWidth: 155, renderCell: ({ row, tabIndex }) =>
                <CopyableUuid uuid={row.uuid} tabIndex={tabIndex}/> },
              { field: 'name', headerName: t('nameLabel'), minWidth: 145, flex: 1, renderCell: ({ row, tabIndex }) =>
                isCustomer ? <bdi>{row.name}</bdi> : <Button tabIndex={tabIndex} onClick={() => setSelected(row.uuid)}><bdi>{row.name}</bdi></Button> },
              { field: 'phone', headerName: t('phone'), minWidth: 130, flex: 1, renderCell: ({ value }) => <bdi dir="ltr">{value || '—'}</bdi> },
              { field: 'location', headerName: t('address'), minWidth: 130, flex: 1, valueFormatter: value => value || '—' },
              { field: 'is_active', headerName: t('statusLabel'), width: 115, renderCell: ({ value }) =>
                <Chip variant="outlined" size="small" label={t(value ? 'activeLabel' : 'inactiveLabel')}/> },
              ...(isCustomer ? [{ field: 'actions', headerName: t('actionsLabel'), width: 115, align: 'right', headerAlign: 'right',
                renderCell: ({ row, tabIndex }) => <Button size="small" tabIndex={tabIndex} startIcon={<VisibilityOutlined/>}
                  aria-label={t('viewContact') + ' ' + row.name} onClick={() => setSelected(row.uuid)}>{t('viewContact')}</Button>,
              } satisfies GridColDef<ContactData>] : []),
            ]}/>
        )}
        <Dialog
          open={!!selected}
          fullWidth
          maxWidth="lg"
          slotProps={{
            paper: {
              sx: {
                width: { xs: 'calc(100% - 24px)', sm: '100%' },
                m: { xs: 1.5, sm: 4 },
                borderRadius: '18px',
                height: { xs: 'calc(100% - 24px)', sm: 'min(720px, calc(100% - 64px))' },
              },
            },
          }}
          scroll="paper"
          onClose={closeDetails}
          aria-labelledby={dialogId}
          aria-describedby={dialogId + '-description'}
        >
          <ModalHeader
            id={dialogId}
            title={t('contactDialogTitle')}
            description={t('contactDialogDescription')}
            onClose={closeDetails}
          />
          {contact && (
            <Box sx={{ mx: { xs: 2, sm: 3 }, my: 1 }}>
              <FinanceSummary
                heading="h3"
                label={shopName}
                name={contact.name}
                icon={contact.is_agent ? <BadgeOutlined /> : <PersonOutlineRounded />}
                action={
                  (manage || (identity && grants.includes('attachment:read'))) && (
                    <Box
                      role="group"
                      aria-label={t('financeActions')}
                      sx={{
                        display: 'grid',
                        gridAutoFlow: 'column',
                        gridAutoColumns: 'max-content',
                        alignItems: 'center',
                        gap: 0.5,
                        marginInlineStart: 'auto',
                        '& .MuiIconButton-root': { width: 44, height: 44 },
                      }}
                    >
                      {manage && (
                        <>
                          <ContactForm directoryRole={role} contact={contact} shop={shop} identity={identity} saved={saved} />
                          {contact.is_active && (
                            <ActionDialog
                              title={t('financeDeactivate')}
                              icon={<PersonOffOutlined />}
                              compact
                              destructive
                            >
                              <Edit
                                title={t('confirmAction')}
                                save={async () => {
                                  saved(
                                    await request<ContactData>(path, {
                                      method: 'PATCH',
                                      body: JSON.stringify({ is_active: false }),
                                    }),
                                  );
                                }}
                              >
                                <Typography>{contact.name}</Typography>
                              </Edit>
                            </ActionDialog>
                          )}
                        </>
                      )}
                      <IdentityFiles key={contact.uuid} shop={shop} contact={contact} grants={grants} />
                    </Box>
                  )
                }
                details={
                  <Stack direction="row" sx={{ mt: 0.75, gap: 0.75, flexWrap: 'wrap' }}>
                    {contact.is_customer && (
                      <Chip
                        size="small"
                        variant="outlined"
                        icon={<PersonOutlineRounded />}
                        label={t('customer')}
                      />
                    )}
                    {contact.is_agent && (
                      <Chip size="small" variant="outlined" icon={<BadgeOutlined />} label={t('agent')} />
                    )}
                    <Chip
                      size="small"
                      variant="outlined"
                      color={contact.is_active ? 'success' : 'default'}
                      icon={contact.is_active ? <CheckCircleOutlineRounded /> : <PauseCircleOutlineRounded />}
                      label={t(contact.is_active ? 'activeLabel' : 'inactiveLabel')}
                    />
                  </Stack>
                }
              />
            </Box>
          )}
          <Tabs
            value={section}
            onChange={(_, value) => setSection(value)}
            variant="scrollable"
            scrollButtons="auto"
            aria-label={t('financeDetails')}
            sx={{
              px: { xs: 1, sm: 2 },
              flexShrink: 0,
              '& .MuiTab-root': { minWidth: 0, textTransform: 'none' },
            }}
          >
            {(
              [
                ['balances', 'contactBalances'],
                ['statement', 'contactStatement'],
                ['details', 'financeDetails'],
              ] as const
            ).map(([value, label]) => (
              <Tab
                key={value}
                id={dialogId + '-' + value}
                aria-controls={dialogId + '-panel'}
                value={value}
                label={t(label)}
              />
            ))}
          </Tabs>
          <DialogContent
            dividers
            role="tabpanel"
            id={dialogId + '-panel'}
            aria-labelledby={dialogId + '-' + section}
            sx={{ p: { xs: 2, sm: 3 } }}
          >
            {detail?.error ? (
              <Alert severity="error" action={<Button onClick={refresh}>{t('retry')}</Button>}>
                {detail.error}
              </Alert>
            ) : (
              !contact && selected && <RequestState loading />
            )}
            {contact && (
              <Stack spacing={2}>
                {section === 'details' && <ContactProfile contact={contact} identity={identity}/>}
                <Box hidden={section === 'details'}>
                  <Stack spacing={2.5}>
                    {section === 'balances' && isCustomer && (opening ?? balanceHeader())}
                    <ContactStatement
                      section={section}
                      path={path}
                      revision={revision + ledgerRevision}
                      canExport={grants.includes('report:read')}
                    />
                  </Stack>
                </Box>
                {!isCustomer && opening}
              </Stack>
            )}
          </DialogContent>
        </Dialog>
      </Stack>
    </Paper>
  );
}
