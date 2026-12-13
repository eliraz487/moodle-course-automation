# Moodle Operations And Preservation

## Read, Plan, Apply, Verify

Use the existing integration with the target site's actual installed modules. `moeworksheets`, `moemarker`, `essayautograde`, and available form fields are site/plugin-dependent, not standard features promised for every Moodle installation.

For a live edit:

1. Record exact course/module/section identities and protected neighbors. Distinguish a stable section ID from a section number, and a course-module ID (`cmid`) from an instance ID or question-version ID. Copied courses have different identities.
2. Capture fresh settings, questions/versions/bank entries, slots, marks, pages, content records/links, modules and ordering. Store backups privately in a new run directory. Do not overwrite the original snapshot after applying changes.
3. Build a field-level plan against the current state. For design-only work, isolate HTML/CSS changes and compare substantive text/links/media/keys. Normalize only demonstrably transient values such as draftfile URLs; do not normalize away actual changes.
4. Re-read and compare before writing to detect concurrent manual edits. Apply only the requested fields. Native form serialization must preserve hidden values, disabled settings, multi-value controls, and editor draft state. A disabled ordinary checkbox may need omission, while a Moodle advanced checkbox needs its hidden unchecked value; test the actual field.
5. Read back every changed field, then open the native worksheet preview for each affected page. Verify content visibility, interactions, scrolling, media, options, teacher feedback boundaries, and marks. Use desktop and a narrower viewport for layout changes.
6. Compare all protected fields and neighbors with the fresh before-state. Record receipts and unverified items. Do not retry an entire creation batch after a timeout; discover what was actually created first.

Credentials and sessions are operator-owned. A redirect to SSO or a login page is not a successful worksheet response even if HTTP is 200. Use a bounded normal sign-in attempt, then ask for session renewal or the missing permission. Never bypass CAPTCHA or access controls, extract another browser's cookies, or hide an authentication failure.

## Question Bank And Category Repairs

Default worksheet categories are resolved from the live worksheet context, not guessed from names or old course IDs. Snapshot question-bank entries, versions, slots, and references first.

- Move the referenced bank entry to the worksheet's default category without rewriting its text, answers, response template, page associations, or weights.
- Investigate questions shared by more than one activity, random-pool questions, and historical versions before assigning ownership or deleting anything. Equal counts alone do not prove equal identity or usage.
- Verify actual IDs and references, then counts and category names. A category name can include lesson and work, but naming is not ownership evidence.
- Deletion requires explicit scope and a proven lack of use, including indirect/random references where the available interface permits checking. If the account cannot establish usage, do not delete.
- Gradebook categories are separate from question-bank categories. Never change one while repairing the other, especially where manually configured.

## Settings And Grading

Use the applicable saved module template; distinguish fixed settings from dynamic title/instruction HTML. An example worksheet is not an instruction to overwrite its content or copy passwords.

Instructions, response boxes, teacher examples, and actual answer keys are distinct. Do not change manual grading to automatic length-based grading just to display a submit indicator without explicit approval. An "הוגש" label must reflect actual saved/submitted state, not a decorative success message.

Attempts apply at different levels: worksheet attempts, question behavior/penalty, and hint retries can interact. Test a teacher preview response; do not infer a two-attempt limit from a single dropdown. If switching question type, establish learner-attempt constraints, preserve source questions and slot/mark relationships, and verify the new type before unassigning anything.

## Teacher Books And Separated Exams

A teacher book needs correct Hebrew titles, one actual guide chapter, and answers or clearly labeled examples for all intended lessons/questions. No duplicate page titles in the body. Keep teacher-only material hidden according to the approved visibility policy. Check every chapter and its destination links; fixing one chapter is not a book-wide fix.

When moving exam questions to a separate quiz, preserve wording, key, score, behavior and ordering; verify the new quiz and its preview before removing worksheet slot associations. Do not delete bank questions or learner attempts. Whether the quiz is per lesson or per unit is a user choice, not a universal rule.

## Content And Visual QA

Check citations and source blocks required by each question, not merely wrapper presence. Preserve vocalized Hebrew, verse references, images and original-quality banners. Detect empty boxes, repeated wrappers, missing iframe fallback, hidden overflow, prompt/answer leakage, incorrectly nested tables, wrong fonts, and question numbers isolated on a previous line. Improve semantic HTML before resorting to rasterized text.

Source text in images can be blurred by Moodle resizing. Inspect the actual original and rendered dimensions, asset URL, compression and template before replacing it. Do not generate a lookalike or alter a caption's wording unless that change is in scope.

## Reporting And Review Decks

Mark a review item complete only after verifying its requested result. Preserve original comments/images and add status without silently replacing review evidence. Green status means verified completion, not simply that a patch was attempted. Export and inspect edited slide/document layouts with the appropriate artifact skill when those files are edited.
