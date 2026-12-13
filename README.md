# Moodle Course Automation

סקיל ל-Codex להמרת שיעורי Word/Google Drive ויחידות Classe ל-Moodle, לבקרת איכות ולתיקונים ממוקדים תוך שימור התוכן והעריכות הידניות.

## מה כלול

- הנחיות עבודה ומפת הקוד של פרויקטי האוטומציה הקיימים.
- הפרדה בין תכנים, שאלות, תשובות, תבניות מענה ופעילויות.
- כללים לבדיקת המקור מול התוצאה ב-Moodle ולשימור הגדרות ועיצוב.
- מתקין שאינו דורס סקיל קיים, והפעלה מקומית עם חשבון אישי מבודד.
- כלי לאריזת סקיל וליצוא צילומי מקור נפרדים עם סינון סודות.

המאגר מכיל את **הסקיל וכלי העזר שלו**, לא את קוד היישומים, חומרי הקורסים או השיחה המקורית. פרויקטי Word server, Word client ו-Classe נשארים נפרדים. הסקיל אינו נותן הרשאה לחשבון או לאתר Moodle.

## התקנה

הורידו את המאגר או את קובץ הסקיל מה-Releases. בחילוץ המאגר:

```powershell
node .\skills\moodle-course-automation\scripts\install.mjs
```

בחילוץ `moodle-course-automation.zip` מה-Release:

```powershell
node .\moodle-course-automation\scripts\install.mjs
```

נדרשים Node.js ו-Codex או סוכן תואם Skills. המתקין משתמש ב-`CODEX_HOME/skills`, ואם לא הוגדר, ב-`~/.codex/skills`. התקנה קיימת לא נדרסת. פתחו שיחה חדשה לאחר ההתקנה.

## שימוש

```text
השתמש ב-$moodle-course-automation ודבר איתי בעברית.
המקור: [קישור Word/Drive או Classe שלי]
היעד: [קורס/יחידה מורשים שלי]
פרופיל העיצוב: [הפרופיל הנדרש]
דף עבודה לדוגמה להגדרות: [קישור שלי]
בדוק את המקור ואת מצב היעד, והצג פערים ותוכנית לפני כתיבה.
אל תמחק קיים ואל תשתמש בחשבון או בחיבור של אדם אחר.
```

לפעולות ההמרה והפרסום דרוש קוד היישום המתאים עם תלויות מותקנות. קוד היישומים **אינו נגיש אוטומטית דרך התקנת הסקיל**; בקשו גישה מורשית למאגרים או לחבילות מקור נפרדות. אין לבנות מחדש את האוטומציה רק מפני שהקוד טרם סופק.

## התחברות אישית

אין סיסמאות, cookies או חיבורים שמורים במאגר. אין לשלוח סיסמה בצ'אט. מתוך תיקיית הסקיל, עם שרת Word שהותקן בנפרד:

```powershell
powershell -NoProfile -File .\scripts\start-personal-session.ps1 -Repository 'C:\projects\word-automation-server' -Mode check
powershell -NoProfile -File .\scripts\start-personal-session.ps1 -Repository 'C:\projects\word-automation-server' -Mode serve
```

המסוף מבקש שם משתמש וסיסמה מוסתרת. `check` בודק את ההגדרה מקומית בלבד, לא את נכונות הסיסמה. `serve` מפעיל שרת עם session ריק ונפרד, ללא טעינת `.env` של היוצר. הפעלת השרת אינה כשלעצמה העברה ל-Moodle.

השרת מיועד לשימוש מקומי אישי, לא לשירות ציבורי מרובה משתמשים. החשבון שלכם צריך להיות מורשה, והתוספים הנדרשים חייבים להתקיים באתר Moodle שלכם. התחברות SSO עשויה לדרוש פעולה ידנית.

## מדריכים

- [התקנה והתחלת עבודה](skills/moodle-course-automation/references/onboarding-he.md)
- [חשבונות אישיים והפעלה](skills/moodle-course-automation/references/personal-accounts.md)
- [מפת הפרויקטים ופקודות](skills/moodle-course-automation/references/project-map.md)
- [Word ו-Drive](skills/moodle-course-automation/references/word-workflow.md)
- [Classe](skills/moodle-course-automation/references/classe-workflow.md)
- [פעולות ובדיקות Moodle](skills/moodle-course-automation/references/moodle-operations.md)

## בדיקות ואריזה

```powershell
cd .\skills\moodle-course-automation
node --test scripts/share-snapshot.test.mjs scripts/personal-accounts.test.mjs
node scripts/package-skill.mjs --out C:\packages\new-skill-release
```

האריזה נבדקה ב-Windows עם `tar` התומך ב-ZIP. הבדיקות כוללות גם נתיבי Windows עם הבדלי אותיות גדולות/קטנות. אלה אינן בדיקות מלאות של היישומים או הוכחה שהחשבון שלכם מתחבר לאתר מסוים.

## היקף ההפצה

לא נכללים פרטי פרודקשן, חומרי לימוד פרטיים או היסטוריית Git של היישומים. שמות ומזהים היסטוריים בקוד יישום שיסופק בנפרד אינם הרשאה לשנות קורס. לא נבחר במאגר זה רישיון חדש; עצם הפרסום אינו מעניק זכויות שימוש בחומרי צד שלישי.
