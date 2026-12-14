# TTJ-Nókis — Studentler jataqxanasın basqarıw veb-sisteması

Berdaq atındaǵı Qaraqalpaq mámleketlik universiteti (QMU) «Web sistemalar» páninen kurs jumısı joybarı.

## Texnologiyalıq stek
- **Frontend:** React 19, TypeScript 5, Vite 8, Tailwind CSS v4, `lucide-react`, URL Hash Routing (`#/`, `#/rooms`, `#/apply`, `#/status`, `#/admin`)
- **Backend:** Node.js (`v24+`), Express 4 REST API, integraciyalanǵan relyaciyalıq SQLite (`node:sqlite` WAL rejiminde)
- **Qáwipsizlik:** `scrypt` parol xeshlew (`security_config`), `HMAC-SHA256` Bearer token (`crypto.timingSafeEqual`), IP boyınsha Sliding-Window Rate-Limiter (`HTTP 429`), PII qorǵawı (`HTTP 401`) hám SQLite ACID (`BEGIN IMMEDIATE TRANSACTION`, `HTTP 409 Conflict`)
- **Avtomatlastırılǵan testler:** `node:test` + `node:assert/strict` (18 birlik hám integraciyalıq test)

## Iske túsiriw

1. Paketlerdi ornatıw hám frontendti jıynaw:
   ```powershell
   npm install
   npm run build
   ```
2. `.env` faylın tekseriw (`.env.example` úlgisi tiykarında):
   ```powershell
   Copy-Item .env.example .env -ErrorAction SilentlyContinue
   ```
3. Serverdi iske túsiriw (Express API + tayın frontend `http://127.0.0.1:3001`):
   ```powershell
   npm start
   ```
   Yamasa islep shıǵıw (dev) rejiminde:
   ```powershell
   npm run dev:server
   npm run dev:client
   ```
4. Testler hám TypeScript tekseriwin iske túsiriw:
   ```powershell
   npm run lint
   npm test
   ```
