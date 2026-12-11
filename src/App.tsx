import { useEffect } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider } from './context/AuthContext';
import { CustomerCommerceProvider } from './context/CustomerCommerceContext';
import { StorefrontConfigProvider, useStorefrontConfig } from './context/StorefrontConfigContext';
import { StorefrontLayout } from './components/layout/StorefrontLayout';
import { AdminLayout } from './components/layout/AdminLayout';
import { HomePage } from './pages/storefront/HomePage';
import { SearchPage } from './pages/storefront/SearchPage';
import { ShopPage } from './pages/storefront/ShopPage';
import { CategoryPage } from './pages/storefront/CategoryPage';
import { ProductDetailPage } from './pages/storefront/ProductDetailPage';
import { CustomerLoginPage } from './pages/storefront/CustomerLoginPage';
import { CustomerRegisterPage } from './pages/storefront/CustomerRegisterPage';
import { ForgotPasswordPage } from './pages/storefront/ForgotPasswordPage';
import { CustomerAccountPage } from './pages/storefront/CustomerAccountPage';
import { CartPage } from './pages/storefront/CartPage';
import { WishlistPage } from './pages/storefront/WishlistPage';
import { CheckoutPage } from './pages/storefront/CheckoutPage';
import { CustomerOrdersPage } from './pages/storefront/CustomerOrdersPage';
import { CustomerOrderDetailPage } from './pages/storefront/CustomerOrderDetailPage';
import {
  AboutPage,
  ContactPage,
  HelpCentrePlaceholderPage,
  OrderTrackingPage,
  PolicyPlaceholderPage,
} from './pages/storefront/CustomerPlaceholderPages';
import { BrandGuidelinesPage } from './pages/foundation/BrandGuidelinesPage';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminMediaPage } from './pages/admin/AdminMediaPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';
import { AdminCatalogueOverviewPage } from './pages/admin/AdminCatalogueOverviewPage';
import { AdminCatalogueProductsPage } from './pages/admin/AdminCatalogueProductsPage';
import { AdminCatalogueCategoriesPage } from './pages/admin/AdminCatalogueCategoriesPage';
import { AdminCatalogueProductFormPage } from './pages/admin/AdminCatalogueProductFormPage';
import { AdminOrdersPage } from './pages/admin/AdminOrdersPage';
import { AdminOrderDetailPage } from './pages/admin/AdminOrderDetailPage';
import { AdminInventoryPage } from './pages/admin/AdminInventoryPage';
import { AdminInventoryDetailPage } from './pages/admin/AdminInventoryDetailPage';
import { AdminFulfilmentPage } from './pages/admin/AdminFulfilmentPage';
import { AdminFulfilmentDetailPage } from './pages/admin/AdminFulfilmentDetailPage';
import {
  AdminCustomersPage,
  AdminImportCenterPage,
  AdminPaymentsPage,
  AdminReviewsPage,
  AdminShipmentsPage,
  AdminSuppliersPage,
} from './pages/admin/AdminPlaceholderPages';
import { buttonVariants } from './components/ui/button';
import { cn } from './lib/utils';

function RouteMetadataSync() {
  const { pathname } = useLocation();
  const { config } = useStorefrontConfig();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });

    // Dynamic catalogue and Phase 06 customer routes manage their own SEO via usePageSeo
    if (
      pathname === '/shop' ||
      pathname === '/search' ||
      pathname.startsWith('/category/') ||
      pathname.startsWith('/products/') ||
      pathname === '/login' ||
      pathname === '/register' ||
      pathname === '/forgot-password' ||
      pathname === '/account' ||
      pathname === '/cart' ||
      pathname === '/wishlist' ||
      pathname === '/checkout' ||
      pathname === '/orders' ||
      pathname.startsWith('/orders/')
    ) {
      return;
    }

    const pageTitleMap: Record<string, string> = {
      '/': config.seo.defaultTitle,
      '/about': `About · ${config.brand.name}`,
      '/contact': `Contact · ${config.brand.name}`,
      '/help': `Help Centre · ${config.brand.name}`,
      '/brand-guidelines': `Brand Guidelines · ${config.brand.name}`,
      '/admin/login': `Admin Access · ${config.brand.name}`,
      '/admin': `Admin Foundation · ${config.brand.name}`,
      '/admin/catalogue': `Catalogue Overview · ${config.brand.name}`,
      '/admin/catalogue/products': `Catalogue Products · ${config.brand.name}`,
      '/admin/catalogue/products/new': `New Product · ${config.brand.name}`,
      '/admin/catalogue/categories': `Catalogue Categories · ${config.brand.name}`,
      '/admin/products': `Catalogue Products · ${config.brand.name}`,
      '/admin/categories': `Catalogue Categories · ${config.brand.name}`,
      '/admin/inventory': `Inventory · ${config.brand.name}`,
      '/admin/fulfilment': `Order Fulfilment · ${config.brand.name}`,
      '/admin/orders': `Orders · ${config.brand.name}`,
      '/admin/media': `Media Studio · ${config.brand.name}`,
      '/admin/settings': `Storefront Settings · ${config.brand.name}`,
    };

    if (pageTitleMap[pathname]) {
      document.title = pageTitleMap[pathname];
    } else if (pathname.startsWith('/track/')) {
      document.title = `Track Order · ${config.brand.name}`;
    } else if (pathname.startsWith('/policies/')) {
      document.title = `Policy · ${config.brand.name}`;
    } else if (pathname.startsWith('/admin/inventory/')) {
      document.title = `Product Inventory · ${config.brand.name}`;
    } else if (pathname.startsWith('/admin/fulfilment/')) {
      document.title = `Fulfilment Detail · ${config.brand.name}`;
    } else if (pathname.startsWith('/admin/orders/')) {
      document.title = `Order Detail · ${config.brand.name}`;
    } else if (pathname.startsWith('/admin/catalogue/products/') && pathname.endsWith('/edit')) {
      document.title = `Edit Product · ${config.brand.name}`;
    } else if (pathname.startsWith('/admin/')) {
      document.title = `Admin · ${config.brand.name}`;
    } else {
      document.title = config.seo.defaultTitle;
    }
  }, [pathname, config]);

  return null;
}

