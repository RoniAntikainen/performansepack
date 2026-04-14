# Supabase License Setup

This project is now prepared to use a simple Supabase-based activation flow.

The app supports two modes:

- `supabase` remote activation
- local offline fallback for development

The goal of the Supabase mode is simple:

- user enters a license key once
- the app sends `licenseKey + deviceId` to your Supabase function
- Supabase checks the key and binds it to the device
- the app stores the activation locally
- from then on the app checks that the same device is still using it

## 1. Create the database schema

Run:

- [supabase/schema.sql](/Users/roni/weboryn/performansepack/supabase/schema.sql)

This creates:

- `licenses`
- `license_activations`

## 2. Deploy the Edge Function

Use:

- [supabase/functions/license/index.ts](/Users/roni/weboryn/performansepack/supabase/functions/license/index.ts)

Expected endpoint shape:

- `POST /license/activate`

The current Electron app will call:

- `{apiUrl}/activate`

So if your function URL is:

- `https://YOUR-PROJECT.supabase.co/functions/v1/license`

then the app expects:

- `https://YOUR-PROJECT.supabase.co/functions/v1/license/activate`

If you prefer a different route shape, update `callLicenseApi()` in:

- [electron/main.cjs](/Users/roni/weboryn/performansepack/electron/main.cjs)

## 3. Create your config file

Copy:

- [electron/license-config.example.json](/Users/roni/weboryn/performansepack/electron/license-config.example.json)

to:

- `electron/license-config.json`

and fill in:

- `provider`
- `apiUrl`
- `publicAnonKey`

The app reads config from:

1. `electron/license-config.json`
2. or environment variables:
   - `FRAMECORE_LICENSE_PROVIDER`
   - `FRAMECORE_LICENSE_API_URL`
   - `FRAMECORE_LICENSE_PUBLIC_ANON_KEY`

## 4. Seed licenses

Insert rows manually into `licenses`, for example:

```sql
insert into public.licenses (license_key, tier, status, max_devices)
values
  ('FC-PRO-AAAA-BBBB-CCCC', 'pro', 'active', 1),
  ('FC-BASIC-DDDD-EEEE-FFFF', 'basic', 'active', 1);
```

## 5. Current app behavior

When Supabase config is present:

- activation uses the remote API
- local license state is stored in `userData/license.json`
- local activation is bound to the generated `deviceId`
- System page shows whether remote config is ready

When Supabase config is missing:

- the app falls back to the current local offline activation logic

## 6. What is intentionally not included yet

These are still for you to decide later:

- stronger signing / token design
- license revocation refresh flow
- admin dashboard
- multi-device self-service management
- anti-tamper work

## 7. Fast checklist

1. Run [supabase/schema.sql](/Users/roni/weboryn/performansepack/supabase/schema.sql)
2. Deploy [supabase/functions/license/index.ts](/Users/roni/weboryn/performansepack/supabase/functions/license/index.ts)
3. Create `electron/license-config.json`
4. Insert one test license into `licenses`
5. Start the app
6. Open `System`
7. Check that remote setup says `Ready`
8. Activate with your test key
