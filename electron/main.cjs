const { app, BrowserWindow, ipcMain } = require('electron')
const crypto = require('node:crypto')
const os = require('node:os')
const path = require('node:path')
const fs = require('node:fs')
const { execFile } = require('node:child_process')

const isDev = !app.isPackaged
const LICENSE_SECRET = 'performansepack-offline-v1'
const TIER_ORDER = {
  locked: 0,
  basic: 1,
  pro: 2,
  elite: 3,
}

const OVERLAY_PROCESS_NAMES = ['Discord', 'Overwolf', 'obs64', 'GameBar', 'RTSS', 'Steam']
const CLOUD_SYNC_PROCESS_NAMES = ['OneDrive', 'Dropbox', 'GoogleDriveFS', 'iCloudDrive']
const DEFAULT_LICENSE_GRACE_DAYS = 3650

function getLicenseFilePath() {
  return path.join(app.getPath('userData'), 'license.json')
}

function getLicenseConfigPath() {
  return path.join(__dirname, 'license-config.json')
}

function getRestoreStateFilePath() {
  return path.join(app.getPath('userData'), 'restore-state.json')
}

function getMeasurementFilePath() {
  return path.join(app.getPath('userData'), 'measurements.json')
}

function readMeasurementStore() {
  try {
    const filePath = getMeasurementFilePath()
    if (!fs.existsSync(filePath)) {
      return { history: [] }
    }

    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    return parsed && typeof parsed === 'object' ? parsed : { history: [] }
  } catch {
    return { history: [] }
  }
}

function writeMeasurementStore(payload) {
  const filePath = getMeasurementFilePath()
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf8')
}

function getActionHistory() {
  const store = readMeasurementStore()
  return Array.isArray(store.history) ? store.history : []
}

function appendActionHistory(entry) {
  const store = readMeasurementStore()
  const history = Array.isArray(store.history) ? store.history : []
  const nextHistory = [entry, ...history].slice(0, 12)
  writeMeasurementStore({
    ...store,
    history: nextHistory,
  })
}

function createFingerprint() {
  const seed = [
    os.hostname(),
    os.arch(),
    os.platform(),
    os.release(),
    os.cpus()[0]?.model ?? 'unknown-cpu',
    String(os.cpus().length),
  ].join('|')

  return crypto.createHash('sha256').update(seed).digest('hex').slice(0, 16)
}

function readLicenseConfig() {
  const envConfig = {
    provider: process.env.FRAMECORE_LICENSE_PROVIDER || '',
    apiUrl: process.env.FRAMECORE_LICENSE_API_URL || '',
    publicAnonKey: process.env.FRAMECORE_LICENSE_PUBLIC_ANON_KEY || '',
  }

  let fileConfig = null

  try {
    const configPath = getLicenseConfigPath()
    if (fs.existsSync(configPath)) {
      fileConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'))
    }
  } catch {
    fileConfig = null
  }

  const merged = {
    provider: String(fileConfig?.provider || envConfig.provider || '').trim().toLowerCase(),
    apiUrl: String(fileConfig?.apiUrl || envConfig.apiUrl || '').trim(),
    publicAnonKey: String(fileConfig?.publicAnonKey || envConfig.publicAnonKey || '').trim(),
  }

  return {
    ...merged,
    configured: Boolean(merged.provider && merged.apiUrl),
  }
}

function hasRemoteLicenseProvider() {
  return readLicenseConfig().configured
}

async function callLicenseApi(endpoint, payload) {
  const config = readLicenseConfig()

  if (!config.configured) {
    return {
      ok: false,
      message: 'Remote license provider is not configured yet.',
    }
  }

  const url = `${config.apiUrl.replace(/\/+$/, '')}/${String(endpoint).replace(/^\/+/, '')}`

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(config.publicAnonKey
          ? {
              apikey: config.publicAnonKey,
            }
          : {}),
      },
      body: JSON.stringify(payload),
    })

    const text = await response.text()
    const data = text ? JSON.parse(text) : {}

    if (!response.ok) {
      return {
        ok: false,
        message: data?.message || `License request failed (${response.status}).`,
      }
    }

    return data && typeof data === 'object'
      ? data
      : { ok: false, message: 'License service returned an invalid response.' }
  } catch (error) {
    return {
      ok: false,
      message: error?.message || 'License service is not reachable.',
    }
  }
}

function signLicensePayload(payload) {
  return crypto
    .createHmac('sha256', LICENSE_SECRET)
    .update(JSON.stringify(payload))
    .digest('hex')
    .toUpperCase()
}

function encodeLicenseToken(payload) {
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
}

function decodeLicenseToken(token) {
  try {
    return JSON.parse(Buffer.from(String(token), 'base64url').toString('utf8'))
  } catch {
    return null
  }
}

function createLicensePayload(deviceId, tier = 'pro') {
  const payload = {
    deviceId: String(deviceId).toLowerCase(),
    tier,
    issuedAt: new Date().toISOString(),
  }

  return {
    ...payload,
    signature: signLicensePayload(payload),
  }
}

function createLicenseKey(deviceId, tier = 'pro') {
  const payload = createLicensePayload(deviceId, tier)
  const compactSignature = payload.signature.slice(0, 8)
  const header = `PP1-${String(deviceId).slice(0, 4).toUpperCase()}-${String(tier).slice(0, 3).toUpperCase()}`

  return `${header}.${compactSignature}.${encodeLicenseToken(payload)}`
}

function validateLicenseKey(licenseKey, expectedDeviceId) {
  const normalized = String(licenseKey || '').trim()
  const parts = normalized.split('.')

  if (parts.length !== 3) {
    return { ok: false, message: 'Invalid license format.' }
  }

  const payload = decodeLicenseToken(parts[2])

  if (!payload?.deviceId || !payload?.signature || !payload?.tier) {
    return { ok: false, message: 'Invalid license payload.' }
  }

  const unsignedPayload = {
    deviceId: String(payload.deviceId).toLowerCase(),
    tier: String(payload.tier).toLowerCase(),
    issuedAt: payload.issuedAt,
  }

  const expectedSignature = signLicensePayload(unsignedPayload)

  if (payload.signature !== expectedSignature) {
    return { ok: false, message: 'License signature check failed.' }
  }

  if (unsignedPayload.deviceId !== String(expectedDeviceId).toLowerCase()) {
    return { ok: false, message: 'This license was issued for another device.' }
  }

  return {
    ok: true,
    payload: {
      ...unsignedPayload,
      signature: payload.signature,
      rawKey: normalized,
    },
  }
}

function readStoredLicense() {
  try {
    const filePath = getLicenseFilePath()
    if (!fs.existsSync(filePath)) {
      return null
    }

    return JSON.parse(fs.readFileSync(filePath, 'utf8'))
  } catch {
    return null
  }
}

function writeStoredLicense(payload) {
  const filePath = getLicenseFilePath()
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf8')
}

function readRestoreState() {
  try {
    const filePath = getRestoreStateFilePath()
    if (!fs.existsSync(filePath)) {
      return null
    }

    return JSON.parse(fs.readFileSync(filePath, 'utf8'))
  } catch {
    return null
  }
}

function writeRestoreState(payload) {
  const filePath = getRestoreStateFilePath()
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf8')
}

function isValidRestoreState(payload) {
  const restore = payload?.restore

  return Boolean(
    payload &&
      payload.platform === 'win32' &&
      restore &&
      typeof restore === 'object' &&
      restore.power &&
      restore.registry &&
      restore.netsh,
  )
}

function getRestoreStatusPayload(payload = readRestoreState()) {
  const valid = isValidRestoreState(payload)

  return {
    hasRestorePoint: valid,
    restoreState: valid ? payload : null,
  }
}

function inferPlanSource(plan) {
  const normalized = normalizePlan(plan)

  if (normalized.input.keyboardDelay === 'fast' || normalized.input.disableMouseAcceleration) {
    if (normalized.input.keyboardDelay === 'fast' || normalized.fps.foregroundPriorityBoost) {
      return 'Delay'
    }
  }

  if (
    normalized.network.disableTcpHeuristics ||
    normalized.network.disableEcn ||
    normalized.network.disableTcpTimestamps ||
    normalized.network.enableRss ||
    normalized.network.normalAutotuning
  ) {
    return 'Network'
  }

  if (
    normalized.fps.gameMode ||
    normalized.fps.disableXboxDvr ||
    normalized.fps.mmcssGameProfile ||
    normalized.fps.powerPlan === 'high'
  ) {
    return 'FPS'
  }

  return 'Custom'
}

function buildRestoreCoverage(snapshot) {
  if (!isValidRestoreState(snapshot)) {
    return []
  }

  return [
    {
      id: 'power',
      label: 'Power plan',
      summary: 'Active power scheme and processor power values.',
    },
    {
      id: 'graphics',
      label: 'Gaming and graphics',
      summary: 'Game Mode, Game DVR, transparency and graphics scheduling values.',
    },
    {
      id: 'input',
      label: 'Input behavior',
      summary: 'Mouse acceleration, keyboard timing and accessibility delay settings.',
    },
    {
      id: 'desktop',
      label: 'Desktop behavior',
      summary: 'Animations, menu delay, startup hints and background app state.',
    },
    {
      id: 'network',
      label: 'Network stack',
      summary: 'TCP global settings such as heuristics, ECN, RSS and autotuning.',
    },
  ]
}

function buildRestorePreview(snapshot) {
  if (!isValidRestoreState(snapshot)) {
    return []
  }

  const restore = snapshot.restore

  return [
    {
      label: 'Power plan',
      value: restore?.power?.activeSchemeGuid ? 'Saved' : '-',
    },
    {
      label: 'Game Mode / DVR',
      value:
        restore?.registry
          ? 'Saved'
          : '-',
    },
    {
      label: 'Input settings',
      value:
        restore?.registry?.mouseSpeed !== undefined || restore?.registry?.keyboardDelay !== undefined
          ? 'Saved'
          : '-',
    },
    {
      label: 'Desktop settings',
      value:
        restore?.registry?.menuShowDelay !== undefined || restore?.registry?.enableTransparency !== undefined
          ? 'Saved'
          : '-',
    },
    {
      label: 'TCP settings',
      value:
        restore?.netsh?.heuristics || restore?.netsh?.autotuning || restore?.netsh?.rss
          ? 'Saved'
          : '-',
    },
  ]
}

function clearRestoreState() {
  try {
    const filePath = getRestoreStateFilePath()
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath)
    }
  } catch {
    // Ignore cleanup errors so restore UX is not blocked by snapshot deletion.
  }
}

