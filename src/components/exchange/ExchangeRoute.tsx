import { lazy, Suspense } from 'react';
import { Navigate } from 'react-router-dom';
import { useSession } from '../../context/Session';
import { RequestState } from '../shared/Contracts';

const ExchangeCounter = lazy(() => import('./ExchangeCounter'));

export type ExchangeSection = 'rateHistory' | 'tradeHistory';

export function ExchangeIndex() {
  const { context } = useSession();
  const grants = context?.permissions ?? [];
  const destination = grants.includes('exchange:create') || grants.includes('exchange:read') ? 'history' : 'rates';
  return <Navigate replace to={'/exchanges/' + destination}/>;
}

export function ExchangeRoute({ section }: { section: ExchangeSection }) {
  return <Suspense fallback={<RequestState loading/>}><ExchangeCounter section={section}/></Suspense>;
}
