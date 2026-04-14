# FrameCore Master Plan

This document is the detailed product, UX, technical, and strategic plan for making FrameCore better than tools like Process Lasso, ParkControl, and ISLC.

This is not a "more tweaks" plan.
This is a "better product" plan.

FrameCore wins only if it becomes:

- easier to understand than the old tools
- safer to use than the old tools
- more coherent than the old tools
- more transparent than the old tools
- more useful to normal players than the old tools

If FrameCore only becomes prettier, it will not win.
If FrameCore only adds more tweaks, it will not win.
If FrameCore becomes the tool users trust most quickly, it can win.

## 1. Product Thesis

### Core product idea

FrameCore should be a clean Windows performance tuning app for players who want:

- lower friction
- better system hygiene
- more stable gaming sessions
- safer changes
- clear explanations

FrameCore should not try to be:

- a giant process manager
- a benchmark suite
- a registry editor
- a driver manager
- a placebo "FPS booster"
- a fake RAM cleaner

FrameCore should become:

- a guided tuning companion
- a session preparation tool
- a safe optimization layer
- a restore-first tuning app
- a trustworthy control panel for common gaming-focused Windows changes

### What the user should feel

When a user opens FrameCore, the reaction should be:

- `I understand this immediately`
- `This looks calm and intentional`
- `It explains what it is doing`
- `It does not feel risky`
- `If something goes wrong, I can undo it`

That emotional reaction is part of the product.
The competitors often fail exactly there.

## 2. How FrameCore Actually Beats Competitors

FrameCore does not need to beat every competitor at every category.
It needs to beat them in total usefulness for the target user.

### The target user

The primary user is not a Windows internals nerd.
The primary user is:

- a gamer
- a power user who wants practical results
- someone who wants cleaner sessions and fewer background annoyances
- someone who does not want to manually edit registry values
- someone who still wants more trust and clarity than "one-click booster" apps provide

### The strategic advantage

Process Lasso wins on depth.
ParkControl wins on focus.
ISLC wins on simplicity and reputation in one niche.

FrameCore should win on combination:

- cleaner UX than all of them
- safer restore story than all of them
- better plain-language explanations than all of them
- stronger guided flow than all of them
- more coherent cross-category tuning than all of them

### One-sentence positioning

FrameCore should become:

`The clearest and safest Windows gaming tuning app for people who want real control without old-school utility complexity.`

## 3. Competitor Breakdown

## Process Lasso

### Why users respect it

- deep process control
- persistent automation
- mature CPU and priority management
- long history
- technical credibility

### Why many normal users bounce off it

- feels dense
- feels technical first, friendly second
- exposes far more control than many users actually want
- looks like a utility more than a product

### How FrameCore can beat it

- do not copy the UI density
- do not copy the process-manager-first model
- beat it on explainability
- beat it on guided presets
- beat it on restore confidence
- beat it on reducing decision fatigue

### Where FrameCore should not try to compete directly

- per-process rule complexity
- massive advanced process workflows
- extremely granular scheduler/policy tooling

That is not the right battle.

## ParkControl

### Why it works

- narrow scope
- obvious purpose
- practical settings
- low confusion

### Why it is limited

- solves one category
- not a broader gaming preparation environment
- not a modern cross-domain system tuning app

### How FrameCore can beat it

- make each page feel just as focused
- never let breadth create mush
- keep each page opinionated and clear
- combine several categories without losing clarity

### Risk

If FrameCore becomes broader but blurrier, ParkControl still feels better in its niche.

## ISLC

### Why people keep recommending it

- tiny
- direct
- one clear problem
- practical reputation

### Why it does not own the whole category

- narrow scope
- old-tool vibe
- not much product scaffolding
- not much session intelligence

### How FrameCore can beat it

- provide multiple useful categories without clutter
- add measurement and before/after state
- keep the same feeling of directness
- avoid becoming bloated

### Risk

If FrameCore becomes verbose, heavy, or too abstract, ISLC still wins in perceived usefulness.

## 4. Core Product Principles

These principles should drive every feature decision.

## Principle 1: Safety before power

If a feature is powerful but hard to recover from, it is not ready.

## Principle 2: Explain before applying

The user should understand what is about to happen before pressing `Apply`.

## Principle 3: Show what actually happened

Never present a vague success state when the result was partial, blocked, or mostly skipped.

## Principle 4: Stay calm

The app should feel controlled, minimal, and non-hype.

