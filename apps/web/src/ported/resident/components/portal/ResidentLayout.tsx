import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { ResidentContentSkeleton } from '@/ported/components/page-skeleton';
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
              fallback={<ResidentContentSkeleton />}
            >
              <Outlet />
            </Suspense>
          </ResidentPortalShell>
        </ResidentLiveProvider>
      </PortalSessionGate>
    </div>
  );
}
