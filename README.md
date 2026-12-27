# FinanceFlowTracker — Multi-User Personal Finance & Budget Manager

Built with **Vite + React + TypeScript + Tailwind CSS + shadcn/ui**, with **MongoDB Atlas** cloud storage via **Netlify Functions** and offline-first `localStorage` caching.

## Features
- **Multi-User Accounts**: Sign up / sign in with email & password (`bcryptjs` + JWT). Each user's budgets, checklists, goals, and settings are isolated in MongoDB Atlas (`users` and `finance_workspaces` collections).
- **Hybrid Cloud + Local Sync**: Works locally right away in Guest mode, and automatically syncs to MongoDB Atlas once signed in.
- **Multiple Budgets**: Create, edit, duplicate, switch, and delete independent monthly budgets.
- **Dated Monthly Payment Checklist**: Track coverage period, due date, paid date, and automatic Paid / Pending / Overdue status across multiple monthly cycles without losing past months' history.
- **Complete Budget Suite**: Dashboard, Income, Essential Expenses, Savings & Goals, Investments, Free Spending, Reports (CSV & Print/PDF), and Settings (JSON Backup/Restore).

## Setup MongoDB Atlas + Netlify (Free)

1. **Create a Free MongoDB Atlas Cluster**
   - Sign up at [mongodb.com/atlas](https://www.mongodb.com/atlas) and create a free **M0** cluster.
   - Under **Database Access**, create a database user with Read/Write permissions.
   - Under **Network Access**, add IP `0.0.0.0/0` (allows Netlify serverless functions to connect).
   - Click **Connect → Drivers (Node.js)** and copy your connection string (`MONGODB_URI`).

2. **Local Development (with Cloud Functions)**
   - Copy `.env.example` to `.env` and fill in `MONGODB_URI`, `MONGODB_DB`, and `JWT_SECRET`.
   - Run frontend + Netlify Functions locally:
     ```bash
     npx netlify dev
     ```
   - Or run frontend-only (Guest / localStorage mode):
     ```bash
     npm run dev
     ```

3. **Deploy to Netlify**
   - Push this repo to GitHub and import it in Netlify.
   - In Netlify **Site configuration → Environment variables**, add:
     - `MONGODB_URI`
     - `MONGODB_DB` (e.g. `financeflowtracker`)
     - `JWT_SECRET` (a random 32+ character string)
     - `DATA_ENCRYPTION_KEY` (a separate random 32+ character string for AES-256-GCM)
     - `ALLOWED_ORIGIN` (your Netlify site URL)
     - `SMTP_HOST`, `SMTP_PORT` (`587` or `465`), `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` (for Email OTP verification & Password Recovery — e.g. Gmail App Password, Brevo, or Resend SMTP)
   - Trigger a deploy — Netlify automatically builds `dist/` and deploys `netlify/functions/`.
