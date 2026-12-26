import React, { Suspense, lazy, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import type { User } from '@supabase/supabase-js';
import { Toaster } from 'sonner';
import { Boot } from './components/Boot';
import { Rescue } from './components/Rescue';
import { AGENTS } from './lib/agents';
import { useMode } from './lib/mode';
import { supabase } from './lib/supabase';
import { showFirst } from './lib/turns';
import { Model } from './three/Model';
import { WorldCanvas } from './three/WorldCanvas';
import { setWorld } from './three/world/store';
import type { WorldState } from './three/world/store';

const LOAD = {
  landing: () => import('./pages/LandingPage'),
  login: () => import('./pages/LoginPage'),
  signup: () => import('./pages/SignupPage'),
  forgot: () => import('./pages/ForgotPasswordPage'),
  layout: () => import('./components/layout/DashboardLayout'),
  dashboard: () => import('./pages/Dashboard'),
  profile: () => import('./pages/ProfileAnalysis'),
  search: () => import('./pages/JobSearch'),
  planner: () => import('./pages/CareerPlanner'),
  apply: () => import('./pages/AutoApply'),
  tracker: () => import('./pages/JobTracker'),
  analyzer: () => import('./pages/RejectionAnalyzer'),
  news: () => import('./pages/News'),
};
const LandingPage = lazy(LOAD.landing);
const LoginPage = lazy(LOAD.login);
const SignupPage = lazy(LOAD.signup);
const ForgotPasswordPage = lazy(LOAD.forgot);
const DashboardLayout = lazy(LOAD.layout);
const Dashboard = lazy(LOAD.dashboard);
const ProfileAnalysis = lazy(LOAD.profile);
const JobSearch = lazy(LOAD.search);
const CareerPlanner = lazy(LOAD.planner);
const AutoApply = lazy(LOAD.apply);
const JobTracker = lazy(LOAD.tracker);
const RejectionAnalyzer = lazy(LOAD.analyzer);
const News = lazy(LOAD.news);

const PLACES: Record<string, { view: WorldState['view']; title: string }> = {
  '/': { view: 'landing', title: 'Apex: seven AI agents for your job search' },
  '/login': { view: 'login', title: 'Sign in | Apex' },
  '/signup': { view: 'signup', title: 'Create account | Apex' },
  '/forgot-password': { view: 'reset', title: 'Reset password | Apex' },
  '/dashboard': { view: 'dashboard', title: 'Dashboard | Apex' },
  ...Object.fromEntries(AGENTS.map(({ path, id, name }) => [path, { view: id, title: `${name} | Apex` }])),
};

const placeOf = (pathname: string) => PLACES[pathname.toLowerCase().replace(/(.)\/+$/, '$1')];
const isInside = (pathname: string) => !['landing', 'login', 'signup', 'reset'].includes(placeOf(pathname)?.view ?? 'landing');

const LEAVING_TIME = 180; // Milliseconds, as in base.css.
const MOVES = ['wheel', 'touchstart', 'pointerdown', 'keydown'];

/**
 * Leads from page to page. The camera starts for the next place on the stairs at once, while the old page fades.
 * Gives the location whose page should be on the screen.
 */
const useJourney = () => {
  const location = useLocation();
  const navigation = useNavigationType();
  const [shown, setShown] = useState(location);
  const heights = useRef(new Map<string, number>());

  useEffect(() => { history.scrollRestoration = 'manual'; }, []);

  useLayoutEffect(() => {
    const place = placeOf(location.pathname);
    if (!place) return;
    document.title = place.title;
    setWorld({ view: place.view, progress: 0, filled: 0, mood: 'idle' });
  }, [location.pathname]);

  useEffect(() => {
    if (location.key === shown.key) return;
    if (location.pathname === shown.pathname || navigation === 'REPLACE') { // A redirect has no old page that could fade.
      setShown(location);
      return;
    }
    heights.current.set(shown.key, window.scrollY);
    const root = document.documentElement;
    root.dataset.leaving = isInside(location.pathname) && isInside(shown.pathname) ? 'page' : 'all';
    const timer = window.setTimeout(() => setShown(location), LEAVING_TIME);
    return () => {
      window.clearTimeout(timer);
      delete root.dataset.leaving;
    };
  }, [location, shown]);

  // "Back" returns to the place where the reader was; every other way starts at the top.
  useLayoutEffect(() => {
    const height = navigation === 'POP' ? heights.current.get(shown.key) ?? 0 : 0;
    window.scrollTo(0, height);
    if (window.scrollY > height - 2) return;
    // The page is still too short, because its list is loading. It gets there with the list, unless the reader moves.
    const growth = new ResizeObserver(() => {
      window.scrollTo(0, height);
      if (window.scrollY > height - 2) stop();
    });
    const stop = () => {
      window.clearTimeout(timer);
      growth.disconnect();
      MOVES.forEach((name) => window.removeEventListener(name, stop));
    };
    const timer = window.setTimeout(stop, 3000);
    growth.observe(document.body);
    MOVES.forEach((name) => window.addEventListener(name, stop, { passive: true }));
    return stop;
  }, [shown.pathname]);

  return shown;
};

/** Runs its effect when the page beside it has loaded. If a link has gone with the old page, the new one gets its focus. */
const Arrived = ({ first, onFirst }: { first: boolean; onFirst: () => void }) => {
  useEffect(() => {
    if (first) {
      showFirst();
      onFirst();
    } else if (document.activeElement === document.body) {
      document.querySelector<HTMLElement>('main')?.focus({ preventScroll: true });
    }
  }, []);
  return null;
};

const Pages = ({ user }: { user: User | null }) => {
  const shown = useJourney();
  const [started, setStarted] = useState(false);
  const inside = isInside(shown.pathname);
  const redirects = user ? !inside : inside || !placeOf(shown.pathname);

  return (
    <Rescue place={shown.pathname}>
      {/* The start screen stays until the first page is there. Later the stairs stay in view while a page loads. */}
      <Suspense fallback={started ? null : <Boot />}>
        {!redirects && <Arrived key={shown.pathname} first={!started} onFirst={() => setStarted(true)} />}
        <Routes location={shown}>
          {/* Public Routes */}
          <Route path="/" element={!user ? <LandingPage /> : <Navigate to="/dashboard" replace />} />
          <Route path="/login" element={!user ? <LoginPage /> : <Navigate to="/dashboard" replace />} />
          <Route path="/signup" element={!user ? <SignupPage /> : <Navigate to="/dashboard" replace />} />
          <Route path="/forgot-password" element={!user ? <ForgotPasswordPage /> : <Navigate to="/dashboard" replace />} />

          {/* Protected Routes */}
          <Route path="/" element={user ? <DashboardLayout user={user} /> : <Navigate to="/login" replace />}>
            <Route path="dashboard" element={<Dashboard user={user} />} />
            <Route path="profile-analysis" element={<ProfileAnalysis />} />
            <Route path="job-search" element={<JobSearch />} />
            <Route path="career-planner" element={<CareerPlanner />} />
            <Route path="auto-apply" element={<AutoApply />} />
            <Route path="tracker" element={<JobTracker />} />
            <Route path="analyzer" element={<RejectionAnalyzer />} />
            <Route path="news" element={<News />} />
          </Route>

          {/* Catch all */}
          <Route path="*" element={<Navigate to={user ? '/dashboard' : '/'} replace />} />
        </Routes>
      </Suspense>
    </Rescue>
  );
};

/** Short messages in the corner. They stand outside of the page, so that they also show in front of a dialog. */
const Messages = () => (
  <Toaster
    theme={useMode()}
    position="top-right"
    toastOptions={{ className: 'toast' }}
    icons={{
      success: <Model name="check" size={44} alive />,
      error: <Model name="alert" size={44} alive />,
      info: <Model name="info" size={44} alive />,
    }}
  />
);

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  // The other pages load in the background, so that a click opens them without waiting.
  useEffect(() => {
    if (loading) return;
    const timer = window.setTimeout(() => Object.values(LOAD).forEach((load) => void load().catch(() => {})), 4000);
    return () => window.clearTimeout(timer);
  }, [loading]);

  if (loading) return <Boot />;

  return (
    <BrowserRouter>
      <WorldCanvas />
      {createPortal(<Messages />, document.body)}
      <Pages user={user} />
    </BrowserRouter>
  );
}

export default App;
