# Timo-Jire — Barber Booking & Live Queue

A Somali-first barber booking app. Customers pick a hairstyle and a barber, join that barber's own live queue, and rate the service afterwards. The shop owner manages bookings and revenue behind a PIN-protected dashboard.

## Stack
- React + Vite + TypeScript
- Supabase (Postgres, Auth, Row-Level Security)
- Web + Android (Capacitor) delivery

## Features
- Hairstyle gallery and per-barber queues (each barber has his own queue)
- Live queue position and booking tickets
- Owner dashboard: bookings, revenue, mark payments paid
- Post-service rating
- Somali-language, mobile-first UI

## Run locally
```bash
npm install
cp .env.example .env   # add your own Supabase URL + publishable key
npm run dev
```
Only the Supabase publishable key belongs in browser code; RLS is the security boundary. Never commit a secret/service_role key.

Built by Abdi Wahid Abdi Rashid Umal.
