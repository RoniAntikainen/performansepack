# FrameCore QA Matrix

This document is the working QA checklist for FrameCore.

The goal is simple:

- every action should be understandable
- every blocked state should make sense
- partial failures should not crash the app
- restore should be safe and predictable
- the UI should stay clean in both basic and advanced detail modes

## 1. Test Environments

Use these environments before calling a release stable.

| Environment | Priority | Why it matters |
| --- | --- | --- |
| Windows desktop, LAN, activated Pro | Required | Main optimization path |
| Windows desktop, Wi-Fi, activated Pro | Required | Network and device guidance path |
| Windows laptop, Wi-Fi, activated Pro | Required | Profile enforcement and heat-sensitive recommendations |
| Windows desktop, activated Basic | Required | Cleaner and restore gating |
| Windows desktop, not activated | Required | Locked states and activation UX |
| Non-Windows host | Required | Read-only fallback and blocked actions |
| Windows desktop, activated Elite | Recommended | Elite gating and advanced plan checks |

## 2. Release Gates

Do not ship unless all of these are true.

- app launches without uncaught startup errors
- sidebar navigation works on every page
- no page feels broken in `Basic` details mode
- `Advanced` details mode only reveals more info and does not change action behavior
- every action result returns a readable summary
- partial failures show skipped or blocked items instead of breaking the flow
- restore never appears available without a valid snapshot
- activation status is visible and understandable from the System page

## 3. Smoke Test

Run this first on every serious test session.

1. Launch the app.
2. Open `Dashboard`, `FPS`, `Delay`, `Network`, `Process Cleaner`, and `System`.
3. Toggle `Details` between `Basic` and `Advanced`.
4. Confirm every page still renders cleanly.
5. Confirm no action buttons are visually broken or permanently loading.
6. Confirm System page shows activation, restore, and machine info without layout issues.

## 4. Functional Matrix

### Dashboard

| Test | Expected result |
| --- | --- |
| Open dashboard in `Basic` mode | Overview stays compact and readable |
| Open dashboard in `Advanced` mode | Extra cards appear without layout breakage |
| No history yet | Recent activity area stays graceful or hidden depending on mode |
| Metrics unavailable | `Live state` shows readable fallback text |

### FPS

| Test | Expected result |
| --- | --- |
| Run FPS optimize with valid Pro access | Action completes and result card appears |
| Run while restore snapshot already exists | Action is blocked with clear restore-first message |
| Run while not activated | Action is blocked cleanly |
| Run on non-Windows | Action stays unavailable and does not crash |

### Delay

| Test | Expected result |
| --- | --- |
| Run Delay optimize with valid Pro access | Action completes and result card appears |
| Trigger partial skip case | Result says skipped items, app remains usable |
| Run on unsupported host | Action remains blocked cleanly |

### Network

| Test | Expected result |
| --- | --- |
| Leave one selector empty | Apply stays blocked and asks to choose all options |
| Select internet, connection, priority | Strategy summary updates clearly |
| Run optimization with Pro access | Result appears and network page remains stable |
| Refresh live sample in `Advanced` mode | Sample updates or shows fallback without crashing |
| Wi-Fi profile | Guidance avoids unrealistic promises |
| LAN + fiber + ping priority | Strategy shifts toward latency-focused wording |

### Process Cleaner

| Test | Expected result |
| --- | --- |
| Change mode between Gentle, Normal, Aggressive | Preview updates correctly |
| Run cleaner with Basic access | Action completes and result summary appears |
| Protected launcher case | Protected apps are described as protected, not failed |
| Some targets already closed | Result shows already-correct / skipped style info |

### System / Restore / Activation

| Test | Expected result |
| --- | --- |
| No restore snapshot exists | Restore shows unavailable / missing state clearly |
| Valid snapshot exists | Snapshot metadata, source, preview, and covered areas appear |
| Run restore successfully | Restore result is shown and snapshot clears afterwards |
| Corrupt or invalid restore snapshot | Restore is blocked safely and stale snapshot is cleared |
| Not activated | Activation card explains state and shows input |
| Valid activation key | Activation succeeds and System view refreshes |
| Invalid activation key | Failure is shown without breaking the page |

