import { PortalSessionGate } from '@/components/auth/PortalSessionGate';
import { ResidentPortalShell } from '@/components/portal/ResidentPortalShell';

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return <PortalSessionGate><ResidentPortalShell>{children}</ResidentPortalShell></PortalSessionGate>;
}
