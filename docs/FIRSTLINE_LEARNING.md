# FirstLine Learning Candidates

Record reusable corrections discovered during this client project. These are candidates only and must not automatically alter `FirstLine-System`.

Suggested classifications: Missing Standard, Automation Opportunity, Design Preference, Engineering Standard, QA Requirement, Research Standard, Production Workflow Requirement, Client-Specific Exception.

### FL-CAND-002

- Issue: A request-service rate limit was keyed to a socket address even though managed ingress could not establish that address as the original client.
- Correction: When no trusted ingress identity is available, rate-limit on an already-validated, normalized customer identifier using a domain-separated cryptographic hash; never store the raw identifier in rate-limit document IDs or records.
- Reason: Avoids ineffective shared-proxy buckets and unverified client-IP assumptions while retaining deterministic transactional throttling.
- Possible global applicability: Public form receivers behind managed ingress.
- Evidence: Orellano Request Service production readiness review on December 14, 2026.
- Confidence: high
- Suggested enforcement: focused tests and deployment-readiness review

## Candidate Template

### FL-CAND-001

- Issue: A coming-soon page duplicated the full homepage.
- Correction: Build a dedicated launch page with its own design and a mode that redirects homepage visitors while preserving the full site's source. Treat logo/message examples as direction, not an exhaustive content constraint.
- Reason: Unfinished content must stay out of the public experience.
- Possible global applicability: Temporary launch pages.
- Evidence: User clarified that logo/message was an example and asked for a more developed design.
- Confidence: high
- Suggested enforcement: written instruction and redirect verification

### FL-CAND-000

- Issue:
- Correction:
- Reason:
- Possible global applicability:
- Evidence:
- Confidence: low/medium/high
- Suggested enforcement: reusable component / automated test / static check / written instruction
