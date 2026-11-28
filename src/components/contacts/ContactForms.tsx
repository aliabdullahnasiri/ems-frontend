import { downloadPrivate } from './downloadPrivate';
import { AddRounded, EditOutlined, FileUploadOutlined, FileDownloadOutlined } from '@mui/icons-material';
import { useState } from 'react';
import { Checkbox, FormControlLabel, Box, Stack } from '@mui/material';
import { ApiError, request } from '../../api/client';
import type { ContactCreateRequest, ContactData } from '../../api/generated';
import { useAuthText } from '../auth/text';
import { ActionDialog, Edit, WorkspaceField, WorkspaceFileField } from '../shared/WorkspaceForms';
import { CopyableUuid } from '../shared/CopyableUuid';

export function ContactForm({
  contact,
  shop,
  identity,
  saved,
}: {
  contact?: ContactData;
  shop: string;
  identity: boolean;
  saved: (contact: ContactData) => void;
}) {
  const t = useAuthText();
  const fields = [
    ['name', 'nameLabel', 150],
    ['phone', 'phone', 50],
    ['location', 'address', 500],
    ['notes', 'contactNotes', 2000],
    ...(identity ? [['identification', 'contactIdentity', 2000] as const] : []),
  ] as const;
  return (
    <ActionDialog
      title={t(contact ? 'editContact' : 'newContact')}
      primary={!contact}
      compact={!!contact}
      icon={contact ? <EditOutlined /> : <AddRounded />}
    >
      <Edit
        title={t('saveChanges')}
        save={async (form) => {
          const value = (name: string) => String(form.get(name) ?? '').trim();
          const data = {
            name: value('name'),
            phone: value('phone') || null,
            location: value('location') || null,
            notes: value('notes') || null,
            is_customer: !!contact?.is_customer || form.has('customer'),
            is_agent: !!contact?.is_agent || form.has('agent'),
            ...(identity && { identification: value('identification') || null }),
          } satisfies Omit<ContactCreateRequest, 'shop_uuid'>;
          if (!data.is_customer && !data.is_agent) throw new ApiError(422, t('contactRoleRequired'));
          const body = contact
            ? Object.fromEntries(
                Object.entries(data).filter(([key, val]) => contact[key as keyof typeof data] !== val),
              )
            : { ...data, shop_uuid: shop };
          saved(
            await request<ContactData>(contact ? '/contacts/' + contact.uuid : '/contacts', {
              method: contact ? 'PATCH' : 'POST',
              body: JSON.stringify(body),
            }),
          );
        }}
      >
        {fields.map(([name, label, maxLength]) => (
          <WorkspaceField
            key={name}
            name={name}
            label={t(label)}
            defaultValue={contact?.[name] ?? ''}
            required={name === 'name'}
            maxLength={maxLength}
            multiline={name === 'notes'}
          />
        ))}
        <Stack direction="row">
          {(['customer', 'agent'] as const).map((role) => (
            <FormControlLabel
              key={role}
              label={t(role)}
              control={
                <Checkbox
                  name={role}
                  disabled={contact?.[`is_${role}`]}
                  defaultChecked={contact?.[`is_${role}`] ?? role === 'customer'}
                />
              }
            />
          ))}
        </Stack>
      </Edit>
    </ActionDialog>
  );
}

export function IdentityFiles({
  contact,
  shop,
  grants,
}: {
  contact: ContactData;
  shop: string;
  grants: string[];
}) {
  const t = useAuthText();
  const [reference, setReference] = useState('');
  const upload =
    contact.is_active && grants.includes('attachment:manage') && grants.includes('contact:manage');
  const download = grants.includes('attachment:read');
  if (!grants.includes('settings:update') || (!upload && !download)) return null;
  return (
    <>
      {upload && (
        <ActionDialog compact icon={<FileUploadOutlined />} title={t('uploadFile')}>
          <Edit
            title={t('uploadFile')}
            save={async (form) => {
              form.set('shop_uuid', shop);
              form.set('contact_uuid', contact.uuid);
              const result = await request<{ data: { uuid: string } } | { uuid: string }>('/files', {
                method: 'POST',
                body: form,
              });
              setReference('data' in result ? result.data.uuid : result.uuid);
            }}
          >
            <WorkspaceFileField />
          </Edit>
        </ActionDialog>
      )}
      {download && (
        <ActionDialog compact icon={<FileDownloadOutlined />} title={t('downloadFile')}>
          <Edit
            title={t('downloadFile')}
            save={async (form) => {
              const uuid = String(form.get('uuid')).trim();
              await downloadPrivate('/files/' + encodeURIComponent(uuid), uuid);
            }}
          >
            <WorkspaceField required name="uuid" label={t('attachmentId')} defaultValue={reference} />
          </Edit>
        </ActionDialog>
      )}
      {reference && (
        <Box sx={{ gridRow: 2, gridColumn: '1 / span 4', justifySelf: 'end' }}>
          <CopyableUuid uuid={reference} />
        </Box>
      )}
    </>
  );
}
