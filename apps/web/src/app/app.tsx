import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { FoundationPage } from '@/features/foundation/foundation-page';

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 30_000 } } });

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<FoundationPage />} />
          <Route path="*" element={<main className="p-8"><h1>Không tìm thấy trang</h1><Link to="/">Về trang chủ</Link></main>} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
