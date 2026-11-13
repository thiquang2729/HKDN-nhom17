import {BrowserRouter} from 'react-router-dom';import {PortalRoutes} from '@/ported/routes';import {ToastProvider} from '@/ported/components/toast-provider';
export function App(){return <ToastProvider><BrowserRouter><PortalRoutes/></BrowserRouter></ToastProvider>;}