## Principle 5: Scope beats sprawl

A focused feature beats a messy page with 20 toggles.

## Principle 6: Measure when possible

If the app cannot prove improvement, it should describe the settings change honestly instead of implying a gain.

## Principle 7: Device-aware by default

A laptop, desktop, Wi-Fi-only setup, and low-memory machine should not be treated the same way.

## 5. The Biggest Gaps Right Now

These are the actual gaps between the current app and a genuinely strong product.

## Gap A: Trust is not fully operationalized

The app is already visually calmer than many competitors, but trust is not yet deeply implemented.

### Current symptoms

- result handling is still mostly string-based
- restore safety has edge-case flaws
- blocked actions are not always clearly treated as blocked
- the user cannot easily inspect exactly what changed

### What this causes

- lower confidence
- weaker product feel
- harder debugging
- reduced sense of control

## Gap B: Pages are clear, but not yet complete features

The app has good structure:

- Dashboard
- FPS
- Delay
- Network
- Process Cleaner
- System

But several pages still feel like:

- explanatory shell
- button
- result box

That is a solid start, but not enough to beat mature tools.

## Gap C: The app does not yet produce enough measurable value

Without measurement or before/after state, users can feel:

- settings changed, but did anything actually improve?

That uncertainty is dangerous for this category.

## Gap D: The product story is implied, not fully explicit

FrameCore has a good direction, but the app still needs a stronger internal product model:

- what each page is for
- who each page is for
- what exactly each page changes
- what the user should expect afterward

## 6. What "Better Than The Others" Actually Means

FrameCore does not need to be the most technical app.
It needs to score higher in the categories that matter to real users.

### Success categories

- clarity
- perceived safety
- actual safety
- undoability
- transparency
- ease of use
- consistency
- practical value
- measured feedback

### Winning definition

FrameCore is better when a normal user prefers using it over the alternatives after first contact and after real usage.

That means:

- first-use appeal
- low confusion
- low fear
- useful actions
- easy rollback
- believable results

## 7. Detailed Product Direction By Area

## Dashboard

### Current role

The dashboard is the orientation screen.

### Desired role

The dashboard should become the answer to:

- What is my current state?
- What can I do here?
- What is currently safe or available?
- What changed last?

### Must include

- current system state summary
- restore availability
- device profile summary
- current capability summary
- last action summary
- latest measurement snapshot

### Should not include

- clutter
- too many small cards
- fake "quick actions"
- marketing copy

### Better dashboard structure

Recommended sections:

1. Overview
2. Current state
3. Last action
4. Capability status
5. Restore status

### Example data points

- platform
- CPU threads
- RAM
- connection type
- active power mode
- restore snapshot available or not
- last optimization page used
- last result type

## FPS Page

### Product promise

This page should clearly mean:

`Apply settings that support steadier game performance and reduce common Windows-side interruptions.`

### Must explain

- touches power behavior
- touches Game Mode / DVR related settings
- may reduce visual extras
- may adjust system responsiveness related settings

### Must not imply

- guaranteed FPS increase
- magical GPU improvements
- universal gain on all systems

### Better page structure

1. What this changes
2. Best for
3. What it will not touch
4. Apply summary
5. Result summary

### Example content blocks

- `Power behavior`
- `Game capture and overlays`
- `Background interference`
- `System responsiveness`

### Best-for notes

- desktops
- plugged-in gaming sessions
- users who want fewer Windows interruptions

### Warning conditions

- laptop on battery
- integrated-only graphics
- high thermal risk profile

## Delay Page

### Product promise

This page should mean:

`Apply settings that reduce common input-side friction and make Windows feel more responsive during play.`

### Must explain

- mouse acceleration changes
- keyboard repeat behavior changes
- foreground responsiveness changes
- shell delay changes

### Must avoid

- implying reduced network latency
- implying lower engine-level input lag
- promising competitive advantage claims

### Better page structure

1. Input behavior
2. Responsiveness behavior
3. Suitable use cases
4. Potential tradeoffs
5. Apply and result

### Tradeoffs to mention

- some users may prefer default mouse behavior
- more aggressive shell/input settings may feel unfamiliar

## Network Page

### Product promise

This page should mean:

`Choose a network profile that fits your connection and your priority: stability or lower latency.`

### This page has the highest potential to feel smart

Because the user already gives:

- internet type
- connection type
- priority

That creates a perfect guided profile system.

