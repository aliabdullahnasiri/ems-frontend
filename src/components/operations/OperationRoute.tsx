import { lazy, Suspense } from "react";
import type { AuthKey } from "../auth/text";
import { RequestState } from "../shared/Contracts";
const Page = lazy(() => import("./OperationsPage"));
export function OperationRoute(props: { section: string; title: AuthKey }) {
  return (
    <Suspense fallback={<RequestState loading />}>
      <Page {...props} />
    </Suspense>
  );
}
