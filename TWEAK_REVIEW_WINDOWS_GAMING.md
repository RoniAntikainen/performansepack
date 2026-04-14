# FrameCore Tweak Review For Windows Gaming

This document reviews the current tweak set as a Windows-only gaming product.

The purpose of this review is not to make the app look more extreme.
The purpose is to make it:

- technically defensible
- safer to trust
- easier to explain
- harder to dismiss as placebo
- easier to ship as a serious product

If a tweak cannot be explained clearly, measured honestly, and restored safely, it should not be part of the core promise.

## Executive Summary

FrameCore already has a better foundation than most gaming tweak apps.

That is because it already has:

- restore awareness
- capability-aware behavior
- machine-profile adjustments
- grouped plans instead of random one-off buttons
- a product shape that is closer to "guided system prep" than "magic optimizer"

That is the good news.

The problem is that the tweak set is still mixed.
Some tweaks are strong and easy to defend.
Some are weak, outdated, or too easy to challenge.

The strongest current areas are:

- power plan handling
- Game Mode and Game DVR handling
- mouse acceleration removal
- process cleaner / background cleanup
- restore-aware system state handling

The weakest current areas are:

- old registry priority tweaks
- low-confidence network stack tweaks
- accessibility changes being framed like generic latency tweaks
- labels that claim more certainty than the implementation really supports

Short verdict:

- the app has a strong core
- the default plans are still carrying a few weak tweaks they do not need
- the product gets better by becoming more disciplined, not more aggressive

## Hard Decisions

This section is the main recommendation set.

## Keep In Core

These should remain part of the default product path.

### High Performance power behavior

Decision: `Keep in Core`

Why:

- sensible for desktop gaming
- easy to explain
- easy to restore
- more defensible than many registry myths

Notes:

- keep laptop warnings
- keep machine-profile adjustments
- market this as stability and responsiveness, not guaranteed FPS gain

### Game Mode on

Decision: `Keep in Core`

Why:

- native Windows gaming behavior
- low trust risk
- clean product story

Notes:

- treat it as standard gaming alignment
- do not oversell it

### Game DVR / background capture off

Decision: `Keep in Core`

Why:

- directly relevant to gaming overhead and background recording behavior
- easy for users to understand
- strong practical value when capture is not needed

Notes:

- explain clearly what gets disabled
- mention the tradeoff for users who record clips

### Mouse acceleration off

Decision: `Keep in Core`

Why:

- one of the clearest real gaming tweaks
- especially useful for mouse aim users
- not dependent on vague benchmark claims

Notes:

- describe this as raw and consistent mouse feel
- do not force it on users without clear wording

### Process cleaner and background cleanup

Decision: `Keep in Core`

Why:

- directly useful before gaming sessions
- fits the product identity very well
- can be tied to real machine state

Notes:

- this is one of the app's strongest differentiators
- keep it safe, named clearly, and reversible

## Keep As Supporting Defaults

These are reasonable defaults to keep in the product, but they should not be presented as headline gaming wins.

### Visual-noise cleanup

Includes:

- transparency reduction
- selected shell snappiness cleanup
- selected background-app cleanup

Decision: `Keep as Supporting Default`

Why:

- low risk
- easy to restore
- acceptable as a system-cleanup layer

Notes:

- do not present this as major FPS optimization
- present it as cleaner desktop behavior and less background noise

### Background apps cleanup

Decision: `Keep as Supporting Default`

Why:

- reasonable as session-prep behavior
- useful for reducing background noise on some systems
- easy to explain when framed as cleanup, not as a direct FPS booster

Notes:

- keep wording conservative
- avoid claiming measurable gain unless it is actually measured

### DNS flush

Decision: `Keep as Supporting Default`

Why:

- harmless utility action in the right context
- acceptable as maintenance or reset behavior

Notes:

- do not frame this as a latency tweak
- present it as a maintenance action only

## Move To Advanced

These are not necessarily useless.
They are just not strong enough for the default trust path.

### Foreground priority boost

Current implementation:

- `Win32PrioritySeparation = 26`

Decision: `Move to Advanced`

Why:

- old tweak culture favorite
- uncertain benefit on modern Windows
- hard to prove as a reliable default improvement

