import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from '@/features/admin/components/admin-layout';
import { ALL_ADMIN_NAV_ITEMS } from '@/features/admin/navigation/admin-navigation';
import { AdminModulePlaceholderPage } from '@/features/admin/pages/admin-module-placeholder-page';
import { FoundationPage } from '@/features/foundation/foundation-page';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<FoundationPage />} />

          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Navigate to="/admin/room-matrix" replace />} />
            {ALL_ADMIN_NAV_ITEMS.map((item) => (
              <Route
                key={item.id}
                path={item.path.replace('/admin/', '')}
                element={<AdminModulePlaceholderPage />}
              />
            ))}
            <Route
              path="*"
              element={
                <section className="max-w-xl rounded-lg border border-border bg-card p-6">
                  <h2 className="text-base font-semibold text-foreground">
                    Không tìm thấy màn hình quản trị
                  </h2>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Đường dẫn này chưa thuộc danh sách màn hình hiện hành của Admin Portal.
                  </p>
                  <Link
                    to="/admin/room-matrix"
                    className="mt-4 inline-block text-sm font-medium text-primary underline underline-offset-4"
                  >
                    Về Ma trận phòng
                  </Link>
                </section>
              }
            />
          </Route>

          <Route
            path="*"
            element={
              <main className="p-8">
                <h1>Không tìm thấy trang</h1>
                <Link to="/">Về trang chủ</Link>
              </main>
            }
          />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
