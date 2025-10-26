# QR Code Invitation System (Node.js + Express + MongoDB)
Theme: Helm Hayah Events (sky-blue + orange)

## What's included
- Authentication (Register / Login) using sessions
- Create events and invites
- Generate QR code for each invite (points to /check/:inviteId)
- Simple check-in flow (public page to confirm attendance)

## Setup (local)
1. Install Node.js (14+)
2. Clone the files and run:
   ```
   npm install
   cp .env.example .env
   ```
3. Edit `.env` and set `MONGO_URI` (for production use MongoDB Atlas) and `SESSION_SECRET`
4. Run:
   ```
   npm start
   ```
5. Open `http://localhost:3000`

## Deploy on Render (free)
1. Create a GitHub repo and push these files.
2. Create a free MongoDB Atlas cluster and whitelist Render's IPs or use SRV connection string.
3. On Render, create a new Web Service, connect GitHub repo, set environment variables (`MONGO_URI`, `SESSION_SECRET`).
4. Deploy — Render will provide a public URL which will be embedded in generated QR codes.

## Notes
- Replace `/public/img/logo-placeholder.png` with your actual logo file or change `<%= logo %>` usage in layout.ejs.
- For security: consider adding rate-limits, email verification, and password reset flow.