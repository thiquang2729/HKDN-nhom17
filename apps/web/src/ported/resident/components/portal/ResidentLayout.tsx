import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { PortalSessionGate } from '@/ported/resident/components/auth/PortalSessionGate';
import { ResidentLiveProvider } from '@/ported/resident/components/portal/resident-live-data';
import { ResidentPortalShell } from '@/ported/resident/components/portal/ResidentPortalShell';

export function ResidentLayout() {
  return (
    <div className="ported-portal">
      <PortalSessionGate>
        <ResidentLiveProvider>
          <ResidentPortalShell>
            <Suspense
              fallback={
                <div className="mx-auto max-w-3xl space-y-4">
                  <Skeleton className="h-32 w-full rounded-xl" />
                  <Skeleton className="h-48 w-full rounded-xl" />
                </div>
              }
            >
              <Outlet />
            </Suspense>
          </ResidentPortalShell>
        </ResidentLiveProvider>
      </PortalSessionGate>
    </div>
  );
}