function NotFoundPage() {
  return (
    <section className="mx-auto max-w-3xl px-4 py-24 text-center sm:px-6 lg:px-8">
      <p className="font-mono-tabular text-xs text-[#9E7C4C]">404 · Route Not Found</p>
      <h1 className="mt-3 font-display text-4xl font-medium text-[#172B3A] sm:text-5xl">
        Page Not Found
      </h1>
      <p className="mt-4 text-sm leading-relaxed text-[#5B6066]">
        The requested path is not registered in the VEYORA storefront.
      </p>
      <div className="mt-8 flex justify-center gap-3">
        <Link to="/" className={cn(buttonVariants({ variant: 'primary', size: 'md' }))}>
          Return Home
        </Link>
        <Link to="/shop" className={cn(buttonVariants({ variant: 'outline', size: 'md' }))}>
          Explore Shop
        </Link>
      </div>
    </section>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <StorefrontConfigProvider>
          <CustomerCommerceProvider>
            <BrowserRouter>
              <RouteMetadataSync />
              <Routes>
                {/* Customer Storefront Routes */}
                <Route element={<StorefrontLayout />}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/shop" element={<ShopPage />} />
                  <Route path="/category/:slug" element={<CategoryPage />} />
                  <Route path="/products/:slug" element={<ProductDetailPage />} />
                  <Route path="/search" element={<SearchPage />} />
                  <Route path="/login" element={<CustomerLoginPage />} />
                  <Route path="/register" element={<CustomerRegisterPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/account" element={<CustomerAccountPage />} />
                  <Route path="/cart" element={<CartPage />} />
                  <Route path="/wishlist" element={<WishlistPage />} />
                  <Route path="/checkout" element={<CheckoutPage />} />
                  <Route path="/orders" element={<CustomerOrdersPage />} />
                  <Route path="/orders/:orderId" element={<CustomerOrderDetailPage />} />
                  <Route path="/track/:token" element={<OrderTrackingPage />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/contact" element={<ContactPage />} />
                  <Route path="/help" element={<HelpCentrePlaceholderPage />} />
                  <Route path="/policies/:policySlug" element={<PolicyPlaceholderPage />} />
                  <Route path="/brand-guidelines" element={<BrandGuidelinesPage />} />
                  <Route path="*" element={<NotFoundPage />} />
                </Route>

                {/* Protected Admin Routes */}
                <Route path="/admin/login" element={<AdminLoginPage />} />
                <Route path="/admin" element={<AdminLayout />}>
                  <Route index element={<AdminOverviewPage />} />
                  <Route path="catalogue" element={<AdminCatalogueOverviewPage />} />
                  <Route path="catalogue/products" element={<AdminCatalogueProductsPage />} />
                  <Route path="catalogue/products/new" element={<AdminCatalogueProductFormPage />} />
                  <Route path="catalogue/products/:id/edit" element={<AdminCatalogueProductFormPage />} />
                  <Route path="catalogue/categories" element={<AdminCatalogueCategoriesPage />} />
                  <Route path="products" element={<AdminCatalogueProductsPage />} />
                  <Route path="categories" element={<AdminCatalogueCategoriesPage />} />
                  <Route path="suppliers" element={<AdminSuppliersPage />} />
                  <Route path="import-center" element={<AdminImportCenterPage />} />
                  <Route path="media" element={<AdminMediaPage />} />
                  <Route path="inventory" element={<AdminInventoryPage />} />
                  <Route path="inventory/:productId" element={<AdminInventoryDetailPage />} />
                  <Route path="fulfilment" element={<AdminFulfilmentPage />} />
                  <Route path="fulfilment/:orderId" element={<AdminFulfilmentDetailPage />} />
                  <Route path="orders" element={<AdminOrdersPage />} />
                  <Route path="orders/:id" element={<AdminOrderDetailPage />} />
                  <Route path="customers" element={<AdminCustomersPage />} />
                  <Route path="payments" element={<AdminPaymentsPage />} />
                  <Route path="shipments" element={<AdminShipmentsPage />} />
                  <Route path="reviews" element={<AdminReviewsPage />} />
                  <Route path="settings" element={<AdminSettingsPage />} />
                </Route>
              </Routes>
            </BrowserRouter>
          </CustomerCommerceProvider>
        </StorefrontConfigProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
