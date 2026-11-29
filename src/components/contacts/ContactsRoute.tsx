import { lazy, Suspense } from 'react';
import { RequestState } from '../shared/Contracts';

const ContactsPage = lazy(() => import('./ContactsPage'));

export function ContactsRoute({ role }: { role: 'customer' | 'agent' }) {
  return (
    <Suspense fallback={<RequestState loading />}>
      <ContactsPage key={role} role={role} />
    </Suspense>
  );
}
