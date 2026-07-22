# SafeVault AI

A full-stack secure document vault application built with Node.js, TypeScript, Express, and PostgreSQL.

## Overview

SafeVault AI lets users securely store, organize, and share important documents. It features:

- **Authentication** — email/password registration and login with session management
- **Document Vault** — upload, organize, and download documents (PDF, images, Word, Excel, text)
- **Categories & Tags** — organize documents by type (Identity, Finance, Education, Medical, Travel, Legal)
- **Expiry Tracking** — set expiry dates; get dashboard alerts for expiring documents
- **Secure Sharing** — generate time-limited, password-protected, or one-time share links
- **Search** — search documents by title, category, or tag
- **Activity Log** — full audit trail of all vault actions
- **Profile Management** — update name/email and change password

## Tech Stack

- **Runtime**: Node.js 20 + TypeScript
- **Framework**: Express 5
- **Database**: PostgreSQL (Replit built-in)
- **Auth**: bcryptjs password hashing + express-session (stored in PostgreSQL)
- **Views**: EJS templates with Tailwind CSS (CDN)
- **File uploads**: multer (stored in `uploads/` directory)

## Running the App

```bash
npm start
```

The server starts on port 5000.

## Project Structure

```
src/
  server.ts          — Express app entry point + dashboard route
  db.ts              — PostgreSQL connection pool
  middleware/
    auth.ts          — requireAuth + redirectIfAuthenticated middleware
  routes/
    auth.ts          — /login, /register, /logout
    documents.ts     — /documents (CRUD + upload + download)
    search.ts        — /search
    share.ts         — /share/:id + /shared/public/:token (public access)
    profile.ts       — /profile
    activity.ts      — /activity
views/
  partials/          — head.ejs, header.ejs, nav.ejs
  login.ejs, register.ejs, dashboard.ejs, documents.ejs,
  document-viewer.ejs, upload.ejs, smart-search.ejs, profile.ejs,
  activity.ejs, sharing.ejs, upgrade.ejs, scan.ejs, assistant.ejs,
  shared-view.ejs, shared-password.ejs, shared-expired.ejs, error.ejs
uploads/             — Uploaded files (gitignored)
```

## Database Schema

- `users` — accounts (id, email, password_hash, full_name, plan)
- `documents` — uploaded files metadata
- `document_shares` — secure share links with optional password + expiry
- `activity_log` — audit trail
- `sessions` — express-session storage

## Environment Variables

- `DATABASE_URL` — PostgreSQL connection string (auto-provisioned by Replit)
- `SESSION_SECRET` — session signing secret (set in Replit secrets)
- `PORT` — server port (default: 5000)

## User Preferences

- Keep the SafeVault AI design language (indigo primary, glassmorphism, rounded-[24px] cards)
- All pages use the shared `views/partials/head.ejs` Tailwind config
- File uploads stored in `uploads/` directory (excluded from git)