### Must explain

- the app is selecting safe tuning choices for the chosen connection
- stability and ping are different goals
- Wi-Fi and cellular setups need different handling than LAN fiber

### Must show before apply

- selected environment
- selected priority
- resulting strategy summary

### Example strategy summary

- `Safer for Wi-Fi`
- `Favors stable packet flow`
- `Avoids aggressive settings on mobile internet`

### Better result output

- `Network profile applied`
- `4 settings changed`
- `1 network setting was skipped`
- `Profile chosen: Wi-Fi / 5G home / stability`

### Future strength

The network page could become one of the most differentiating parts of the app if it feels:

- guided
- understandable
- honest
- device-aware

## Process Cleaner

### Product promise

This page should mean:

`Temporarily reduce background noise from non-essential processes before a gaming session.`

### The biggest danger here

Process cleaner tools often feel sketchy because users fear the app will kill something important.

### Must explain

- this is session cleanup
- what categories are targeted
- what is preserved
- what is protected

### Must show categories

- communication apps
- sync helpers
- overlays
- browsers in aggressive mode
- protected launchers when a game is active

### Should add

- estimated impact level
- category counts
- kill candidates preview

### Best result output

- `12 background items closed`
- `3 protected items were left running`
- `2 items were already not running`

That feels much more mature than generic cleanup language.

## System Page

### Product promise

This page should mean:

`Inspect machine state, restore status, and what FrameCore has done.`

### This page is the trust center

It should become the most confidence-building area in the whole product.

### Must include

- restore status
- snapshot created time
- snapshot coverage
- platform and device info
- last action metadata
- last change summary
- current capability summary

### Future upgrade

Add a `history` section here or link to it from here.

## 8. Trust Architecture

Trust must not be treated as text styling.
It must exist in the product architecture.

### Trust layer 1: Before apply

Show:

- what will change
- what categories are affected
- why the app recommends the setting
- if a restore snapshot will be used or updated

### Trust layer 2: During apply

Show:

- working state
- current action
- no fake progress bars
- if possible, action grouping

### Trust layer 3: After apply

Show:

- changed count
- skipped count
- already-correct count
- blocked count
- restore availability

### Trust layer 4: Ongoing visibility

Show:

- what last happened
- when it happened
- whether it can be undone

## 9. Structured Result System

This is one of the highest-value technical/product improvements.

Current string-based statuses are a good temporary layer, but long-term FrameCore should use structured action results.

### Recommended backend result shape

```json
{
  "ok": true,
  "status": "partial",
  "action": "network_apply",
  "summary": "Network profile applied",
  "changed": 4,
  "alreadyCorrect": 2,
  "skipped": 1,
  "blocked": 0,
  "restoreSnapshotCreated": true,
  "groups": [
    {
      "name": "Network",
      "changed": 3,
      "skipped": 1
    },
    {
      "name": "System",
      "changed": 1,
      "skipped": 0
    }
  ],
  "details": [
    {
      "kind": "changed",
      "area": "Network",
      "label": "TCP heuristics",
      "message": "Disabled"
    },
    {
      "kind": "skipped",
      "area": "Network",
      "label": "RSS",
      "message": "Not supported on this device"
    }
  ]
}
```

### Benefits

- easier UI rendering
- easier history
- easier logging
- easier testing
- easier support/debugging
- more trustworthy output

### UI model

Render results in 3 layers:

1. summary
2. counters
3. optional detail rows

## 10. Measurement Strategy

This is the second major differentiator after trust.

### Why measurement matters

Without measurement, an optimizer app can easily feel like:

- a tweak launcher
- a placebo product
- a settings randomizer

### What measurement should do

- show system state
- show lightweight before/after comparison
- avoid fake precision
- stay fast and lightweight

### Good first measurements

- total RAM
- memory in use
- standby memory if accessible
- current process count
- current overlay process count
- current sync process count
- CPU usage snapshot
- average ping sample
- jitter sample

### Later measurements

- packet loss sample
- timer resolution state
- active power plan details
- session-specific deltas

### Measurement UX rules

- show small but useful numbers
- avoid giant benchmark theatre
- avoid over-claiming meaning
- show when a number is only a snapshot

### Example labels

- `Current ping sample`
- `Background process count`
- `Overlay activity`
- `Power mode`
- `Memory pressure`

## 11. Device-Aware Recommendation System

FrameCore already has the beginning of this idea.
This should become a flagship capability.

