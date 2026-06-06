# Add DNS Manager Comparison and Chinese README

## Goal

Expand the project documentation with a DNS-focused comparison against similar
Cloudflare management tools and provide a complete Simplified Chinese README.

## Requirements

- Keep `README.md` as the English primary README.
- Add a language switch between the English and Chinese documents.
- Add a comparison covering Dashflare, CFMan-UI, the one-file Cloudflare DNS
  UI, Cloudflare DDNS UI, and DockFlare.
- Focus comparison criteria on DNS record management, token handling,
  deployment model, templates/change preview, and pre-change snapshots.
- Distinguish documented features from features not stated in upstream public
  documentation.
- Create `README.zh-CN.md` as a complete Chinese counterpart, not a summary.
- Preserve existing setup, security, deployment, recovery, and architecture
  guidance.

## Acceptance Criteria

- [ ] `README.md` links to `README.zh-CN.md`.
- [ ] `README.md` contains the DNS-focused comparison and source links.
- [ ] `README.zh-CN.md` contains the full project documentation in Chinese.
- [ ] The comparison avoids unsupported claims about competing projects.
- [ ] Markdown links and formatting pass manual review.

## Definition of Done

- Documentation is internally consistent.
- Project checks remain green.
- The Trellis task is archived after the documentation commit.

## Technical Approach

Use a compact comparison table and short positioning notes. Mark missing public
documentation as "not documented" instead of asserting that a feature does not
exist.

## Out of Scope

- Changing application behavior or dependencies.
- Adding Docker support.
- Rebranding or renaming the project.

## Technical Notes

- Primary file: `README.md`
- New file: `README.zh-CN.md`
- Research reference: `research/comparable-cloudflare-dns-tools.md`