function validateStoredLicense() {
  const deviceId = createFingerprint()
  const stored = readStoredLicense()

  if (!stored?.licenseKey && !stored?.licenseToken) {
    return {
      activated: false,
      deviceId,
      licenseKey: '',
      tier: 'locked',
      source: hasRemoteLicenseProvider() ? 'supabase' : 'offline',
      message: hasRemoteLicenseProvider()
        ? 'This device is not activated yet.'
        : 'Remote license service is not configured yet.',
    }
  }

  if (stored?.source === 'supabase') {
    if (String(stored.deviceId || '').toLowerCase() !== String(deviceId).toLowerCase()) {
      return {
        activated: false,
        deviceId,
        licenseKey: '',
        tier: 'locked',
        source: 'supabase',
        message: 'This activation belongs to another device.',
      }
    }

    const graceDays = Number(stored.verificationGraceDays || DEFAULT_LICENSE_GRACE_DAYS)
    const lastVerifiedAt = stored.lastVerifiedAt || stored.activatedAt || null
    const expired =
      lastVerifiedAt &&
      Number.isFinite(graceDays) &&
      Date.now() - new Date(lastVerifiedAt).getTime() > graceDays * 24 * 60 * 60 * 1000

    if (expired) {
      return {
        activated: false,
        deviceId,
        licenseKey: '',
        tier: 'locked',
        source: 'supabase',
        message: 'This activation needs online verification again.',
      }
    }

    return {
      activated: true,
      deviceId,
      licenseKey: stored.licenseKey || '',
      tier: stored.tier || 'locked',
      source: 'supabase',
      licenseId: stored.licenseId || null,
      activationId: stored.activationId || null,
      issuedAt: stored.issuedAt ?? null,
      activatedAt: stored.activatedAt ?? null,
      lastVerifiedAt: stored.lastVerifiedAt ?? null,
      message: `${String(stored.tier || 'locked')[0].toUpperCase() + String(stored.tier || 'locked').slice(1)} tier is active on this device.`,
    }
  }

  const validation = validateLicenseKey(
    stored.licenseToken || stored.licenseKey,
    deviceId,
  )

  if (!validation.ok) {
    return {
      activated: false,
      deviceId,
      licenseKey: '',
      tier: 'locked',
      source: 'offline',
      message: validation.message || 'Stored activation does not match this device.',
    }
  }

  return {
    activated: true,
    deviceId,
    licenseKey: validation.payload.rawKey,
    tier: validation.payload.tier,
    source: 'offline',
    issuedAt: validation.payload.issuedAt ?? null,
    activatedAt: stored.activatedAt ?? null,
    message: `${validation.payload.tier[0].toUpperCase() + validation.payload.tier.slice(1)} tier is active on this device.`,
  }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 960,
    minWidth: 1180,
    minHeight: 760,
    backgroundColor: '#08111f',
    title: 'Performanse Tools',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  if (isDev) {
    win.loadURL('http://localhost:5173')
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  }
}

function classifyRam(totalMemoryGb) {
  if (totalMemoryGb >= 32) {
    return 'high'
  }

  if (totalMemoryGb >= 16) {
    return 'mid'
  }

  return 'entry'
}

function classifyCpuThreads(threadCount) {
  if (threadCount >= 16) {
    return 'high'
  }

  if (threadCount >= 8) {
    return 'mid'
  }

  return 'entry'
}

function mapStorageProfile(mediaTypes) {
  const normalized = mediaTypes
    .map((value) => String(value || '').toLowerCase())
    .filter(Boolean)

  if (normalized.some((value) => value.includes('ssd') || value.includes('nvme'))) {
    return 'ssd-present'
  }

  if (normalized.some((value) => value.includes('hdd') || value.includes('fixed hard disk'))) {
    return 'hdd-present'
  }

  return 'unknown'
}

function mapRefreshRateProfile(refreshRates) {
  const maxRate = Math.max(...refreshRates.filter((value) => Number.isFinite(value)), 0)

  if (maxRate >= 240) {
    return '240hz+'
  }

  if (maxRate >= 144) {
    return '144hz+'
  }

  if (maxRate >= 120) {
    return '120hz+'
  }

  if (maxRate >= 60) {
    return '60hz+'
  }

  return 'unknown'
}

function summarizeDeviceType({ hasBattery, totalMemoryGb, threadCount }) {
  if (hasBattery) {
    return 'laptop'
  }

  return totalMemoryGb >= 16 && threadCount >= 8 ? 'performance-pc' : 'standard-pc'
}

function getProfileGuidance(profile) {
  const recommendations = []
  const warnings = []
  const preferredPlan = {
    powerPlan: 'high',
    allowUltimatePowerPlan: true,
    networkMode: 'aggressive',
    cleanerMode: 'normal',
  }

  if (profile.deviceTypeGuess === 'laptop' || profile.batteryAwareProfile === 'battery-present') {
    preferredPlan.powerPlan = 'balanced'
    preferredPlan.allowUltimatePowerPlan = false
    preferredPlan.cleanerMode = 'gentle'
    recommendations.push('Prefer Balanced power on laptops to avoid unnecessary heat and throttling.')
    warnings.push('Avoid Ultimate Performance on battery-powered machines unless you benchmark temperatures first.')
  }

  if (profile.memoryClass === 'entry') {
    preferredPlan.cleanerMode = 'aggressive'
    recommendations.push('Use a stronger cleaner profile because low-RAM systems benefit more from background cleanup.')
  }

  if (profile.refreshRateProfile === '60hz+' || profile.refreshRateProfile === 'unknown') {
    recommendations.push('Prioritize frametime stability and background cleanup over extreme GPU scheduling tweaks.')
  } else {
    recommendations.push('High refresh displays benefit more from input and frametime consistency tweaks.')
  }

  if (String(profile.activeNetworkAdapter).toLowerCase().includes('wi-fi')) {
    preferredPlan.networkMode = 'careful'
    recommendations.push('Wi-Fi detected: focus on background traffic reduction rather than aggressive adapter tuning.')
    warnings.push('Do not promise lower ping on Wi-Fi without measuring jitter before and after.')
  } else if (profile.activeNetworkAdapter !== 'Unavailable' && profile.activeNetworkAdapter !== 'Non-Windows host') {
    recommendations.push('Wired networking detected: steadier latency tuning is a better target than raw ping claims.')
  }

  if (profile.storageProfile === 'hdd-present') {
    recommendations.push('Keep startup and sync-heavy apps trimmed because HDD systems feel background disk activity more.')
  }

  if (profile.startupCount >= 8) {
    recommendations.push('A heavier startup list was detected. Trim launch-on-boot apps before chasing deeper tweaks.')
    warnings.push('Too many startup apps can bring background load back right after login.')
  }

  if (profile.overlayProcesses?.length) {
    warnings.push(`Overlay or capture processes detected: ${profile.overlayProcesses.join(', ')}.`)
    recommendations.push('If you want the lowest overhead, close overlays and capture layers before using the stronger presets.')
  }

  if (profile.cloudSyncProcesses?.length) {
    recommendations.push(`Cloud sync is active right now: ${profile.cloudSyncProcesses.join(', ')}. Pause sync before gaming if you want steadier background behavior.`)
  }

  if (String(profile.gpuDetection).toLowerCase().includes('intel')) {
    warnings.push('Integrated graphics detected or likely present: validate HAGS and aggressive FPS tweaks per machine.')
  }

  if (profile.cpuClass === 'entry') {
    warnings.push('Entry-level CPU detected: prioritize cleanup and lighter shell tweaks before advanced scheduler changes.')
  }

  return {
    recommendations,
    warnings,
    preferredPlan,
    summary:
      recommendations[0] ??
      'Machine guidance is ready. Start with safe tweaks and measure before enabling advanced ones.',
  }
}

function runPowershellJson(commands) {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') {
      resolve(null)
      return
    }

    const script = commands.join('; ')
    execFile(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', script],
      { windowsHide: true },
      (error, stdout) => {
        if (error || !stdout?.trim()) {
          resolve(null)
          return
        }

        try {
          resolve(JSON.parse(stdout))
        } catch {
          resolve(null)
        }
      },
    )
  })
}

function runCommandCapture(binary, args) {
  return new Promise((resolve) => {
    execFile(binary, args, { windowsHide: true }, (error, stdout, stderr) => {
      resolve({
        ok: !error,
        stdout: String(stdout || '').trim(),
        stderr: String(stderr || '').trim(),
        error: error?.message || '',
      })
    })
  })
}

async function getNetworkSample() {
  if (process.platform !== 'win32') {
    return {
      ok: false,
      target: '-',
      averageMs: null,
      minMs: null,
      maxMs: null,
      jitterMs: null,
      packetLossPercent: null,
      summary: 'Network sampling is only available on Windows.',
    }
  }

  const target = '1.1.1.1'
  const result = await runCommandCapture('ping.exe', ['-n', '4', target])
  const output = `${result.stdout}\n${result.stderr}`.trim()

  const timeMatches = [...output.matchAll(/time[=<]\s*(\d+)\s*ms/gi)]
  const values = timeMatches
    .map((match) => Number(match[1]))
    .filter((value) => Number.isFinite(value))
  const statsMatch = output.match(/Minimum = (\d+)ms, Maximum = (\d+)ms, Average = (\d+)ms/i)
  const lossMatch = output.match(/\((\d+)% loss\)/i)

  if (!values.length || !statsMatch) {
    return {
      ok: false,
      target,
      averageMs: null,
      minMs: null,
      maxMs: null,
      jitterMs: null,
      packetLossPercent: lossMatch ? Number(lossMatch[1]) : null,
      summary: 'Network sample is not available right now.',
    }
  }

  const diffs = values.slice(1).map((value, index) => Math.abs(value - values[index]))
  const jitterMs = diffs.length
    ? Math.round((diffs.reduce((sum, value) => sum + value, 0) / diffs.length) * 10) / 10
    : 0

  return {
    ok: true,
    target,
    averageMs: Number(statsMatch[3]),
    minMs: Number(statsMatch[1]),
    maxMs: Number(statsMatch[2]),
    jitterMs,
    packetLossPercent: lossMatch ? Number(lossMatch[1]) : 0,
    summary: 'Live network sample.',
  }
}

async function getWindowsHardwareProfile() {
  const profile = await runPowershellJson([
    '$ErrorActionPreference = "SilentlyContinue"',
    '$gpu = @(Get-CimInstance Win32_VideoController | Select-Object -ExpandProperty Name)',
    '$net = Get-NetAdapter | Where-Object {$_.Status -eq "Up"} | Sort-Object -Property LinkSpeed -Descending | Select-Object -First 1 Name, InterfaceDescription, LinkSpeed, MediaType',
    '$battery = @(Get-CimInstance Win32_Battery)',
    '$storage = @(Get-PhysicalDisk | Select-Object -ExpandProperty MediaType)',
    '$refresh = @(Get-CimInstance Win32_VideoController | Where-Object {$_.CurrentRefreshRate -gt 0} | Select-Object -ExpandProperty CurrentRefreshRate)',
    '$runUser = @(Get-ItemProperty "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run" -ErrorAction SilentlyContinue | Get-Member -MemberType NoteProperty | Select-Object -ExpandProperty Name)',
    '$runMachine = @(Get-ItemProperty "HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run" -ErrorAction SilentlyContinue | Get-Member -MemberType NoteProperty | Select-Object -ExpandProperty Name)',
    '$startup = @($runUser + $runMachine | Sort-Object -Unique)',
    '$processes = @(Get-Process | Select-Object -ExpandProperty ProcessName)',
    '$payload = @{',
    '  gpuNames = $gpu;',
    '  activeNetwork = if ($net) { @{',
    '    name = $net.Name;',
    '    description = $net.InterfaceDescription;',
    '    linkSpeed = $net.LinkSpeed;',
    '    mediaType = $net.MediaType;',
    '  } } else { $null };',
    '  hasBattery = $battery.Count -gt 0;',
    '  storageMedia = $storage;',
    '  refreshRates = $refresh;',
    '  startupApps = $startup;',
    '  runningProcesses = $processes;',
    '};',
    '$payload | ConvertTo-Json -Depth 4 -Compress',
  ])

  return {
    gpuNames: Array.isArray(profile?.gpuNames)
      ? profile.gpuNames.filter(Boolean)
      : profile?.gpuNames
        ? [profile.gpuNames]
        : [],
    activeNetwork: profile?.activeNetwork ?? null,
    hasBattery: Boolean(profile?.hasBattery),
    storageMedia: Array.isArray(profile?.storageMedia)
      ? profile.storageMedia
      : profile?.storageMedia
        ? [profile.storageMedia]
        : [],
    refreshRates: Array.isArray(profile?.refreshRates)
      ? profile.refreshRates.map((value) => Number(value)).filter(Number.isFinite)
      : Number.isFinite(Number(profile?.refreshRates))
        ? [Number(profile.refreshRates)]
        : [],
    startupApps: Array.isArray(profile?.startupApps)
      ? profile.startupApps.filter(Boolean)
      : profile?.startupApps
        ? [profile.startupApps]
        : [],
    runningProcesses: Array.isArray(profile?.runningProcesses)
      ? profile.runningProcesses.filter(Boolean)
      : profile?.runningProcesses
        ? [profile.runningProcesses]
        : [],
  }
}

