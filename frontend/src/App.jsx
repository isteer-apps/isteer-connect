import { lazy, Suspense, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './state/auth';
import { ToastProvider } from './state/toast';
import Splash, { shouldShowSplash } from './components/Splash';
import AppShell from './components/AppShell';
import { Loading } from './components/Bits';
import Login from './pages/auth/Login';
import Signup from './pages/auth/Signup';
import Forgot from './pages/auth/Forgot';
import Home from './pages/Home';

const Communities = lazy(() => import('./pages/Communities'));
const CreateCommunity = lazy(() => import('./pages/CreateCommunity'));
const Community = lazy(() => import('./pages/Community'));
const Thread = lazy(() => import('./pages/Thread'));
const Compose = lazy(() => import('./pages/Compose'));
const Stories = lazy(() => import('./pages/Stories'));
const StoryCreate = lazy(() => import('./pages/StoryCreate'));
const Profile = lazy(() => import('./pages/Profile'));
const Settings = lazy(() => import('./pages/Settings'));
const Notifications = lazy(() => import('./pages/Notifications'));
const People = lazy(() => import('./pages/People'));
const Inbox = lazy(() => import('./pages/Inbox'));
const Conversation = lazy(() => import('./pages/Conversation'));
const Admin = lazy(() => import('./pages/admin/Admin'));

function Gate() {
  const { user, ready } = useAuth();
  if (!ready) return null;
  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/forgot" element={<Forgot />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route path="/stories/new" element={<StoryCreate />} />
        <Route element={<AppShell />}>
          <Route index element={<Home />} />
          <Route path="/communities" element={<Communities />} />
          <Route path="/communities/new" element={<CreateCommunity />} />
          <Route path="/c/:slug" element={<Community tab="posts" />} />
          <Route path="/c/:slug/messages" element={<Community tab="messages" />} />
          <Route path="/c/:slug/thread/:postId" element={<Thread />} />
          <Route path="/compose" element={<Compose />} />
          <Route path="/stories" element={<Stories />} />
          <Route path="/u/:username" element={<Profile />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/people" element={<People />} />
          <Route path="/messages" element={<Inbox />} />
          <Route path="/dm/:username" element={<Conversation />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/admin/:section" element={<Admin />} />
        </Route>
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route path="/signup" element={<Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  const [splash, setSplash] = useState(shouldShowSplash);
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Gate />
          {splash && <Splash onDone={() => setSplash(false)} />}
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
