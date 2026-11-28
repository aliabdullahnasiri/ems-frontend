import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Alert,
  Button,
  Box,
  ButtonBase,
  Chip,
  Dialog,
  DialogContent,
  Tab,
  Tabs,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { request, sessionVersion } from '../../api/client';
import type { ContactData, OrganizationData } from '../../api/generated';
import { useSession } from '../../context/Session';
import { workingShop } from '../../context/shopSelection';
import { useAuthText } from '../auth/text';
import { RequestState, SearchInput } from '../shared/Contracts';
import {
  ContactsOutlined,
  StorefrontOutlined,
  PersonOutlineRounded,
  BadgeOutlined,
  CheckCircleOutlineRounded,
  PauseCircleOutlineRounded,
  PersonOffOutlined,
  LocalPhoneOutlined,
  PlaceOutlined,
  ChevronRightRounded,
} from '@mui/icons-material';
import { FinanceSummary } from '../shared/FinanceSummary';
import { TableFilters } from '../shared/TableFilters';
import { alpha } from '@mui/material/styles';
import { useLocale } from '../../i18n/locale';
import type { FinanceShop } from '../shared/ShopSettings';
import { ActionDialog, Edit, ModalHeader } from '../shared/WorkspaceForms';
import { useResource } from '../shared/useResource';
import { ContactForm, IdentityFiles } from './ContactForms';
import { ContactOpening } from './ContactOpening';
import { ContactStatement } from './ContactStatement';

