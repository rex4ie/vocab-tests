# Guide for Claude: adding a new test to this app

This repo is a static vocabulary-test site hosted on GitHub Pages at
`https://rex4ie.github.io/vocab-tests/`. Each test has its own link: `https://rex4ie.github.io/vocab-tests/<test-id>/`.
The main page is a deliberate 404. Results go to the teacher's Telegram through a Cloudflare relay. No setup
or secrets are needed to add a test, and **no bot token or chat id may ever be added to this repo**.

You can do everything below with the GitHub web editor or a GitHub connector — no build step, no install.
Pushing to `main` publishes automatically within about a minute.

## Files involved

| File | Purpose | Touch it? |
|---|---|---|
| `tests/<test-id>.js` | The test's data (title, lesson names, questions) | **Create** |
| `<test-id>/index.html` | The page at the test's link | **Create** (copy) |
| `assets/app.js`, `assets/app.css` | Shared engine and design for all tests | No |
| `index.html`, `404.html` | The 404 main page | No |
| `relay/` | Cloudflare Worker that sends results to Telegram | No |
| `README.md` | List of tests | Add one line |

## Steps

1. **Pick a test id**: lowercase, words joined by hyphens, e.g. `lessons-11-20`, `unit-3-review`. It becomes the URL.
2. **Create `tests/<test-id>.js`** using the format below.
3. **Create `<test-id>/index.html`**: copy `lessons-1-10/index.html` exactly, and change only this line
   `<script src="../tests/lessons-1-10.js"></script>` → `<script src="../tests/<test-id>.js"></script>`.
4. **Add a line to the test list in `README.md`**: `` - `/<test-id>/` — <title> (<N> questions) ``.
5. Commit to `main`. Give the user the link `https://rex4ie.github.io/vocab-tests/<test-id>/`.

## Test data format (`tests/<test-id>.js`)

```js
window.TEST = {
  id: "lessons-11-20",            // must equal the file name and folder name
  title: "Lessons 11–20",         // shown in the tab title, Telegram report and answers file
  short: "Lessons 11–20",         // shown in the header (keep under ~14 characters)
  lessons: ["", "Health & Body", "Travel & Transport" /* ... */],
  questions: [
    {l:1, t:"B", q:"She went to the doctor because of a bad ___.", o:["cough","journey","ticket","route"]},
    {l:1, t:"D", w:"symptom", o:["A sign of an illness","A place to stay","A kind of medicine","A long trip"]},
    {l:1, t:"P", w:"recover", o:["بهبود یافتن","سفر کردن","رزرو کردن","تأخیر داشتن"]},
    {l:1, t:"U", w:"injury", o:["He got a serious injury playing football.","She injuried the bus yesterday.","The injury of the hotel was cheap.","They injury very happy today."]},
  ]
};
```

Rules:
- **`lessons`**: index 0 is always `""`. Lesson numbers in `l` index into this array, so `l:1` → `lessons[1]`.
  Lesson numbers do **not** have to start at 1 — for lessons 11–20, either renumber them 1–10 or fill the array up to index 20
  (`lessons[11]` = lesson 11's name, unused slots `""`). The Telegram report lists scores for each lesson used.
- **`o` (options)**: exactly 4 strings. **The first option is always the correct answer.** The app shuffles them for each student.
- **`t` (type)** and its fields:
  - `B` Fill in the blank: needs `q` containing `___` (three underscores) where the word goes. Options are words.
  - `D` Closest definition: needs `w` (the word). Options are English definitions.
  - `P` Closest Persian meaning: needs `w`. Options are Persian words/phrases.
  - `U` Correct usage: needs `w`. First option is a natural sentence using the word correctly; the other three misuse it
    (wrong part of speech, wrong meaning, nonsense collocation).
- Use only straight double quotes `"` around strings; escape any `"` inside text as `\"`. Apostrophes (`'`) are fine.
- Keep the existing format: one question object per line.

## Writing good questions

- If the user gives a word list or a PDF, take the words from it. Use the source's definitions where possible.
- Balance the four types (about equal counts) and spread questions evenly across lessons.
  The first test uses 60 questions: 6 per lesson × 10 lessons, 15 of each type.
- Wrong options (distractors) should be plausible: same part of speech, and preferably other words from the same lessons.
  Never make two options correct. Keep options similar in length so the right one doesn't stand out.
- `B` sentences must have only one option that fits grammatically and in meaning.
- `P` meanings: use common, standard Persian equivalents; distractors are Persian meanings of other words from the lessons.
- Don't reuse the exact same word in two questions of the same test unless the user asks.

## Checklist before committing

- [ ] `id` equals the `tests/` file name and the folder name.
- [ ] The folder's `index.html` points at `../tests/<test-id>.js`.
- [ ] Every question has 4 options, the correct one first, and the fields its type needs (`q` with `___` for B, `w` otherwise).
- [ ] Every `l` value has a name in `lessons`.
- [ ] The file is valid JavaScript (balanced brackets, commas between objects, no smart quotes around strings).
- [ ] No tokens, chat ids or personal data added anywhere.

## Changing an existing test

Edit `tests/<test-id>.js`. Students who already started keep their saved answers by question position, so if a test is
already in use, avoid inserting or reordering questions. Fix wording in place, or create a new test id instead.

## Read-aloud pages

A read-aloud page uses `assets/read.js` instead of `app.js`. Data goes in `tests/<id>.js` as`n`window.READ = {id, title, short, maxSec, sentences:[...]}`; copy `read-aloud-1/index.html` and change its data script line.
Students record every sentence (re-recording as often as they like; recordings are kept in IndexedDB across refreshes), then tap one Send all button. For each sentence the teacher gets a text message with the sentence, then the voice note.


## Cache busting

Pages load scripts and CSS with `?v=<yyyyMMddHHmm>`. After changing anything in `assets/` or `tests/`, bump that number in every page's `index.html` so phones don't keep the old code.

