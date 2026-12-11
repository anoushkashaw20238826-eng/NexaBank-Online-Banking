# NexaBank – Smart Digital Banking System

A full-stack simulated digital banking platform built with React, TypeScript, Tailwind CSS, Express, Firebase (Authentication & Cloud Firestore), and the Google Gemini API.

> **Sandbox Notice:** All accounts, balances (INR ₹), fund transfers, bill payments, and debit/virtual cards in NexaBank are simulated sandbox data for demonstration and development purposes. No real money transfers or live payment rail settlements occur.

## Key Features

- **Authentication & Security:** Email/Password and Google Sign-In via Firebase Authentication, email verification checks, 5-attempt login lockout guard, 30-minute idle session timeout, login activity log, and role-based access control (`customer` and `admin`).
- **Customer Banking Portal:** Multi-account management (Savings, Current, Salary, Fixed Deposit), atomic simulated transfers (own, internal, beneficiary), beneficiary directory with 2-minute cooling-off protection, simulated sandbox faucet deposits, utility bill payments, virtual & debit card controls (freeze/block/spending limits), downloadable PDF/CSV bank statements and transaction receipts, notifications, support complaints, and dark/light theme support.
- **Nexa AI Assistant:** Server-side Gemini API integration (`/api/ai/assistant` and `/api/ai/categorize`) for conversational spending insights, smart categorization, and savings guidance grounded strictly in the authenticated user's ledger.
- **Admin Operations Console:** Customer & account status management (active/frozen/suspended), transaction compliance flagging, complaint resolution workflow, immutable audit logs, and one-click demo environment seeding.

## Environment & Configuration

1. **Secrets (`GEMINI_API_KEY`):** Configure `GEMINI_API_KEY` in the runtime environment or Secrets panel so Express can serve `/api/ai/*` endpoints without exposing keys to the browser.
2. **Firebase Authentication:** Google Sign-In is enabled automatically. If you want customers to sign up with Email & Password, ensure the **Email/Password** sign-in provider is enabled in Firebase Authentication Console.
3. **Firestore Security Rules:** Defined in `/firestore.rules` with atomic `lastTxId` + `getAfter()` balance invariants, PII isolation, and role-based admin controls. Review and test rules before sharing broadly.

## Scripts

- `npm run dev` — Starts the Express + Vite development server on port `3000`.
- `npm run build` — Compiles the frontend bundle into `dist/`.
- `npm run start` — Starts the production Express server on port `3000`.
- `npm run lint` — Runs TypeScript type-checking (`tsc --noEmit`).
