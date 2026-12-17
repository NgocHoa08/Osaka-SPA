import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import { CatalogProvider } from './context/CatalogContext';
import { UIProvider } from './context/UIContext';
import HomePage from './pages/HomePage';

const ServicePage = lazy(() => import('./pages/ServicePage'));
const ServicesPage = lazy(() => import('./pages/ServicesPage'));
const PricePage = lazy(() => import('./pages/PricePage'));
const BlogPage = lazy(() => import('./pages/BlogPage'));
const ArticlePage = lazy(() => import('./pages/ArticlePage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const ContactPage = lazy(() => import('./pages/ContactPage'));
const MyBookingsPage = lazy(() => import('./pages/MyBookingsPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const PolicyPage = lazy(() => import('./pages/PolicyPage'));
const NotFoundPage = lazy(() => import('./pages/PolicyPage').then((m) => ({ default: m.NotFoundPage })));

const page = (el: ReactNode) => <Suspense fallback={<div className="page-loading" aria-busy="true" />}>{el}</Suspense>;

const router = createBrowserRouter([
  {
    element: (
      <CatalogProvider>
        <UIProvider>
          <Layout />
        </UIProvider>
      </CatalogProvider>
    ),
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/dich-vu', element: page(<ServicesPage />) },
      { path: '/dich-vu/:slug', element: page(<ServicePage />) },
      { path: '/bang-gia', element: page(<PricePage />) },
      { path: '/cam-nang', element: page(<BlogPage />) },
      { path: '/cam-nang/:slug', element: page(<ArticlePage />) },
      { path: '/ve-chung-toi', element: page(<AboutPage />) },
      { path: '/lien-he', element: page(<ContactPage />) },
      { path: '/lich-hen', element: page(<MyBookingsPage />) },
      { path: '/admin', element: page(<AdminPage />) },
      { path: '/quan-tri', element: <Navigate to="/admin" replace /> },
      { path: '/chinh-sach/:type', element: page(<PolicyPage />) },
      { path: '*', element: page(<NotFoundPage />) },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
