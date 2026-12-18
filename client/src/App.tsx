import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { LoginPage } from './features/auth/pages/LoginPage';
import { RegisterPage } from './features/auth/pages/RegisterPage';
import { ChatDashboardPage } from './features/chat/pages/ChatDashboardPage';
import { ContactPage } from './features/users/pages/ContactPage';
import { ProfilePage } from './features/users/pages/ProfilePage';
import { SettingsPage } from './features/users/pages/SettingsPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { GuestRoute } from './routes/GuestRoute';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { AuthInitializer } from './components/AuthInitializer';
import { ToastContainer } from './components/ToastContainer';
import { PublicListingPrompt } from './features/users/components/PublicListingPrompt';

export const App = () => {
  return (
    <>
      <AuthInitializer />
      <BrowserRouter>
        <Routes>
          <Route path="/contact/:username" element={<ContactPage />} />

          <Route element={<GuestRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<ChatDashboardPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        <PublicListingPrompt />
        <ToastContainer />
      </BrowserRouter>
    </>
  );
};

export default App;