import { useEffect, useState } from 'react'
import './App.css'

const views = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'fps', label: 'FPS' },
  { id: 'delay', label: 'Delay' },
  { id: 'network', label: 'Network' },
  { id: 'cleaner', label: 'Process Cleaner' },
  { id: 'system', label: 'System' },
]

const fpsPlan = {
  fps: {
    powerPlan: 'high',
    ultimatePowerPlan: false,
    gameMode: true,
    reduceTransparency: true,
    disableXboxDvr: true,
    foregroundPriorityBoost: false,
    hags: false,
    mmcssGameProfile: true,
    cleanerMode: 'normal',
  },
  input: {
    disableMouseAcceleration: true,
    keyboardDelay: 'default',
    disableAccessibilityLagFeatures: true,
    disableExtraMouseLatencyFeatures: true,
    disableExtraInputWindowsFeatures: true,
  },
  network: {
    dnsFlush: false,
    backgroundThrottleOff: true,
    deliveryOptimizationOff: false,
    gamingNic: false,
  },
  stability: {
    createRestorePoint: false,
    disablePowerThrottling: true,
    backgroundAppsOff: true,
    disableStartupHints: true,
    disableAnimations: true,
    activityFeedOff: false,
    lowMenuDelay: false,
  },
}

const delayPlan = {
  fps: {
    powerPlan: 'high',
    ultimatePowerPlan: false,
    gameMode: true,
    reduceTransparency: true,
    disableXboxDvr: true,
    foregroundPriorityBoost: true,
    hags: false,
    mmcssGameProfile: true,
    cleanerMode: 'aggressive',
  },
  input: {
    disableMouseAcceleration: true,
    keyboardDelay: 'fast',
    disableAccessibilityLagFeatures: true,
    disableExtraMouseLatencyFeatures: true,
    disableExtraInputWindowsFeatures: true,
  },
  network: {
    dnsFlush: false,
    backgroundThrottleOff: true,
    deliveryOptimizationOff: false,
    gamingNic: false,
  },
  stability: {
    createRestorePoint: false,
    disablePowerThrottling: true,
    backgroundAppsOff: true,
    disableStartupHints: true,
    disableAnimations: true,
    activityFeedOff: false,
    lowMenuDelay: true,
  },
}

const defaultSystemInfo = {
  platform: '-',
  release: '-',
  arch: '-',
  hostname: '-',
  cpus: '-',
  totalMemoryGb: '-',
  deviceId: '-',
  isWindows: false,
  license: null,
}

const defaultRestoreStatus = {
  hasRestorePoint: false,
}

const defaultCapabilities = {
  platform: '-',
  isWindows: false,
  tier: 'locked',
  activated: false,
  canRunCleaner: false,
  canRestore: false,
  canRunProOptimization: false,
  canRunEliteOptimization: false,
  hasRestoreSnapshot: false,
  licenseMessage: 'License info not loaded.',
  summary: 'Capability info not loaded.',
}

const defaultLicenseConfig = {
  provider: '-',
  configured: false,
  apiUrlConfigured: false,
  publicAnonKeyConfigured: false,
}

const defaultProfile = {
  deviceTypeGuess: '-',
  memoryClass: '-',
  cpuClass: '-',
  gpuDetection: '-',
  activeNetworkAdapter: '-',
  refreshRateProfile: '-',
  recommendations: [],
  warnings: [],
  guidanceSummary: 'Profile guidance not loaded.',
}

function formatHistoryTime(value) {
  if (!value) {
    return '-'
  }

  try {
    return new Date(value).toLocaleString()
  } catch {
    return '-'
  }
}

function buildNetworkStrategy({ internetType, connectionType, priority }) {
  if (!internetType || !connectionType || !priority) {
    return {
      title: 'Setup not ready',
      summary: 'Choose internet type, connection and priority first.',
      focus: ['Waiting for all three choices'],
      tradeoffs: ['No network setup can be prepared yet'],
      fit: 'Waiting for input',
    }
  }

  const isWifi = connectionType === 'wifi'
  const isFiber = internetType === 'fiber'
  const isCellular =
    internetType === '4g-home' ||
    internetType === '5g-home' ||
    internetType === '4g-phone' ||
    internetType === '5g-phone'
  const stabilityFirst = priority === 'stable'

  if (stabilityFirst) {
    return {
      title: isWifi || isCellular ? 'Stability-first profile' : 'Steady wired profile',
      summary:
        isWifi || isCellular
          ? 'Reduces background noise and favors consistency over aggressive low-latency tuning.'
          : 'Keeps the connection steady while still using lighter wired tuning.',
      focus: [
        'Background traffic reduction',
        'Safer network behavior',
        isWifi || isCellular ? 'Consistency on weaker links' : 'Steady packet flow',
      ],
      tradeoffs: [
        'Not the most aggressive ping-focused setup',
        isCellular ? 'Cellular jitter may still dominate results' : 'Lower ping is secondary here',
      ],
      fit: isCellular ? 'Best for mobile internet and unstable links' : 'Best for long stable sessions',
    }
  }

  return {
    title: isFiber && !isWifi ? 'Latency-first wired profile' : 'Lean latency profile',
    summary:
      isFiber && !isWifi
        ? 'Uses the cleanest wired setup and leans harder toward lower latency behavior.'
        : 'Leans toward lower latency, but keeps the profile careful enough for the selected link.',
    focus: [
      'Lower-latency network behavior',
      isFiber && !isWifi ? 'Foreground priority support' : 'Lighter background interference',
      'Leaner packet timing settings',
    ],
    tradeoffs: [
      isWifi || isCellular
        ? 'Unstable wireless conditions can still override tuning gains'
        : 'Can trade some conservatism for responsiveness',
      'Lower ping is a target, not a guarantee',
    ],
    fit:
      isFiber && !isWifi
        ? 'Best for LAN and fiber setups'
        : isWifi
          ? 'Best for trying a lighter Wi-Fi profile'
          : 'Best for wired links where latency matters more',
  }
}