async function getDeviceProfile() {
  const totalMemoryGb = Math.round(os.totalmem() / 1024 / 1024 / 1024)
  const threadCount = os.cpus().length
  const release = os.release()
  const arch = os.arch()
  const hostname = os.hostname()
  const cpuModel = os.cpus()[0]?.model ?? 'Unknown CPU'
  const isWindows = process.platform === 'win32'
  const windowsProfile = isWindows
    ? await getWindowsHardwareProfile()
    : {
        gpuNames: [],
        activeNetwork: null,
        hasBattery: false,
        storageMedia: [],
        refreshRates: [],
        startupApps: [],
        runningProcesses: [],
      }
  const gpuLabel = windowsProfile.gpuNames.length
    ? windowsProfile.gpuNames.join(' + ')
    : isWindows
      ? 'Unavailable'
      : 'Non-Windows host'
  const networkLabel = windowsProfile.activeNetwork
    ? `${windowsProfile.activeNetwork.name} (${windowsProfile.activeNetwork.mediaType || windowsProfile.activeNetwork.linkSpeed || 'connected'})`
    : isWindows
      ? 'Unavailable'
      : 'Non-Windows host'
  const storageProfile = mapStorageProfile(windowsProfile.storageMedia)
  const refreshRateProfile = mapRefreshRateProfile(windowsProfile.refreshRates)
  const startupApps = windowsProfile.startupApps.slice(0, 20)
  const runningProcessCount = Array.isArray(windowsProfile.runningProcesses)
    ? windowsProfile.runningProcesses.length
    : 0
  const overlayProcesses = windowsProfile.runningProcesses.filter((name) =>
    OVERLAY_PROCESS_NAMES.some((candidate) => String(name).toLowerCase() === candidate.toLowerCase()),
  )
  const cloudSyncProcesses = windowsProfile.runningProcesses.filter((name) =>
    CLOUD_SYNC_PROCESS_NAMES.some((candidate) => String(name).toLowerCase() === candidate.toLowerCase()),
  )
  const deviceTypeGuess = summarizeDeviceType({
    hasBattery: windowsProfile.hasBattery,
    totalMemoryGb,
    threadCount,
  })
  const profileBase = {
    platform: process.platform,
    isWindows,
    windowsRelease: release,
    architecture: arch,
    hostname,
    cpuModel,
    cpuThreads: threadCount,
    cpuClass: classifyCpuThreads(threadCount),
    totalMemoryGb,
    memoryClass: classifyRam(totalMemoryGb),
    deviceTypeGuess,
    batteryAwareProfile: windowsProfile.hasBattery ? 'battery-present' : 'no-battery-detected',
    gpuDetection: gpuLabel,
    activeNetworkAdapter: networkLabel,
    storageProfile,
    refreshRateProfile,
    startupApps,
    startupCount: startupApps.length,
    runningProcessCount,
    overlayProcesses,
    cloudSyncProcesses,
  }
  const guidance = getProfileGuidance(profileBase)

  return {
    ...profileBase,
    recommendations: guidance.recommendations,
    warnings: guidance.warnings,
    preferredPlan: guidance.preferredPlan,
    guidanceSummary: guidance.summary,
    summary: `${cpuModel} | ${threadCount} threads | ${totalMemoryGb} GB RAM | ${gpuLabel} | ${networkLabel}`,
  }
}

async function getLightweightMeasurements() {
  const totalMemoryGb = Math.round(os.totalmem() / 1024 / 1024 / 1024)
  const freeMemoryGb = Math.max(0, Math.round((os.freemem() / 1024 / 1024 / 1024) * 10) / 10)
  const usedMemoryGb = Math.max(0, Math.round((totalMemoryGb - freeMemoryGb) * 10) / 10)
  const uptimeHours = Math.max(0, Math.round((os.uptime() / 3600) * 10) / 10)
  const profile = await getDeviceProfile()

  return {
    capturedAt: new Date().toISOString(),
    memoryUsedGb: usedMemoryGb,
    memoryFreeGb: freeMemoryGb,
    processCount: Number(profile?.runningProcessCount || 0),
    overlayCount: Array.isArray(profile?.overlayProcesses) ? profile.overlayProcesses.length : 0,
    syncCount: Array.isArray(profile?.cloudSyncProcesses) ? profile.cloudSyncProcesses.length : 0,
    startupCount: Number(profile?.startupCount || 0),
    uptimeHours,
    deviceType: profile?.deviceTypeGuess || '-',
    networkAdapter: profile?.activeNetworkAdapter || '-',
  }
}

function runPowershell(commands) {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') {
      resolve({
        ok: false,
        status: 'blocked',
        summary: 'Windows actions are only available on Windows.',
        changed: 0,
        alreadyCorrect: 0,
        skipped: 0,
        blocked: 1,
        groups: [],
        output: 'Windows optimizations are only available on Windows.',
        issues: [],
      })
      return
    }

    const escapedCommands = commands
      .filter(Boolean)
      .map((command) => `'${String(command).replaceAll("'", "''")}'`)
      .join(', ')

    const script = [
      "$ErrorActionPreference = 'Continue'",
      `$commands = @(${escapedCommands})`,
      '$results = New-Object System.Collections.ArrayList',
      'foreach ($entry in $commands) {',
      '  $LASTEXITCODE = 0',
      '  try {',
      '    $output = (Invoke-Expression $entry 2>&1 | Out-String).Trim()',
      '    $nativeExit = $LASTEXITCODE',
      '    $ok = $nativeExit -eq 0',
      '    [void]$results.Add([pscustomobject]@{ command = $entry; ok = $ok; output = $output; exitCode = $nativeExit })',
      '  } catch {',
      '    [void]$results.Add([pscustomobject]@{ command = $entry; ok = $false; output = $_.Exception.Message; exitCode = -1 })',
      '  }',
      '}',
      '$failed = @($results | Where-Object { -not $_.ok })',
      '$payload = [pscustomobject]@{',
      '  ok = $true;',
      '  total = $results.Count;',
      '  failed = $failed.Count;',
      '  issues = @($failed | ForEach-Object { [pscustomobject]@{ command = $_.command; output = $_.output; exitCode = $_.exitCode } });',
      '};',
      '$payload | ConvertTo-Json -Depth 5 -Compress',
    ].join('; ')
    execFile(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', script],
      { windowsHide: true },
      (error, stdout, stderr) => {
        const rawOutput = (stdout || stderr || error?.message || '').trim()

        if (error && !stdout?.trim()) {
          resolve({
            ok: false,
            status: 'failed',
            summary: 'The action could not be completed.',
            changed: 0,
            alreadyCorrect: 0,
            skipped: 0,
            blocked: 0,
            groups: [],
            output: rawOutput || 'The action could not be completed.',
            issues: [],
          })
          return
        }

        try {
          const parsed = JSON.parse(rawOutput)
          const issueCount = Number(parsed?.failed || 0)
          const issues = Array.isArray(parsed?.issues)
            ? parsed.issues.map((issue) => ({
                ...issue,
                output: formatSkippedIssue(issue),
              }))
            : []
          const output =
            issueCount > 0
              ? `Done with ${issueCount} skipped item${issueCount === 1 ? '' : 's'}.`
              : 'Done.'

          resolve({
            ok: true,
            status: issueCount > 0 ? 'partial' : 'success',
            summary: issueCount > 0 ? 'Finished with skipped items.' : 'Finished successfully.',
            changed: Math.max(0, Number(parsed?.total || 0) - issueCount),
            alreadyCorrect: 0,
            skipped: issueCount,
            blocked: 0,
            groups: [],
            output,
            issues,
          })
          return
        } catch {
          // Fall back to plain-text handling below.
        }

        resolve({
          ok: true,
          status: 'success',
          summary: 'Finished successfully.',
          changed: 0,
          alreadyCorrect: 0,
          skipped: 0,
          blocked: 0,
          groups: [],
          output: rawOutput || 'Done.',
          issues: [],
        })
      },
    )
  })
}

function createResultGroups(entries = []) {
  return entries.filter((entry) => entry.count > 0)
}

function withStructuredResult(result, options = {}) {
  const nextResult = result && typeof result === 'object' ? { ...result } : {}
  const issues = Array.isArray(nextResult.issues) ? nextResult.issues : []
  const adjustments = Array.isArray(nextResult.adjustments) ? nextResult.adjustments : []
  const blocked = nextResult.ok === false ? 1 : 0
  const skipped = Number(nextResult.skipped ?? issues.length ?? 0)
  const changed = Number(
    nextResult.changed ??
      (nextResult.ok === true ? Math.max(adjustments.length, 0) : 0),
  )
  const status =
    nextResult.status ??
    (nextResult.ok === false
      ? options.failureStatus || 'blocked'
      : skipped > 0
        ? 'partial'
        : 'success')
  const summary =
    nextResult.summary ??
    (nextResult.ok === false
      ? options.failureSummary || String(nextResult.output || 'Action unavailable.')
      : skipped > 0
        ? options.partialSummary || 'Finished with skipped items.'
        : options.successSummary || String(nextResult.output || 'Done.'))

  return {
    ok: Boolean(nextResult.ok),
    status,
    summary,
    changed,
    alreadyCorrect: Number(nextResult.alreadyCorrect ?? 0),
    skipped,
    blocked: Number(nextResult.blocked ?? blocked),
    groups:
      Array.isArray(nextResult.groups) && nextResult.groups.length
        ? nextResult.groups
        : createResultGroups([
            { name: options.groupName || 'Action', count: changed, kind: 'changed' },
            { name: 'Skipped', count: skipped, kind: 'skipped' },
            { name: 'Blocked', count: Number(nextResult.blocked ?? blocked), kind: 'blocked' },
          ]),
    ...nextResult,
  }
}

function createHistoryEntry(action, result, extra = {}) {
  return {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    action,
    summary: String(result?.summary || result?.output || 'Action finished.'),
    status: result?.status || (result?.ok === false ? 'blocked' : 'success'),
    changed: Number(result?.changed ?? 0),
    skipped: Number(result?.skipped ?? 0),
    blocked: Number(result?.blocked ?? 0),
    restoreSnapshotAvailable: Boolean(readRestoreState() && isValidRestoreState(readRestoreState())),
    ...extra,
  }
}

function formatSkippedIssue(issue) {
  const command = String(issue?.command || '').toLowerCase()
  const raw = String(issue?.output || '').trim()
  const text = raw.toLowerCase()

  if (
    text.includes('cannot find path') ||
    text.includes('cannot find the file') ||
    text.includes('unable to find') ||
    text.includes('was not found')
  ) {
    return 'A setting was not found and was skipped.'
  }

  if (
    text.includes('access is denied') ||
    text.includes('requested registry access is not allowed') ||
    text.includes('requires elevation')
  ) {
    return 'A protected setting was skipped.'
  }

  if (
    text.includes('already exists') ||
    text.includes('cannot create a file when that file already exists')
  ) {
    return 'A setting was already in place.'
  }

  if (
    text.includes('cannot remove') ||
    text.includes('property') && text.includes('does not exist')
  ) {
    return 'A missing setting was skipped.'
  }

  if (command.includes('powercfg')) {
    return 'A power setting was skipped.'
  }

  if (command.includes('netsh')) {
    return 'A network setting was skipped.'
  }

  if (command.includes('reg add') || command.includes('reg delete') || command.includes('set-itemproperty')) {
    return 'A system setting was skipped.'
  }

  if (!raw) {
    return 'One step was skipped.'
  }

  return 'One step was skipped.'
}

