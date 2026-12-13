# Curated Conversation Knowledge

This is an intentionally sanitized synthesis of recurring requirements, not a verbatim transcript, hidden memory, or claim that every requested feature is complete. Original messages contain credentials and private targets and must not be distributed. Repository source, fresh live state, current user instructions, and dated handovers supersede this guide.

## Product

- Convert content writers' Word lesson plans and Classe units into readable, interactive Moodle lessons without losing source content, pages, questions, answers, media or teacher metadata.
- Three audiences: authors upload/review/correct and approve lessons; content managers manage design profiles and module templates; engineers inspect XML/JSON, parsing, logs and diagnostics. Technical formats should not be the ordinary author's interface.
- Home groups Drive folders as works and works as lesson grids. Allow metadata/name correction and resynchronization without multiplying one work per document or discarding reviewed changes.
- The workflow evolved toward marked free-form documents, page review before new-template comparison, in-place correction suggestions, and a synchronized detachable Moodle page preview. Consult the current product implementation rather than recreating a historical six-step wizard.
- Batch export is for approved lessons in a work, with an explicit Moodle destination and the current operator's username/password. Do not reuse the original operator's configured account for other users.

## Content And Design

- Bracket markers describe content/question semantics. Legacy adapters tolerate authors departing from a template; ambiguities remain reviewable rather than silently invented or deleted.
- Keep source text separate from its chosen design. Content blocks need ordinary unstyled text, independent styled blocks, and explicit composition, not one inherited wrapper for the whole page.
- Each profile owns its component types, keywords, fixed settings and dynamic fields. Visual editing should support direct field insertion and readable live previews without requiring HTML/CSS knowledge; advanced editing is for those who choose it.
- The target output is the approved Moodle lesson design, not the automation client's own styling. Respect RTL, fonts, spacing, responsive layout and the profile's media/source/question treatments.
- Literature old/new render policies, Bible, oral-law/Mishna and Halakha are distinct. Manual reference units and approved units are protected from unrelated batch repairs.

## Changes That Must Stay Scoped

- Some earlier instructions requested activities adjacent to their worksheets; later instructions moved activities after lessons. Confirm the current target's policy rather than selecting whichever historic instruction is convenient.
- Open-response height policy had an important exception: plain answers can be compact, but tables/complex templates need measured usable editor space. Do not reapply a universal five-line cap to them.
- Automatic open-response submission feedback was explicitly authorized in a particular later course maintenance task after earlier requests preserved manual grading. That is not blanket authorization to change grading everywhere.
- Recording prompts later used Moodle's normal rich answer editor without a separate attachment requirement in a particular task. Keep the user's current per-question requirements; do not assume all recording questions need file-only grading.
- Teacher guide lesson numbers and titles require checking the actual source; a guide-looking final chapter may actually be a missing lesson answer page.
- No public answer booklet was requested for the learner in the review workflow. Teacher guide answers and student-visible automatic feedback have different visibility.

## What This Package Does Not Claim

- It does not include account sessions, the complete chat, confidential curriculum files, production backups, or a running service.
- It does not certify all historic course repairs as complete. Some source media, recording reports, permissions, and native plugin capabilities remained blocked or unverified.
- The previously recorded Word backend test run had three failing synthetic cases; a fresh run is required. Classe's server test command is a placeholder, not a passing suite.
- A retained source snapshot includes working-tree files, not necessarily a deployed release. Preserve its provenance manifest and verify the receiving environment before publication.
