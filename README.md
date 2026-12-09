# Vocabulary Tests

Mobile-first multiple-choice vocabulary tests. Results are sent to Telegram (summary + answers .txt).

The main page shows a 404. Each test lives at its own link:

- `/lessons-1-10/` â€” Lessons 1â€“10 (60 questions)
- `/class-vocab-1/` â€” Class Vocabulary 1 (42 questions)
- `/feastables-ghana/` â€” Video Quiz: The City in Ghana (25 questions + voice-note summary)
- `/read-aloud-1/` — Read Aloud 1 (10 sentences; recorded freely, then Send all: each sentence as text + voice note)

## Adding a new test

See [CLAUDE.md](CLAUDE.md) for full step-by-step instructions (written so any Claude chat, even on a phone, can add a test).
Results are sent through the Cloudflare relay in `relay/`; no tokens are stored in this repo.
