# Workspace — Atrevida Studio C&R SaaS

## Overview

Sistema de agendamento multi-tenant SaaS para salão de beleza. O primeiro tenant configurado é o **Atrevida Studio C&R**, localizado em Florianópolis, Santa Catarina, Brasil.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite + TailwindCSS v4
- **Routing**: Wouter
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Authentication**: Supabase Auth
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **UI Components**: shadcn/ui + Radix UI
- **Animations**: Framer Motion

## Architecture

### Multi-tenant
- Every table has `tenant_id` — all queries must filter by tenant
- Tenants table: `id`, `name`, `slug`, `active`, `whatsapp_contact`, `created_at`
- First tenant: Atrevida Studio C&R (slug: `atrevida-studio`)
- `active` field is the kill switch for tenant access

### Authentication
- Supabase Auth handles user authentication
- After login, `admin_users` table links `supabase_user_id` to `tenant_id`
- API server verifies Supabase JWT tokens via middleware
- Frontend stores session in AuthContext, injects Bearer token on all API calls

### Color Palette (mandatory)
- Primary dark green: #2D5A3D
- Secondary light green: #7CB87A
- Background: #FAFAFA
- Text: #2C2C2C
- Gold accent: #C9A84C
- Dark mode background: #1A1A1A

### Typography
- Headings/salon name: Cormorant Garamond (Google Fonts)
- Body/UI: Inter (Google Fonts)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally
- `pnpm --filter @workspace/salon-app run dev` — run frontend locally

## Database Schema

Tables (all with `tenant_id` foreign key):
- `tenants` — tenant records
- `admin_users` — admin user to tenant mapping (Supabase user ID)
- `professionals` — salon staff (with bio, whatsapp, working_days[], working_hours_start, working_hours_end, interval_minutes)
- `services` — service catalog (with price, duration, category, interval_override_minutes)
- `clients` — client directory
- `appointments` — appointment bookings (with status: pending/confirmed/completed/cancelled)
- `notifications` — in-app notifications
- `service_professionals` — junction table linking services to professionals (with specific price/duration overrides)
- `slot_reservations` — temporary slot holds during the booking flow (with status: pending/confirmed/expired)

## API Endpoints

All authenticated via `Authorization: Bearer <supabase_token>`:
- `GET /api/auth/me` — current user + tenant info
- `GET /api/tenants/current` — tenant details
- `GET /api/dashboard/summary` — stats summary
- `GET /api/dashboard/today-appointments` — today's schedule
- CRUD `/api/professionals`
- `GET /api/professionals/:id/available-slots?serviceId=&date=` — compute available slots for a professional on a given day
- CRUD `/api/services`
- CRUD `/api/clients`
- CRUD `/api/appointments`
- `GET /api/notifications` + `PATCH /api/notifications/:id/read`
- `GET /api/service-professionals?serviceId=` — list professionals linked to a service
- `POST /api/service-professionals` — link a professional to a service
- `DELETE /api/service-professionals/:id` — unlink a professional from a service
- `POST /api/slot-reservations` — create a slot hold
- `PATCH /api/slot-reservations/:id/confirm` — confirm a slot reservation
- `DELETE /api/slot-reservations/cleanup` — remove expired reservations
- `GET /api/reminders` — list due reminders
- `PATCH /api/reminders/:id/sent` — mark reminder as sent

**Public endpoints (no auth required):**
- `GET /api/public/booking/:slug` — tenant info + services + professionals
- `GET /api/public/booking/:slug/slots?serviceId=&date=` — available time slots (merged across professionals)
- `GET /api/public/booking/:slug/professionals?serviceId=&date=&time=` — available professionals for a slot
- `POST /api/public/booking/:slug/appointments` — create appointment + upsert client + notify admin

## Pages (Frontend)

- `/login` — Branded login page (Supabase Auth)
- `/dashboard` — Início: stats + today's appointments
- `/notifications` — Notificações: Pendentes/Todas tabs, real-time badge, WhatsApp actions
- `/agenda` — Agenda: Dia/Semana/Mês views, appointment creation
- `/clients` — Clientes: client directory + history Sheet panel
- `/professionals` — Profissionais: team management with availability config
- `/services` — Serviços: service catalog + professional linking
- `/settings` — Configurações: tenant info
- `/book/:slug` — **PUBLIC** booking flow (no auth) — e.g. `/book/atrevida-studio`

## Sidebar Navigation (Brazilian Portuguese)

Order: Início, Notificações, Agenda, Clientes, Profissionais, Serviços, Configurações

## Seed Data (Atrevida Studio C&R)

- Tenant ID: `bde9f46e-812c-44e7-bd08-532518422e5e`
- Professionals: Carol Ribeiro, Renata Alves, Juliana Costa
- Services: Corte Feminino, Coloração Completa, Mechas/Balayage, Escova Progressiva, Manicure, Pedicure, Hidratação Capilar
- Clients: 5 sample clients (Ana Paula, Mariana, Camila, Beatriz, Fernanda)
- 4 sample appointments for today
- 4 notifications (3 unread)

## Environment Variables

- `SUPABASE_URL` — Supabase project URL
- `SUPABASE_ANON_KEY` — Supabase anonymous key
- `DATABASE_URL` — PostgreSQL connection string
- `SESSION_SECRET` — Express session secret

## Artifacts

- `salon-app` (React Vite, preview at `/`) — Frontend admin panel
- `api-server` (Express, preview at `/api`) — Backend API

## Build Blocks Progress