### Inputs that matter

- desktop vs laptop
- battery present
- memory class
- GPU type
- network adapter type
- storage profile
- startup pressure
- overlay presence
- sync process presence

### Outputs that should exist

- warnings
- safer defaults
- downgraded risky settings
- best-fit recommendations
- category-specific hints

### Important UX rule

Never silently override a plan without telling the user.

Instead say:

- `Adjusted for this device`
- `Safer power behavior selected for laptop profile`
- `Aggressive network options reduced for Wi-Fi`

### Ideal recommendation categories

- safe
- recommended
- caution
- not advised

## 12. Restore System Plan

Restore is not a side feature.
Restore is one of the biggest reasons users may trust FrameCore at all.

### Current restore goals

- save enough state before applying meaningful changes
- offer one clear undo path
- avoid fake restore availability
- avoid losing restore state too early

### Required improvements

- restore availability must be based on valid restore content, not only file existence
- restore snapshot must not be deleted after partial restore
- restore result must clearly say whether it fully completed
- restore coverage should be visible in UI

### Recommended restore metadata

- createdAt
- source page
- source plan type
- categories covered
- estimated scope
- platform
- restore validity

### Future restore versions

Version 1:
- one active snapshot
- clear snapshot metadata

Version 2:
- small restore history
- labeled restore entries

Version 3:
- selective restore by category

Selective restore is powerful, but should only come after the current simple model is rock-solid.

## 13. Capability-Aware UI

The backend already knows important capability data.
The UI should use it more aggressively.

### The UI should know before click

- is this action available?
- is this Windows?
- is restore available?
- is this tier allowed?
- is the device profile risky for this action?

### UI behaviors to add

- disable controls when unavailable
- short reason text under the control
- dashboard capability box
- action-specific notes

### Example messages

- `Unavailable on this device`
- `Requires Pro tier`
- `Restore snapshot not available`
- `Laptop profile detected`

### Product value

This reduces failed interactions and makes the app feel deliberate.

## 14. UX Writing Standard

This category matters more than most people think.

The existing competitors often fail by being:

- too technical
- too empty
- too hype-heavy

FrameCore should be:

- plain
- calm
- direct
- specific

### Voice rules

- do not oversell
- do not use gamer-hype language
- do not promise outcomes you cannot measure
- do not bury important meaning in jargon

### Prefer

- `What it changes`
- `Best for`
- `May be skipped on some systems`
- `Restore available`
- `4 settings changed`

### Avoid

- `Max boost`
- `Ultimate FPS mode`
- `Insane latency reduction`
- `AI tuned`
- `Turbo gaming profile`

## 15. Visual/Product Design Direction

The visual language should support trust.

### Keep

- minimal app-like framing
- black/white/neutral palette
- clear spacing
- strong typography hierarchy
- low visual noise

### Avoid

- flashy gradients everywhere
- fake premium effects
- gaming RGB style
- too many tiny widgets
- crowded dashboards

### Design goal

The app should look like a serious utility product, not a promo page and not a hacker tool.

## 16. Technical Architecture Improvements

To become a strong product, the internal structure also needs to mature.

## Backend improvements

### Move away from mostly string-only result flow

Introduce structured results from the main process.

### Add action taxonomy

Each action should identify:

- page
- action type
- categories touched
- settings attempted
- settings changed
- settings skipped

### Add detail normalization

Normalize low-level command outcomes into:

- changed
- already_correct
- skipped
- blocked
- failed

### Add event or history persistence

Store recent actions locally:

- timestamp
- page
- result summary
- counts
- restore relation

## Frontend improvements

### Add state model per action

Instead of:

- idle
- busy
- string result

Use:

- idle
- busy
- result object
- blocked state
- partial state

### Add reusable UI components

- result summary card
- counter group
- preflight summary card
- capability notice
- measurement strip
- history item

## 17. History System

This is one of the strongest modern features FrameCore can add.

### Why history matters

Optimizer tools often feel opaque.
History fixes opacity.

### History should track

- timestamp
- page
- action name
- summary
- changed count
- skipped count
- blocked count
- restore snapshot relation
- device-adjusted flag

### UI placement

First version:
- dashboard recent activity block

Second version:
- dedicated history area under System

### Why this is strategically strong

It makes the app feel modern, operational, and serious.
Older utility apps often do not present this cleanly.

## 18. Feature Boundaries

Winning products say no to bad features.

