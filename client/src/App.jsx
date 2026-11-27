import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import DashboardPage from './pages/DashboardPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import DialogHost from './components/common/DialogHost.jsx';
import Toasts from './components/common/Toasts.jsx';
import Spinner from './components/common/Spinner.jsx';
import DesktopIntegration from './components/common/DesktopIntegration.jsx';

// Editor + export pull in Konva; load them only when needed.
const EditorPage = lazy(() => import('./pages/EditorPage.jsx'));
const ExportPage = lazy(() => import('./pages/ExportPage.jsx'));

function PageFallback() {
  return (
    <div className="flex h-full items-center justify-center">
      <Spinner size={22} />
    </div>
  );
}

export default function App() {
  return (
    <>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/editor/:projectId" element={<EditorPage />} />
          <Route path="/export/:projectId" element={<ExportPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
      <DesktopIntegration />
      <DialogHost />
      <Toasts />
    </>
  );
}
