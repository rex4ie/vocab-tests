# Vocabulary Tests

Mobile-first multiple-choice vocabulary tests. Results are sent to Telegram (summary + answers .txt).

The main page shows a 404. Each test lives at its own link:

- `/lessons-1-10/` — Lessons 1–10 (60 questions)

## Adding a new test

1. Copy `tests/lessons-1-10.js` to `tests/<new-id>.js` and change `id`, `title`, `short`, `lessons` and `questions`.
   The correct answer is always the **first** option; choices are shuffled for students.
   Types: `B` fill in the blank (`___`), `D` definition, `P` Persian meaning, `U` correct usage.
2. Copy the `lessons-1-10/` folder to `<new-id>/` and in its `index.html` change
   `../tests/lessons-1-10.js` to `../tests/<new-id>.js`.
3. The test is now at `/<new-id>/`.