function cleanupCommands(mode) {
  const launcherProtectionRules = {
    Steam: ['GameOverlayUI', 'cs2', 'dota2', 'hl2', 'steamservice'],
    EpicGamesLauncher: ['FortniteClient-Win64-Shipping', 'EpicGamesLauncherHelper', 'EasyAntiCheat_EOS'],
    'RiotClientServices': ['VALORANT-Win64-Shipping', 'LeagueClient', 'League of Legends', 'vgc', 'vgtray'],
    'RiotClientUx': ['VALORANT-Win64-Shipping', 'LeagueClient', 'League of Legends', 'vgc', 'vgtray'],
    'RiotClientUxRender': ['VALORANT-Win64-Shipping', 'LeagueClient', 'League of Legends', 'vgc', 'vgtray'],
    'Battle.net': ['Agent', 'Battle.net Helper', 'cod', 'Wow', 'SC2', 'Diablo IV', 'DiabloImmortal'],
    'Battle.net Helper': ['Agent', 'Battle.net', 'cod', 'Wow', 'SC2', 'Diablo IV', 'DiabloImmortal'],
  }

  const communicationApps = [
    'Discord',
    'DiscordCanary',
    'DiscordPTB',
    'Microsoft.Teams',
    'AdobeIPCBroker',
    'Telegram',
    'Spotify',
  ]

  const syncAndHelperApps = [
    'OneDrive',
    'GoogleDriveFS',
    'Dropbox',
    'CCXProcess',
    'Creative Cloud',
    'Creative Cloud Helper',
    'EpicWebHelper',
    'SteamWebHelper',
  ]

  const overlayAndWidgetApps = [
    'GameBar',
    'GameBarFTServer',
    'XboxAppServices',
    'XboxPcApp',
    'Overwolf',
    'RTSS',
    'Medal',
    'MedalEncoder',
    'NVIDIA Share',
    'NVIDIA Web Helper',
    'NVIDIA App',
    'RadeonSoftware',
    'AMDSoftware',
    'Widgets',
    'WidgetService',
    'PhoneExperienceHost',
  ]

  const launcherApps = [
    'Steam',
    'EpicGamesLauncher',
    'RiotClientServices',
    'RiotClientUx',
    'RiotClientUxRender',
    'Battle.net',
    'Battle.net Helper',
  ]

  const browserApps = [
    'Chrome',
    'msedge',
    'opera',
    'firefox',
  ]

  const selected = {
    gentle: [...communicationApps, ...syncAndHelperApps],
    normal: [...communicationApps, ...syncAndHelperApps, ...overlayAndWidgetApps],
    aggressive: [
      ...communicationApps,
      ...syncAndHelperApps,
      ...overlayAndWidgetApps,
      ...launcherApps,
      ...browserApps,
    ],
  }[mode] ?? [...communicationApps, ...syncAndHelperApps]

  const processStops = selected.map(
    (name) => {
      const protectedProcesses = launcherProtectionRules[name]

      if (!protectedProcesses) {
        return `Get-Process -Name "${name}" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue`
      }

      const protectionChecks = protectedProcesses
        .map(
          (protectedName) =>
            `(Get-Process -Name "${protectedName}" -ErrorAction SilentlyContinue | Measure-Object).Count -gt 0`,
        )
        .join(' -or ')

      return [
        `if (-not (${protectionChecks})) {`,
        `  Get-Process -Name "${name}" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue`,
        '}',
      ].join(' ')
    },
  )

  const categorySummary = {
    gentle: 'chat, sync and helper apps',
    normal: 'chat, sync, overlays, widgets and helper apps',
    aggressive: 'chat, sync, overlays, launchers, browsers and helper apps',
  }[mode] ?? 'background apps'

  return [
    '$ErrorActionPreference = "SilentlyContinue"',
    ...processStops,
    `Write-Output "Cleanup profile ${mode} completed. Target groups: ${categorySummary}. Targets processed: ${selected.length}"`,
  ]
}

function presetCommands(preset) {
  if (preset === 'competitive') {
    return [
      '$ErrorActionPreference = "SilentlyContinue"',
      'powercfg /setactive SCHEME_MIN',
      'Set-ItemProperty -Path "HKCU:\\Control Panel\\Mouse" -Name MouseSpeed -Value 0',
      'Set-ItemProperty -Path "HKCU:\\Control Panel\\Mouse" -Name MouseThreshold1 -Value 0',
      'Set-ItemProperty -Path "HKCU:\\Control Panel\\Mouse" -Name MouseThreshold2 -Value 0',
      'Write-Output "Competitive preset applied: High Performance + mouse acceleration off."',
    ]
  }

  return [
    '$ErrorActionPreference = "SilentlyContinue"',
    'powercfg /setactive SCHEME_BALANCED',
    'Write-Output "Balanced preset applied."',
  ]
}

function normalizePlan(plan) {
  const source = plan && typeof plan === 'object' ? structuredClone(plan) : {}

  const normalized = {
    fps: {
      powerPlan:
        source?.fps?.powerPlan === 'balanced' || source?.fps?.powerPlan === 'high'
          ? source.fps.powerPlan
          : 'high',
      ultimatePowerPlan: Boolean(source?.fps?.ultimatePowerPlan),
      gameMode: Boolean(source?.fps?.gameMode),
      reduceTransparency: Boolean(source?.fps?.reduceTransparency),
      disableXboxDvr: Boolean(source?.fps?.disableXboxDvr),
      foregroundPriorityBoost: Boolean(source?.fps?.foregroundPriorityBoost),
      hags: Boolean(source?.fps?.hags),
      mmcssGameProfile: Boolean(source?.fps?.mmcssGameProfile),
      cleanerMode: ['gentle', 'normal', 'aggressive'].includes(source?.fps?.cleanerMode)
        ? source.fps.cleanerMode
        : '',
    },
    input: {
      disableMouseAcceleration: Boolean(source?.input?.disableMouseAcceleration),
      disableAccessibilityLagFeatures: Boolean(source?.input?.disableAccessibilityLagFeatures),
      disableExtraMouseLatencyFeatures: Boolean(source?.input?.disableExtraMouseLatencyFeatures),
      disableExtraInputWindowsFeatures: Boolean(source?.input?.disableExtraInputWindowsFeatures),
      keyboardDelay:
        source?.input?.keyboardDelay === 'fast' || source?.input?.keyboardDelay === 'default'
          ? source.input.keyboardDelay
          : 'default',
    },
    network: {
      dnsFlush: Boolean(source?.network?.dnsFlush),
      gamingNic: Boolean(source?.network?.gamingNic),
      backgroundThrottleOff: Boolean(source?.network?.backgroundThrottleOff),
      deliveryOptimizationOff: Boolean(source?.network?.deliveryOptimizationOff),
      disableTcpHeuristics: Boolean(source?.network?.disableTcpHeuristics),
      disableEcn: Boolean(source?.network?.disableEcn),
      disableTcpTimestamps: Boolean(source?.network?.disableTcpTimestamps),
      enableRss: Boolean(source?.network?.enableRss),
      normalAutotuning: Boolean(source?.network?.normalAutotuning),
    },
    stability: {
      createRestorePoint: Boolean(source?.stability?.createRestorePoint),
      disableStartupHints: Boolean(source?.stability?.disableStartupHints),
      disableAnimations: Boolean(source?.stability?.disableAnimations),
      disablePowerThrottling: Boolean(source?.stability?.disablePowerThrottling),
      backgroundAppsOff: Boolean(source?.stability?.backgroundAppsOff),
      lowMenuDelay: Boolean(source?.stability?.lowMenuDelay),
      activityFeedOff: Boolean(source?.stability?.activityFeedOff),
    },
  }

  if (normalized.fps.ultimatePowerPlan) {
    normalized.fps.powerPlan = 'high'
  }

  return normalized
}

function uniqueCommands(commands) {
  return [...new Set(commands.filter(Boolean))]
}

