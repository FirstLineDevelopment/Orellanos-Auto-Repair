# AGENTS.md

This repository is a FirstLine Development client project. Follow global FirstLine standards unless client-specific docs in this repo explicitly override them.

FirstLine-System-Version: 2.1

## Read First

- `AGENTS.md`
- `docs/CLIENT_BRIEF.md`
- `docs/FIRSTLINE_LEARNING.md`
- Relevant design, content, launch, or approval notes

## Mandatory Checks

- Preserve client-specific instructions.
- Do not edit global `FirstLine-System` from this repo.
- Record reusable corrections in `docs/FIRSTLINE_LEARNING.md` as candidates.
- Treat visual quality as a first-class requirement; engineering correctness is not sufficient.
- Complete business research, real business asset discovery, existing-site/competitive visual review, and visual direction before substantial UI implementation.
- Preserve useful existing-site brand equity when redesigning.
- Establish and document imagery strategy before layout; track authentic, generated, stock, unknown, and placeholder assets accurately.
- Separate public discovery from production usage approval. Preserve source/provenance, permission status, replacement needs, and local staging paths for meaningful assets.
- Treat authenticity as a design asset. Use strong real-business imagery when it materially improves credibility, personality, and brand specificity; do not force weak imagery.
- Avoid generic flat heroes, repetitive bordered cards, excessive rectangles, weak imagery, and template aesthetics.
- Apply the brand specificity test before handoff.
- Choose single-page or multi-page architecture intentionally and register all primary pages in `firstline.config.js`.
- Validate responsive behavior at 360px, 375px, 390px, 430px, 768px, 1024px, and desktop when practical.
- Validate sticky/fixed header anchor landings.
- Validate mobile nav close behavior and `aria-expanded`.
- Forms must declare `demo` or `live` mode; demo forms must not imply real delivery.
- Run comprehensive build, test, accessibility, screenshot, and visual-critique checks only in Owner-triggered Validation Mode. During Development Mode, use targeted technical checks only when logic, functionality, dependencies, integrations, or another specific risk justifies them.
- Screenshot QA must be inspected, scored, and allowed to fail. Refine material visual weaknesses and recapture affected screenshots.
- Check all relevant pages, not only the homepage.
- Run UTF-8/content checks for Spanish or accented content.
- Complete metadata, asset, hosting, analytics/privacy, and footer credit checks before deployment.
- Complete commercial readiness review before owner review.

## Rapid Development Mode

For authorized active FirstLine design work, use Rapid Development Workflow 1.0.0: retain this exact worktree, one admitted writer, and the approved private preview. Owner VS Code/Codex edits are legitimate and must be preserved. For colors, typography, spacing, text/headings, images/crops, button presentation, minor layout, decorative elements, and animations, rely on successful scoped editing, Vite hot reload, and direct Owner visual review; do not automatically run `npm run build`, comprehensive suites, accessibility validation, or repeated browser checks. Use targeted technical checks for logic, functionality, dependencies, integrations, or another specific risk. Confirm routine changes in one or two short sentences unless Axel requests detail, without routine file lists, technical summaries, CSS calculations, build/verification reports, or unchanged-element recitations. Routine feedback does not create per-tweak Kanban/QA/commit/manifest/acceptance gates. Final QA begins only after Axel explicitly requests Validation with exact scope; QA receives an immutable candidate and isolated read-only-source snapshot. QA PASS or acceptance does not authorize Coming Soon change, integration, production, publication, merge, push, or canonical promotion.