What changes:

- remove from default Delay plan
- expose only as advanced opt-in
- explain that it is scheduler behavior tuning, not guaranteed latency reduction

### MMCSS Games profile forcing

Current implementation includes:

- `SystemResponsiveness = 0`
- `GPU Priority`
- `Priority`
- `Scheduling Category`
- `SFIO Priority`

Decision: `Move to Advanced`

Why:

- looks powerful
- weak product credibility when used as default
- hard to defend broadly across machines

What changes:

- remove from default FPS and Delay paths
- keep only if documented as advanced tuning
- add warnings and restore clarity

### Network throttling off

Current implementation:

- `NetworkThrottlingIndex = 4294967295`

Decision: `Move to Advanced`

Why:

- famous tweak, inconsistent payoff
- too easy to overstate
- not something every default profile needs

What changes:

- do not enable silently in core plans
- reframe as optional network stack tuning

### Disable TCP heuristics

Decision: `Move to Advanced`

Why:

- not clearly useful for all gaming connections
- likely neutral on many systems
- difficult for users to validate honestly

What changes:

- advanced only
- stop framing as a general ping improvement

### Disable ECN

Decision: `Move to Advanced`

Why:

- not a universal gaming improvement
- depends on network path and environment

What changes:

- advanced only
- explain as compatibility or stack behavior tuning

### Disable TCP timestamps

Decision: `Move to Advanced`

Why:

- another classic tweak with uncertain modern benefit
- easy to add, harder to defend

What changes:

- advanced only
- keep outside the default Network plan

## Keep Only If Reworked

These are risky mainly because of product framing, naming, and user trust.

### Accessibility-related changes

Current implementation touches:

- StickyKeys
- ToggleKeys
- MouseKeys
- Keyboard Response values

Decision: `Keep only if reworked`

Why:

- biggest trust risk in the current set
- current framing is too aggressive
- real accessibility features should not be hidden under generic latency language

Required changes:

- rename the feature group completely
- disclose exact settings changed
- add warning and confirmation
- make opt-out easy in presets

If not reworked:

- remove from default plans

### Delivery Optimization label

Current implementation:

- label implies "off"
- current write path uses `DODownloadMode = 0`

Decision: `Keep only if reworked`

Why:

- current naming is too absolute
- the label is easier to challenge than the tweak itself

Required changes:

- rename it precisely
- document the exact requested Windows behavior
- never use "off" unless it is truly being disabled

### Low menu delay

Decision: `Keep only if reworked`

Why:

- it is more shell-snappiness tuning than gaming performance tuning
- currently easy to misread as a game-impactful setting

Required changes:

- move under desktop responsiveness language
- stop grouping it with stronger gaming-impact tweaks

## Remove From Default Immediately

These do not need to be deleted from the code right away.
They do need to stop being part of the default trust path.

### Remove from default presets now

- foreground priority boost
- MMCSS Games profile forcing
- network throttling off
- TCP heuristics changes
- ECN changes
- TCP timestamps changes

### Remove from default presets unless reworked first

- accessibility-related changes

## Why The Current Set Feels Uneven

The current app combines two different product philosophies:

### Philosophy A: Clean, modern, defensible Windows gaming prep

This is the good side.
It includes:

- power behavior
- Game Mode
- capture cleanup
- process cleanup
- machine-aware guidance
- restore-aware actions

### Philosophy B: Old tweak-scene registry and TCP experimentation

This is the weaker side.
It includes:

- scheduler folklore
- priority folklore
- network stack folklore
- tweaks that sound advanced but are hard to validate

The app becomes stronger by leaning harder into Philosophy A.

## What Is Missing

These are the biggest structural gaps in the tweak system.

## 1. No confidence and risk model per tweak

Right now strong and weak tweaks sit too close together.

What is missing:

- a confidence score
- a risk score
- a clear scope label

Recommended metadata per tweak:

- `confidence: high | medium | low`
- `risk: low | medium | high`
- `scope: core | advanced | experimental`

Done when:

- users can tell what is safe default behavior and what is optional tuning

## 2. No evidence note per tweak