async function captureRestoreSnapshot() {
  if (process.platform !== 'win32') {
    return {
      capturedAt: new Date().toISOString(),
      platform: process.platform,
      restore: null,
    }
  }

  const snapshot = await runPowershellJson([
    '$ErrorActionPreference = "SilentlyContinue"',
    'function Get-RegValue($Path, $Name) { try { (Get-ItemProperty -Path $Path -Name $Name -ErrorAction Stop).$Name } catch { $null } }',
    'function Get-RegString($Path, $Name) { $value = Get-RegValue $Path $Name; if ($null -eq $value) { $null } else { [string]$value } }',
    'function Get-ByteArrayString($Path, $Name) { $value = Get-RegValue $Path $Name; if ($value -is [byte[]]) { ($value | ForEach-Object { [int]$_ }) -join "," } elseif ($null -eq $value) { $null } else { [string]$value } }',
    'function Get-PowerIndex($Subgroup, $Setting, $Kind) { $raw = powercfg /query SCHEME_CURRENT $Subgroup $Setting | Out-String; if (-not $raw) { return $null }; $pattern = if ($Kind -eq "AC") { "Current AC Power Setting Index:\\s+0x([0-9a-fA-F]+)" } else { "Current DC Power Setting Index:\\s+0x([0-9a-fA-F]+)" }; $match = [regex]::Match($raw, $pattern); if ($match.Success) { [convert]::ToInt32($match.Groups[1].Value, 16) } else { $null } }',
    'function Get-NetshValue($Pattern) { $raw = netsh interface tcp show global | Out-String; $match = [regex]::Match($raw, $Pattern); if ($match.Success) { $match.Groups[1].Value.Trim() } else { $null } }',
    '$schemeRaw = powercfg /getactivescheme | Out-String',
    '$schemeMatch = [regex]::Match($schemeRaw, "([A-Fa-f0-9-]{36})")',
    '$payload = @{',
    '  power = @{ activeSchemeGuid = if ($schemeMatch.Success) { $schemeMatch.Groups[1].Value } else { $null }; hibernateEnabled = Get-RegValue "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Power" "HibernateEnabled"; procThrottleMinAc = Get-PowerIndex "SUB_PROCESSOR" "PROCTHROTTLEMIN" "AC"; procThrottleMinDc = Get-PowerIndex "SUB_PROCESSOR" "PROCTHROTTLEMIN" "DC"; procThrottleMaxAc = Get-PowerIndex "SUB_PROCESSOR" "PROCTHROTTLEMAX" "AC"; procThrottleMaxDc = Get-PowerIndex "SUB_PROCESSOR" "PROCTHROTTLEMAX" "DC"; usbSelectiveAc = Get-PowerIndex "SUB_USB" "USBSELECTIVE" "AC"; usbSelectiveDc = Get-PowerIndex "SUB_USB" "USBSELECTIVE" "DC"; aspmAc = Get-PowerIndex "SUB_PCIEXPRESS" "ASPM" "AC"; aspmDc = Get-PowerIndex "SUB_PCIEXPRESS" "ASPM" "DC" };',
    '  registry = @{ autoGameModeEnabled = Get-RegValue "HKCU:\\Software\\Microsoft\\GameBar" "AutoGameModeEnabled"; showStartupPanel = Get-RegValue "HKCU:\\Software\\Microsoft\\GameBar" "ShowStartupPanel"; useNexusForGameBarEnabled = Get-RegValue "HKCU:\\Software\\Microsoft\\GameBar" "UseNexusForGameBarEnabled"; gameBarAppCaptureEnabled = Get-RegValue "HKCU:\\Software\\Microsoft\\GameBar" "AppCaptureEnabled"; showGameModeNotifications = Get-RegValue "HKCU:\\Software\\Microsoft\\GameBar" "ShowGameModeNotifications"; gameDvrEnabled = Get-RegValue "HKCU:\\System\\GameConfigStore" "GameDVR_Enabled"; historicalCaptureEnabled = Get-RegValue "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR" "HistoricalCaptureEnabled"; audioCaptureEnabled = Get-RegValue "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR" "AudioCaptureEnabled"; gameDvrAppCaptureEnabled = Get-RegValue "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR" "AppCaptureEnabled"; allowGameDvr = Get-RegValue "HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\GameDVR" "AllowGameDVR"; enableTransparency = Get-RegValue "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize" "EnableTransparency"; userPreferencesMask = Get-ByteArrayString "HKCU:\\Control Panel\\Desktop" "UserPreferencesMask"; minAnimate = Get-RegString "HKCU:\\Control Panel\\Desktop\\WindowMetrics" "MinAnimate"; win32PrioritySeparation = Get-RegValue "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\PriorityControl" "Win32PrioritySeparation"; hwSchMode = Get-RegValue "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers" "HwSchMode"; systemResponsiveness = Get-RegValue "HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile" "SystemResponsiveness"; gameGpuPriority = Get-RegValue "HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games" "GPU Priority"; gamePriority = Get-RegValue "HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games" "Priority"; gameSchedulingCategory = Get-RegString "HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games" "Scheduling Category"; gameSfioPriority = Get-RegString "HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games" "SFIO Priority"; powerThrottlingOff = Get-RegValue "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Power\\PowerThrottling" "PowerThrottlingOff"; backgroundAppsDisabled = Get-RegValue "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\BackgroundAccessApplications" "GlobalUserDisabled"; mouseSpeed = Get-RegValue "HKCU:\\Control Panel\\Mouse" "MouseSpeed"; mouseThreshold1 = Get-RegValue "HKCU:\\Control Panel\\Mouse" "MouseThreshold1"; mouseThreshold2 = Get-RegValue "HKCU:\\Control Panel\\Mouse" "MouseThreshold2"; mouseTrails = Get-RegValue "HKCU:\\Control Panel\\Mouse" "MouseTrails"; snapToDefaultButton = Get-RegValue "HKCU:\\Control Panel\\Mouse" "SnapToDefaultButton"; activeWindowTracking = Get-RegValue "HKCU:\\Control Panel\\Mouse" "ActiveWindowTracking"; activeWndTrkTimeout = Get-RegValue "HKCU:\\Control Panel\\Desktop" "ActiveWndTrkTimeout"; stickyKeysFlags = Get-RegValue "HKCU:\\Control Panel\\Accessibility\\StickyKeys" "Flags"; keyboardResponseFlags = Get-RegValue "HKCU:\\Control Panel\\Accessibility\\Keyboard Response" "Flags"; autoRepeatDelay = Get-RegValue "HKCU:\\Control Panel\\Accessibility\\Keyboard Response" "AutoRepeatDelay"; autoRepeatRate = Get-RegValue "HKCU:\\Control Panel\\Accessibility\\Keyboard Response" "AutoRepeatRate"; toggleKeysFlags = Get-RegValue "HKCU:\\Control Panel\\Accessibility\\ToggleKeys" "Flags"; mouseKeysFlags = Get-RegValue "HKCU:\\Control Panel\\Accessibility\\MouseKeys" "Flags"; keyboardDelay = Get-RegValue "HKCU:\\Control Panel\\Keyboard" "KeyboardDelay"; keyboardSpeed = Get-RegValue "HKCU:\\Control Panel\\Keyboard" "KeyboardSpeed"; foregroundLockTimeout = Get-RegValue "HKCU:\\Control Panel\\Desktop" "ForegroundLockTimeout"; menuShowDelay = Get-RegValue "HKCU:\\Control Panel\\Desktop" "MenuShowDelay"; mouseHoverTime = Get-RegValue "HKCU:\\Control Panel\\Mouse" "MouseHoverTime"; networkThrottlingIndex = Get-RegValue "HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile" "NetworkThrottlingIndex"; doDownloadMode = Get-RegValue "HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\DeliveryOptimization\\Config" "DODownloadMode"; startupHintsEnabled = Get-RegValue "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager" "SubscribedContent-338388Enabled"; enableActivityFeed = Get-RegValue "HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\System" "EnableActivityFeed" };',
    '  netsh = @{ heuristics = Get-NetshValue "Scaling Heuristics\\s*:\\s*([^\\r\\n]+)"; ecn = Get-NetshValue "ECN Capability\\s*:\\s*([^\\r\\n]+)"; timestamps = Get-NetshValue "RFC 1323 Timestamps\\s*:\\s*([^\\r\\n]+)"; rss = Get-NetshValue "Receive-Side Scaling State\\s*:\\s*([^\\r\\n]+)"; autotuning = Get-NetshValue "Receive Window Auto-Tuning Level\\s*:\\s*([^\\r\\n]+)" };',
    '};',
    '$payload | ConvertTo-Json -Depth 6 -Compress',
  ])

  return {
    capturedAt: new Date().toISOString(),
    platform: process.platform,
    restore: snapshot,
  }
}

function buildRestoreState(plan, snapshot) {
  const source = inferPlanSource(plan)

  return {
    createdAt: new Date().toISOString(),
    valid: isValidRestoreState(snapshot),
    source,
    coverage: buildRestoreCoverage(snapshot),
    preview: buildRestorePreview(snapshot),
    sourcePlan: plan,
    ...snapshot,
  }
}

function setItemPropertyCommand(pathName, name, value, type = null) {
  if (value === null || value === undefined) {
    return `Remove-ItemProperty -Path "${pathName}" -Name ${name} -ErrorAction SilentlyContinue`
  }

  const typeChunk = type ? ` -Type ${type}` : ''
  return `Set-ItemProperty -Path "${pathName}" -Name ${name}${typeChunk} -Value ${value}`
}

function regAddCommand(pathName, name, type, value) {
  if (value === null || value === undefined) {
    return `reg delete "${pathName}" /v ${name} /f`
  }

  return `reg add "${pathName}" /v ${name} /t ${type} /d ${value} /f`
}

function restoreCommands(restoreState) {
  const restore = restoreState?.restore
  const power = restore?.power
  const registry = restore?.registry
  const netsh = restore?.netsh

  if (!restore || !power || !registry || !netsh) {
    return [
      '$ErrorActionPreference = "SilentlyContinue"',
      'Write-Output "No restore snapshot found."',
    ]
  }

  const commands = ['$ErrorActionPreference = "SilentlyContinue"']
  const activeScheme = power.activeSchemeGuid || 'SCHEME_BALANCED'
  const byteArray = registry.userPreferencesMask
    ? `([byte[]](${String(registry.userPreferencesMask)
        .split(',')
        .map((part) => `0x${Number(part).toString(16)}`)
        .join(',')}))`
    : null

  commands.push(`powercfg /setactive ${activeScheme}`)

  if (power.hibernateEnabled !== null && power.hibernateEnabled !== undefined) {
    commands.push(Number(power.hibernateEnabled) > 0 ? 'powercfg -hibernate on' : 'powercfg -hibernate off')
  }

  commands.push(
    power.procThrottleMinAc !== null && power.procThrottleMinAc !== undefined ? `powercfg /setacvalueindex ${activeScheme} SUB_PROCESSOR PROCTHROTTLEMIN ${power.procThrottleMinAc}` : null,
    power.procThrottleMinDc !== null && power.procThrottleMinDc !== undefined ? `powercfg /setdcvalueindex ${activeScheme} SUB_PROCESSOR PROCTHROTTLEMIN ${power.procThrottleMinDc}` : null,
    power.procThrottleMaxAc !== null && power.procThrottleMaxAc !== undefined ? `powercfg /setacvalueindex ${activeScheme} SUB_PROCESSOR PROCTHROTTLEMAX ${power.procThrottleMaxAc}` : null,
    power.procThrottleMaxDc !== null && power.procThrottleMaxDc !== undefined ? `powercfg /setdcvalueindex ${activeScheme} SUB_PROCESSOR PROCTHROTTLEMAX ${power.procThrottleMaxDc}` : null,
    power.usbSelectiveAc !== null && power.usbSelectiveAc !== undefined ? `powercfg /setacvalueindex ${activeScheme} SUB_USB USBSELECTIVE ${power.usbSelectiveAc}` : null,
    power.usbSelectiveDc !== null && power.usbSelectiveDc !== undefined ? `powercfg /setdcvalueindex ${activeScheme} SUB_USB USBSELECTIVE ${power.usbSelectiveDc}` : null,
    power.aspmAc !== null && power.aspmAc !== undefined ? `powercfg /setacvalueindex ${activeScheme} SUB_PCIEXPRESS ASPM ${power.aspmAc}` : null,
    power.aspmDc !== null && power.aspmDc !== undefined ? `powercfg /setdcvalueindex ${activeScheme} SUB_PCIEXPRESS ASPM ${power.aspmDc}` : null,
    setItemPropertyCommand('HKCU:\\Software\\Microsoft\\GameBar', 'AutoGameModeEnabled', registry.autoGameModeEnabled, 'DWord'),
    setItemPropertyCommand('HKCU:\\Software\\Microsoft\\GameBar', 'ShowStartupPanel', registry.showStartupPanel, 'DWord'),
    setItemPropertyCommand('HKCU:\\Software\\Microsoft\\GameBar', 'UseNexusForGameBarEnabled', registry.useNexusForGameBarEnabled, 'DWord'),
    setItemPropertyCommand('HKCU:\\Software\\Microsoft\\GameBar', 'AppCaptureEnabled', registry.gameBarAppCaptureEnabled, 'DWord'),
    setItemPropertyCommand('HKCU:\\Software\\Microsoft\\GameBar', 'ShowGameModeNotifications', registry.showGameModeNotifications, 'DWord'),
    setItemPropertyCommand('HKCU:\\System\\GameConfigStore', 'GameDVR_Enabled', registry.gameDvrEnabled, 'DWord'),
    setItemPropertyCommand('HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR', 'HistoricalCaptureEnabled', registry.historicalCaptureEnabled, 'DWord'),
    setItemPropertyCommand('HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR', 'AudioCaptureEnabled', registry.audioCaptureEnabled, 'DWord'),
    setItemPropertyCommand('HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR', 'AppCaptureEnabled', registry.gameDvrAppCaptureEnabled, 'DWord'),
    regAddCommand('HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\GameDVR', 'AllowGameDVR', 'REG_DWORD', registry.allowGameDvr),
    setItemPropertyCommand('HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize', 'EnableTransparency', registry.enableTransparency, 'DWord'),
    byteArray ? `Set-ItemProperty -Path "HKCU:\\Control Panel\\Desktop" -Name UserPreferencesMask -Value ${byteArray}` : null,
    regAddCommand('HKCU\\Control Panel\\Desktop\\WindowMetrics', 'MinAnimate', 'REG_SZ', registry.minAnimate),
    regAddCommand('HKLM\\SYSTEM\\CurrentControlSet\\Control\\PriorityControl', 'Win32PrioritySeparation', 'REG_DWORD', registry.win32PrioritySeparation),
    regAddCommand('HKLM\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers', 'HwSchMode', 'REG_DWORD', registry.hwSchMode),
    regAddCommand('HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile', 'SystemResponsiveness', 'REG_DWORD', registry.systemResponsiveness),
    regAddCommand('HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games', '"GPU Priority"', 'REG_DWORD', registry.gameGpuPriority),
    regAddCommand('HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games', 'Priority', 'REG_DWORD', registry.gamePriority),
    regAddCommand('HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games', '"Scheduling Category"', 'REG_SZ', registry.gameSchedulingCategory),
    regAddCommand('HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games', '"SFIO Priority"', 'REG_SZ', registry.gameSfioPriority),
    regAddCommand('HKLM\\SYSTEM\\CurrentControlSet\\Control\\Power\\PowerThrottling', 'PowerThrottlingOff', 'REG_DWORD', registry.powerThrottlingOff),
    regAddCommand('HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\BackgroundAccessApplications', 'GlobalUserDisabled', 'REG_DWORD', registry.backgroundAppsDisabled),
    setItemPropertyCommand('HKCU:\\Control Panel\\Mouse', 'MouseSpeed', registry.mouseSpeed),
    setItemPropertyCommand('HKCU:\\Control Panel\\Mouse', 'MouseThreshold1', registry.mouseThreshold1),
    setItemPropertyCommand('HKCU:\\Control Panel\\Mouse', 'MouseThreshold2', registry.mouseThreshold2),
    setItemPropertyCommand('HKCU:\\Control Panel\\Mouse', 'MouseTrails', registry.mouseTrails),
    setItemPropertyCommand('HKCU:\\Control Panel\\Mouse', 'SnapToDefaultButton', registry.snapToDefaultButton),
    setItemPropertyCommand('HKCU:\\Control Panel\\Mouse', 'ActiveWindowTracking', registry.activeWindowTracking),
    regAddCommand('HKCU\\Control Panel\\Desktop', 'ActiveWndTrkTimeout', 'REG_DWORD', registry.activeWndTrkTimeout),
    setItemPropertyCommand('HKCU:\\Control Panel\\Accessibility\\StickyKeys', 'Flags', registry.stickyKeysFlags),
    setItemPropertyCommand('HKCU:\\Control Panel\\Accessibility\\Keyboard Response', 'Flags', registry.keyboardResponseFlags),
    setItemPropertyCommand('HKCU:\\Control Panel\\Accessibility\\Keyboard Response', 'AutoRepeatDelay', registry.autoRepeatDelay),
    setItemPropertyCommand('HKCU:\\Control Panel\\Accessibility\\Keyboard Response', 'AutoRepeatRate', registry.autoRepeatRate),
    setItemPropertyCommand('HKCU:\\Control Panel\\Accessibility\\ToggleKeys', 'Flags', registry.toggleKeysFlags),
    setItemPropertyCommand('HKCU:\\Control Panel\\Accessibility\\MouseKeys', 'Flags', registry.mouseKeysFlags),
    setItemPropertyCommand('HKCU:\\Control Panel\\Keyboard', 'KeyboardDelay', registry.keyboardDelay),
    setItemPropertyCommand('HKCU:\\Control Panel\\Keyboard', 'KeyboardSpeed', registry.keyboardSpeed),
    setItemPropertyCommand('HKCU:\\Control Panel\\Desktop', 'ForegroundLockTimeout', registry.foregroundLockTimeout),
    setItemPropertyCommand('HKCU:\\Control Panel\\Desktop', 'MenuShowDelay', registry.menuShowDelay),
    setItemPropertyCommand('HKCU:\\Control Panel\\Mouse', 'MouseHoverTime', registry.mouseHoverTime),
    regAddCommand('HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile', 'NetworkThrottlingIndex', 'REG_DWORD', registry.networkThrottlingIndex),
    regAddCommand('HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\DeliveryOptimization\\Config', 'DODownloadMode', 'REG_DWORD', registry.doDownloadMode),
    setItemPropertyCommand('HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager', 'SubscribedContent-338388Enabled', registry.startupHintsEnabled, 'DWord'),
    regAddCommand('HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\System', 'EnableActivityFeed', 'REG_DWORD', registry.enableActivityFeed),
    netsh.heuristics ? `netsh interface tcp set heuristics ${String(netsh.heuristics).toLowerCase()}` : null,
    netsh.ecn ? `netsh interface tcp set global ecncapability=${String(netsh.ecn).toLowerCase()}` : null,
    netsh.timestamps ? `netsh interface tcp set global timestamps=${String(netsh.timestamps).toLowerCase()}` : null,
    netsh.rss ? `netsh interface tcp set global rss=${String(netsh.rss).toLowerCase()}` : null,
    netsh.autotuning ? `netsh interface tcp set global autotuninglevel=${String(netsh.autotuning).toLowerCase()}` : null,
  )

  commands.push('Write-Output "Restore completed from saved snapshot."')
  return uniqueCommands(commands)
}

