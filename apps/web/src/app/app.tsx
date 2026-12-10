import { BrowserRouter } from 'react-router-dom';
import { Toaster } from '@/components/ui/toast';
import { ToastProvider } from '@/ported/components/toast-provider';
import { PortalRoutes } from '@/ported/routes';

export function App() {
  return (
    <Toaster>
      <ToastProvider>
        <BrowserRouter>
          <PortalRoutes />
        </BrowserRouter>
      </ToastProvider>
    </Toaster>
  );
}
