# Subscription connection fix
- [x] Bound the entire native catalog load and account verification to 12 seconds; signed-out users see sign-in guidance.
- [x] Verify stalled account/catalog requests, retry and signed-out guidance (120 tests passed); signed-in 390px browser check confirms account timeout and Retry. Independent review found no retained issues.
- [ ] Real Apple purchase verification — requires the owner's TestFlight device; no purchase from displayed fallback prices.

# Weekly paywall and credit denomination
- [x] Recommend and visually prioritize Weekly; retain honest renewal pricing and video allowances.
- [x] Display all customer-facing balances, grants and costs in consistent larger units without changing purchasing power.
- [x] Clarify up-to-5-second and up-to-10-second pricing; user confirmed retaining longer uploads with section-based charges.
- [x] Verify credit conversion/payment/edit rules (42 tests), real signed-in credit screen, phone width and native-availability paywall preview; no purchase was made.

# Longer video edits
- [x] Public video-to-video-only app; confirmed owner retains personal tools, enforced on pages and paid endpoints.
- [x] Duration-based edit charges, unchanged Apple subscriptions and one short signup trial; new rejected edits refund atomically once.
- [x] FFmpeg trimming verified with a real clip in-browser; signed-in owner/customer navigation, insufficient credits and phone/tablet widths verified without paid generation; 108 tests passed.
- [ ] Final iPhone trimming and Apple purchase verification — blocked on owner publishing and testing in TestFlight; no paid edit was run for this change.
- [x] Accept and validate clips up to 30 seconds.
- [x] Split into supported clips, edit sequentially, join and save to account.
- [x] Verify limits, media processing, and authenticated editing flow (real 12-second edit saved and read back in My films; 30-second section planning tested).
- [x] User credit system (2 free on signup, block at 0, paywall window)
- [x] Apple RevenueCat purchase implementation: native plans, restore/manage, verified credit delivery and premium access.
- [x] Paid credits carry over on renewal and remain after refunds; refunds end premium access.
- [x] Verify webhook authorization/deduplication, database grants, account ownership and saved test-payment readback through signed-in UI; 50 focused tests passed.
- [x] Confirm published Apple purchase changes — live endpoint accepts authorized minimal tests (200).
- [x] RevenueCat dashboard connectivity test confirmed 200.
- [ ] Apple payment activation — dashboard test confirmed; blocked on owner's native purchase verification.
- [ ] Native StoreKit purchase/renewal/restore verification — blocked: owner's updated iPhone build, controlled sandbox configuration and Apple sandbox/TestFlight testing.
- [ ] Android purchases — blocked: Google Play public SDK key and store catalog configuration.

# Phase 1 growth
- [x] Style templates in Studio
- [x] Background music on finished videos
- [x] Daily free video reward retired
- [x] Phase 2: AI voiceover
- [x] Phase 3: mini-movies, social export, watermark

# iPhone submission preparation
- [x] Apply the supplied icon to the website, favicon and native icon source.
- [x] Audit visible platform branding; badge already hidden, no public social sign-in buttons; preserve truthful privacy disclosures.
- [ ] Branded password-reset emails — blocked: owner must verify a sender domain in email setup.
- [x] Provide step-by-step RevenueCat subscription setup instructions in IN_APP_PURCHASES.md.
- [x] Public privacy, terms and support pages.
- [x] Public support email — studio@nexonelabs.com confirmed by the owner.
- [x] In-app account deletion with private files and account data removed.
- [x] Hide unfinished purchases; point mobile shell to the custom domain.
- [x] Verify deletion and public pages; document remaining store submission steps.
- [ ] Final iPhone submission — deferred until conversion: real-device checks, final icon, legal review, store disclosures and reviewer account.

# Phone app polish & Image Lab
- [x] Bottom tab bar on phones; compact header
- [x] Phone-friendly Studio (preview on top, sticky create button)
- [x] Apple prices never spin forever; show plans with Retry
- [x] Image Lab: text-to-image and photo remix, 1 credit = 1 image, Make video / Vary / Download

# Cost and account fixes
- [x] 5-second generation: 2 credits; 10 seconds: 4 credits; preserve 720p quality/model.
- [x] One-time signup allowance: one 5-second video; remove daily claims server-side.
- [x] Password visibility on sign-in, signup and recovery.
- [x] Payment initialization cannot block Retry forever; 30-second price wait and stage-specific errors tested.
- [ ] TestFlight payment loading and purchase check — blocked on owner publishing and testing on iPhone.

# Safer subscription allowances
- [x] Reduce future paid-period grants to 8/25/60; keep prices, existing balances and rollover unchanged; align disclosures; transactional database award checks and 48 focused tests passed; signed-in phone credit screen and terms verified.