The app explains plans.
It does not yet explain why each tweak deserves inclusion.

What is missing:

- purpose
- expected effect
- likely impact size
- tradeoffs
- whether the effect is directly measurable, indirectly measurable, or mostly subjective

Done when:

- every tweak can be defended without vague language

## 3. No explicit product boundary between core and tweak-lab behavior

What is missing:

- a hard line between product defaults and tweak experiments

Done when:

- default plans feel safe
- advanced users still get knobs

## 4. No tight wording discipline

A few current labels are too strong relative to what the tweak really guarantees.

What is missing:

- stricter naming
- less absolute language
- fewer claims that sound benchmark-grade without evidence

Done when:

- the app sounds precise instead of dramatic

## 5. No measurement policy by tweak type

What is missing:

- a rule for what can be claimed

Recommended policy:

- if measurable directly, show measured result
- if measurable indirectly, describe cautiously
- if mostly subjective, present as preference tuning only

Done when:

- the app stops accidentally overclaiming weak tweaks

## Classification Table

This is the practical operating table for product decisions.

| Tweak or group | Current quality | Default status | Recommended status | Notes |
| --- | --- | --- | --- | --- |
| High Performance power plan | Strong | Default | Keep in Core | Good desktop gaming default with laptop warnings |
| Ultimate Performance plan | Situational | Not default | Advanced | Useful only on some machines, high heat risk |
| Game Mode | Strong | Default | Keep in Core | Native Windows gaming behavior |
| Game DVR off | Strong | Default | Keep in Core | High clarity and practical value |
| Mouse acceleration off | Strong | Default | Keep in Core | One of the most defensible aim-related tweaks |
| Process cleaner | Strong | Mixed into plans | Keep in Core | Strong differentiator if safely scoped |
| Reduce transparency | Acceptable | Default | Keep as Supporting Default | Fine as visual cleanup, not major performance |
| Background apps off | Acceptable | Default | Keep as Supporting Default | Fine as cleanup, should be explained carefully |
| Disable animations | Acceptable | Default | Keep as Supporting Default | Present as desktop cleanup, not FPS gain |
| Low menu delay | Weak framing | Default in some plans | Rework or move to Advanced | More shell feel than gaming performance |
| Foreground priority boost | Weak | Default in Delay | Move to Advanced | Hard to defend as default |
| MMCSS game profile edits | Weak | Default | Move to Advanced | Too folklore-heavy for core path |
| NetworkThrottlingIndex tweak | Weak | Default in some plans | Move to Advanced | Too easy to overclaim |
| Disable TCP heuristics | Weak | Default in network profile | Move to Advanced | Low-confidence general value |
| Disable ECN | Weak | Default in network profile | Move to Advanced | Not universal enough |
| Disable TCP timestamps | Weak | Default in network profile | Move to Advanced | Better treated as optional |
| RSS on | Good | Default in network profile | Keep in Core | Reasonable and non-dramatic |
| TCP autotuning normal | Good | Default in network profile | Keep in Core | Healthy baseline choice |
| DNS flush | Neutral utility | Default in network profile | Keep as Supporting Default | Maintenance action, not latency magic |
| Accessibility-related changes | Risky | Default in some plans | Rework first | Trust-sensitive and needs explicit disclosure |
| Delivery Optimization label | Bad framing | Present | Rework first | Label is worse than the tweak itself |

## What To Improve

This is the practical upgrade sequence.

## Priority 1: Clean up the default preset philosophy

Do this first.

### Default plans should focus on:

- power behavior
- Game Mode
- capture and DVR cleanup
- mouse behavior
- safe background cleanup
- cleaner integration
- clear restore behavior

### Default plans should stop including:

- priority-control registry tweaks
- MMCSS forcing
- low-confidence TCP tweaks
- hidden accessibility behavior changes

Done when:

- the default pitch sounds credible to both regular gamers and technical users

## Current Preset Changes Needed

This is the shortest path to improving the actual shipped behavior.

## FPS preset

Keep in default:

- High Performance power behavior
- Game Mode
- Game DVR cleanup
- visual cleanup
- optional cleaner integration

Remove from default:

- MMCSS Games profile forcing

Conditional only:

