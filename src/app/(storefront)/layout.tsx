import type { ReactNode } from 'react';
import { StorefrontChrome } from '../../components/storefront/StorefrontChrome';
import { CartProvider } from '../../components/storefront/CartProvider';
import { StorefrontEffects } from '../../components/storefront/StorefrontControls';
import { GoogleTagManager } from '../../components/storefront/GoogleTagManager';

export default function StorefrontLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <GoogleTagManager />
      <CartProvider>
        <StorefrontChrome>{children}</StorefrontChrome>
        <StorefrontEffects />
      </CartProvider>
    </>
  );
}
