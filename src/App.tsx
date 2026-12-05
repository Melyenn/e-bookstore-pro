import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ApiError } from './api/client';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { NotFound } from './components/NotFound';
import { ToastProvider } from './components/Toast';
import { AuthProvider } from './features/auth/AuthContext';
import { LoginPage } from './features/auth/LoginPage';
import { RequireAuth } from './features/auth/RequireAuth';
import { SignupPage } from './features/auth/SignupPage';
import { BookDetailPage } from './features/book/BookDetailPage';
import { CartProvider } from './features/cart/CartContext';
import { CartPage } from './features/cart/CartPage';
import { CatalogPage } from './features/catalog/CatalogPage';
import { CheckoutPage } from './features/checkout/CheckoutPage';
import { SuccessPage } from './features/checkout/SuccessPage';
import { HomePage } from './features/home/HomePage';
import { OrdersPage } from './features/orders/OrdersPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Retry network blips / cold starts, but not 4xx answers.
      retry: (count, err) => count < 2 && !(err instanceof ApiError && err.status >= 400 && err.status < 500),
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <ToastProvider>
            <AuthProvider>
              <CartProvider>
                <Routes>
                  <Route element={<Layout />}>
                    <Route index element={<HomePage />} />
                    <Route path="books" element={<CatalogPage />} />
                    <Route path="books/:bookId" element={<BookDetailPage />} />
                    <Route path="login" element={<LoginPage />} />
                    <Route path="signup" element={<SignupPage />} />
                    <Route path="cart" element={<RequireAuth><CartPage /></RequireAuth>} />
                    <Route path="checkout" element={<RequireAuth><CheckoutPage /></RequireAuth>} />
                    <Route path="checkout/success" element={<RequireAuth><SuccessPage /></RequireAuth>} />
                    <Route path="orders" element={<RequireAuth><OrdersPage /></RequireAuth>} />
                    <Route path="*" element={<NotFound />} />
                  </Route>
                </Routes>
              </CartProvider>
            </AuthProvider>
          </ToastProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
