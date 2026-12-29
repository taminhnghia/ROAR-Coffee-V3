import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

const pkgJson = JSON.parse(
  fs.readFileSync(path.resolve(import.meta.dirname, 'package.json'), 'utf-8')
) as { version?: string };
const APP_VERSION = pkgJson.version || '2.6.0';
const APP_BUILD_DATE = new Date().toISOString().slice(0, 10);

export default defineConfig(() => {
  return {
    define: {
      __APP_VERSION__: JSON.stringify(APP_VERSION),
      __APP_BUILD_DATE__: JSON.stringify(APP_BUILD_DATE),
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'favicon.ico',
          'favicon.svg',
          'favicon-16x16.png',
          'favicon-32x32.png',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
          'og-thumbnail.png',
          'og-thumbnail.svg',
        ],
        manifest: {
          id: '/',
          name: 'ROAR COFFEE® — Cà Phê Việt Nam Đương Đại',
          short_name: 'ROAR COFFEE',
          description:
            'Thương hiệu cà phê Việt Nam cao cấp: Cà phê rang xay, 27 SKUs nhân xanh (NAT/HON/CBU), Hòa tan & B2B Export.',
          theme_color: '#00552B',
          background_color: '#F5EFE4',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          lang: 'vi',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
          shortcuts: [
            {
              name: 'Mua Hạt Rang Mộc',
              short_name: 'Cửa Hàng',
              description: 'Khám phá cà phê rang xay, hạt rang S18 & phin giấy',
              url: '/shop',
              icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
            },
            {
              name: 'Đặt Nhanh 1 Chạm',
              short_name: 'Đặt Nhanh',
              description: 'Đặt lại cà phê quen thuộc chỉ trong 15 giây',
              url: '/quick-order',
              icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
            },
            {
              name: 'Đồng Hồ Pha Chế',
              short_name: 'Pha Chế',
              description: 'Hướng dẫn chiết xuất Phin, Pour-over & Espresso từng giây',
              url: '/dong-ho-pha-che',
              icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
            },
            {
              name: 'Tra Cứu Đơn Hàng',
              short_name: 'Đơn Hàng',
              description: 'Kiểm tra trạng thái giao hàng & vận đơn ROAR COFFEE',
              url: '/track',
              icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
            },
          ],
        },
        workbox: {
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          globPatterns: ['**/*.{js,css,html,ico,svg,woff,woff2}'],
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          navigateFallbackDenylist: [
            /^\/api\//,
            /^\/exports\//,
            /^\/erp-seed\//,
            /^\/roar-snapshot\.json$/,
            /^\/roar-market-snapshot\.json$/,
            /^\/robots\.txt$/,
            /^\/sitemap\.xml$/,
            /^\/sitemap-market\.xml$/,
            /^\/merchant-feed\.xml$/,
            /^\/merchant-feed\.csv$/,
            /^\/llms\.txt$/,
            /^\/google[a-f0-9]+\.html$/i,
          ],
          runtimeCaching: [
            {
              urlPattern: /\/api\/(products|public\/catalog\.(json|csv)|public\/promotions\.json|journal|site-config|cms-pages)(\?.*)?$/i,
              method: 'GET',
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'roar-public-catalog-cache',
                expiration: {
                  maxEntries: 60,
                  maxAgeSeconds: 60 * 60 * 24,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /\.(?:png|jpg|jpeg|webp|avif)$/i,
              method: 'GET',
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'roar-media-images-cache',
                expiration: {
                  maxEntries: 140,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /\/api\/.*/i,
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /\/roar-snapshot\.json(\?.*)?$/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'roar-snapshot-cache',
                expiration: {
                  maxEntries: 4,
                  maxAgeSeconds: 60 * 60 * 12,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /\/roar-market-snapshot\.json(\?.*)?$/i,
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
          type: 'module',
        },
      }),
    ],
    resolve: {
      dedupe: ['react', 'react-dom', 'react-router-dom'],
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    build: {
      chunkSizeWarningLimit: 900,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/react-router')) {
              return 'vendor-react';
            }
            if (id.includes('/firebase/') || id.includes('/@firebase/')) {
              return 'vendor-firebase';
            }
            if (id.includes('/three/')) {
              return 'vendor-three';
            }
            if (id.includes('/recharts/') || id.includes('/d3-')) {
              return 'vendor-recharts';
            }
            if (id.includes('/exceljs/')) {
              return 'vendor-exceljs';
            }
            if (id.includes('/leaflet/')) {
              return 'vendor-leaflet';
            }
            if (id.includes('/lucide-react/')) {
              return 'vendor-lucide';
            }
            if (id.includes('/qrcode/')) {
              return 'vendor-qrcode';
            }
            if (id.includes('/html2canvas/') || id.includes('/jspdf')) {
              return 'vendor-pdf';
            }
            return undefined;
          },
        },
      },
    },
    optimizeDeps: {
      // Prevent mid-session re-optimization from minting a second ?v= hash for react/react-router-dom
      // when DISABLE_HMR=true prevents automatic browser reloads.
      noDiscovery: true,
      holdUntilCrawlEnd: true,
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'react-router-dom',
        'lucide-react',
        'qrcode',
        'recharts',
        'leaflet',
        'three',
        'three/addons/controls/OrbitControls.js',
        'three/addons/environments/RoomEnvironment.js',
        'three/examples/jsm/controls/OrbitControls.js',
        'three/examples/jsm/environments/RoomEnvironment.js',
        'exceljs',
        'html2canvas',
        'jspdf',
        'jspdf-autotable',
        'firebase/app',
        'firebase/auth',
        'firebase/firestore',
      ],
    },
    server: {
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