export default function ContactsPage() {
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
    <Stack spacing={2}>
      <Box>
        <Typography variant="h4" component="h1">
          {t('contacts')}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
          {t('contactsIntro')}
        </Typography>
      </Box>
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
        <Stack
          component="form"
          direction="row"
          spacing={1}
          onSubmit={(e) => {
            e.preventDefault();
            setManual(String(new FormData(e.currentTarget).get('uuid')).trim());
          }}
        >
          <TextField
            required
            name="uuid"
            label={t('shopUuid')}
            slotProps={{ htmlInput: { pattern: '[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}' } }}
          />
          <Button type="submit">{t('openShop')}</Button>
        </Stack>
      )}
      {uuid && (
        <Directory
          key={version + uuid}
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
  shop,
  shopName,
  grants,
  owner,
}: {
  shop: string;
  shopName: string;
  grants: string[];
  owner: boolean;
}) {
  const t = useAuthText();
  const { direction } = useLocale();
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
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(0);
  const refresh = () => setRevision((v) => v + 1);
  const path = '/contacts/' + selected;
  const detail = useResource<ContactData>(selected ? path : '', revision);
  const query = new URLSearchParams({ shop_uuid: shop, limit: '26', offset: String(page * 25) });
  if (search.trim()) query.set('search', search.trim());
  if (role) query.set('role', role);
  if (status) query.set('active', status);
  const list = useResource<ContactData[]>('/contacts?' + query, revision);
  const manage = grants.includes('contact:manage');
  const identity = grants.includes('settings:update');
  const saved = (contact: ContactData) => {
    setSelected(contact.uuid);
    refresh();
  };
  const contact = detail?.data;
  const roleNames = (row: ContactData) =>
    [row.is_customer && t('customer'), row.is_agent && t('agent')].filter(Boolean).join(' · ');
  const error = list?.error;
  const filtered = !!(search.trim() || role || status);
  function clearFilters() {
    setSearch('');
    setRole('');
    setStatus('');
    setPage(0);
  }
  return (
    <Paper sx={{ p: { xs: 2, md: 3 }, minWidth: 0 }}>
      <Stack spacing={2} sx={{ minWidth: 0 }}>
        <FinanceSummary
          label={t('workingShop')}
          name={shopName}
          icon={<StorefrontOutlined />}
          action={manage && <ContactForm shop={shop} identity={identity} saved={saved} />}
        />
        {error && (
          <Alert severity="error" action={<Button onClick={refresh}>{t('retry')}</Button>}>
            {error}
          </Alert>
        )}
        <Box
          role="group"
          aria-label={t('rolesLabel')}
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3,minmax(0,1fr))',
            gap: { xs: 1, sm: 1.5 },
          }}
        >
          {(
            [
              ['', 'allContacts', ContactsOutlined],
              ['customer', 'customersLabel', PersonOutlineRounded],
              ['agent', 'agentsLabel', BadgeOutlined],
            ] as const
          ).map(([value, label, Icon]) => (
            <ButtonBase
              key={value}
              aria-pressed={role === value}
              onClick={() => {
                setRole(value);
                setPage(0);
              }}
              sx={(theme) => ({
                display: 'flex',
                flexDirection: { xs: 'column', sm: 'row' },
                gap: { xs: 0.75, sm: 1.5 },
                justifyContent: { sm: 'flex-start' },
                p: { xs: 1.25, sm: 2 },
                border: 1,
                borderRadius: '14px',
                color: role === value ? 'primary.main' : 'text.secondary',
                borderColor: role === value ? 'primary.main' : 'divider',
                bgcolor: role === value ? alpha(theme.palette.primary.main, 0.08) : 'background.paper',
                '&:hover': { bgcolor: 'action.hover' },
                '&.Mui-focusVisible': { outline: '2px solid', outlineOffset: 2 },
              })}
            >
              <Icon />
              <Typography component="span" variant="subtitle2" sx={{ textAlign: 'center' }}>
                {t(label)}
              </Typography>
            </ButtonBase>
          ))}
        </Box>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1.5}
          sx={{ alignItems: { sm: 'flex-start' } }}
        >
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <SearchInput
              label={t('contactSearch')}
              value={search}
              onChange={(v) => {
                setSearch(v.slice(0, 150));
                setPage(0);
              }}
            />
          </Box>
          <TableFilters
            advanced
            showActive
            label={t('contacts')}
            values={{ status }}
            fields={[
              {
                key: 'status',
                type: 'select',
                label: t('statusLabel'),
                allLabel: t('allTableStatuses'),
                options: [
                  { value: 'true', label: t('activeLabel') },
                  { value: 'false', label: t('inactiveLabel') },
                ],
              },
            ]}
            onChange={(values) => {
              setStatus(values.status || '');
              setPage(0);
            }}
          />
        </Stack>
        {list?.data?.length ? (
          <Box
            component="ul"
            aria-label={t('contacts')}
            sx={{
              listStyle: 'none',
              m: 0,
              p: 0,
              display: 'grid',
              gap: 2,
              gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,18rem),1fr))',
            }}
          >
            {list.data.slice(0, 25).map((row) => (
              <Box component="li" key={row.uuid} sx={{ minWidth: 0 }}>
                <ButtonBase
                  aria-label={row.name}
                  onClick={() => setSelected(row.uuid)}
                  sx={{
                    width: '100%',
                    height: '100%',
                    alignItems: 'stretch',
                    flexDirection: 'column',
                    gap: 2,
                    p: 2.25,
                    textAlign: 'start',
                    border: 1,
                    borderColor: 'divider',
                    borderRadius: '16px',
                    bgcolor: 'background.paper',
                    '&:hover': { borderColor: 'primary.main', bgcolor: 'action.hover' },
                    '&.Mui-focusVisible': {
                      outline: '2px solid',
                      outlineColor: 'primary.main',
                      outlineOffset: 2,
                    },
                  }}
                >
                  <Stack component="span" direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                    <Box
                      component="span"
                      sx={(theme) => ({
                        display: 'grid',
                        placeItems: 'center',
                        width: 44,
                        height: 44,
                        flexShrink: 0,
                        borderRadius: '12px',
                        bgcolor: alpha(theme.palette.primary.main, 0.1),
                        color: 'primary.main',
                      })}
                    >
                      {row.is_agent ? <BadgeOutlined /> : <PersonOutlineRounded />}
                    </Box>
                    <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
                      <Typography
                        component="span"
                        variant="h6"
                        sx={{ display: 'block', overflowWrap: 'anywhere' }}
                      >
                        <bdi>{row.name}</bdi>
                      </Typography>
                      <Typography component="span" variant="body2" color="text.secondary">
                        {roleNames(row)}
                      </Typography>
                    </Box>
                    <ChevronRightRounded
                      sx={{
                        color: 'text.secondary',
                        transform: direction === 'rtl' ? 'rotate(180deg)' : undefined,
                      }}
                    />
                  </Stack>
                  <Box
                    component="span"
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1,
                      flexWrap: 'wrap',
                      borderTop: 1,
                      borderColor: 'divider',
                      pt: 1.5,
                      mt: 'auto',
                    }}
                  >
                    {row.phone && (
                      <Typography
                        component="span"
                        variant="body2"
                        sx={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 0.75,
                          overflowWrap: 'anywhere',
                        }}
                      >
                        <LocalPhoneOutlined fontSize="small" color="action" />
                        <bdi dir="ltr">{row.phone}</bdi>
                      </Typography>
                    )}
                    <Chip
                      component="span"
                      size="small"
                      variant="outlined"
                      label={t(row.is_active ? 'activeLabel' : 'inactiveLabel')}
                      sx={{ marginInlineStart: 'auto' }}
                    />
                  </Box>
                  {row.location && (
                    <Typography
                      component="span"
                      variant="body2"
                      color="text.secondary"
                      sx={{ display: 'flex', alignItems: 'center', gap: 0.75, overflowWrap: 'anywhere' }}
                    >
                      <PlaceOutlined fontSize="small" />
                      <bdi>{row.location}</bdi>
                    </Typography>
                  )}
                </ButtonBase>
              </Box>
            ))}
          </Box>
        ) : list?.data ? (
          <Stack
            spacing={1}
            sx={{
              border: 1,
              borderColor: 'divider',
              borderRadius: '16px',
              py: 5,
              px: 2,
              alignItems: 'center',
              textAlign: 'center',
            }}
          >
            <Box
              sx={{
                p: 1.5,
                display: 'flex',
                borderRadius: '16px',
                bgcolor: 'action.hover',
                color: 'text.secondary',
              }}
            >
              <ContactsOutlined />
            </Box>
            <Typography variant="h6">{t(filtered || page ? 'noMatchingRows' : 'contactsEmpty')}</Typography>
            {filtered ? (
              <Button onClick={clearFilters}>{t('clearTableFilters')}</Button>
            ) : (
              manage &&
              !page && (
                <Typography variant="body2" color="text.secondary">
                  {t('contactsEmptyHelp')}
                </Typography>
              )
            )}
          </Stack>
        ) : (
          !error && <RequestState loading />
        )}
        {list?.data && (page > 0 || list.data.length > 0) && (
          <Stack
            direction="row"
            spacing={1}
            sx={{ alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap' }}
          >
            {!!list.data.length && (
              <Typography variant="body2" color="text.secondary">
                <bdi>
                  {page * 25 + 1}–{page * 25 + Math.min(25, list.data.length)}
                </bdi>
              </Typography>
            )}
            <Button size="small" disabled={!page} onClick={() => setPage(page - 1)}>
              {t('previousPage')}
            </Button>
            <Button size="small" disabled={list.data.length <= 25} onClick={() => setPage(page + 1)}>
              {t('nextPage')}
            </Button>
          </Stack>
        )}
        <Dialog
          open={!!selected}
          fullWidth
          maxWidth={section === 'statement' ? 'lg' : 'md'}
          slotProps={{
            paper: {
              sx: {
                width: { xs: 'calc(100% - 24px)', sm: '100%' },
                m: { xs: 1.5, sm: 4 },
                borderRadius: '18px',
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
                          <ContactForm contact={contact} shop={shop} identity={identity} saved={saved} />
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
                <Box hidden={section !== 'details'}>
                  <Stack spacing={2.5}>
                    <Box
                      component="dl"
                      sx={{
                        m: 0,
                        '& > div': {
                          display: 'grid',
                          gridTemplateColumns: 'minmax(6rem, 30%) 1fr',
                          gap: 2,
                          py: 1.25,
                          borderBottom: 1,
                          borderColor: 'divider',
                        },
                      }}
                    >
                      {(
                        [
                          ['phone', contact.phone],
                          ['address', contact.location],
                          ['contactNotes', contact.notes],
                          ['contactIdentity', identity && contact.identification],
                        ] as const
                      ).map(
                        ([label, value]) =>
                          (value || label === 'phone' || label === 'address') && (
                            <Box key={label}>
                              <Typography component="dt" variant="body2" color="text.secondary">
                                {t(label)}
                              </Typography>
                              <Typography
                                component="dd"
                                variant="body2"
                                sx={{
                                  m: 0,
                                  fontWeight: 500,
                                  whiteSpace: 'pre-wrap',
                                  overflowWrap: 'anywhere',
                                }}
                              >
                                <bdi dir={label === 'phone' ? 'ltr' : 'auto'}>{value || '—'}</bdi>
                              </Typography>
                            </Box>
                          ),
                      )}
                    </Box>
                    {!!contact.likely_duplicate_uuids.length && (
                      <Alert severity="warning">{t('contactDuplicate')}</Alert>
                    )}
                  </Stack>
                </Box>
                <Box hidden={section === 'details'}>
                  <ContactStatement
                    section={section}
                    path={path}
                    revision={revision + ledgerRevision}
                    canExport={grants.includes('report:read')}
                  />
                </Box>
                {section === 'balances' &&
                  contact.is_active &&
                  owner &&
                  grants.includes('opening_balance:create') && (
                    <ContactOpening
                      contact={contact}
                      shopName={shopName}
                      refresh={() => setLedgerRevision((v) => v + 1)}
                    />
                  )}
              </Stack>
            )}
          </DialogContent>
        </Dialog>
      </Stack>
    </Paper>
  );
}