function buildNetworkPlan({ internetType, connectionType, priority }) {
  const isPhoneNetwork = internetType === '4g-phone' || internetType === '5g-phone'
  const isHomeMobile = internetType === '4g-home' || internetType === '5g-home'
  const isCellular = isPhoneNetwork || isHomeMobile
  const isWifi = connectionType === 'wifi'
  const stabilityFirst = priority === 'stable'
  const isFiber = internetType === 'fiber'
  const isHomeInternet = isFiber || isHomeMobile

  const cleanerMode = isCellular || isWifi || stabilityFirst ? 'aggressive' : 'normal'
  const useMmcss = isHomeInternet && !isWifi
  const useForegroundBoost = isFiber && connectionType === 'lan' && priority === 'ping'
  const reduceVisualNoise = isWifi || isCellular || stabilityFirst
  const extraBackgroundCleanup = isWifi || isCellular || stabilityFirst
  const disableTcpHeuristics = true
  const disableEcn = !isCellular
  const disableTcpTimestamps = priority === 'ping' || connectionType === 'lan'
  const enableRss = connectionType === 'lan' || isFiber
  const normalAutotuning = true

  return {
    fps: {
      powerPlan: 'high',
      ultimatePowerPlan: false,
      gameMode: true,
      reduceTransparency: reduceVisualNoise,
      disableXboxDvr: true,
      foregroundPriorityBoost: useForegroundBoost,
      hags: false,
      mmcssGameProfile: useMmcss,
      cleanerMode,
    },
    input: {
      disableMouseAcceleration: false,
      keyboardDelay: 'default',
      disableAccessibilityLagFeatures: true,
      disableExtraMouseLatencyFeatures: false,
      disableExtraInputWindowsFeatures: true,
    },
    network: {
      dnsFlush: true,
      backgroundThrottleOff: !isWifi || priority === 'ping',
      deliveryOptimizationOff: false,
      gamingNic: false,
      disableTcpHeuristics,
      disableEcn,
      disableTcpTimestamps,
      enableRss,
      normalAutotuning,
    },
    stability: {
      createRestorePoint: false,
      disablePowerThrottling: true,
      backgroundAppsOff: true,
      disableStartupHints: extraBackgroundCleanup,
      disableAnimations: reduceVisualNoise,
      activityFeedOff: false,
      lowMenuDelay: reduceVisualNoise,
    },
  }
}

function formatActionResult(result, fallbackText) {
  const base = String(result?.summary || result?.output || fallbackText).trim()
  const issues = Array.isArray(result?.issues) ? result.issues : []
  const normalized = base.toLowerCase()

  let summary = fallbackText

  if (normalized.includes('restore snapshot already exists')) {
    summary = 'Restore current changes before running a new optimization.'
  } else if (normalized.includes('tier required')) {
    summary = 'This action is not available in the current tier.'
  } else if (normalized.includes('activation required')) {
    summary = 'Activation is required for this action.'
  } else if (normalized.includes('completed with')) {
    summary = 'Finished with a few skipped items.'
  } else if (normalized.includes('completed')) {
    summary = fallbackText
  } else if (normalized) {
    summary = base
  }

  if (!issues.length) {
    return summary
  }

  const issueCount = issues.length

  return `${summary} ${issueCount === 1 ? '1 item was skipped.' : `${issueCount} items were skipped.`}`.trim()
}

function formatBlockedResult(result, fallbackText) {
  const base = String(result?.summary || result?.output || fallbackText).trim()
  const normalized = base.toLowerCase()

  if (!base) {
    return fallbackText
  }

  if (normalized.includes('requires') && normalized.includes('tier')) {
    return 'This action is not available in the current tier.'
  }

  if (normalized.includes('activation')) {
    return 'Activation is required for this action.'
  }

  if (normalized.includes('not available on this device') || normalized.includes('only available on windows')) {
    return 'This action is not available on this device.'
  }

  if (normalized.includes('restore current changes')) {
    return 'Restore current changes before running a new optimization.'
  }

  if (normalized.includes('no valid restore snapshot')) {
    return 'No valid restore snapshot is available.'
  }

  return base
}

function formatAdjustments(result) {
  const explicitChanged = Number(result?.changed ?? 0)
  const adjustmentCount = Array.isArray(result?.adjustments) ? result.adjustments.length : 0
  const count = Math.max(explicitChanged, adjustmentCount)

  if (!count) {
    return ''
  }

  return ` ${count === 1 ? '1 setting changed.' : `${count} settings changed.`}`
}

function formatStructuredCounters(result) {
  if (!result || typeof result !== 'object') {
    return ''
  }

  const segments = []
  const skipped = Number(result.skipped ?? 0)
  const alreadyCorrect = Number(result.alreadyCorrect ?? 0)
  const blocked = Number(result.blocked ?? 0)

  if (alreadyCorrect > 0) {
    segments.push(alreadyCorrect === 1 ? '1 setting was already correct.' : `${alreadyCorrect} settings were already correct.`)
  }

  if (skipped > 0) {
    segments.push(skipped === 1 ? '1 item was skipped.' : `${skipped} items were skipped.`)
  }

  if (blocked > 0 && result.ok === false) {
    segments.push(blocked === 1 ? '1 action was blocked.' : `${blocked} actions were blocked.`)
  }

  return segments.length ? ` ${segments.join(' ')}` : ''
}

function formatErrorMessage(error, fallbackText) {
  const raw = String(error?.message || '').trim()
  const normalized = raw.toLowerCase()

  if (!raw) {
    return fallbackText
  }

  if (normalized.includes('restore snapshot already exists')) {
    return 'Restore current changes before running a new optimization.'
  }

  if (normalized.includes('tier required')) {
    return 'This action is not available in the current tier.'
  }

  if (normalized.includes('activation required')) {
    return 'Activation is required for this action.'
  }

  if (normalized.includes('failed to fetch') || normalized.includes('networkerror')) {
    return 'The action could not be completed right now.'
  }

  return raw
}

function formatResolvedAction(result, fallbackText) {
  if (!result || typeof result !== 'object') {
    return fallbackText
  }

  if (result.ok === false) {
    return formatBlockedResult(result, fallbackText)
  }

  return `${formatActionResult(result, fallbackText)}${formatAdjustments(result)}${formatStructuredCounters(result)}`
}

function getStatusTone(text) {
  const normalized = String(text || '').toLowerCase()

  if (!normalized) {
    return 'neutral'
  }

  if (
    normalized.includes('failed') ||
    normalized.includes('error') ||
    normalized.includes('locked') ||
    normalized.includes('required') ||
    normalized.includes('already exists') ||
    normalized.includes('not available') ||
    normalized.includes('could not be completed')
  ) {
    return 'error'
  }

  if (normalized.includes('skipped') || normalized.includes('issue')) {
    return 'warning'
  }

  return 'success'
}

function getResultTone(result, fallbackText) {
  if (!result || typeof result !== 'object') {
    return getStatusTone(fallbackText)
  }

  if (result.ok === false) {
    return 'error'
  }

  if (result.status === 'partial' || Number(result.skipped ?? 0) > 0) {
    return 'warning'
  }

  return 'success'
}

