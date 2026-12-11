import { Outlet, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { StorefrontHeader } from './StorefrontHeader';
import { StorefrontFooter } from './StorefrontFooter';

export function StorefrontLayout() {
  const location = useLocation();

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F4EF] text-[#202326]">
      <a
        href="#storefront-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-[#172B3A] focus:px-4 focus:py-2 focus:text-sm focus:text-white"
      >
        Skip to content
      </a>

      <StorefrontHeader />

      <motion.main
        id="storefront-main"
        key={location.pathname}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="flex-1"
      >
        <Outlet />
      </motion.main>

      <StorefrontFooter />
    </div>
  );
}