### Good features

- structured results
- measurement panels
- capability-aware UI
- restore improvements
- history
- profile-aware recommendations
- category previews

### High-risk features

- giant advanced settings panels
- too many manual toggles
- always-on background daemons
- extra “optimizer” modes without clear purpose

### Features to avoid entirely

- fake RAM freeing claims
- auto-optimization on startup without consent
- snake-oil benchmarking claims
- dramatic “one-click boost” language
- bloated side modules unrelated to the core product

## 19. Licensing and Business Decision

The current licensing model is acceptable only if treated as light local gating.

### Reality check

If the signing secret ships in the app, it is not strong protection.

### Decision path

If monetization is light or experimental:

- keep current local gating temporarily

If monetization becomes important:

- move signing and entitlement off-device
- use a proper verification flow
- separate UI messaging from real entitlement logic

### Important product point

Licensing should never damage trust.

Bad licensing UX can make a trustworthy utility feel cheap.

## 20. Validation and QA Strategy

This category is critical because FrameCore changes system-level behavior.

### Test classes

- desktop Windows machine
- laptop Windows machine
- low-memory system
- integrated-GPU system
- Wi-Fi only system
- LAN/fiber system
- non-Windows development host

### Test focus

- correct blocked states
- restore creation
- restore validity
- partial failure handling
- history logging
- measurement capture
- UI clarity under skipped results

### Required QA philosophy

Do not only test "happy path applied successfully."
Test:

- missing privileges
- unsupported settings
- partial applies
- repeated apply attempts
- restore after partial result
- restore on stale snapshot

## 21. Roadmap

## Phase 1: Correctness and Trust Foundation

Goal:
make the app safe and honest.

### Deliverables

- fix restore clearing after partial restore
- fix false restore availability on non-Windows
- make UI handle `ok: false` properly
- introduce structured result model in backend
- introduce structured result UI in frontend
- show clear blocked / partial / success states

### Exit criteria

- no action appears successful when blocked
- restore is never falsely shown as available
- restore is never cleared after partial failure
- every page can render a structured result

## Phase 2: Product Clarity

Goal:
make every page feel like a complete feature.

### Deliverables

- pre-apply summaries
- clearer page-specific explanation blocks
- grouped result summaries
- capability-aware notices
- page-level best-for and caution notes

### Exit criteria

- every page answers what it changes
- every page answers who it is for
- every page answers what the likely tradeoff is

## Phase 3: Measurable Value

Goal:
make the app feel useful beyond merely changing settings.

### Deliverables

- measurement strip
- before/after snapshots
- basic ping and jitter sampling
- process count and memory state
- active power state visibility

### Exit criteria

- user can see real state data
- user can compare before and after
- app makes fewer implied performance claims and more evidence-backed statements

## Phase 4: Signature Differentiators

Goal:
add the features that older tools do not present as well.

### Deliverables

- session history
- stronger profile-aware recommendation layer
- richer restore metadata
- smarter network guidance

### Exit criteria

- app feels operational and modern
- app feels device-aware
- app feels safer and more legible than older utility competitors

## 22. Scorecard

Use this scorecard regularly during development.

### Product score

- easier to understand than Process Lasso
- safer to use than generic booster apps
- clearer than ParkControl outside CPU-only scope
- more coherent than combining ISLC plus random tweak tools

### UX score

- every page has a clear promise
- every page has a clear apply summary
- every result is legible
- restore state is always obvious

### Technical score

- blocked states handled correctly
- partial states handled correctly
- restore logic robust
- structured result model in place
- history persistence working

### Trust score

- no fake claims
- no fake restore
- no fake success
- no hidden device-based changes without explanation

## 23. Immediate Next Work

This is the recommended concrete next sequence.

1. Fix restore correctness issues.
2. Make renderer treat `ok: false` as blocked or failed, not normal success.
3. Replace string-heavy result handling with structured results.
4. Add per-page preflight summary.
5. Add grouped post-action results.
6. Add capability-aware dashboard and disabled-state messaging.
7. Add lightweight measurements.
8. Add local action history.

## 24. Final Standard

FrameCore is good enough to claim it is better than the old tools only when all of this is true:

- a new user understands it quickly
- a cautious user trusts it
- a practical user gets useful results
- a technical user can inspect what happened
- a mistake can be undone reliably
- the app does not oversell what it cannot prove

That is the standard.

That is how FrameCore wins.
