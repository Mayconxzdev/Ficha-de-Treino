# V13 final review - 2026-12-09

## Verified production baseline

- PR 13 merged at b245d0555709db6bd163652b3d2b35b3e03a2436.
- Production Netlify: Google login and new assessment invalid-link route exercised with Edge; no page errors.
- Actual Supabase database: transactional two-identity RLS/column-grant/one-time-submission checks; rollback verified no QA users or requests persisted. This is not a two-account browser login test.
- R2 managed public URL disabled, custom domains empty, staging expiry and multipart-abort rules enabled. No public distribution, no new objects uploaded in this review.
- Legacy RPC: no matching calls in consulted 24h logs, but one legacy row remains. Do not revoke or delete without verified migration and encrypted restore exercise.
- Account deletion: isolated automated workflow passed. No real account deletion and no production destructive activation. Require secure backup and disposable authenticated account exercise first.

## Media evidence and release criteria

Primary source: https://github.com/JahelCuadrado/ExerciseGymGifsDB - maintainer explicitly disclaims copyright and ability to grant rights over third-party GIFs. A source reference is not redistribution permission. Do not bulk copy, transform or upload those files as if cleared. Existing source selection is preserved; no new primary derivatives are produced by this review.

Secondary source: https://github.com/namnq/workout-free-videos/tree/v2.0.0 declares CC0 for video/data/code. 57 source clips verified against upstream byte lengths and SHA-256; 456 frames sampled, 12 contact sheets inspected. Some clips have camera cuts, uncertain movement fidelity or synthetic-looking rendering. These are candidates, not approved real photographic sequences. Require source provenance, exact movement/equipment, consistent capture, distinct ordered frames and professional review before publication. No new candidates enter the public release. Existing secondary video step mode now uses only frames from that video, with neutral frame labels.

Reproduce candidate kit from repository root: python scripts/prepare-cc0-candidates.py (Python 3, Pillow, ffmpeg; network access required for initial fetch). Output is ignored artifacts/cc0-source, not public. No R2 or cloud write. For delivery use static assets already covered by approved manifest or investigate a separate free static-assets host with verified limits; do not expose R2 as an unrestricted CDN.

## Guided planning

Time model includes five minutes warmup, 45 seconds per set, rest between sets and 45 seconds setup per movement. It is an estimate, not a guarantee. Lower focus now changes upper/lower split order; dumbbell-only choices no longer assume a bench for row/overhead press. No invented load. Health/conditioning prompts clarify aerobic activity and recovery. Scope remains adult self-screened conservative draft; no clinical or professional certification.

References for human review: ACSM resistance training position stand and WHO physical activity guidelines (healthy adult scope). A qualified professional must sign off the rules and movement examples before any claim of validation.

## Domain

Keep existing production URL until release gates and data-origin migration are validated. A domain change affects IndexedDB/localStorage, PWA caches, OAuth redirect allowlist, CORS and public assessment/share links. Do not change DNS or branding before continuity plan and tested migration. Do not conflate the app brand with migration of existing local data.
