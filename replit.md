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

## Pages (Frontend)

- `/login` — Branded login page (Supabase Auth)
- `/dashboard` — Início: stats + today's appointments
- `/notifications` — Notificações: notification list
- `/agenda` — Agenda: appointment calendar/list
- `/clients` — Clientes: client management
- `/professionals` — Profissionais: team management
- `/services` — Serviços: service catalog
- `/settings` — Configurações: tenant info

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
