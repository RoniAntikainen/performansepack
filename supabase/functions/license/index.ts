import { createClient } from 'npm:@supabase/supabase-js@2'

type ActivatePayload = {
  licenseKey?: string
  deviceId?: string
  deviceName?: string
  platform?: string
  appVersion?: string
}

const supabase = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
)

Deno.serve(async (request) => {
  const pathname = new URL(request.url).pathname

  if (request.method !== 'POST') {
    return Response.json({ ok: false, message: 'Method not allowed.' }, { status: 405 })
  }

  if (!pathname.endsWith('/activate')) {
    return Response.json({ ok: false, message: 'Route not found.' }, { status: 404 })
  }

  let body: ActivatePayload = {}

  try {
    body = await request.json()
  } catch {
    return Response.json({ ok: false, message: 'Invalid JSON body.' }, { status: 400 })
  }

  const licenseKey = String(body.licenseKey || '').trim()
  const deviceId = String(body.deviceId || '').trim().toLowerCase()
  const deviceName = String(body.deviceName || '').trim()
  const platform = String(body.platform || '').trim()
  const appVersion = String(body.appVersion || '').trim()

  if (!licenseKey || !deviceId) {
    return Response.json({ ok: false, message: 'License key and device ID are required.' }, { status: 400 })
  }

  const { data: license, error: licenseError } = await supabase
    .from('licenses')
    .select('*')
    .eq('license_key', licenseKey)
    .maybeSingle()

  if (licenseError) {
    return Response.json({ ok: false, message: 'License lookup failed.' }, { status: 500 })
  }

  if (!license) {
    return Response.json({ ok: false, message: 'License key was not found.' }, { status: 404 })
  }

  if (license.status !== 'active') {
    return Response.json({ ok: false, message: 'This license is not active.' }, { status: 403 })
  }

  const { data: activations, error: activationError } = await supabase
    .from('license_activations')
    .select('*')
    .eq('license_id', license.id)

  if (activationError) {
    return Response.json({ ok: false, message: 'Activation lookup failed.' }, { status: 500 })
  }

  const existingForDevice = activations.find((entry) => entry.device_id === deviceId)
  const activeDeviceCount = activations.length

  if (!existingForDevice && activeDeviceCount >= Number(license.max_devices || 1)) {
    return Response.json(
      { ok: false, message: 'This license is already active on the maximum number of devices.' },
      { status: 403 },
    )
  }

  let activation = existingForDevice

  if (activation) {
    const { data: updatedActivation, error: updateActivationError } = await supabase
      .from('license_activations')
      .update({
        device_name: deviceName || activation.device_name,
        platform: platform || activation.platform,
        app_version: appVersion || activation.app_version,
        last_verified_at: new Date().toISOString(),
      })
      .eq('id', activation.id)
      .select('*')
      .single()

    if (updateActivationError) {
      return Response.json({ ok: false, message: 'Activation update failed.' }, { status: 500 })
    }

    activation = updatedActivation
  } else {
    const { data: insertedActivation, error: insertActivationError } = await supabase
      .from('license_activations')
      .insert({
        license_id: license.id,
        device_id: deviceId,
        device_name: deviceName,
        platform,
        app_version: appVersion,
      })
      .select('*')
      .single()

    if (insertActivationError) {
      return Response.json({ ok: false, message: 'Activation creation failed.' }, { status: 500 })
    }

    activation = insertedActivation
  }

  await supabase
    .from('licenses')
    .update({
      bound_device_id: deviceId,
      bound_device_name: deviceName || license.bound_device_name,
      first_activated_at: license.first_activated_at ?? new Date().toISOString(),
      last_verified_at: new Date().toISOString(),
    })
    .eq('id', license.id)

  return Response.json({
    ok: true,
    message: `${String(license.tier)[0].toUpperCase() + String(license.tier).slice(1)} tier activated for this device.`,
    tier: license.tier,
    licenseId: license.id,
    activationId: activation.id,
    issuedAt: license.created_at,
    activatedAt: activation.activated_at,
    verificationGraceDays: 3650,
  })
})
