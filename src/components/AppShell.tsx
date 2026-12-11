import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Wallet,
  ArrowLeftRight,
  Users,
  ReceiptText,
  FileText,
  CreditCard,
  Bell,
  Sparkles,
  UserCircle,
  Settings,
  LifeBuoy,
  ShieldCheck,
  LogOut,
  Moon,
  Sun,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  ClipboardList,
  AlertTriangle,
  Activity,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { fetchNotifications } from '../services/bankingService';

interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
}

const CUSTOMER_NAV: NavItem[] = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
  { label: 'Accounts', to: '/accounts', icon: Wallet },
  { label: 'Transfer Money', to: '/transfer', icon: ArrowLeftRight },
  { label: 'Beneficiaries', to: '/beneficiaries', icon: Users },
  { label: 'Transactions', to: '/transactions', icon: ReceiptText },
  { label: 'Bill Payments', to: '/bill-payments', icon: FileText },
  { label: 'Cards', to: '/cards', icon: CreditCard },
  { label: 'Statements', to: '/statements', icon: ClipboardList },
  { label: 'Nexa AI', to: '/ai-assistant', icon: Sparkles },
  { label: 'Notifications', to: '/notifications', icon: Bell },
  { label: 'Profile', to: '/profile', icon: UserCircle },
  { label: 'Settings', to: '/settings', icon: Settings },
  { label: 'Support', to: '/support', icon: LifeBuoy },
];

const ADMIN_NAV: NavItem[] = [
  { label: 'Admin Overview', to: '/admin/dashboard', icon: ShieldCheck },
  { label: 'Users', to: '/admin/users', icon: Users },
  { label: 'Accounts', to: '/admin/accounts', icon: Wallet },
  { label: 'Transactions', to: '/admin/transactions', icon: ReceiptText },
  { label: 'Complaints', to: '/admin/complaints', icon: AlertTriangle },
  { label: 'Audit Logs', to: '/admin/audit-logs', icon: Activity },
];

export function AppShell({
  title,
  breadcrumb,
  children,
}: {
  title: string;
  breadcrumb?: string;
  children: React.ReactNode;
}) {
  const { profile, firebaseUser, isAdmin, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const isAdminSection = location.pathname.startsWith('/admin');

  useEffect(() => {
    let active = true;
    if (!firebaseUser) return;
    fetchNotifications(firebaseUser.uid)
      .then((list) => {
        if (active) setUnreadCount(list.filter((n) => !n.isRead).length);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [firebaseUser, location.pathname]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const renderNavLink = (item: NavItem) => {
    const active =
      location.pathname === item.to ||
      (item.to !== '/dashboard' && item.to !== '/admin/dashboard' && location.pathname.startsWith(item.to + '/'));
    const Icon = item.icon;
    return (
      <Link
        key={item.to}
        to={item.to}
        onClick={() => setMobileMenuOpen(false)}
        className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
          active
            ? 'bg-[#102A43] text-white dark:bg-[#2563EB]'
            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-[#172B4D] dark:hover:text-white'
        }`}
      >
        <Icon className="h-4 w-4 shrink-0" />
        {!collapsed && <span className="truncate">{item.label}</span>}
        {!collapsed && item.to === '/notifications' && unreadCount > 0 && (
          <span className="ml-auto text-xs font-mono font-semibold text-[#2563EB] dark:text-[#06B6D4]">
            {unreadCount}
          </span>
        )}
      </Link>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#F5F7FB] dark:bg-[#0B1120] text-[#172B4D] dark:text-slate-100">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] transition-all duration-200 shrink-0 ${
          collapsed ? 'w-[76px]' : 'w-[256px]'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
          <Link
            to={isAdminSection ? '/admin/dashboard' : '/dashboard'}
            className="font-display text-lg font-bold tracking-tight text-[#102A43] dark:text-white truncate"
          >
            {collapsed ? 'NB' : 'NexaBank'}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {!collapsed && (
            <div className="px-3 pb-2 text-xs font-medium text-slate-400 dark:text-slate-500">
              {isAdminSection ? 'Administration' : 'Digital Banking'}
            </div>
          )}
          {(isAdminSection ? ADMIN_NAV : CUSTOMER_NAV).map(renderNavLink)}

          {isAdmin && (
            <div className="pt-4 mt-4 border-t border-slate-200 dark:border-slate-800">
              {!collapsed && (
                <div className="px-3 pb-2 text-xs font-medium text-slate-400 dark:text-slate-500">
                  Workspace Switch
                </div>
              )}
              <Link
                to={isAdminSection ? '/dashboard' : '/admin/dashboard'}
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-[#2563EB] dark:text-[#06B6D4] hover:bg-blue-50 dark:hover:bg-slate-800/80 transition-colors whitespace-nowrap"
              >
                <ShieldCheck className="h-4 w-4 shrink-0" />
                {!collapsed && (
                  <span>{isAdminSection ? 'Customer Banking' : 'Admin Console'}</span>
                )}
              </Link>
            </div>
          )}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-[#DC2626] transition-colors"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-[#0F172A] h-full flex flex-col border-r border-slate-200 dark:border-slate-800 z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <span className="font-display text-lg font-bold text-[#102A43] dark:text-white">
                NexaBank
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation"
                className="p-1.5 rounded-lg text-slate-500"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {(isAdminSection ? ADMIN_NAV : CUSTOMER_NAV).map(renderNavLink)}
              {isAdmin && (
                <div className="pt-3 mt-3 border-t border-slate-200 dark:border-slate-800">
                  <Link
                    to={isAdminSection ? '/dashboard' : '/admin/dashboard'}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-[#2563EB] dark:text-[#06B6D4]"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>{isAdminSection ? 'Customer Banking' : 'Admin Console'}</span>
                  </Link>
                </div>
              )}
            </nav>
            <div className="p-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-[#DC2626]"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-sm px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {breadcrumb || (isAdminSection ? 'NexaBank Admin Console' : 'NexaBank Workspace')}
              </div>
              <h1 className="font-display text-base sm:text-lg font-bold text-[#172B4D] dark:text-white truncate">
                {title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <Link
              to="/notifications"
              aria-label="Notifications"
              className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="sr-only">{unreadCount} unread notifications</span>
              )}
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded bg-[#2563EB] text-[10px] font-mono font-semibold text-white flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </Link>

            <Link
              to="/profile"
              className="hidden sm:flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <div className="h-6 w-6 rounded-md bg-[#102A43] dark:bg-[#2563EB] text-white text-xs font-semibold flex items-center justify-center">
                {(profile?.fullName || firebaseUser?.email || 'N')[0].toUpperCase()}
              </div>
              <span className="text-xs font-medium text-[#172B4D] dark:text-slate-200 max-w-[120px] truncate">
                {profile?.fullName || 'Customer'}
              </span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8 max-w-[1320px] w-full mx-auto">
          {children}
        </main>

        {/* Compact Mobile Bottom Nav (<15% viewport height) */}
        <nav
          aria-label="Mobile quick navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-sm grid grid-cols-5"
        >
          {[
            { label: 'Home', to: '/dashboard', icon: LayoutDashboard },
            { label: 'Accounts', to: '/accounts', icon: Wallet },
            { label: 'Transfer', to: '/transfer', icon: ArrowLeftRight },
            { label: 'Cards', to: '/cards', icon: CreditCard },
            { label: 'Nexa AI', to: '/ai-assistant', icon: Sparkles },
          ].map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                  active
                    ? 'text-[#2563EB] dark:text-[#06B6D4]'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