- keep laptop-aware warnings if high-performance behavior is selected

## Delay preset

Keep in default:

- mouse acceleration off
- keyboard behavior tuning
- selected shell-snappiness cleanup if framed honestly

Remove from default:

- foreground priority boost
- MMCSS Games profile forcing
- accessibility-related changes unless reworked first

## Network preset

Keep in default:

- connection-type-aware guidance
- realistic stability vs ping tradeoff wording
- RSS on
- autotuning normal
- background interference reduction

Remove from default:

- NetworkThrottlingIndex tweak
- disable TCP heuristics
- disable ECN
- disable TCP timestamps

Reframe:

- DNS flush as maintenance, not latency optimization

## Cleaner preset

Keep in default:

- safe process cleanup
- overlays, sync tools, and session-noise reduction

Improve:

- make categories more explicit
- make closure risk and restore expectations clearer

## Priority 2: Add Core / Advanced / Experimental tiers

Recommended structure:

### Core

Use for:

- safe defaults
- easy-to-explain tweaks
- high-confidence Windows gaming changes

### Advanced

Use for:

- debatable but plausible tuning
- scheduler and priority experiments
- network stack experiments

### Experimental

Use for:

- machine-sensitive tweaks
- low-confidence legacy tuning
- anything likely to create support burden if enabled casually

Done when:

- the app feels more like a product and less like a tweak dump

## Priority 3: Add a tweak registry

Create one source of truth for every tweak.

For each tweak include:

- internal key
- visible name
- category
- confidence
- risk
- scope
- purpose
- expected effect
- tradeoff
- restore notes

Done when:

- the UI, docs, and preset logic all reference the same definitions

## Priority 4: Rework accessibility handling

Required changes:

- rename the feature group
- add a warning modal
- show exact setting names
- allow opt-out from presets
- separate input cleanup from accessibility behavior

Done when:

- users cannot change accessibility settings without clearly understanding it

## Priority 5: Tighten the Network page

The Network page can still be strong.
It just needs a cleaner philosophy.

Keep central:

- connection-type guidance
- stability vs ping tradeoff guidance
- background traffic reduction
- realistic explanation of Wi-Fi and cellular limits

Move out of the main promise:

- low-confidence TCP stack tweaks

Done when:

- the Network page feels smart rather than superstitious

## Recommended Final Preset Structure

This is how the plans should feel after cleanup.

## FPS Plan

Keep focused on:

- power plan
- Game Mode
- DVR off
- visual cleanup
- optional cleaner integration

Do not lead with:

- scheduler tweaks
- registry folklore

## Delay Plan

Keep focused on:

- mouse acceleration off
- keyboard behavior options
- selected shell snappiness cleanup
- optional advanced input tuning

Do not lead with:

- priority-control claims that imply guaranteed lower latency

## Network Plan

Keep focused on:

- connection-aware guidance
- stability vs ping tradeoffs
- background interference reduction
- careful explanation of what can and cannot be improved

Keep out of default:

- low-confidence TCP stack edits

## Cleaner Plan

Keep focused on:

- overlays
- sync clients
- launchers
- session prep behavior

This is one of the best parts of the app and should remain prominent.

## 30-Day Improvement Order

If this is going to be improved properly, the execution order should be:

## Week 1

- remove weak tweaks from default presets
- rename misleading labels
- isolate accessibility behavior from normal input tuning

## Week 2

- add `Core`, `Advanced`, and `Experimental` grouping in data and UI
- add per-tweak rationale text
- add confidence and risk metadata

## Week 3

- rebuild Network plan wording
- simplify preset explanations
- make product copy less absolute and more measurable

## Week 4

- verify restore coverage for every remaining tweak
- tighten before / after messaging
- remove any tweak that still survives only because it sounds advanced

## Final Verdict

FrameCore does not have a bad tweak set.
It has a strong core with a few weak defaults attached to it.

The app gets better if it becomes more selective.
Not more intense.

The winning direction is:

- keep the real Windows gaming prep value
- remove weak default folklore
- separate advanced tuning from core trust
- speak more precisely than competing tweak tools

If that is done, the app becomes easier to trust, easier to defend, and easier to sell.
