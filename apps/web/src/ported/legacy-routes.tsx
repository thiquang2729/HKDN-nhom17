import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { I18nProvider } from 'react-aria-components';
import { AdminLayout } from '@/features/admin/components/admin-layout';
import { PortalSessionGate } from './admin/components/auth/PortalSessionGate';
const client = new QueryClient();
export function LegacyLayout(){return <PortalSessionGate><I18nProvider locale="vi-VN"><QueryClientProvider client={client}><AdminLayout/></QueryClientProvider></I18nProvider></PortalSessionGate>;}
