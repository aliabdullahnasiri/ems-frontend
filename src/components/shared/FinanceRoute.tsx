import { lazy, Suspense } from 'react';
import { RequestState } from './Contracts';
import type { FinanceSectionName } from './FinancialSetup';

const FinancePage = lazy(() => import('./FinancePage').then(module => ({ default: module.FinancePage })));

export function FinanceRoute({ section }: { section: FinanceSectionName }) {
 return <Suspense fallback={<RequestState loading/>}><FinancePage section={section}/></Suspense>;
}