function ActionResultCard({ result, fallbackText }) {
  if (!result) {
    return null
  }

  const tone = getResultTone(result, fallbackText)
  const summary =
    result.ok === false
      ? formatBlockedResult(result, fallbackText)
      : formatActionResult(result, fallbackText)
  const changed = Math.max(
    Number(result?.changed ?? 0),
    Array.isArray(result?.adjustments) ? result.adjustments.length : 0,
  )
  const counters = [
    { label: 'Changed', value: changed },
    { label: 'Skipped', value: Number(result?.skipped ?? 0) },
    { label: 'Blocked', value: Number(result?.blocked ?? 0) },
  ].filter((item) => item.value > 0)
  const groups = Array.isArray(result?.groups) ? result.groups.filter((group) => Number(group?.count ?? 0) > 0) : []

  return (
    <div className={`status-card status-${tone}`}>
      <span className="status-label">{tone === 'warning' ? 'Note' : tone === 'error' ? 'Error' : 'Latest'}</span>
      <strong className="status-value">{summary}</strong>
      {counters.length ? (
        <div className="result-counter-row">
          {counters.map((item) => (
            <div key={item.label} className="result-counter">
              <span className="result-counter-label">{item.label}</span>
              <strong className="result-counter-value">{item.value}</strong>
            </div>
          ))}
        </div>
      ) : null}
      {groups.length ? (
        <div className="result-group-row">
          {groups.map((group) => (
            <div key={`${group.name}-${group.kind}`} className="result-group">
              <span className="result-group-label">{group.name}</span>
              <strong className="result-group-value">{group.count}</strong>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function CapabilityHint({ text }) {
  if (!text) {
    return null
  }

  return <p className="capability-hint">{text}</p>
}

function HistoryList({ items }) {
  if (!Array.isArray(items) || !items.length) {
    return <CapabilityHint text="Nothing here yet." />
  }

  return (
    <div className="history-list">
      {items.map((item) => (
        <div key={item.id} className={`history-item history-${item.status || 'success'}`}>
          <div className="history-top">
            <strong className="history-action">{item.action}</strong>
            <span className="history-time">{formatHistoryTime(item.timestamp)}</span>
          </div>
          <p className="history-summary">{item.summary}</p>
          <div className="history-meta">
            {Number(item.changed ?? 0) > 0 ? <span>{item.changed} changed</span> : null}
            {Number(item.skipped ?? 0) > 0 ? <span>{item.skipped} skipped</span> : null}
            {Number(item.blocked ?? 0) > 0 ? <span>{item.blocked} blocked</span> : null}
          </div>
        </div>
      ))}
    </div>
  )
}

function GuidanceList({ title, items, tone = 'neutral' }) {
  if (!Array.isArray(items) || !items.length) {
    return null
  }

  return (
    <div className={`guidance-card guidance-${tone}`}>
      <span className="guidance-title">{title}</span>
      <div className="guidance-list">
        {items.map((item) => (
          <p key={item} className="guidance-item">
            {item}
          </p>
        ))}
      </div>
    </div>
  )
}

function PreApplySummary({ title, items }) {
  if (!Array.isArray(items) || !items.length) {
    return null
  }

  return (
    <div className="preapply-card">
      <span className="preapply-title">{title}</span>
      <div className="preapply-list">
        {items.map((item) => (
          <div key={item.label} className="preapply-item">
            <span className="preapply-label">{item.label}</span>
            <strong className="preapply-value">{item.value}</strong>
          </div>
        ))}
      </div>
    </div>
  )
}

function ActivationGate({ licenseState, licenseConfig, licenseInput, setLicenseInput, licenseBusy, licenseResult, onActivate }) {
  return (
    <main className="activation-shell">
      <section className="activation-panel">
        <p className="activation-kicker">Performanse Tools</p>
        <h1>Activate to continue</h1>
        <p className="activation-copy">The app stays locked until this device has a valid license.</p>

        <div className="activation-grid">
          <div className="overview-item">
            <span className="overview-label">Status</span>
            <strong className="overview-value">{licenseState?.activated ? 'Active' : 'Not active'}</strong>
          </div>
          <div className="overview-item">
            <span className="overview-label">Device</span>
            <strong className="overview-value">{licenseState?.deviceId || '-'}</strong>
          </div>
          <div className="overview-item">
            <span className="overview-label">Provider</span>
            <strong className="overview-value">{licenseConfig.provider || '-'}</strong>
          </div>
          <div className="overview-item">
            <span className="overview-label">Remote setup</span>
            <strong className="overview-value">{licenseConfig.configured ? 'Ready' : 'Missing'}</strong>
          </div>
        </div>

        <div className="activation-form activation-form-wide">
          <input
            type="text"
            className="activation-input"
            placeholder="Enter license key"
            value={licenseInput}
            onChange={(event) => setLicenseInput(event.target.value)}
          />
          <button
            type="button"
            className="primary-button"
            onClick={() => void onActivate()}
            disabled={licenseBusy}
          >
            {licenseBusy ? 'Activating...' : 'Activate'}
          </button>
        </div>

        <CapabilityHint text={licenseResult?.message || licenseState?.message || 'Enter your key to unlock the app on this device.'} />
      </section>
    </main>
  )
}

function getActionAvailabilityReason(capabilities, action) {
  if (!capabilities?.isWindows) {
    return 'Unavailable on this device.'
  }

  if (!capabilities?.activated) {
    return 'Activation required.'
  }

  if (action === 'optimize' && !capabilities?.canRunProOptimization) {
    return 'Requires Pro tier.'
  }

  if (action === 'cleaner' && !capabilities?.canRunCleaner) {
    return 'Requires Basic tier.'
  }

  if (action === 'restore' && !capabilities?.canRestore) {
    return capabilities?.hasRestoreSnapshot ? 'Restore is not available right now.' : 'Restore snapshot not available yet.'
  }

  return ''
}

function App() {
  const [activeView, setActiveView] = useState('dashboard')
  const [licenseInput, setLicenseInput] = useState('')
  const [licenseBusy, setLicenseBusy] = useState(false)
  const [licenseResult, setLicenseResult] = useState(null)
  const [bootReady, setBootReady] = useState(false)
  const [licenseConfig, setLicenseConfig] = useState(defaultLicenseConfig)
  const [fpsBusy, setFpsBusy] = useState(false)
  const [fpsResult, setFpsResult] = useState(null)
  const [delayBusy, setDelayBusy] = useState(false)
  const [delayResult, setDelayResult] = useState(null)
  const [networkBusy, setNetworkBusy] = useState(false)
  const [networkResult, setNetworkResult] = useState(null)
  const [cleanerBusy, setCleanerBusy] = useState(false)
  const [cleanerResult, setCleanerResult] = useState(null)
  const [cleanerMode, setCleanerMode] = useState('normal')
  const [systemBusy, setSystemBusy] = useState(false)
  const [systemResult, setSystemResult] = useState(null)
  const [systemInfo, setSystemInfo] = useState(defaultSystemInfo)
  const [restoreStatus, setRestoreStatus] = useState(defaultRestoreStatus)
  const [capabilities, setCapabilities] = useState(defaultCapabilities)
  const [profile, setProfile] = useState(defaultProfile)
  const [historyItems, setHistoryItems] = useState([])
  const [internetType, setInternetType] = useState('')
  const [connectionType, setConnectionType] = useState('')
  const [networkPriority, setNetworkPriority] = useState('')
  const currentLabel = views.find((view) => view.id === activeView)?.label ?? 'Dashboard'
  const latestActionResult =
    cleanerResult || networkResult || delayResult || fpsResult || systemResult || null
  const latestStatus =
    latestActionResult ? formatResolvedAction(latestActionResult, 'Finished.') : 'Idle'
  const latestHistoryItem = historyItems[0] ?? null
  const sessionItems = [
    { label: 'Last action', value: latestHistoryItem?.action || 'Idle' },
    { label: 'Last status', value: latestHistoryItem?.status || 'Waiting' },
    { label: 'Last update', value: latestHistoryItem ? formatHistoryTime(latestHistoryItem.timestamp) : '-' },
    { label: 'Restore', value: restoreStatus.hasRestorePoint ? 'Snapshot ready' : 'No snapshot' },
  ]
  const overviewItems = [
    { label: 'Platform', value: systemInfo.platform },
    { label: 'Memory', value: `${systemInfo.totalMemoryGb} GB` },
    { label: 'Threads', value: systemInfo.cpus },
    { label: 'Restore', value: restoreStatus.hasRestorePoint ? 'Ready' : 'Missing' },
  ]
  const capabilityItems = [
    { label: 'Platform', value: capabilities.isWindows ? 'Windows ready' : 'Unavailable' },
    { label: 'Tier', value: capabilities.tier ? capabilities.tier[0].toUpperCase() + capabilities.tier.slice(1) : '-' },
    { label: 'Optimize', value: capabilities.canRunProOptimization ? 'Ready' : 'Blocked' },
    { label: 'Restore', value: capabilities.canRestore ? 'Ready' : 'Locked' },
  ]
  const profileItems = [
    { label: 'Device', value: profile.deviceTypeGuess || '-' },
    { label: 'Memory class', value: profile.memoryClass || '-' },
    { label: 'CPU class', value: profile.cpuClass || '-' },
    { label: 'Display', value: profile.refreshRateProfile || '-' },
  ]
  const fpsHighlights = [
    { label: 'Power', value: 'High performance' },
    { label: 'Gaming', value: 'Game Mode on' },
    { label: 'Capture', value: 'Xbox DVR off' },
  ]
  const fpsPreapply = [
    { label: 'Touches', value: 'Power, Game Mode, capture' },
    { label: 'Best for', value: 'Steadier gaming sessions' },
    { label: 'Undo', value: restoreStatus.hasRestorePoint ? 'Restore available' : 'New snapshot on apply' },
  ]
  const delayHighlights = [
    { label: 'Mouse', value: 'Acceleration off' },
    { label: 'Keyboard', value: 'Faster repeat settings' },
    { label: 'Focus', value: 'Foreground priority boost' },
    { label: 'System', value: 'Low menu delay' },
  ]
  const delayPreapply = [
    { label: 'Touches', value: 'Mouse, keyboard, shell' },
    { label: 'Best for', value: 'Cleaner input feel' },
    { label: 'Undo', value: restoreStatus.hasRestorePoint ? 'Restore available' : 'New snapshot on apply' },
  ]
  const networkReady = Boolean(internetType && connectionType && networkPriority)
  const networkSummary = [
    { label: 'Internet', value: internetType ? internetType.toUpperCase() : '-' },
    {
      label: 'Connection',
      value: connectionType ? (connectionType === 'wifi' ? 'Wi-Fi' : 'LAN') : '-',
    },
    {
      label: 'Priority',
      value:
        networkPriority
          ? networkPriority === 'stable'
            ? 'Most stable'
            : 'Lowest ping'
          : '-',
    },
  ]
  const networkStrategy = buildNetworkStrategy({
    internetType,
    connectionType,
    priority: networkPriority,
  })
  const networkGuidanceItems = [
    ...(Array.isArray(profile.recommendations) ? profile.recommendations.slice(0, 2) : []),
    ...(Array.isArray(profile.warnings) ? profile.warnings.slice(0, 1) : []),
  ]
  const cleanerSummary = [
    { label: 'Mode', value: cleanerMode[0].toUpperCase() + cleanerMode.slice(1) },
    {
      label: 'Focus',
      value:
        cleanerMode === 'gentle'
          ? 'Chat and sync apps'
          : cleanerMode === 'normal'
            ? 'Background apps and overlays'
            : 'Background apps, overlays and browsers',
    },
    { label: 'Launchers', value: 'Protected when a game is active' },
  ]
  const cleanerPreviewItems = [
    {
      label: 'Closes',
      value:
        cleanerMode === 'gentle'
          ? 'Chat, sync helpers'
          : cleanerMode === 'normal'
            ? 'Chat, sync, overlays'
            : 'Chat, sync, overlays, browsers',
    },
    {
      label: 'Protects',
      value: 'Steam, Riot, Battle.net and active game launchers',
    },
    {
      label: 'Intensity',
      value:
        cleanerMode === 'gentle'
          ? 'Low'
          : cleanerMode === 'normal'
            ? 'Balanced'
            : 'High',
    },
  ]
  const cleanerGuidanceItems = [
    cleanerMode === 'gentle'
      ? 'Best when you still want chat and sync tools around.'
      : cleanerMode === 'normal'
        ? 'Good default before a normal gaming session.'
        : 'Use when you want the cleanest session setup and do not mind closing more apps.',
    'Protected launchers are kept alive when a game process is detected.',
    'Results show if some targets were already closed or had to be skipped.',
  ]
  const cleanerPreapply = [
    { label: 'Touches', value: 'Background apps and overlays' },
    { label: 'Best for', value: cleanerMode === 'gentle' ? 'Light cleanup' : cleanerMode === 'normal' ? 'Balanced session prep' : 'Maximum session cleanup' },
    { label: 'Safety', value: 'Protected launchers stay untouched' },
  ]
  const systemSummary = [
    systemInfo.platform,
    systemInfo.release,
    systemInfo.arch,
  ]
    .filter((value) => value && value !== '-')
    .join(' / ') || 'System info not loaded'
  const restoreSnapshotMeta = restoreStatus.restoreState
    ? [
        {
          label: 'Saved',
          value: restoreStatus.restoreState.createdAt
            ? new Date(restoreStatus.restoreState.createdAt).toLocaleString()
            : '-',
        },
        {
          label: 'Platform',
          value: restoreStatus.restoreState.platform || '-',
        },
        {
          label: 'Created from',
          value: restoreStatus.restoreState.source || '-',
        },
      ]
    : []
  const restoreCoverageItems = Array.isArray(restoreStatus.restoreState?.coverage)
    ? restoreStatus.restoreState.coverage
    : []
  const networkPreapply = [
    {
      label: 'Profile',
      value:
        internetType && connectionType
          ? `${internetType.toUpperCase()} / ${connectionType === 'wifi' ? 'Wi-Fi' : 'LAN'}`
          : '-',
    },
    {
      label: 'Priority',
      value:
        networkPriority
          ? networkPriority === 'stable'
            ? 'Stability first'
            : 'Lower ping first'
          : '-',
    },
    {
      label: 'Strategy',
      value:
        networkReady
          ? networkPriority === 'stable'
            ? 'Safer tuning for consistency'
            : 'Leaner tuning for latency'
          : 'Choose all three options',
    },
  ]
  const systemPreapply = [
    { label: 'Snapshot', value: restoreStatus.hasRestorePoint ? 'Ready to restore' : 'No restore snapshot yet' },
    {
      label: 'Coverage',
      value: restoreStatus.hasRestorePoint ? `${restoreCoverageItems.length || 0} areas saved` : '-',
    },
    { label: 'Platform', value: capabilities.isWindows ? 'Windows actions available' : 'Read-only on this device' },
  ]
  const systemControlItems = [
    { label: 'Tier', value: capabilities.tier ? capabilities.tier[0].toUpperCase() + capabilities.tier.slice(1) : '-' },
    { label: 'Optimize access', value: capabilities.canRunProOptimization ? 'Ready' : 'Blocked' },
    { label: 'Cleaner access', value: capabilities.canRunCleaner ? 'Ready' : 'Blocked' },
    { label: 'Restore access', value: capabilities.canRestore ? 'Ready' : 'Blocked' },
  ]
  const systemProfileItems = [
    { label: 'Device', value: profile.deviceTypeGuess || '-' },
    { label: 'Network', value: profile.activeNetworkAdapter || '-' },
    { label: 'GPU', value: profile.gpuDetection || '-' },
    { label: 'Startup apps', value: profile.startupCount || 0 },
  ]
  const licenseState = systemInfo.license ?? null
  const licenseItems = [
    { label: 'Status', value: licenseState?.activated ? 'Active' : 'Not active' },
    {
      label: 'Tier',
      value: licenseState?.tier ? licenseState.tier[0].toUpperCase() + licenseState.tier.slice(1) : '-',
    },
    { label: 'Device', value: licenseState?.deviceId || systemInfo.deviceId || '-' },
    { label: 'Activated', value: licenseState?.activatedAt ? formatHistoryTime(licenseState.activatedAt) : '-' },
  ]
  const licenseConfigItems = [
    { label: 'Provider', value: licenseConfig.provider || '-' },
    { label: 'Remote setup', value: licenseConfig.configured ? 'Ready' : 'Missing' },
    { label: 'API URL', value: licenseConfig.apiUrlConfigured ? 'Set' : 'Missing' },
    { label: 'Public key', value: licenseConfig.publicAnonKeyConfigured ? 'Set' : 'Missing' },
  ]
  useEffect(() => {
    async function bootLoad() {
      if (
        !window.performanseApi?.getSystemInfo ||
        !window.performanseApi?.getRestoreStatus ||
        !window.performanseApi?.getSystemCapabilities ||
        !window.performanseApi?.getLicenseConfig ||
        !window.performanseApi?.getSystemMetrics ||
        !window.performanseApi?.getSystemHistory ||
        !window.performanseApi?.getSystemProfile
      ) {
        return
      }

      try {
        const [info, restore, capabilityData, licenseConfigData, historyData, profileData] = await Promise.all([
          window.performanseApi.getSystemInfo(),
          window.performanseApi.getRestoreStatus(),
          window.performanseApi.getSystemCapabilities(),
          window.performanseApi.getLicenseConfig(),
          window.performanseApi.getSystemHistory(),
          window.performanseApi.getSystemProfile(),
        ])

        setSystemInfo(info ?? defaultSystemInfo)
        setRestoreStatus(restore ?? defaultRestoreStatus)
        setCapabilities(capabilityData ?? defaultCapabilities)
        setLicenseConfig(licenseConfigData ?? defaultLicenseConfig)
        setHistoryItems(Array.isArray(historyData) ? historyData : [])
        setProfile(profileData ?? defaultProfile)
      } catch {
        // Keep dashboard simple if local system data is unavailable.
      } finally {
        setBootReady(true)
      }
    }

    void bootLoad()
  }, [])

  async function loadSystemState() {
    if (
      !window.performanseApi?.getSystemInfo ||
      !window.performanseApi?.getRestoreStatus ||
      !window.performanseApi?.getSystemCapabilities ||
      !window.performanseApi?.getLicenseConfig ||
      !window.performanseApi?.getSystemHistory ||
      !window.performanseApi?.getSystemProfile
    ) {
      return
    }

    setSystemBusy(true)

    try {
      const [info, restore, capabilityData, licenseConfigData, historyData, profileData] = await Promise.all([
        window.performanseApi.getSystemInfo(),
        window.performanseApi.getRestoreStatus(),
        window.performanseApi.getSystemCapabilities(),
        window.performanseApi.getLicenseConfig(),
        window.performanseApi.getSystemHistory(),
        window.performanseApi.getSystemProfile(),
      ])

      setSystemInfo(info ?? defaultSystemInfo)
      setRestoreStatus(restore ?? defaultRestoreStatus)
      setCapabilities(capabilityData ?? defaultCapabilities)
      setLicenseConfig(licenseConfigData ?? defaultLicenseConfig)
      setHistoryItems(Array.isArray(historyData) ? historyData : [])
      setProfile(profileData ?? defaultProfile)
    } catch (error) {
      setSystemResult({ ok: false, summary: error?.message ?? 'Failed to load system state.', blocked: 0, skipped: 0, changed: 0 })
    } finally {
      setSystemBusy(false)
    }
  }

  function handleChangeView(viewId) {
    setActiveView(viewId)

    if (viewId === 'system') {
      void loadSystemState()
    }
  }

  async function handleOptimizeFps() {
    if (!window.performanseApi?.applyPlan || fpsBusy || !capabilities.canRunProOptimization) {
      return
    }

    setFpsBusy(true)
    setFpsResult(null)

    try {
      const result = await window.performanseApi.applyPlan(fpsPlan)
      setFpsResult(result)
      await loadSystemState()
    } catch (error) {
      setFpsResult({ ok: false, summary: formatErrorMessage(error, 'FPS optimization failed.'), blocked: 0, skipped: 0, changed: 0 })
    } finally {
      setFpsBusy(false)
    }
  }

  async function handleOptimizeDelay() {
    if (!window.performanseApi?.applyPlan || delayBusy || !capabilities.canRunProOptimization) {
      return
    }

    setDelayBusy(true)
    setDelayResult(null)

    try {
      const result = await window.performanseApi.applyPlan(delayPlan)
      setDelayResult(result)
      await loadSystemState()
    } catch (error) {
      setDelayResult({ ok: false, summary: formatErrorMessage(error, 'Delay optimization failed.'), blocked: 0, skipped: 0, changed: 0 })
    } finally {
      setDelayBusy(false)
    }
  }

  async function handleOptimizeNetwork() {
    if (!window.performanseApi?.applyPlan || networkBusy || !networkReady || !capabilities.canRunProOptimization) {
      return
    }

    const plan = buildNetworkPlan({
      internetType,
      connectionType,
      priority: networkPriority,
    })

    setNetworkBusy(true)
    setNetworkResult(null)

    try {
      const result = await window.performanseApi.applyPlan(plan)
      setNetworkResult(result)
    } catch (error) {
      setNetworkResult({ ok: false, summary: formatErrorMessage(error, 'Network optimization failed.'), blocked: 0, skipped: 0, changed: 0 })
    } finally {
      setNetworkBusy(false)
    }
  }

  async function handleRunCleaner() {
    if (!window.performanseApi?.runCleanup || cleanerBusy || !capabilities.canRunCleaner) {
      return
    }

    setCleanerBusy(true)
    setCleanerResult(null)

    try {
      const result = await window.performanseApi.runCleanup(cleanerMode)
      setCleanerResult(result)
      await loadSystemState()
    } catch (error) {
      setCleanerResult({ ok: false, summary: formatErrorMessage(error, 'Cleanup failed.'), blocked: 0, skipped: 0, changed: 0 })
    } finally {
      setCleanerBusy(false)
    }
  }

  async function handleRestoreSystem() {
    if (!window.performanseApi?.applyRestore || systemBusy || !capabilities.canRestore) {
      return
    }

    setSystemBusy(true)
    setSystemResult(null)

    try {
      const result = await window.performanseApi.applyRestore()
      setSystemResult(result)
      await loadSystemState()
    } catch (error) {
      setSystemResult({ ok: false, summary: formatErrorMessage(error, 'Restore failed.'), blocked: 0, skipped: 0, changed: 0 })
      setSystemBusy(false)
    }
  }

  async function handleActivateLicense() {
    if (!window.performanseApi?.activateLicense || licenseBusy) {
      return
    }

    setLicenseBusy(true)
    setLicenseResult(null)

    try {
      const result = await window.performanseApi.activateLicense(licenseInput)
      setLicenseResult(result)

      if (result?.ok) {
        setLicenseInput('')
        await loadSystemState()
      }
    } catch (error) {
      setLicenseResult({
        ok: false,
        message: formatErrorMessage(error, 'Activation failed.'),
      })
    } finally {
      setLicenseBusy(false)
    }
  }

  if (!bootReady) {
    return (
      <main className="activation-shell">
        <section className="activation-panel">
          <p className="activation-kicker">Performanse Tools</p>
          <h1>Loading</h1>
          <p className="activation-copy">Checking device and license state.</p>
        </section>
      </main>
    )
  }

  if (!licenseState?.activated) {
    return (
      <ActivationGate
        licenseState={licenseState}
        licenseConfig={licenseConfig}
        licenseInput={licenseInput}
        setLicenseInput={setLicenseInput}
        licenseBusy={licenseBusy}
        licenseResult={licenseResult}
        onActivate={handleActivateLicense}
      />
    )
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <p className="sidebar-label">Performanse Tools</p>
          <p className="sidebar-current">{currentLabel}</p>
        </div>

        <nav className="sidebar-nav">
          {views.map((view) => (
            <button
              key={view.id}
              type="button"
              className={`sidebar-link ${activeView === view.id ? 'active' : ''}`}
              onClick={() => handleChangeView(view.id)}
            >
              <span className="sidebar-link-text">{view.label}</span>
            </button>
          ))}
        </nav>
      </aside>

      <section className="content">
        <div className="page-head">
          <h1>{currentLabel}</h1>
        </div>
        {activeView === 'dashboard' ? (
          <div className="dashboard-panel">
            <div className="dashboard-shell">
              <article className="dashboard-card dashboard-main">
                <strong className="dashboard-title">{systemSummary}</strong>
                <p className="dashboard-copy">Current state and key machine details.</p>
                <div className="dashboard-stats">
                  {overviewItems.map((item) => (
                    <div key={item.label} className="overview-item">
                      <span className="overview-label">{item.label}</span>
                      <strong className="overview-value">{item.value}</strong>
                    </div>
                  ))}
                </div>
              </article>

              <div className="dashboard-side">
                <article className="dashboard-card dashboard-status">
                  <strong className="card-value">{latestStatus}</strong>
                </article>

                <article className="dashboard-card dashboard-status">
                  <div className="dashboard-stats dashboard-stats-compact">
                    {capabilityItems.map((item) => (
                      <div key={item.label} className="overview-item">
                        <span className="overview-label">{item.label}</span>
                        <strong className="overview-value">{item.value}</strong>
                      </div>
                    ))}
                  </div>
                  <CapabilityHint text={capabilities.summary} />
                </article>
              </div>
            </div>

            <article className="dashboard-card measurements-card">
              <div className="dashboard-stats dashboard-stats-compact">
                {sessionItems.map((item) => (
                  <div key={item.label} className="overview-item">
                    <span className="overview-label">{item.label}</span>
                    <strong className="overview-value">{item.value}</strong>
                  </div>
                ))}
              </div>
              <CapabilityHint text={latestStatus} />
            </article>

            <div className="dashboard-split">
              <article className="dashboard-card measurements-card">
                <div className="dashboard-stats dashboard-stats-compact">
                  {profileItems.map((item) => (
                    <div key={item.label} className="overview-item">
                      <span className="overview-label">{item.label}</span>
                      <strong className="overview-value">{item.value}</strong>
                    </div>
                  ))}
                </div>
                <CapabilityHint text={profile.guidanceSummary} />
                <GuidanceList title="Recommended" items={profile.recommendations.slice(0, 2)} tone="neutral" />
              </article>

              <article className="dashboard-card measurements-card">
                <GuidanceList title="Current risks" items={profile.warnings.slice(0, 3)} tone="warning" />
              </article>
            </div>
          </div>
        ) : null}
        {activeView === 'fps' ? (
          <div className="fps-layout">
            <article className="dashboard-card fps-main-card">
              <strong className="dashboard-title">What changes</strong>

              <div className="fps-highlight-list">
                {fpsHighlights.map((item) => (
                  <div key={item.label} className="overview-item">
                    <span className="overview-label">{item.label}</span>
                    <span className="overview-value">{item.value}</span>
                  </div>
                ))}
              </div>

              <PreApplySummary title="Before applying" items={fpsPreapply} />

              <button
                type="button"
                className="primary-button"
                onClick={handleOptimizeFps}
                disabled={fpsBusy || !capabilities.canRunProOptimization}
              >
                {fpsBusy ? 'Applying...' : 'Apply'}
              </button>
              <CapabilityHint text={getActionAvailabilityReason(capabilities, 'optimize')} />
            </article>

            <div className="fps-side">
              <article className="dashboard-card dashboard-status dashboard-status-compact">
                <strong className="card-value">Higher FPS</strong>
              </article>

              <article className="dashboard-card dashboard-status">
                <strong className="card-value">
                  {systemInfo.totalMemoryGb} GB / {systemInfo.cpus} threads
                </strong>
              </article>
            </div>

            {fpsResult ? (
              <article className="dashboard-card fps-result-card">
                <ActionResultCard result={fpsResult} fallbackText="FPS optimization finished." />
              </article>
            ) : null}
          </div>
        ) : null}
        {activeView === 'delay' ? (
          <div className="fps-layout">
            <article className="dashboard-card fps-main-card">
              <strong className="dashboard-title">What changes</strong>

              <div className="fps-highlight-list">
                {delayHighlights.map((item) => (
                  <div key={item.label} className="overview-item">
                    <span className="overview-label">{item.label}</span>
                    <span className="overview-value">{item.value}</span>
                  </div>
                ))}
              </div>

              <PreApplySummary title="Before applying" items={delayPreapply} />

              <button
                type="button"
                className="primary-button"
                onClick={handleOptimizeDelay}
                disabled={delayBusy || !capabilities.canRunProOptimization}
              >
                {delayBusy ? 'Applying...' : 'Apply'}
              </button>
              <CapabilityHint text={getActionAvailabilityReason(capabilities, 'optimize')} />
            </article>

            <div className="fps-side">
              <article className="dashboard-card dashboard-status dashboard-status-compact">
                <strong className="card-value">Lower input delay</strong>
              </article>

              <article className="dashboard-card dashboard-status">
                <strong className="card-value">
                  {systemInfo.totalMemoryGb} GB / {systemInfo.cpus} threads
                </strong>
              </article>
            </div>

            {delayResult ? (
              <article className="dashboard-card fps-result-card">
                <ActionResultCard result={delayResult} fallbackText="Delay optimization finished." />
              </article>
            ) : null}
          </div>
        ) : null}
        {activeView === 'network' ? (
          <div className="network-layout">
            <article className="dashboard-card network-main-card">
              <strong className="dashboard-title">Setup</strong>

              <div className="network-fields">
                <label className="field">
                  <span>Internet type</span>
                  <select value={internetType} onChange={(event) => setInternetType(event.target.value)}>
                    <option value="">-</option>
                    <option value="fiber">Fiber</option>
                    <option value="5g-home">5G home internet</option>
                    <option value="4g-home">4G home internet</option>
                    <option value="5g-phone">5G phone</option>
                    <option value="4g-phone">4G phone</option>
                  </select>
                </label>

                <label className="field">
                  <span>Connection</span>
                  <select
                    value={connectionType}
                    onChange={(event) => setConnectionType(event.target.value)}
                  >
                    <option value="">-</option>
                    <option value="lan">LAN</option>
                    <option value="wifi">Wi-Fi</option>
                  </select>
                </label>

                <label className="field">
                  <span>Priority</span>
                  <select
                    value={networkPriority}
                    onChange={(event) => setNetworkPriority(event.target.value)}
                  >
                    <option value="">-</option>
                    <option value="stable">Most stable</option>
                    <option value="ping">Lowest ping</option>
                  </select>
                </label>
              </div>

              <div className="network-footer">
                <PreApplySummary title="Before applying" items={networkPreapply} />

                <div className="network-strategy-card">
                  <strong className="network-strategy-title">{networkStrategy.title}</strong>
                  <p className="network-strategy-copy">{networkStrategy.summary}</p>
                  <div className="network-strategy-grid">
                    <div className="guidance-card guidance-neutral">
                      <span className="guidance-title">What it aims for</span>
                      <div className="guidance-list">
                        {networkStrategy.focus.map((item) => (
                          <p key={item} className="guidance-item">{item}</p>
                        ))}
                      </div>
                    </div>
                    <div className="guidance-card guidance-warning">
                      <span className="guidance-title">What to expect</span>
                      <div className="guidance-list">
                        {networkStrategy.tradeoffs.map((item) => (
                          <p key={item} className="guidance-item">{item}</p>
                        ))}
                      </div>
                    </div>
                  </div>
                  <CapabilityHint text={networkStrategy.fit} />
                </div>

                {networkGuidanceItems.length ? (
                  <div className="network-sample-card">
                    <GuidanceList title="For this device" items={networkGuidanceItems} tone="neutral" />
                  </div>
                ) : null}

                <div className="network-pills">
                  {networkSummary.map((item) => (
                    <div key={item.label} className="network-pill">
                      <span className="overview-label">{item.label}</span>
                      <strong className="overview-value">{item.value}</strong>
                    </div>
                  ))}
                  <div className="network-pill">
                    <span className="overview-label">Main focus</span>
                    <strong className="overview-value">
                      {networkPriority ? (networkPriority === 'stable' ? 'Stability' : 'Latency') : '-'}
                    </strong>
                  </div>
                </div>

                <button
                  type="button"
                  className="primary-button"
                  onClick={handleOptimizeNetwork}
                  disabled={networkBusy || !networkReady || !capabilities.canRunProOptimization}
                >
                  {networkBusy ? 'Applying...' : 'Apply'}
                </button>
                <CapabilityHint
                  text={
                    !networkReady
                      ? 'Choose all three options first.'
                      : getActionAvailabilityReason(capabilities, 'optimize')
                  }
                />
              </div>
            </article>

            {networkResult ? (
              <article className="dashboard-card network-result-card">
                <ActionResultCard result={networkResult} fallbackText="Network optimization finished." />
              </article>
            ) : null}
          </div>
        ) : null}
        {activeView === 'cleaner' ? (
          <div className="network-layout">
            <article className="dashboard-card network-main-card">
              <strong className="dashboard-title">Cleanup mode</strong>

              <div className="network-fields cleaner-fields">
                <label className="field">
                  <span>Mode</span>
                  <select value={cleanerMode} onChange={(event) => setCleanerMode(event.target.value)}>
                    <option value="gentle">Gentle</option>
                    <option value="normal">Normal</option>
                    <option value="aggressive">Aggressive</option>
                  </select>
                </label>
              </div>

              <div className="network-footer">
                <PreApplySummary title="Before applying" items={cleanerPreapply} />

                <div className="network-strategy-card">
                  <strong className="network-strategy-title">
                    {cleanerMode === 'gentle'
                      ? 'Light session cleanup'
                      : cleanerMode === 'normal'
                        ? 'Balanced session cleanup'
                        : 'Deep session cleanup'}
                  </strong>
                  <p className="network-strategy-copy">
                    {cleanerMode === 'gentle'
                      ? 'Keeps the cleanup soft and focuses on the least important background helpers.'
                      : cleanerMode === 'normal'
                        ? 'Targets the most common background distractions without pushing too far.'
                        : 'Pushes harder on non-essential background apps before a focused gaming session.'}
                  </p>
                  <div className="network-pills cleaner-pills">
                    {cleanerPreviewItems.map((item) => (
                      <div key={item.label} className="network-pill">
                        <span className="overview-label">{item.label}</span>
                        <strong className="overview-value">{item.value}</strong>
                      </div>
                    ))}
                  </div>
                  <GuidanceList title="How it behaves" items={cleanerGuidanceItems} tone="neutral" />
                </div>

                <div className="network-pills cleaner-pills">
                  {cleanerSummary.map((item) => (
                    <div key={item.label} className="network-pill">
                      <span className="overview-label">{item.label}</span>
                      <strong className="overview-value">{item.value}</strong>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  className="primary-button"
                  onClick={handleRunCleaner}
                  disabled={cleanerBusy || !capabilities.canRunCleaner}
                >
                  {cleanerBusy ? 'Cleaning...' : 'Run cleaner'}
                </button>
                <CapabilityHint text={getActionAvailabilityReason(capabilities, 'cleaner')} />
              </div>
            </article>

            {cleanerResult ? (
              <article className="dashboard-card network-result-card">
                <ActionResultCard result={cleanerResult} fallbackText="Cleanup finished." />
              </article>
            ) : null}
          </div>
        ) : null}
        {activeView === 'system' ? (
          <div className="network-layout">
            <div className="dashboard-shell">
              <article className="dashboard-card dashboard-main">
                <strong className="dashboard-title">Info</strong>
                <div className="system-grid">
                  <div className="system-row">
                    <span>Platform</span>
                    <strong>{systemInfo.platform}</strong>
                  </div>
                  <div className="system-row">
                    <span>Windows version</span>
                    <strong>{systemInfo.release}</strong>
                  </div>
                  <div className="system-row">
                    <span>Architecture</span>
                    <strong>{systemInfo.arch}</strong>
                  </div>
                  <div className="system-row">
                    <span>CPU threads</span>
                    <strong>{systemInfo.cpus}</strong>
                  </div>
                  <div className="system-row">
                    <span>Memory</span>
                    <strong>{systemInfo.totalMemoryGb} GB</strong>
                  </div>
                  <div className="system-row">
                    <span>Device ID</span>
                    <strong>{systemInfo.deviceId}</strong>
                  </div>
                </div>
              </article>

              <div className="dashboard-side">
                <article className="dashboard-card dashboard-status">
                  <div className="system-grid">
                    <div className="system-row">
                      <span>Windows host</span>
                      <strong>{systemInfo.isWindows ? 'Yes' : 'No'}</strong>
                    </div>
                    <div className="system-row">
                      <span>Restore snapshot</span>
                      <strong>{restoreStatus.hasRestorePoint ? 'Available' : 'Missing'}</strong>
                    </div>
                    <div className="system-row">
                      <span>Host name</span>
                      <strong>{systemInfo.hostname}</strong>
                    </div>
                  </div>
                </article>

                <article className="dashboard-card dashboard-status">
                  {latestHistoryItem ? (
                    <div className="system-grid">
                      <div className="system-row">
                        <span>Action</span>
                        <strong>{latestHistoryItem.action}</strong>
                      </div>
                      <div className="system-row">
                        <span>When</span>
                        <strong>{formatHistoryTime(latestHistoryItem.timestamp)}</strong>
                      </div>
                      <div className="system-row">
                        <span>Status</span>
                        <strong>{latestHistoryItem.status}</strong>
                      </div>
                    </div>
                  ) : (
                    <CapabilityHint text="No actions recorded yet." />
                  )}
                </article>

                {restoreSnapshotMeta.length ? (
                  <article className="dashboard-card dashboard-status dashboard-status-compact">
                    <div className="system-grid">
                      {restoreSnapshotMeta.map((item) => (
                        <div key={item.label} className="system-row">
                          <span>{item.label}</span>
                          <strong>{item.value}</strong>
                        </div>
                      ))}
                    </div>
                  </article>
                ) : null}

                <article className="dashboard-card dashboard-status">
                  <PreApplySummary title="Restore summary" items={systemPreapply} />
                </article>

                <article className="dashboard-card dashboard-status">
                  <div className="system-grid">
                    {systemControlItems.map((item) => (
                      <div key={item.label} className="system-row">
                        <span>{item.label}</span>
                        <strong>{item.value}</strong>
                      </div>
                    ))}
                  </div>
                </article>

                <article className="dashboard-card dashboard-status">
                  <div className="system-grid">
                    {licenseItems.map((item) => (
                      <div key={item.label} className="system-row">
                        <span>{item.label}</span>
                        <strong>{item.value}</strong>
                      </div>
                    ))}
                  </div>
                  <div className="system-grid">
                    {licenseConfigItems.map((item) => (
                      <div key={item.label} className="system-row">
                        <span>{item.label}</span>
                        <strong>{item.value}</strong>
                      </div>
                    ))}
                  </div>
                  <CapabilityHint text={capabilities.licenseMessage || capabilities.summary} />
                </article>

                <article className="dashboard-card dashboard-status">
                  <div className="system-grid">
                    {systemProfileItems.map((item) => (
                      <div key={item.label} className="system-row">
                        <span>{item.label}</span>
                        <strong>{item.value}</strong>
                      </div>
                    ))}
                  </div>
                  <CapabilityHint text={profile.guidanceSummary} />
                </article>

                <article className="dashboard-card dashboard-status dashboard-status-compact">
                  <button
                    type="button"
                    className="primary-button"
                    onClick={handleRestoreSystem}
                    disabled={systemBusy || !capabilities.canRestore}
                  >
                    {systemBusy ? 'Working...' : 'Restore'}
                  </button>
                  <CapabilityHint text={getActionAvailabilityReason(capabilities, 'restore')} />
                </article>

              </div>
            </div>

            {systemResult ? (
              <article className="dashboard-card network-result-card">
                <ActionResultCard result={systemResult} fallbackText="Restore finished." />
              </article>
            ) : null}
          </div>
        ) : null}
      </section>
    </main>
  )
}

export default App
