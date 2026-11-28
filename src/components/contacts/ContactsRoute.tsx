import { lazy, Suspense } from 'react';
import { RequestState } from '../shared/Contracts';

const ContactsPage = lazy(() => import('./ContactsPage'));

export function ContactsRoute() {
  return (
    <Suspense fallback={<RequestState loading />}>
      <ContactsPage />
    </Suspense>
  );
}
