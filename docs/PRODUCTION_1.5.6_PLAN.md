# Trialum — Living World 1.5.6 production plan

## Scope and branch boundaries

- Work only in the Beta repository on `production/1.5.6-v47`.
- Preserve Android `versionCode 47`. The visible version is `1.5.6`, without a beta suffix.
- The app identity is Trialum, with Living World as the edition name.
- This is production preparation. Nothing in this document claims that the app has passed store review or is ready to publish.
- The separate 3D source repository is outside this work.

## Implementation status on this branch

Implemented on the branch so far:

- The app displays Trialum — Living World 1.5.6 while retaining Android versionCode 47.
- Lumi-facing wallet and shop UI, local Lumi item purchases, per-pet Lumi accounts, pet-to-central transfers and simulated pet earnings are present. Existing save data is read from the prior central balance field to avoid resetting old worlds.
- DNA transforms now offer multi-parent selection. The current rules require at least 2 parents for species 4–6, 3 for 7–8, and 4 for later lines. Parent Lumi accounts, selected food reserves, ages, pet condition, experience and lineage are combined.
- A child records per-parent cognitive-memory ledgers, archived receipts, social/owner/world/graph context and legacy evolution notes inside a source-attributed ancestry archive. Repeated mutations append newer events to the existing ancestor record. The current game has no separate chat-history store to merge.
- Same-biome habitat merging is available with a Lumi fee and moves occupants and flora into a higher-level habitat.
- Offline food/water automation, Lumi-funded emergency supply, a needs floor, and a fictional Lumi-funded clinic/pharmacy are available in the pet screen.
- Time-advance progression tools charge 100 / 500 / 1,000 Lumi and are displayed inside the internal QA Debugging disclosure.
- A dedicated GitHub Actions workflow is configured to test and build an isolated phone QA APK. It generates a temporary signing key on the runner and does not upload the key.

Still required before this can be called a production release:

- The Google Play purchase flow is deliberately fail-closed. The three Lumi pack IDs/prices are defined, but Play Billing, 18+ Age Signals purchase approval, server purchase-token verification, refunds and Play Console products have not been integrated or verified.
- Automatic diagnostics are not sent. Safely sending redacted diagnostics requires a protected server endpoint plus updated privacy/legal text. The client must not contain a GitHub token or post player data directly to GitHub.
- The isolated prodqa package uses a disposable signature and has no registered PGS/Firebase identity. It can exercise local gameplay only. It cannot validate Play Games, Age Signals, production Friends, or replace the Play-installed app.
- The required interaction and migration tests and the GitHub build are not yet confirmed green. Do not use the QA APK as a production package or submit an AAB until those checks pass and the owner-signed Play identity is verified.

## Product decisions captured

- One closed in-game currency named **Lumi** replaces the visible labels Credits and Tokens. Lumi is not cryptocurrency, cannot be cashed out, and has no player-to-player market in this release.
- The player has a central Lumi balance and each pet has its own balance.
- On a successful DNA mutation, the Lumi balances of all input pets are merged atomically into the resulting pet's balance. No input balance is lost or duplicated.
- Habitat merges have explicit costs and a preview of the result.
- Food and water can be automated globally or per pet. Active play uses the normal simulation rate. Offline needs advance more slowly, with a guaranteed nonzero care floor.
- Food supply fallback order is pet stock, shared stock, then paid generated/supplied stock according to the player's settings. Central-wallet spending requires an explicit setting and a limit.
- If no paid supply can be funded, a bounded, recorded Lumi advance is used for emergency care and deducted from future pet earnings. It is never an uncapped free resource.
- A Pet Clinic combines a doctor visit and a pharmacy. Medicines use Lumi. Health automation is separately configurable and capped.
- Purchases of Lumi are optional and gated behind a valid Google Play age-verification result for 18+. Gameplay and social access are not gated by that purchase rule.
- Play progression tools use Lumi: +1 day 100, +7 days 500, +30 days 1,000. They belong under Settings → Debugging → Progression tools, with clear confirmation and a transaction record.
- Beta Tester Center is renamed Debugging and moved under a Settings submenu. Production must not expose beta-only controls.
- Anonymous diagnostics must be minimized, explicitly disclosed in the agreement/privacy notice, and sent to a protected server endpoint. The app must never contain a GitHub credential or post raw logs directly to GitHub. Only reviewed, redacted summaries may become private GitHub issues.

## Implementation phases

### Phase A — release identity and baseline

- Keep v47 code identity while changing visible version to 1.5.6.
- Confirm app label Trialum and Living World edition text.
- Run current regression tests and Android build checks before gameplay changes.
- Record baseline behavior for saves, Play Games, Friends, messages, shared playground, food chain, and local-only play.