- [x] Block 1: Base structure, authentication, multi-tenant architecture, sidebar, dark/light mode
- [x] Block 2: Scheduling engine — availability system, service-professional linking, slot reservations. DB: added bio/working hours/day toggles to professionals, interval_override to services, service_professionals junction table, slot_reservations table. API: getAvailableSlots() utility, new routes. Frontend: rebuilt professionals.tsx (day toggles, bio, specialty tags, working hours) and services.tsx (service-professional panel).
- [x] Block 3: Appointment management, notifications, WhatsApp integration, agenda views. DB: added `refused` to appointment status enum, reminders table. API: rebuilt appointments.ts (date range filter, clientPhone in join, auto-reminder on confirm, refused status), new clients.ts (/clients/:id/appointments history), new reminders.ts routes. Frontend: rebuilt notifications.tsx (Pendentes/Todas tabs, real-time Supabase subscription, WhatsApp actions), rebuilt agenda.tsx (Dia/Semana/Mês views), rebuilt clients.tsx (history Sheet panel, visit stats), updated Header.tsx (real-time pending count badge), new whatsapp.ts utility.
- [x] Block 4: Public booking page — fully public multi-step booking flow at /book/:slug. API: new /api/public/booking/:slug routes (tenant info, slots, professionals, appointment creation — all without auth). Frontend: new book.tsx (6-step flow: client info, service selection, date+time, professional, confirmation, success). Features: phone mask, availability-driven slot grid, auto-skip professional step when only 1 available, appointment created with pending status + admin notification, animated step transitions with Framer Motion, mobile-first design.
- [x] Block 5: WhatsApp automation & performance — Rebuilt whatsapp.ts (buildBookingReceivedMessage, buildAcceptMessage with price as string, buildRefuseMessage with bookingUrl, hardened buildWhatsAppLink). Three triggers: (1) book.tsx fires after appointment creation, (2) notifications.tsx Aceitar fires acceptance message with formatted R$ price, (3) notifications.tsx Recusar fires refusal message with full bookingUrl. DB: added performance indexes on appointments, reminders, slot_reservations. Reminder creation skips appointments < 12h away.
- [x] Block 6: Configurations panel — Full rebuild of settings.tsx with 5 cards: (1) Dados do Salão with booking URL + one-click copy + QR code (qrcode.react), (2) Preferências do Sistema with interval/maxDaysAhead/autoConfirm saved to new tenant_settings DB table, (3) Personalização with color swatches + WhatsApp contact button, (4) Aparência with dark/light mode toggle synced to Header via next-themes, (5) Sua Conta with email display + Alterar Senha (Supabase resetPasswordForEmail) + Sair (rose-600). New DB table: tenant_settings. New API: GET/PUT /api/tenant-settings. Public booking calendar now enforces max_booking_days_ahead via toDate. DEVELOPER_NOTES.md documents tenant activation/deactivation flow.
- [x] Block 7: Performance, UX polish & real-time dashboard — (1) API: added `appointmentsThisMonth` field to dashboard summary endpoint. (2) Mobile layout: AppLayout holds `sidebarOpen` state → Header gets hamburger `Menu` button (md:hidden) + `onMenuClick` prop, Sidebar gets `onClose` + overlay close button, fixed/translated on mobile with md:relative reset. (3) Performance: All page imports converted to React.lazy() + Suspense with PageFallback spinner; QueryClient default staleTime set to 2 minutes. (4) Dashboard rebuilt: real-time Supabase channel (`dashboard-realtime`) for appointments+notifications, 5-card grid (Hoje/EstesMês/Faturamento/Clientes/Pendentes), onboarding checklist banner (shows when no professionals AND no services), enhanced empty state with CalendarDays icon + CTA link, status color map, quick-access cards when onboarding complete. (5) Notifications optimistic UI: `optimisticRemove()` immediately filters appointment from pending list via `queryClient.setQueryData`, rolls back on error with toast, WhatsApp opens immediately before server responds. (6) Empty states polished for professionals.tsx and services.tsx (icon circle + CTA button to open add dialog). (7) book.tsx StepIndicator rebuilt with numbered circles, connecting lines, step labels (DADOS/SERVIÇO/DATA-HORA/PROFISSIONAL/RESUMO), checkmarks for completed steps.
- [x] Fixes session (post-Block 7): (1) DB CASCADE: all FK references in appointments, slot_reservations, service_professionals now use onDelete:"cascade" so professionals/services can be deleted cleanly. (2) Notifications sorted DESC by createdAt; pending appointments sorted ASC by createdAt. (3) WhatsApp templates rewritten with Unicode escape E-constants for emoji safety; single-line bullet format. (4) PERSONALIZATION_WHATSAPP updated to "5561998649369". (5) Timezone: `timezone text default("UTC-3")` added to tenant_settings; API returns timezone in public booking response; Settings page has UTC-2/UTC-3/UTC-4/UTC-5 select. (6) Booking page rework (book.tsx): reduced to 4-step flow (Dados→Serviço→Profissional→Resumo) + success screen; step 3 shows professional cards with per-card slot buttons for the selected date + manual HH:MM input; "Outro dia" toggle reveals full-width custom CalendarGrid (replaces shadcn Calendar); default date = today; timezone-aware past-slot filtering; dark mode toggle (Sun/Moon button) in header; WhatsApp opens in background tab after confirmation so success screen shows immediately; Florianópolis/accented strings use actual UTF-8 chars. API: slots endpoint now supports `professionalId` query param to filter per professional.