## 5. License and Gating Matrix

### Locked

- optimize actions unavailable
- cleaner unavailable
- restore unavailable
- activation card visible
- messages use activation language, not vague technical wording

### Basic

- cleaner available
- restore available only when snapshot exists
- Pro optimization unavailable
- tier messaging says why action is blocked

### Pro

- FPS, Delay, Network available
- cleaner available
- restore available when snapshot exists
- Elite-only analysis still blocked where required

### Elite

- all current app actions available
- no lower-tier warning appears incorrectly

## 6. Restore Safety Matrix

These tests matter more than visual polish.

| Scenario | Expected result |
| --- | --- |
| Apply optimization with no existing snapshot | Snapshot is created first |
| Apply optimization with existing valid snapshot | New optimization is blocked until restore |
| Restore with valid snapshot | Returns structured success or partial result |
| Restore with partially invalid state | Skips bad parts and reports them |
| Restore with fully invalid state | Blocks safely and clears bad snapshot |
| Non-Windows restore path | Returns blocked result, not crash |

## 7. Partial Failure Matrix

Verify that command failures degrade gracefully.

| Scenario | Expected result |
| --- | --- |
| One PowerShell command fails during optimize | Result becomes partial or skipped, app continues |
| One restore command fails | Result becomes partial, snapshot handling stays sane |
| Sampling command fails | Network sample shows fallback summary |
| System info fetch fails | UI keeps previous or default values, no white screen |

## 8. UI Integrity Checks

Check these after every meaningful UI change.

- no card should overflow awkwardly on normal desktop width
- System page should still be readable in `Basic` mode
- `Advanced` mode should add depth, not clutter the default view
- buttons should never stay in loading state after an exception
- result cards should not disappear after state refresh unless intentionally reset
- labels should remain consistent: `Latest result`, `Recent activity`, `Device guidance`, `Main focus`

## 9. Local Verification Already Done

These have already been repeatedly verified in the current workspace.

- `npm run build`
- `npm run lint`
- UI structure compiles after Dashboard, System, restore preview, advanced details, and activation changes
- Electron main process code passes syntax checks during earlier iterations

## 10. Must Be Verified On Real Windows

These cannot be fully trusted from the current development environment alone.

- actual PowerShell optimization execution
- actual restore snapshot creation and restore application
- netsh and ping sampling behavior
- process cleaner behavior against real running apps
- device profile accuracy on laptop vs desktop
- license activation flow against real packaged app behavior

## 11. Suggested Test Session Order

Use this order to keep testing efficient.

1. Non-Windows smoke check
2. Windows locked-state pass
3. Windows Basic pass
4. Windows Pro LAN pass
5. Windows Pro Wi-Fi pass
6. Windows laptop thermal-sanity pass
7. Restore corruption and partial-failure pass
8. Final UI and wording pass

## 12. Bug Severity Rules

### Release blocking

- app crash
- white screen
- restore shown as available when invalid
- action executes when tier should block it
- action gets stuck loading
- activation breaks System page

### High priority

- wrong result summary
- snapshot metadata misleading or stale
- live sample UI breaks layout
- advanced details mode hides important required info

### Medium priority

- awkward wording
- spacing or alignment issue
- stale secondary stats after action

## 13. Pass Record Template

Copy this section for each real QA run.

```md
Date:
Tester:
Environment:
App version:

Smoke:
- Pass / Fail

Pages tested:
- Dashboard:
- FPS:
- Delay:
- Network:
- Process Cleaner:
- System:

Restore:
- Snapshot creation:
- Restore apply:
- Invalid snapshot handling:

License:
- Locked:
- Activation:
- Tier gating:

Notes:
- 

Bugs found:
- 
```
