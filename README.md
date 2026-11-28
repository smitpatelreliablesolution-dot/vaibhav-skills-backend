# Vaibhav Silks — Decoupled Backend API & Admin Portal (`vaibhav-backend`)

Separate backend repository serving **Vaibhav Silks** (`www.vaibhavsilks.com`) alongside the Next.js frontend repository (`vaibhav-skills-web`).

## Architecture & Capabilities

- **Database Engine:** **MongoDB Cluster** via **Mongoose ODM** (`MONGODB_URI=mongodb+srv://...`, `MONGODB_DB_NAME=vaibhav_silks`).
- **Admin Portal (`/admin`):** Self-contained management console for enquiries, 13 fabric categories, canonical products (with duplicate sort-number alerts), manual translation editing (`en`, `fr`, `ar`, `es`, + future `pt`), photo/PDF uploads, 301/410 URL cleanup rules, and email logs.
- **15-Field B2B Enquiry & SMTP Engine (`POST /api/v1/enquiries`):**
  - Persists every enquiry to MongoDB `enquiries` collection
  - Routes every enquiry to both `sales@vaibhavsilks.com` and `vaibhav@vaibhavsilks.com` (with uploaded sample file attached)
  - Sends localized confirmation email (`From: info@vaibhavsilks.com`, `Reply-To: sales@vaibhavsilks.com`)
  - Logs every email attempt into MongoDB `emaillogs` collection

## Setup & Commands

1. Copy `.env.example` to `.env` and set your **MongoDB Atlas / Cluster URI** in `MONGODB_URI`:
   ```bash
   npm install
   cp .env.example .env
   ```
2. Seed initial collections (13 categories, canonical products, 4 locales, official company details, default admin, P0 URL rules):
   ```bash
   npm run seed
   ```
3. Start development server:
   ```bash
   npm run dev
   ```
4. Run automated Mongoose integration tests (uses `mongodb-memory-server` automatically):
   ```bash
   npm test
   ```

## Production DNS Email Authentication Checklist (SPF / DKIM / DMARC)

1. **SPF (`TXT @` on `vaibhavsilks.com`):** Authorize both your primary corporate mailbox provider and the website SMTP relay IP.
2. **DKIM:** Enable DKIM signing keys on your mail/SMTP relay for `vaibhavsilks.com`.
3. **DMARC (`TXT _dmarc.vaibhavsilks.com`):** `v=DMARC1; p=quarantine; rua=mailto:sales@vaibhavsilks.com; adkim=r; aspf=r;`
