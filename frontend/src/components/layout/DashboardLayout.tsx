import React, { Suspense, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import * as Radix from '@radix-ui/react-dialog';
import type { User } from '@supabase/supabase-js';
import { LogOut, Menu, X } from 'lucide-react';
import { toast } from 'sonner';
import { AGENTS } from '../../lib/agents';
import { supabase } from '../../lib/supabase';
import { startTilt } from '../../lib/tilt';
import { Model } from '../../three/Model';
import { getWorld, watchWorld } from '../../three/world/store';
import { Loader } from '../Loader';
import { ModeButton } from '../ModeButton';
import { Rescue } from '../Rescue';
import '../../styles/app.css';
import '../../styles/agents.css';

const PAGES = [
  { id: 'dashboard', path: '/dashboard', name: 'Dashboard', model: 'gauge', accent: '#e9b986' } as const,
  ...AGENTS,
];

/** "children" is the button beside the name. */
const Navigation = ({ user, children }: { user: User; children: React.ReactNode }) => {
  const navigate = useNavigate();
  // The camera leaves at once and the page follows a moment later, so the marker goes with the camera.
  const view = useSyncExternalStore(watchWorld, () => getWorld().view);
  const current = PAGES.findIndex(({ id }) => id === view);

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      toast.error('Signing out did not work. Please try again.');
      return;
    }
    toast.success('You are signed out');
    navigate('/login');
  };

  return (
    <>
      <div className="side__head">
        <Link to="/dashboard" className="brand"><Model name="stairs" size={42} /> Apex</Link>
        {children}
      </div>
      <nav aria-label="Pages">
        {current >= 0 && <span className="side__marker" style={{ '--at': current } as React.CSSProperties} />}
        {PAGES.map(({ path, name, model, accent }, i) => (
          <Link key={path} to={path} className="side__link" aria-current={i === current ? 'page' : undefined}>
            <Model name={model} accent={accent} size={36} active={i === current} />{name}
          </Link>
        ))}
      </nav>
      <div className="side__user">
        <Model name="pass" accent="#6cbdd0" size={40} />
        <p title={user.email}>{user.user_metadata?.name || user.email || 'Signed in'}</p>
        <button type="button" className="side__icon" onClick={handleLogout} aria-label="Sign out" title="Sign out"><LogOut /></button>
      </div>
    </>
  );
};

const DashboardLayout = ({ user }: { user: User }) => {
  const { pathname, key } = useLocation();
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const shown = useRef(pathname); // The page on which the menu opened.

  useEffect(() => setOpen(false), [key]);
  useEffect(startTilt, []);

  // The stairs step back as soon as the content moves over them.
  useEffect(() => {
    const root = document.documentElement;
    const watch = () => root.toggleAttribute('data-away', window.scrollY > 90);
    watch();
    window.addEventListener('scroll', watch, { passive: true });
    return () => {
      window.removeEventListener('scroll', watch);
      root.removeAttribute('data-away');
    };
  }, []);

  // The menu starts at the current page. After a change of page the focus goes to the new content, else back to the button.
  const enterMenu = (event: Event) => {
    event.preventDefault();
    shown.current = pathname;
    (menu.current!.querySelector<HTMLElement>('[aria-current]') ?? menu.current!).focus();
  };
  const leaveMenu = (event: Event) => {
    if (window.location.pathname === shown.current) return;
    event.preventDefault();
    document.getElementById('content')?.focus({ preventScroll: true });
  };

  return (
    <div className="shell">
      <a href="#content" className="shell__skip">Skip to the content</a>
      <aside className="side"><Navigation user={user}><ModeButton /></Navigation></aside>

      <div className="shell__top">
        <Link to="/dashboard" className="brand"><Model name="stairs" size={42} /> Apex</Link>
        <ModeButton />
        <Radix.Root open={open} onOpenChange={setOpen}>
          <Radix.Trigger className="side__icon" aria-label="Open the menu"><Menu /></Radix.Trigger>
          <Radix.Portal>
            <Radix.Overlay className="dialog__shade" />
            <Radix.Content ref={menu} className="side side--drawer" aria-describedby={undefined} onOpenAutoFocus={enterMenu} onCloseAutoFocus={leaveMenu}>
              <Radix.Title className="unseen">Menu</Radix.Title>
              <Navigation user={user}>
                <Radix.Close className="side__icon" aria-label="Close the menu"><X /></Radix.Close>
              </Navigation>
            </Radix.Content>
          </Radix.Portal>
        </Radix.Root>
      </div>

      <main id="content" className="shell__content" tabIndex={-1}>
        <Rescue place={pathname}>
          <Suspense fallback={<div className="shell__wait"><Loader /></div>}>
            <Outlet />
          </Suspense>
        </Rescue>
      </main>
    </div>
  );
};

export default DashboardLayout;
