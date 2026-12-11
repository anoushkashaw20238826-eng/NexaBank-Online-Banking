/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { ToastProvider } from './contexts/ToastContext';

import { LandingPage } from './pages/public/LandingPage';
import { AboutPage } from './pages/public/AboutPage';
import { ContactPage } from './pages/public/ContactPage';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';

import { DashboardPage } from './pages/customer/DashboardPage';
import { AccountsPage } from './pages/customer/AccountsPage';
import { AccountDetailPage } from './pages/customer/AccountDetailPage';
import { TransferPage } from './pages/customer/TransferPage';
import { BeneficiariesPage } from './pages/customer/BeneficiariesPage';
import { TransactionsPage } from './pages/customer/TransactionsPage';
import { TransactionDetailPage } from './pages/customer/TransactionDetailPage';
import { BillPaymentsPage } from './pages/customer/BillPaymentsPage';
import { CardsPage } from './pages/customer/CardsPage';
import { StatementsPage } from './pages/customer/StatementsPage';
import { NotificationsPage } from './pages/customer/NotificationsPage';
import { AiAssistantPage } from './pages/customer/AiAssistantPage';
import { ProfilePage } from './pages/customer/ProfilePage';
import { SettingsPage } from './pages/customer/SettingsPage';
import { SupportPage } from './pages/customer/SupportPage';

import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminAccountsPage } from './pages/admin/AdminAccountsPage';
import { AdminTransactionsPage } from './pages/admin/AdminTransactionsPage';
import { AdminComplaintsPage } from './pages/admin/AdminComplaintsPage';
import { AdminAuditLogsPage } from './pages/admin/AdminAuditLogsPage';

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <Routes>
                {/* Public Routes */}
                <Route path="/" element={<LandingPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />

                {/* Customer Protected Routes */}
                <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
                <Route path="/accounts" element={<ProtectedRoute><AccountsPage /></ProtectedRoute>} />
                <Route path="/accounts/:id" element={<ProtectedRoute><AccountDetailPage /></ProtectedRoute>} />
                <Route path="/transfer" element={<ProtectedRoute><TransferPage /></ProtectedRoute>} />
                <Route path="/beneficiaries" element={<ProtectedRoute><BeneficiariesPage /></ProtectedRoute>} />
                <Route path="/transactions" element={<ProtectedRoute><TransactionsPage /></ProtectedRoute>} />
                <Route path="/transactions/:id" element={<ProtectedRoute><TransactionDetailPage /></ProtectedRoute>} />
                <Route path="/bill-payments" element={<ProtectedRoute><BillPaymentsPage /></ProtectedRoute>} />
                <Route path="/cards" element={<ProtectedRoute><CardsPage /></ProtectedRoute>} />
                <Route path="/statements" element={<ProtectedRoute><StatementsPage /></ProtectedRoute>} />
                <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
                <Route path="/ai-assistant" element={<ProtectedRoute><AiAssistantPage /></ProtectedRoute>} />
                <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
                <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
                <Route path="/support" element={<ProtectedRoute><SupportPage /></ProtectedRoute>} />

                {/* Administrator Protected Routes */}
                <Route path="/admin/dashboard" element={<ProtectedRoute requireAdmin><AdminDashboardPage /></ProtectedRoute>} />
                <Route path="/admin/users" element={<ProtectedRoute requireAdmin><AdminUsersPage /></ProtectedRoute>} />
                <Route path="/admin/accounts" element={<ProtectedRoute requireAdmin><AdminAccountsPage /></ProtectedRoute>} />
                <Route path="/admin/transactions" element={<ProtectedRoute requireAdmin><AdminTransactionsPage /></ProtectedRoute>} />
                <Route path="/admin/complaints" element={<ProtectedRoute requireAdmin><AdminComplaintsPage /></ProtectedRoute>} />
                <Route path="/admin/audit-logs" element={<ProtectedRoute requireAdmin><AdminAuditLogsPage /></ProtectedRoute>} />

                {/* Fallback */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
