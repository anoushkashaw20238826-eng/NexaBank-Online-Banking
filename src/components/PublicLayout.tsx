import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const { theme, toggleTheme } = useTheme();
  const { firebaseUser } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isLanding = location.pathname === '/';

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FB] dark:bg-[#0B1120] text-[#172B4D] dark:text-slate-100">
      {/* Strictly 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0B1120]/95 backdrop-blur-sm">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <Link
            to="/"
            className="font-display text-xl font-bold tracking-tight text-[#102A43] dark:text-white whitespace-nowrap shrink-0"
          >
            NexaBank
          </Link>

          {/* Zone 2: 4-5 Concise Nav Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            {isLanding ? (
              <>
                <a
                  href="#features"
                  className="hover:text-[#102A43] dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
                >
                  Features
                </a>
                <a
                  href="#security"
                  className="hover:text-[#102A43] dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
                >
                  Security
                </a>
              </>
            ) : (
              <Link
                to="/"
                className="hover:text-[#102A43] dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Home
              </Link>
            )}
            <Link
              to="/about"
              className="hover:text-[#102A43] dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              About
            </Link>
            <Link
              to="/contact"
              className="hover:text-[#102A43] dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Contact
            </Link>
            <Link
              to={firebaseUser ? '/dashboard' : '/login'}
              className="hover:text-[#102A43] dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {firebaseUser ? 'Dashboard' : 'Login'}
            </Link>
          </nav>

          {/* Zone 3: 1 Primary CTA */}
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to={firebaseUser ? '/dashboard' : '/register'}
              className="hidden sm:inline-flex items-center justify-center rounded-lg bg-[#2563EB] hover:bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0"
            >
              {firebaseUser ? 'Open Workspace' : 'Get Started'}
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-4 space-y-3">
            <Link
              to="/"
              onClick={() => setMobileOpen(false)}
              className="block py-1.5 text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Home
            </Link>
            <Link
              to="/about"
              onClick={() => setMobileOpen(false)}
              className="block py-1.5 text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              About
            </Link>
            <Link
              to="/contact"
              onClick={() => setMobileOpen(false)}
              className="block py-1.5 text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Contact
            </Link>
            <Link
              to="/login"
              onClick={() => setMobileOpen(false)}
              className="block py-1.5 text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Login
            </Link>
            <Link
              to="/register"
              onClick={() => setMobileOpen(false)}
              className="block w-full text-center rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-medium text-white"
            >
              Get Started
            </Link>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] py-12">
        <div className="max-w-[1280px] mx-auto px-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-8 border-b border-slate-200 dark:border-slate-800">
            <div className="md:col-span-2">
              <span className="font-display text-lg font-bold text-[#102A43] dark:text-white">
                NexaBank
              </span>
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-400 max-w-md leading-relaxed">
                Smart Digital Banking System built for simulated financial workflows, atomic ledger transfers, virtual card controls, and Gemini-assisted spending clarity.
              </p>
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                Sandbox Notice: All bank accounts, card numbers, bill payments, and INR balances in this environment are simulated for demonstration and testing.
              </p>
            </div>
            <div>
              <h4 className="text-sm font-semibold text-[#172B4D] dark:text-slate-200">Platform</h4>
              <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-400">
                <li><Link to="/about" className="hover:text-[#2563EB]">About NexaBank</Link></li>
                <li><Link to="/contact" className="hover:text-[#2563EB]">Contact Support</Link></li>
                <li><Link to="/login" className="hover:text-[#2563EB]">Customer Login</Link></li>
                <li><Link to="/register" className="hover:text-[#2563EB]">Open Demo Account</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="text-sm font-semibold text-[#172B4D] dark:text-slate-200">Appearance</h4>
              <button
                type="button"
                onClick={toggleTheme}
                className="mt-3 inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                {theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              </button>
            </div>
          </div>
          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
            <span>© {new Date().getFullYear()} NexaBank Digital Systems. Simulated Banking Sandbox.</span>
            <span>INR (₹) Ledger · Firebase &amp; Gemini Powered</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
