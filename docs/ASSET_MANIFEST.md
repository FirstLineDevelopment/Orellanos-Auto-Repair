# Asset Manifest

Track primary assets so placeholders do not accidentally ship and visual direction remains honest.

Never use competitor photography as client photography. Generated concept imagery must be marked generated/placeholder unless the client explicitly approves it for final use.

Public discovery does not equal production approval. Preserve source/provenance after downloading or optimizing assets.

Recommended research/staging location: `assets/research/` or another clearly non-production directory. Production assets should be optimized separately before use.

Authenticity classifications:

- REAL - CLIENT PROVIDED
- REAL - BUSINESS CONTROLLED
- REAL - THIRD-PARTY PUBLIC
- GENERATED CONCEPT
- GENERIC / STOCK
- REFERENCE ONLY
- UNKNOWN PROVENANCE

Quality classifications:

- HERO CANDIDATE
- STRONG SUPPORTING IMAGE
- USABLE SUPPORTING IMAGE
- REFERENCE ONLY
- UNUSABLE

Usage statuses:

- production approved
- concept/demo approved
- permission required
- replacement recommended
- reference only
- unknown

| Asset | Local Path/URL | Depicts | Source | Source URL/Reference | Authenticity Classification | Dimensions Original | Dimensions Optimized | Format | Intended Use | Actual Use | Quality Classification | Usage/Permission Status | Saved Locally | Optimized | Replacement Required | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Orellano logo | assets/client/Logo.png | Orellano's Auto Repair logo | User-provided client image | `assets/client/Logo.png` | REAL - CLIENT PROVIDED | 1254x1254 | n/a | RGB png (no alpha) | brand identity / hero | homepage hero, header, footer, favicon, social preview | HERO CANDIDATE | production approved by Owner on 2026-12-12 | yes | no | no | Owner confirmed production authorization for all currently rendered images, logo, and fonts on 2026-12-12. The opaque white image uses a restrained dark-surface frame; 1.3 MB payload remains an optimization item. |
| Business card | assets/client/orellano-business-card.jpg | business card with phone and service list | User-provided Facebook image | `C:\Users\burgo\AppData\Local\Temp\codex-clipboard-1c1f39a9-e351-48bd-9895-025a00fb2d0c.png` | REAL - BUSINESS CONTROLLED | 1942x1032 | 1400x744 | jpg | service/content proof | business-card proof section | STRONG SUPPORTING IMAGE | concept/demo approved; owner permission required before launch | yes | yes | yes | Provides phone `(203) 706-5687`, services, black/silver/blue palette. |
| Business card source | assets/research/orellano-business-card-source.png | business card with phone and service list | User-provided Facebook image | `C:\Users\burgo\AppData\Local\Temp\codex-clipboard-1c1f39a9-e351-48bd-9895-025a00fb2d0c.png` | REAL - BUSINESS CONTROLLED | 1942x1032 | n/a | png | source archive | not used directly | REFERENCE ONLY | concept/demo approved; owner permission required before launch | yes | no | yes | Preserved source screenshot. |
| Replaced generated repair-bay concept | assets/generated/repair-bay-hero-concept.jpg | generic independent auto repair service bay | OpenAI ImageGen concept | Generated in Codex on 2026-08-28 | GENERATED CONCEPT | 1728x975 | 1440x813 | jpg | former hero | not used | REFERENCE ONLY | concept/demo approved | yes | yes | yes | Replaced because it pushed the design toward the Mike Higgins visual pattern. |
| Original generated repair-bay source | assets/research/repair-bay-hero-concept-source.png | generic independent auto repair service bay | OpenAI ImageGen concept | Generated in Codex on 2026-08-28 | GENERATED CONCEPT | 1728x975 | n/a | png | source archive | not used | REFERENCE ONLY | concept/demo approved | yes | no | yes | Preserved for audit only; do not use as primary identity. |
| Engine work photo | assets/client/Engine.jpg | open vehicle engine bay | Client-folder asset | `assets/client/Engine.jpg` | REAL - BUSINESS CONTROLLED | 1536x2048 | n/a | jpeg | homepage hero | homepage hero | STRONG SUPPORTING IMAGE | production approved by Owner on 2026-12-12 | yes | no | no | Owner confirmed production authorization for all currently rendered images, logo, and fonts on 2026-12-12. Pixel review: mechanical subject, no people/plates/visible client branding; portrait crop suitable for hero. |
| Transmission work photo | assets/client/Transmission.jpg | transmission repair scene under vehicle | Client-folder asset | `assets/client/Transmission.jpg` | REAL - BUSINESS CONTROLLED | 2048x1536 | n/a | jpeg | service-card source | service-card source | STRONG SUPPORTING IMAGE | production approved by Owner on 2026-12-12 | yes | no | no | Owner confirmed production authorization for all currently rendered images, logo, and fonts on 2026-12-12. Pixel review: mechanical subject, no people/plates; incidental jack-maker mark is not client branding. |
| Brakes work photo | assets/client/Breaks.jpg | brake-related work image by filename | Client-folder reserve candidate | `assets/client/Breaks.jpg` | UNKNOWN PROVENANCE | 1536x2048 | n/a | jpeg | reserve only | not used | USABLE SUPPORTING IMAGE | permission required | yes | no | yes | Preserve filename spelling; not loaded in V2. |

## 2026-12-02 refinement asset review

- `assets/client/Logo.png` was retained. It is the only inspected asset carrying the exact current Orellano's Auto Repair wording; it is RGB with no transparency, not a transparent logo candidate.
- `assets/client/orellano-mobile-mechanic-logo.jpg` was inspected but not selected. It is an opaque 760x760 JPEG and has different “Orellano Mobile Mechanic” wording, so it is not a like-for-like identity replacement.
- `Engine.jpg` and `Transmission.jpg` remain original, local assets. The refinement uses CSS-only filter and object-position adjustments; no source bytes were changed and no derivative media was created.