function isSuccessfulRestoreResult(result) {
  return Boolean(result?.ok && (!Array.isArray(result?.issues) || result.issues.length === 0))
}

function planToCommands(plan) {
  const normalizedPlan = normalizePlan(plan)
  const commands = ['$ErrorActionPreference = "SilentlyContinue"']
  const summary = []

  if (normalizedPlan.fps.powerPlan === 'high') {
    commands.push(
      'powercfg /setactive SCHEME_MIN',
      'powercfg /setacvalueindex SCHEME_CURRENT SUB_PROCESSOR PROCTHROTTLEMIN 100',
      'powercfg /setdcvalueindex SCHEME_CURRENT SUB_PROCESSOR PROCTHROTTLEMIN 100',
      'powercfg /setacvalueindex SCHEME_CURRENT SUB_PROCESSOR PROCTHROTTLEMAX 100',
      'powercfg /setdcvalueindex SCHEME_CURRENT SUB_PROCESSOR PROCTHROTTLEMAX 100',
      'powercfg /setacvalueindex SCHEME_CURRENT SUB_USB USBSELECTIVE 0',
      'powercfg /setdcvalueindex SCHEME_CURRENT SUB_USB USBSELECTIVE 0',
      'powercfg /setacvalueindex SCHEME_CURRENT SUB_PCIEXPRESS ASPM 0',
      'powercfg /setdcvalueindex SCHEME_CURRENT SUB_PCIEXPRESS ASPM 0',
    )
    summary.push('power plan: high performance')
  }

  if (normalizedPlan.fps.ultimatePowerPlan) {
    commands.push(
      'powercfg -duplicatescheme e9a42b02-d5df-448d-aa00-03f14749eb61',
      'powercfg /setactive e9a42b02-d5df-448d-aa00-03f14749eb61',
      'powercfg -hibernate off',
      'powercfg /setacvalueindex SCHEME_CURRENT SUB_PROCESSOR PROCTHROTTLEMIN 100',
      'powercfg /setdcvalueindex SCHEME_CURRENT SUB_PROCESSOR PROCTHROTTLEMIN 100',
      'powercfg /setacvalueindex SCHEME_CURRENT SUB_PROCESSOR PROCTHROTTLEMAX 100',
      'powercfg /setdcvalueindex SCHEME_CURRENT SUB_PROCESSOR PROCTHROTTLEMAX 100',
      'powercfg /setacvalueindex SCHEME_CURRENT SUB_USB USBSELECTIVE 0',
      'powercfg /setdcvalueindex SCHEME_CURRENT SUB_USB USBSELECTIVE 0',
      'powercfg /setacvalueindex SCHEME_CURRENT SUB_PCIEXPRESS ASPM 0',
      'powercfg /setdcvalueindex SCHEME_CURRENT SUB_PCIEXPRESS ASPM 0',
    )
    summary.push('ultimate performance')
  }

  if (normalizedPlan.fps.powerPlan === 'balanced' && !normalizedPlan.fps.ultimatePowerPlan) {
    commands.push('powercfg /setactive SCHEME_BALANCED')
    summary.push('power plan: balanced')
  }

  if (normalizedPlan.fps.gameMode) {
    commands.push(
      'Set-ItemProperty -Path "HKCU:\\Software\\Microsoft\\GameBar" -Name AutoGameModeEnabled -Type DWord -Value 1',
    )
    summary.push('game mode')
  }

  if (normalizedPlan.fps.reduceTransparency) {
    commands.push(
      'Set-ItemProperty -Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize" -Name EnableTransparency -Type DWord -Value 0',
    )
    summary.push('reduced transparency')
  }

  if (normalizedPlan.fps.disableXboxDvr) {
    commands.push(
      'Set-ItemProperty -Path "HKCU:\\Software\\Microsoft\\GameBar" -Name AppCaptureEnabled -Type DWord -Value 0',
      'Set-ItemProperty -Path "HKCU:\\Software\\Microsoft\\GameBar" -Name ShowGameModeNotifications -Type DWord -Value 0',
      'Set-ItemProperty -Path "HKCU:\\Software\\Microsoft\\GameBar" -Name ShowStartupPanel -Type DWord -Value 0',
      'Set-ItemProperty -Path "HKCU:\\Software\\Microsoft\\GameBar" -Name UseNexusForGameBarEnabled -Type DWord -Value 0',
      'Set-ItemProperty -Path "HKCU:\\System\\GameConfigStore" -Name GameDVR_Enabled -Type DWord -Value 0',
      'Set-ItemProperty -Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR" -Name HistoricalCaptureEnabled -Type DWord -Value 0',
      'Set-ItemProperty -Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR" -Name AudioCaptureEnabled -Type DWord -Value 0',
      'Set-ItemProperty -Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR" -Name AppCaptureEnabled -Type DWord -Value 0',
      'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\GameDVR" /v AllowGameDVR /t REG_DWORD /d 0 /f',
    )
    summary.push('xbox dvr off')
  }

  if (normalizedPlan.fps.foregroundPriorityBoost) {
    commands.push(
      'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\PriorityControl" /v Win32PrioritySeparation /t REG_DWORD /d 26 /f',
    )
    summary.push('foreground priority boost')
  }

  if (normalizedPlan.fps.mmcssGameProfile) {
    commands.push(
      'reg add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile" /v SystemResponsiveness /t REG_DWORD /d 0 /f',
      'reg add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games" /v "GPU Priority" /t REG_DWORD /d 8 /f',
      'reg add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games" /v Priority /t REG_DWORD /d 6 /f',
      'reg add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games" /v "Scheduling Category" /t REG_SZ /d High /f',
      'reg add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games" /v "SFIO Priority" /t REG_SZ /d High /f',
    )
    summary.push('mmcss game profile')
  }

  if (normalizedPlan.fps.hags) {
    commands.push(
      'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers" /v HwSchMode /t REG_DWORD /d 2 /f',
    )
    summary.push('hardware accelerated gpu scheduling')
  }

  if (normalizedPlan.fps.cleanerMode) {
    commands.push(...cleanupCommands(normalizedPlan.fps.cleanerMode).slice(1, -1))
    summary.push(`cleaner: ${normalizedPlan.fps.cleanerMode}`)
  }

  if (normalizedPlan.input.disableMouseAcceleration) {
    commands.push(
      'Set-ItemProperty -Path "HKCU:\\Control Panel\\Mouse" -Name MouseSpeed -Value 0',
      'Set-ItemProperty -Path "HKCU:\\Control Panel\\Mouse" -Name MouseThreshold1 -Value 0',
      'Set-ItemProperty -Path "HKCU:\\Control Panel\\Mouse" -Name MouseThreshold2 -Value 0',
    )
    summary.push('mouse acceleration off')
  }

  if (normalizedPlan.input.disableExtraMouseLatencyFeatures) {
    commands.push(
      'Set-ItemProperty -Path "HKCU:\\Control Panel\\Mouse" -Name MouseTrails -Value 0',
      'Set-ItemProperty -Path "HKCU:\\Control Panel\\Mouse" -Name SnapToDefaultButton -Value 0',
    )
    summary.push('extra mouse latency features off')
  }

  if (normalizedPlan.input.disableExtraInputWindowsFeatures) {
    commands.push(
      'Set-ItemProperty -Path "HKCU:\\Control Panel\\Mouse" -Name ActiveWindowTracking -Value 0',
      'reg add "HKCU\\Control Panel\\Desktop" /v ActiveWndTrkTimeout /t REG_DWORD /d 0 /f',
    )
    summary.push('extra input windows features off')
  }

  if (normalizedPlan.input.disableAccessibilityLagFeatures) {
    commands.push(
      'Set-ItemProperty -Path "HKCU:\\Control Panel\\Accessibility\\StickyKeys" -Name Flags -Value 506',
      'Set-ItemProperty -Path "HKCU:\\Control Panel\\Accessibility\\Keyboard Response" -Name Flags -Value 2',
      'Set-ItemProperty -Path "HKCU:\\Control Panel\\Accessibility\\Keyboard Response" -Name AutoRepeatDelay -Value 0',
      'Set-ItemProperty -Path "HKCU:\\Control Panel\\Accessibility\\Keyboard Response" -Name AutoRepeatRate -Value 0',
      'Set-ItemProperty -Path "HKCU:\\Control Panel\\Accessibility\\ToggleKeys" -Name Flags -Value 34',
      'Set-ItemProperty -Path "HKCU:\\Control Panel\\Accessibility\\MouseKeys" -Name Flags -Value 34',
    )
    summary.push('accessibility delay features off')
  }

  if (normalizedPlan.input.keyboardDelay === 'fast') {
    commands.push(
      'Set-ItemProperty -Path "HKCU:\\Control Panel\\Keyboard" -Name KeyboardDelay -Value 0',
      'Set-ItemProperty -Path "HKCU:\\Control Panel\\Keyboard" -Name KeyboardSpeed -Value 31',
      'Set-ItemProperty -Path "HKCU:\\Control Panel\\Desktop" -Name ForegroundLockTimeout -Value 0',
    )
    summary.push('fast keyboard repeat')
  }

  if (normalizedPlan.network.dnsFlush) {
    commands.push('ipconfig /flushdns')
    summary.push('dns flush')
  }

  if (normalizedPlan.network.gamingNic) {
    summary.push('gaming nic preset')
  }

  if (normalizedPlan.network.backgroundThrottleOff) {
    commands.push(
      'reg add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile" /v NetworkThrottlingIndex /t REG_DWORD /d 4294967295 /f',
    )
    summary.push('network throttling off')
  }

  if (normalizedPlan.network.disableTcpHeuristics) {
    commands.push('netsh interface tcp set heuristics disabled')
    summary.push('tcp heuristics off')
  }

  if (normalizedPlan.network.disableEcn) {
    commands.push('netsh interface tcp set global ecncapability=disabled')
    summary.push('ecn off')
  }

  if (normalizedPlan.network.disableTcpTimestamps) {
    commands.push('netsh interface tcp set global timestamps=disabled')
    summary.push('tcp timestamps off')
  }

  if (normalizedPlan.network.enableRss) {
    commands.push('netsh interface tcp set global rss=enabled')
    summary.push('rss on')
  }

  if (normalizedPlan.network.normalAutotuning) {
    commands.push('netsh interface tcp set global autotuninglevel=normal')
    summary.push('tcp autotuning normal')
  }

  if (normalizedPlan.network.deliveryOptimizationOff) {
    commands.push(
      'reg add "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\DeliveryOptimization\\Config" /v DODownloadMode /t REG_DWORD /d 0 /f',
    )
    summary.push('delivery optimization off')
  }

  if (normalizedPlan.stability.createRestorePoint) {
    summary.push('restore point requested')
  }

  if (normalizedPlan.stability.disableStartupHints) {
    commands.push(
      'Set-ItemProperty -Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager" -Name SubscribedContent-338388Enabled -Type DWord -Value 0',
    )
    summary.push('startup hints off')
  }

  if (normalizedPlan.stability.disableAnimations) {
    commands.push(
      'Set-ItemProperty -Path "HKCU:\\Control Panel\\Desktop" -Name UserPreferencesMask -Value ([byte[]](0x90,0x12,0x03,0x80,0x10,0x00,0x00,0x00))',
      'reg add "HKCU\\Control Panel\\Desktop\\WindowMetrics" /v MinAnimate /t REG_SZ /d 0 /f',
    )
    summary.push('animations off')
  }

  if (normalizedPlan.stability.disablePowerThrottling) {
    commands.push(
      'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Power\\PowerThrottling" /v PowerThrottlingOff /t REG_DWORD /d 1 /f',
    )
    summary.push('power throttling off')
  }

  if (normalizedPlan.stability.backgroundAppsOff) {
    commands.push(
      'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\BackgroundAccessApplications" /v GlobalUserDisabled /t REG_DWORD /d 1 /f',
    )
    summary.push('background apps off')
  }

  if (normalizedPlan.stability.lowMenuDelay) {
    commands.push(
      'Set-ItemProperty -Path "HKCU:\\Control Panel\\Desktop" -Name MenuShowDelay -Value 0',
      'Set-ItemProperty -Path "HKCU:\\Control Panel\\Mouse" -Name MouseHoverTime -Value 10',
    )
    summary.push('low shell menu delay')
  }

  if (normalizedPlan.stability.activityFeedOff) {
    commands.push(
      'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\System" /v EnableActivityFeed /t REG_DWORD /d 0 /f',
    )
    summary.push('activity feed off')
  }

  const finalCommands = uniqueCommands(commands)
  finalCommands.push(
    `Write-Output "Optimization applied: ${summary.length ? summary.join(', ') : 'no changes'}"`,
  )

  return finalCommands
}

