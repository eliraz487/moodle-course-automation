# Classe Workflow

## Keep The Render Policies Separate

Read the selected dataset/library policy before selecting a renderer. The old Classe Live literature catalog and the newer `safrut5781` library have different behavior. Do not fix the new library by changing the old renderer globally.

Implementation map:
- `server/src/csv-dataset/`: Classe API/catalog input and hierarchy.
- `server/src/class-e-to-html/`: HTML rendering.
- `server/src/class-e-to-xmlModule/`: question XML and types.
- `server/src/render/`: new-library routing, worksheet/content/activities and settings.
- `server/scripts/qa/`: batch and audits; existing project skills cover render validation and Moodle writes.

Read the current unit, lesson, task, source text, media, options/keys, and teacher metadata. Do not replace an inaccessible unit with a guessed work or change the catalog to disguise a 403. Report which item is unavailable without disclosing tokens.

## Library-Specific Requirements

For the new literature library, preserve lesson-type metadata from the source. Historical icon filenames map as follows:

| Source filename | Lesson group |
| --- | --- |
| `introduction_or_mavo_typelesson_icon.svg` | הקדמה ומבוא |
| `euin_or_analyze_typelesson_icon.svg` | עיון וניתוח |
| `echo_typelesson_icon.svg` | הדהוד |
| `0.svg` | שאלת בגרות |

Lesson-type guidance and separators are profile-specific. Choice-path and no-AI lessons may have different examiner instructions; derive them from source metadata. New introduction templates may differ from regular lessons; inspect a currently approved reference rather than reconstructing it from a vague past description.

`splitScreen` is not automatically a poem. It can contain a passage, media, a PDF with interactive overlays, or another task. Preserve meaningful content, and do not render an empty lyrics wrapper. H5P support is task/product-dependent; the Word MVP explicitly did not support it. Do not introduce it as a universal default.

`cloudTag`, `stickyNotes`, open survey/forum prompts, and option-based surveys can require separate Moodle word cloud, notes, forum, or choice modules. Distinguish option-based choice from discussion. The worksheet keeps the numbered instruction and link; the activity retains its question and design. Task-specific mapping overrides an old general rule such as ignoring all AI declarations.

Numbered linked instructions align to the first text line and RTL edge, not inside the action button. Some approved templates use emoji in navigation buttons and designated bitmap icons in the activity wrapper; do not swap these. Inspect current component definitions for URLs/colors rather than globally injecting another profile's icons.

## Course Integrity

The manually perfected works "תהילה" and "גאווה" are protected references in the originating Hemed course. Never overwrite them as a side effect of a batch. A receiving operator should configure their own protected module/section IDs; names alone are not a stable identifier.

Ordering evolved during the project. Determine the current approved arrangement from the target/template; later batches grouped lessons by intro, analysis, echo, exam, followed by student activities. Do not unconditionally restore the earlier adjacent-activity layout.

Teacher introduction can be content/book rather than a graded worksheet. But a lesson with no ordinary quiz questions may still contain a notes/word-cloud activity and be a student worksheet, not a book. Teacher books should include answers for each actual lesson, including open-question sample answers clearly labeled as such, not duplicated teacher-intro chapters. Preserve the approved "פתיחת השיעור" link label where applicable.

For summary lotteries, random pools must contain eligible scored questions, not non-graded descriptions. The lottery links to the summary worksheet and teacher guidance rather than exposing the question early. Secure access codes belong in native worksheet password settings, not only in visible HTML. Attempts/marks and normal lesson limits are template-specific; never copy a lottery's one-attempt restriction across all lessons.

Before declaring success, compare source and live lesson counts, question types/instructions, answer data, page content associations, books, activity destinations, group separators, marks, and settings. A course transfer is not complete just because topics exist.