### Phase B — Lumi ledger and migration

- Inventory all existing Credits/Tokens sources, sinks, balances, and save fields.
- Define one canonical Lumi representation and compatibility readers for existing saves.
- Migrate balances without loss, duplicate grants, or silent reset.
- Add append-only transaction records with idempotency keys for grants, spends, transfers, purchases, and merges.
- Use integer smallest units; do not use floating-point balances.

### Phase C — pet accounts and mutation merge

- Add per-pet Lumi accounts and central-wallet transfers.
- Make pet-to-central earnings split a documented configurable percentage.
- Make DNA mutation one atomic operation: validate selected pets, cost, requirements, and balances; create the resulting pet; merge pet balances; then retire inputs.
- Show the inputs, merged balance, Lumi fee, and resulting level before confirmation.
- Ensure a failed or repeated request cannot partially mutate or duplicate balances.

### Phase D — food, water, and offline care

- Add global and per-pet settings under Settings → Pet Care → Automation.
- Allow inheritance from global rules and explicit per-pet overrides.
- Support minimum stock, shared-stock use, central-wallet permission, daily spending cap, emergency reserve, and offline rate.
- Enforce the fallback order: pet stock → shared stock → configured Lumi-funded supply generation.
- Keep needs above zero during offline simulation. Bound offline simulation duration and any emergency advance.
- Show a return summary with food/water consumed, shared stock taken, Lumi spent, and any advance.

### Phase E — clinic and pharmacy

- Add a Pet Clinic flow: symptoms/status → examination → treatment choice → recovery.
- Price medicine in Lumi and show exact price before use.
- Keep illness readable, recoverable, and independent of how long the player is away.
- Make automatic treatment opt-in, bounded, and separately visible in pet-care settings.

### Phase F — habitats and item shop

- Add habitat merge/upgrade requirements, fees, and a before/after preview.
- Organize the shop by food, plants, toys, clothing, supplies, and future categories.
- Ensure free gameplay earns enough Lumi for basic care and ordinary progression.
- Do not add a player marketplace, cash-out, or real-money purchase for individual shop items in this phase.

### Phase G — progression tools and settings

- Move Beta Tester Center under Settings → Debugging.
- Keep beta-only controls inaccessible in the production release.
- Put paid-by-Lumi progression tools under Debugging → Progression tools.
- Confirm each time skip and show the Lumi charge before applying it.

### Phase H — Google Play Billing and age gate

- Implement Lumi packs with the agreed catalog: $0.99 / 1,000 Lumi; $4.99 / 7,500 Lumi; $10.00 / 30,000 Lumi.
- Use Google Play Billing and server-side purchase verification before granting Lumi.
- Require a valid 18+ Google Play age-verification result before the purchase flow. Unknown, unavailable, denied, or insufficient results fail closed for purchases only.
- Implement purchase acknowledgement, restore/query, duplicate protection, refunds/revocations, and interrupted-flow recovery.
- Confirm country availability, price localization, product IDs, and current Play Console declarations before enabling products.

### Phase I — diagnostics, privacy, and GitHub workflow

- Define an allowlist of diagnostic fields. Exclude player names, emails, pet/social IDs, message text, save data, tokens, authorization headers, and exact network identifiers.
- Add clear opt-in/consent and an in-game off switch.
- Update the user agreement and privacy notice before collection starts.
- Send redacted diagnostics to a protected backend endpoint, not directly from the app to GitHub.
- Aggregate similar reports and create reviewed, private GitHub issue summaries only after privacy checks.

### Phase J — release verification

- Run migration, ledger, offline simulation, payment, refund, age-gate, privacy-redaction, and compatibility tests.
- Run the full repository suite, Android release build, dependency/license checks, and static security checks.
- Manually verify on a Play-installed device: local play, saves, Play Games, Friends/messages/shared play, purchase age denial/allowance, food automation, pet wallet merge, and recovery paths.
- Prepare store listing text and screenshots only after the corresponding features are present and tested.
- Do not publish or mark production-ready until signing, Play Console declarations, server compatibility, and all acceptance gates are verified.

## Acceptance rules

1. Existing worlds and balances survive the Lumi migration.
2. Pet and central balances never become negative except for the bounded, displayed emergency-care advance.
3. Mutation and habitat merges are atomic and idempotent.
4. Offline food/water automation never lets a pet's need reach zero.
5. Automated spending follows the player's settings and limits.
6. A purchase cannot grant Lumi without server-verified Google Play purchase data and an allowed 18+ age result.
7. Diagnostics contain no disallowed personal or gameplay-secret fields.
8. Beta tooling is absent from the production build.
9. VersionCode remains 47 and the visible release version is 1.5.6.
