# Word And Drive Workflow

## Read And Classify Before Rendering

Use the current parser and its intermediate lesson types. DOCX is an OOXML ZIP: runs, paragraph/table ordering, relationships, images, links, highlights, comments, and RTL properties can carry different meaning. Plain-text extraction alone is not a preservation check. Read `.docm` data without executing macros.

The intermediate model distinguishes lesson metadata, pages, `contentBlocks`, and `questions`. A question has separate prompt, options/pairs/marked words, response template, and teacher answer fields. Use that model rather than inventing another schema in a repair script.

Support the bracket-marked new template and legacy adapters independently. Examples of author-facing markers include `[עמוד]`, `[פרשנות]`, `[סרטון]`, and `[שאלה פתוחה]`; use the parser/catalog for the accepted vocabulary. A legacy table, green page marker, numbered list, or inconsistent heading should not change the new template contract. Preserve unresolved items for author review rather than silently deleting or guessing them.

## Lossless Review

1. Inventory source paragraphs, tables/cells, media/link relationships, answer highlights, page boundaries, teacher notes, and repeated sources. Track source locations so a missing item can be found.
2. Compare source to parsed pages/questions, then compare generated new-template DOCX to both. Question counts alone miss lost instructions, keys, and content.
3. Present the original and new Word document side by side with corresponding pages, editable converted content, and actionable suggestions. Do not make the author edit XML/JSON; reserve technical diagnostics for the engineer.
4. Maintain distinctions among page-wide source, question-local passage, instruction, options/task, teacher example, and learner response template. Do not repeat page media inside questions or leak model answers into prompts.
5. Keep parsed content and manual draft corrections as separate persisted states. Refreshing Drive or reopening a lesson must not overwrite approved edits. Load the selected lesson rather than reparse an entire folder to open one file.

## Known Classification Hazards

- Matching may be a table or two columns. Extract the instruction separately; pairs do not belong in the instruction. Numeric groups can indicate ordering, but confirm that they are an actual sequence, not merely numeric answer labels.
- True/false, word selection, gap filling, drag words, and `moemarker`/Moodle's installed marker type are different types. Do not silently downgrade them to essay. Unsupported types need an explicit review decision.
- A concluding question such as "מה ניתן להסיק ממידע זה?" is not a multiple-choice option. Preserve option boundaries and the marked correct key(s). Multiple correct answers need the approved multi-select instruction.
- Teacher answers belong in teacher feedback/guides, not the learner response template. Empty learner tables should stay fillable tables; size the editor to the actual table, not a fixed five-row box.
- The source may contain both video introduction/transcript and a question. Media classification depends on the URL/relationship and context, not only on words such as "סרטון". Keep page video in page content unless the question genuinely owns it.
- Separate drag-word/marker instruction from the task passage. Moodle generates its own word bank; do not duplicate a literal bank in the prompt. A marker type that replaces page content needs its own correctly linked page.
- Preserve semantic lists, line breaks, tables, emphasis, citations, vocalization, and tooltips. Strip unrelated source colors/fonts only at the design layer, not by flattening source structure.
- For consecutive content blocks, merge only within explicit compatible boundaries. Ordinary text and a styled source should remain distinct unless the author chooses a composition. An iframe is preferred for embeddable linked content only if the provider and security policy allow it; otherwise retain a working link.

## Design Profiles

Profiles for literature/drama-poetry, Bible, oral law/Mishna, and Halakha are distinct. Components and bracket keywords come from the selected profile's catalog; never expose a Mishna-only component in Bible just because the backend enum contains it. An unspecified design is ordinary text, not the previous block's wrapper.

Dynamic settings supply lesson title/number/work, instructions, and component content; fixed settings supply layout and Moodle behavior. Do not substitute the automation application's UI for the design of the generated Moodle lesson. Inspect actual rendered examples. Honor profile fonts and units; the literature workflow often uses Assistant body text at `1.125rem`, but that is not a license to overwrite another approved profile.

## Publish And QA

Prefer the current batch publisher and persisted approved drafts. Inspect historical scripts for hard-coded targets and profile restrictions. Confirm the target derived from the user's create-worksheet URL, the operator's own login, source lesson numbering, and applicable worksheet template settings.

Check all pages in the native Moodle worksheet preview, not just generated HTML. Compare page/question order, content links, keys, weights, settings, media, and table usability. The originating Word product groups numbered lessons first and standalone question activities at the end; preserve explicit approved exceptions and verify section boundaries.

Teacher-guide documents become teacher books, not student worksheets. Do not treat every zero-question lesson as a teacher guide. Publication must be resumable without duplicate modules, and progress reporting should distinguish preparation, authentication, creation, linking, and verification. Never improve speed by skipping preservation checks or using unbounded simultaneous Moodle writes.
