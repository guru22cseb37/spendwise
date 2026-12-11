-- Additive, non-destructive migration: preserves all existing data.
-- Adds lightweight currency tracking, budget recurring flag, and work/salary logs.

alter table public.transactions
  add column if not exists currency text not null default 'TWD',
  add column if not exists exchange_rate numeric(12,6);

alter table public.budgets
  add column if not exists currency text not null default 'TWD',
  add column if not exists include_recurring boolean not null default true;

alter table public.recurring_transactions
  add column if not exists currency text not null default 'TWD';

create table if not exists public.work_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  job_name text not null,
  employer_name text,
  employment_type text not null default 'part_time' check (employment_type in ('part_time', 'full_time')),
  amount_minor bigint not null check (amount_minor >= 0),
  hourly_rate_minor bigint,
  hours_worked numeric(6,2),
  currency text not null default 'TWD',
  payment_type text not null default 'hourly' check (payment_type in ('daily', 'weekly', 'monthly', 'hourly', 'one_time')),
  work_date date not null,
  start_time text,
  end_time text,
  received_date date,
  status text not null default 'received' check (status in ('received', 'pending', 'partially_paid')),
  payment_method text not null default 'bank_transfer',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists work_logs_user_date_idx on public.work_logs(user_id, work_date desc);

alter table public.work_logs enable row level security;

drop policy if exists "users manage their own work logs" on public.work_logs;
create policy "users manage their own work logs" on public.work_logs
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