function requireActivation() {
  const state = validateStoredLicense()

  if (!state.activated) {
    return {
      ok: false,
      output: 'This device needs activation before this action can run.',
    }
  }

  return null
}

function hasRequiredTier(currentTier, requiredTier) {
  return (TIER_ORDER[currentTier] ?? 0) >= (TIER_ORDER[requiredTier] ?? 0)
}

function getCapabilityReport() {
  const license = validateStoredLicense()
  const restoreState = readRestoreState()
  const restoreReady = isValidRestoreState(restoreState)
  const isWindows = process.platform === 'win32'

  return {
    platform: process.platform,
    isWindows,
    tier: license.tier,
    activated: license.activated,
    licenseSource: license.source || 'offline',
    canRunCleaner: isWindows && hasRequiredTier(license.tier, 'basic'),
    canRestore: isWindows && hasRequiredTier(license.tier, 'basic') && restoreReady,
    canRunProOptimization: isWindows && hasRequiredTier(license.tier, 'pro'),
    canRunEliteOptimization: isWindows && hasRequiredTier(license.tier, 'elite'),
    hasRestoreSnapshot: restoreReady,
    licenseMessage: license.message,
    summary: !license.activated
      ? 'Activate this device to unlock actions.'
      : !isWindows
        ? 'Windows actions are not available on this device.'
        : `${license.tier[0].toUpperCase() + license.tier.slice(1)} tier ready.`,
  }
}

function requireTier(requiredTier) {
  const state = validateStoredLicense()

  if (!state.activated) {
    return withStructuredResult({
      ok: false,
      output: 'Activation is required for this action.',
    }, { failureStatus: 'blocked', failureSummary: 'Activation is required for this action.' })
  }

  if (!hasRequiredTier(state.tier, requiredTier)) {
    return withStructuredResult({
      ok: false,
      output: `This action requires ${requiredTier} tier.`,
    }, { failureStatus: 'blocked', failureSummary: `This action requires ${requiredTier} tier.` })
  }

  return null
}

function planRequiresElite(plan) {
  const normalizedPlan = normalizePlan(plan)
  return Boolean(
    normalizedPlan.fps.ultimatePowerPlan ||
      normalizedPlan.fps.hags ||
      normalizedPlan.network.deliveryOptimizationOff ||
      normalizedPlan.stability.activityFeedOff,
  )
}

function enforceProfilePlan(plan, profile) {
  const nextPlan = normalizePlan(plan)
  const adjustments = []
  const warnings = []

  if (
    profile?.preferredPlan &&
    !profile.preferredPlan.allowUltimatePowerPlan &&
    nextPlan?.fps?.ultimatePowerPlan
  ) {
    nextPlan.fps.ultimatePowerPlan = false
    if (nextPlan.fps.powerPlan === 'high') {
      nextPlan.fps.powerPlan = profile.preferredPlan.powerPlan
    }
    adjustments.push('Ultimate power plan was disabled for this machine profile.')
  }

  if (
    profile?.preferredPlan?.networkMode === 'careful' &&
    nextPlan?.network?.gamingNic
  ) {
    nextPlan.network.gamingNic = false
    adjustments.push('Gaming NIC preset was turned off because Wi-Fi was detected.')
  }

  const gpuLabel = String(profile?.gpuDetection || '').toLowerCase()
  const likelyIntegratedOnly =
    gpuLabel.includes('intel') && !gpuLabel.includes('nvidia') && !gpuLabel.includes('amd')

  if (likelyIntegratedOnly && nextPlan?.fps?.hags) {
    nextPlan.fps.hags = false
    adjustments.push('HAGS was turned off because integrated graphics were detected.')
  }

  if (
    profile?.memoryClass === 'entry' &&
    nextPlan?.fps?.cleanerMode === 'gentle'
  ) {
    nextPlan.fps.cleanerMode = 'aggressive'
    adjustments.push('Cleaner mode was raised to Aggressive for a low-memory machine.')
  }

  if (
    profile?.deviceTypeGuess === 'laptop' &&
    nextPlan?.fps?.powerPlan === 'high' &&
    !nextPlan?.fps?.ultimatePowerPlan
  ) {
    warnings.push('High Performance on a laptop may increase heat and cause throttling during long sessions.')
  }

  return {
    plan: nextPlan,
    adjustments,
    warnings,
    changed: JSON.stringify(nextPlan) !== JSON.stringify(plan),
  }
}

async function getPlanAnalysis(plan) {
  const normalizedPlan = normalizePlan(plan)
  const profile = await getDeviceProfile()
  const profileEnforcement = enforceProfilePlan(normalizedPlan, profile)
  const featureFlags = []
  let requiredTier = 'pro'

  if (normalizedPlan.fps.cleanerMode) {
    featureFlags.push(`Cleaner: ${normalizedPlan.fps.cleanerMode}`)
  }

  if (normalizedPlan.fps.powerPlan) {
    featureFlags.push(`Power: ${normalizedPlan.fps.powerPlan}`)
  }

  if (normalizedPlan.fps.ultimatePowerPlan) {
    featureFlags.push('Ultimate power plan')
    requiredTier = 'elite'
  }

  if (normalizedPlan.fps.disableXboxDvr) {
    featureFlags.push('Xbox DVR off')
  }

  if (normalizedPlan.fps.foregroundPriorityBoost) {
    featureFlags.push('Foreground priority boost')
  }

  if (normalizedPlan.fps.mmcssGameProfile) {
    featureFlags.push('MMCSS game profile')
  }

  if (normalizedPlan.fps.hags) {
    featureFlags.push('HAGS')
    requiredTier = 'elite'
  }

  if (normalizedPlan.network.deliveryOptimizationOff) {
    featureFlags.push('Delivery Optimization off')
    requiredTier = 'elite'
  }

  if (normalizedPlan.stability.activityFeedOff) {
    featureFlags.push('Activity Feed off')
    requiredTier = 'elite'
  }

  if (normalizedPlan.network.backgroundThrottleOff) {
    featureFlags.push('Network throttling off')
  }

  if (normalizedPlan.network.disableTcpHeuristics) {
    featureFlags.push('TCP heuristics off')
  }

  if (normalizedPlan.network.disableEcn) {
    featureFlags.push('ECN off')
  }

  if (normalizedPlan.network.disableTcpTimestamps) {
    featureFlags.push('TCP timestamps off')
  }

  if (normalizedPlan.network.enableRss) {
    featureFlags.push('RSS on')
  }

  if (normalizedPlan.network.normalAutotuning) {
    featureFlags.push('TCP autotuning normal')
  }

  if (normalizedPlan.stability.disableAnimations) {
    featureFlags.push('Desktop animations off')
  }

  if (normalizedPlan.stability.disablePowerThrottling) {
    featureFlags.push('Power throttling off')
  }

  if (normalizedPlan.stability.backgroundAppsOff) {
    featureFlags.push('Background apps off')
  }

  if (normalizedPlan.stability.lowMenuDelay) {
    featureFlags.push('Low shell menu delay')
  }

  if (normalizedPlan.input.disableMouseAcceleration) {
    featureFlags.push('Mouse acceleration off')
  }

  if (normalizedPlan.input.disableAccessibilityLagFeatures) {
    featureFlags.push('Accessibility delay features off')
  }

  if (normalizedPlan.input.disableExtraMouseLatencyFeatures) {
    featureFlags.push('Extra mouse latency features off')
  }

  if (normalizedPlan.input.disableExtraInputWindowsFeatures) {
    featureFlags.push('Extra input Windows features off')
  }

  if (normalizedPlan.network.dnsFlush) {
    featureFlags.push('DNS flush')
  }

  return {
    requiredTier,
    featureFlags,
    hasEliteTweaks: requiredTier === 'elite',
    profileAdjustments: profileEnforcement.adjustments,
    profileWarnings: [
      ...profileEnforcement.warnings,
      ...(profile.warnings ?? []),
    ],
    recommendedPlan: profileEnforcement.plan,
    summary:
      requiredTier === 'elite'
        ? 'This plan uses advanced tweaks and needs Elite tier.'
        : 'This plan fits within Pro tier.',
  }
}

