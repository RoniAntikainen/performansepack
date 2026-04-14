create table if not exists public.licenses (
  id uuid primary key default gen_random_uuid(),
  license_key text not null unique,
  tier text not null check (tier in ('basic', 'pro', 'elite')),
  status text not null default 'active' check (status in ('active', 'disabled', 'revoked')),
  max_devices integer not null default 1 check (max_devices > 0),
  bound_device_id text,
  bound_device_name text,
  first_activated_at timestamptz,
  last_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.license_activations (
  id uuid primary key default gen_random_uuid(),
  license_id uuid not null references public.licenses(id) on delete cascade,
  device_id text not null,
  device_name text,
  platform text,
  app_version text,
  activated_at timestamptz not null default now(),
  last_verified_at timestamptz not null default now(),
  unique (license_id, device_id)
);

create index if not exists license_activations_license_id_idx
  on public.license_activations (license_id);

create index if not exists license_activations_device_id_idx
  on public.license_activations (device_id);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists licenses_touch_updated_at on public.licenses;

create trigger licenses_touch_updated_at
before update on public.licenses
for each row
execute procedure public.touch_updated_at();
