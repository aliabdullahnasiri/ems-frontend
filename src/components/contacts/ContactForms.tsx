import { downloadPrivate } from './downloadPrivate';
import { AddRounded, EditOutlined, FileUploadOutlined, FileDownloadOutlined } from '@mui/icons-material';
import { useState } from 'react';
import { Box } from '@mui/material';
import { request } from '../../api/client';
import type { ContactCreateRequest, ContactData } from '../../api/generated';
import { useAuthText } from '../auth/text';
import { ActionDialog, Edit, WorkspaceField, WorkspaceFileField } from '../shared/WorkspaceForms';
import { CopyableUuid } from '../shared/CopyableUuid';

export function ContactForm({
  directoryRole,
  contact,
  shop,
  identity,
  saved,
}: {
  directoryRole: 'customer' | 'agent';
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
      title={t(contact ? 'editContact' : directoryRole === 'agent' ? 'addAgent' : 'addCustomer')}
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
            ...(identity && { identification: value('identification') || null }),
          } satisfies Partial<ContactCreateRequest>;
          const body = contact
            ? Object.fromEntries(
                Object.entries(data).filter(([key, val]) => contact[key as keyof typeof data] !== val),
              )
            : {
                ...data,
                shop_uuid: shop,
                is_customer: directoryRole === 'customer',
                is_agent: directoryRole === 'agent',
              } satisfies ContactCreateRequest;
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