ipcMain.handle('system:info', async () => {
  const license = validateStoredLicense()
  const restoreState = readRestoreState()
  return {
    platform: process.platform,
    release: os.release(),
    arch: os.arch(),
    hostname: os.hostname(),
    cpus: os.cpus().length,
    totalMemoryGb: Math.round(os.totalmem() / 1024 / 1024 / 1024),
    deviceId: createFingerprint(),
    isWindows: process.platform === 'win32',
    license,
    restoreState,
  }
})

ipcMain.handle('license:status', async () => {
  return validateStoredLicense()
})

ipcMain.handle('license:config', async () => {
  const config = readLicenseConfig()

  return {
    provider: config.provider || '-',
    configured: config.configured,
    apiUrlConfigured: Boolean(config.apiUrl),
    publicAnonKeyConfigured: Boolean(config.publicAnonKey),
  }
})

ipcMain.handle('system:capabilities', async () => {
  return getCapabilityReport()
})

ipcMain.handle('system:profile', async () => {
  return getDeviceProfile()
})

ipcMain.handle('system:metrics', async () => {
  return getLightweightMeasurements()
})

ipcMain.handle('system:history', async () => {
  return getActionHistory()
})

ipcMain.handle('network:sample', async () => {
  return getNetworkSample()
})

ipcMain.handle('plan:analyze', async (_event, plan) => {
  try {
    return await getPlanAnalysis(plan)
  } catch (error) {
    return {
      requiredTier: 'pro',
      featureFlags: [],
      hasEliteTweaks: false,
      profileAdjustments: [],
      profileWarnings: [],
      recommendedPlan: normalizePlan(plan),
      summary: error?.message || 'Plan check failed.',
    }
  }
})

ipcMain.handle('license:activate', async (_event, licenseKey) => {
  const normalized = String(licenseKey || '').trim()
  const deviceId = createFingerprint()
  const config = readLicenseConfig()

  if (!normalized) {
    return { ok: false, message: 'Enter a license key first.' }
  }

  if (config.configured) {
    const result = await callLicenseApi('activate', {
      licenseKey: normalized,
      deviceId,
      deviceName: os.hostname(),
      appVersion: app.getVersion(),
      platform: process.platform,
    })

    if (!result?.ok) {
      return {
        ok: false,
        message: result?.message || 'Activation failed.',
      }
    }

    writeStoredLicense({
      source: 'supabase',
      deviceId,
      licenseKey: normalized,
      tier: result.tier || 'locked',
      licenseId: result.licenseId || null,
      activationId: result.activationId || null,
      issuedAt: result.issuedAt || new Date().toISOString(),
      activatedAt: result.activatedAt || new Date().toISOString(),
      lastVerifiedAt: new Date().toISOString(),
      verificationGraceDays: Number(result.verificationGraceDays || DEFAULT_LICENSE_GRACE_DAYS),
    })

    return {
      ok: true,
      message: result.message || `${String(result.tier || 'locked')[0].toUpperCase() + String(result.tier || 'locked').slice(1)} tier activated for this device.`,
      boundToDeviceId: deviceId,
      tier: result.tier || 'locked',
      source: 'supabase',
    }
  }

  const validation = validateLicenseKey(normalized, deviceId)

  if (!validation.ok) {
    return {
      ok: false,
      message: validation.message,
    }
  }

  writeStoredLicense({
    source: 'offline',
    deviceId,
    licenseToken: validation.payload.rawKey,
    tier: validation.payload.tier,
    issuedAt: validation.payload.issuedAt,
    activatedAt: new Date().toISOString(),
  })

  return {
    ok: true,
    message: `${validation.payload.tier[0].toUpperCase() + validation.payload.tier.slice(1)} tier activated for this device.`,
    boundToDeviceId: deviceId,
    tier: validation.payload.tier,
  }
})

ipcMain.handle('cleanup:run', async (_event, mode) => {
  const blocked = requireTier('basic')
  if (blocked) {
    return blocked
  }

  try {
    const result = withStructuredResult(await runPowershell(cleanupCommands(mode)), {
      groupName: 'Cleanup',
      successSummary: 'Cleanup finished.',
      partialSummary: 'Cleanup finished with skipped items.',
      failureSummary: 'Cleanup could not be completed.',
    })
    appendActionHistory(createHistoryEntry('Process Cleaner', result, { mode }))
    return result
  } catch (error) {
    const result = withStructuredResult({
      ok: false,
      output: error?.message || 'Cleanup could not be completed.',
    }, { groupName: 'Cleanup', failureStatus: 'failed', failureSummary: 'Cleanup could not be completed.' })
    appendActionHistory(createHistoryEntry('Process Cleaner', result, { mode }))
    return result
  }
})

ipcMain.handle('preset:apply', async (_event, preset) => {
  const blocked = requireTier('pro')
  if (blocked) {
    return blocked
  }

  try {
    return withStructuredResult(await runPowershell(presetCommands(preset)), {
      groupName: 'Preset',
      successSummary: 'Preset applied.',
      partialSummary: 'Preset applied with skipped items.',
      failureSummary: 'This preset could not be applied.',
    })
  } catch (error) {
    return withStructuredResult({
      ok: false,
      output: error?.message || 'This preset could not be applied.',
    }, { groupName: 'Preset', failureStatus: 'failed', failureSummary: 'This preset could not be applied.' })
  }
})

ipcMain.handle('plan:apply', async (_event, plan) => {
  const blocked = requireTier('pro')
  if (blocked) {
    return blocked
  }

  try {
    const existingRestoreState = readRestoreState()
    if (isValidRestoreState(existingRestoreState)) {
      const result = withStructuredResult({
        ok: false,
        output: 'Restore current changes before running a new optimization.',
        appliedPlan: normalizePlan(plan),
        adjustments: [],
      }, { groupName: 'Optimization', failureStatus: 'blocked', failureSummary: 'Restore current changes before running a new optimization.' })
      appendActionHistory(createHistoryEntry('Optimization', result))
      return result
    }

    const normalizedPlan = normalizePlan(plan)
    const profile = await getDeviceProfile()
    const profileEnforcement = enforceProfilePlan(normalizedPlan, profile)
    const effectivePlan = profileEnforcement.plan

    if (planRequiresElite(effectivePlan)) {
      const eliteBlocked = requireTier('elite')
      if (eliteBlocked) {
        return eliteBlocked
      }
    }

    const restoreSnapshot = await captureRestoreSnapshot()
    const nextRestoreState = buildRestoreState(effectivePlan, restoreSnapshot)
    if (isValidRestoreState(nextRestoreState)) {
      writeRestoreState(nextRestoreState)
    }
    const result = await runPowershell(planToCommands(effectivePlan))
    const structuredResult = withStructuredResult({
      ...result,
      changed: profileEnforcement.adjustments.length
        ? Math.max(Number(result?.changed || 0), profileEnforcement.adjustments.length)
        : Number(result?.changed || 0),
      groups: createResultGroups([
        {
          name: 'Optimization',
          count: Number(result?.changed || 0),
          kind: 'changed',
        },
        {
          name: 'Device adjustments',
          count: profileEnforcement.adjustments.length,
          kind: 'changed',
        },
        {
          name: 'Skipped',
          count: Array.isArray(result?.issues) ? result.issues.length : 0,
          kind: 'skipped',
        },
      ]),
    }, {
      groupName: 'Optimization',
      successSummary: 'Optimization finished.',
      partialSummary: 'Optimization finished with skipped items.',
      failureSummary: 'Optimization could not be completed.',
    })

    if (profileEnforcement.adjustments.length) {
      const finalResult = {
        ...structuredResult,
        summary:
          structuredResult.status === 'partial'
            ? 'Optimization finished with device-based adjustments and skipped items.'
            : 'Optimization finished with device-based adjustments.',
        output: `${structuredResult.output} Adjusted for this device.`,
        appliedPlan: effectivePlan,
        adjustments: profileEnforcement.adjustments,
      }
      appendActionHistory(createHistoryEntry('Optimization', finalResult, {
        profileAdjusted: true,
      }))
      return finalResult
    }

    const finalResult = {
      ...structuredResult,
      appliedPlan: effectivePlan,
      adjustments: [],
    }
    appendActionHistory(createHistoryEntry('Optimization', finalResult))
    return finalResult
  } catch (error) {
    const result = withStructuredResult({
      ok: false,
      output: error?.message || 'Optimization could not be completed.',
      appliedPlan: normalizePlan(plan),
      adjustments: [],
    }, { groupName: 'Optimization', failureStatus: 'failed', failureSummary: 'Optimization could not be completed.' })
    appendActionHistory(createHistoryEntry('Optimization', result))
    return result
  }
})

ipcMain.handle('restore:status', async () => {
  return getRestoreStatusPayload()
})

ipcMain.handle('restore:apply', async () => {
  const blocked = requireTier('basic')
  if (blocked) {
    return blocked
  }

  try {
    const restoreState = readRestoreState()
    if (!isValidRestoreState(restoreState)) {
      clearRestoreState()
      const result = withStructuredResult({
        ok: false,
        output: 'No valid restore snapshot is available.',
        issues: [],
      }, { groupName: 'Restore', failureStatus: 'blocked', failureSummary: 'No valid restore snapshot is available.' })
      appendActionHistory(createHistoryEntry('Restore', result))
      return result
    }

    const result = await runPowershell(restoreCommands(restoreState))

    if (isSuccessfulRestoreResult(result)) {
      clearRestoreState()
    }

    const finalResult = withStructuredResult(result, {
      groupName: 'Restore',
      successSummary: 'Restore finished.',
      partialSummary: 'Restore finished with skipped items.',
      failureSummary: 'Restore could not be completed.',
    })
    appendActionHistory(createHistoryEntry('Restore', finalResult))
    return finalResult
  } catch (error) {
    const result = withStructuredResult({
      ok: false,
      output: error?.message || 'Restore could not be completed.',
    }, { groupName: 'Restore', failureStatus: 'failed', failureSummary: 'Restore could not be completed.' })
    appendActionHistory(createHistoryEntry('Restore', result))
    return result
  }
})

app.whenReady().then(() => {
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
