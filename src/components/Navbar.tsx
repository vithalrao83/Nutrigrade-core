import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { History, LogIn, LogOut, Menu, Moon, ScanLine, Sun, User, X } from 'lucide-react';
import { Logo } from './Logo';
import { useTheme } from '../lib/theme';
import { useAuth } from '../lib/auth';

const navLinks = [
  { to: '/', label: 'Home', end: true },
  { to: '/scan', label: 'Scanner', end: false },
  { to: '/about', label: 'About', end: false },
  { to: '/contact', label: 'Contact', end: false },
];

export function Navbar() {
  const { theme, toggleTheme } = useTheme();
  const { user, openAuthModal, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header
      className="sticky top-0 z-40 border-b backdrop-blur-md transition-colors"
      style={{
        backgroundColor: 'var(--bg-nav)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="shrink-0 focus-visible:rounded-full" onClick={() => setMobileOpen(false)}>
          <Logo size="md" />
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary navigation">
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[var(--brand-soft)] text-[var(--brand-text)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
          <NavLink
            to="/history"
            className={({ isActive }) =>
              `inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-[var(--brand-soft)] text-[var(--brand-text)] font-semibold'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
              }`
            }
          >
            <History className="h-3.5 w-3.5" />
            History
          </NavLink>
        </nav>

        {/* Right Controls */}
        <div className="hidden items-center gap-2.5 md:flex">
          <Link
            to="/scan"
            className="btn-brand inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold"
          >
            <ScanLine className="h-4 w-4" />
            Scan Label
          </Link>

          {user ? (
            <button
              type="button"
              onClick={signOut}
              title={`Signed in as ${user.email}. Click to sign out.`}
              className="btn-secondary inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium"
            >
              <User className="h-3.5 w-3.5 text-[var(--brand)]" />
              <span className="max-w-[96px] truncate">{user.email?.split('@')[0]}</span>
              <LogOut className="h-3.5 w-3.5 opacity-60" />
            </button>
          ) : (
            <button
              type="button"
              onClick={openAuthModal}
              className="btn-secondary inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium"
            >
              <LogIn className="h-3.5 w-3.5" />
              Sign in
            </button>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="btn-secondary inline-flex h-9 w-9 items-center justify-center rounded-full"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-slate-600" />}
          </button>
        </div>

        {/* Mobile Controls */}
        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="btn-secondary inline-flex h-9 w-9 items-center justify-center rounded-full"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-slate-600" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            className="btn-secondary inline-flex h-9 w-9 items-center justify-center rounded-full"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="border-t px-4 pb-5 pt-3 md:hidden animate-fade-up"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex flex-col gap-1">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `rounded-xl px-4 py-2.5 text-sm font-medium ${
                    isActive
                      ? 'bg-[var(--brand-soft)] text-[var(--brand-text)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <NavLink
              to="/history"
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium ${
                  isActive
                    ? 'bg-[var(--brand-soft)] text-[var(--brand-text)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                }`
              }
            >
              <History className="h-4 w-4" />
              Scan History
            </NavLink>
          </div>
          <div className="mt-4 flex flex-col gap-2">
            <Link
              to="/scan"
              onClick={() => setMobileOpen(false)}
              className="btn-brand inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold"
            >
              <ScanLine className="h-4 w-4" />
              Start Food Scan
            </Link>
            {user ? (
              <button
                type="button"
                onClick={() => {
                  signOut();
                  setMobileOpen(false);
                }}
                className="btn-secondary inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-medium"
              >
                <LogOut className="h-4 w-4" />
                Sign out ({user.email?.split('@')[0]})
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  openAuthModal();
                  setMobileOpen(false);
                }}
                className="btn-secondary inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-medium"
              >
                <LogIn className="h-4 w-4" />
                Sign in to sync history
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
