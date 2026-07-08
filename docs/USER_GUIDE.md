# SystemCraft — User Guide

A guide to *using* SystemCraft to learn system design. No coding required — this is for learners.

🔗 https://system-design-for-all.vercel.app

---

## What SystemCraft is

Most system-design prep is passive reading. SystemCraft is built around three verbs:

- **Read** — clear explanations of each topic, with comparison tables and a glossary.
- **Play** — interactive playgrounds where you change inputs and watch the concept respond.
- **Practice** — interview questions that come back to you on a spaced-repetition schedule, so they stick.

You can read every topic and use every playground **without an account**. An account adds progress tracking and flashcard practice.

---

## Do I need an account?

| Feature | Without account | With free account |
|---|---|---|
| Read all topics | ✅ | ✅ |
| Use all playgrounds | ✅ | ✅ |
| Browse interview questions & answers | ✅ | ✅ |
| **Flashcard practice (spaced repetition)** | — | ✅ |
| **Progress tracking & dashboard** | — | ✅ |

To create one: click **Start learning** (top right) → enter an email, a password (8+ characters), and a display name. You stay logged in across visits, and you can log out any time from the header.

---

## Browsing topics

Click **Topics** in the header for the full grid. There are five topics:

1. **Cache** — how to make reads fast with a fast, temporary store.
2. **Rate Limiting** — how APIs politely tell users to slow down.
3. **Consistent Hashing** — how to add servers without reshuffling all your data.
4. **Key-Value Store** — how a database like Amazon's Dynamo splits, copies, and agrees on data.
5. **Unique ID Generation** — how to create unique IDs across many servers with no coordination.

A ⚡ badge means the topic has an interactive playground.

**Inside a topic** you'll find:
- **Concept sections** — the core explanation in plain language.
- **Comparison tables** — options side by side.
- **Callout boxes** — 💡 interview tips, 🌍 real-world examples, ⚠️ warnings.
- **The playground** (if the topic has one).
- **Glossary** — quick definitions of the key terms.
- **Interview Q&A** — click any question to reveal the answer.

On the left, the **"On this page"** menu jumps you to any section, and a thin progress bar fills as you scroll.

---

## The playgrounds

Each one is meant to be poked at. Here's what to try.

### Consistent Hashing
A ring with servers placed around it, and keys that "belong" to the next server clockwise.
- **Add / remove servers** and watch how many keys move. Compare it to naive modulo hashing (which moves almost everything).
- **Change the number of virtual nodes** and watch the load even out.

### Rate Limiting
Two algorithms — Token Bucket and Fixed Window — reacting to the same traffic side by side.
- **Fire single requests or bursts** and watch which pass (green) and which are rejected (red).
- **Run the "boundary attack"** to reproduce the Fixed Window flaw: it lets through roughly double the intended limit around the reset moment, while Token Bucket holds the line.

### Key-Value Store
A ring of nodes storing copies of a key.
- **Tune N, W, and R** — the number of copies, write confirmations, and read replies required.
- **Kill nodes** (click them) and watch reads and writes succeed or fail, and see when the "W + R > N" rule keeps your reads fresh.

### Unique ID Generation
A 64-bit Snowflake ID, broken into its parts.
- **Hover each segment** (time, datacenter, machine, counter) to see what it does.
- **Generate IDs** — including a burst in the same millisecond and several machines at once — and confirm they never collide and stay roughly time-ordered.

---

## Practice mode (flashcards)

Click **Practice** in the header (requires login). This drills the interview questions using **spaced repetition** — the same idea as Anki: questions you find easy come back less often; ones you find hard come back sooner.

How a session works:
1. A question appears. Think through your answer.
2. Click **Show answer**.
3. Rate how it went:
   - **Again** — you missed it; it returns in ~10 minutes.
   - **Hard** — returns soon.
   - **Good** — returns later.
   - **Easy** — returns much later.
4. The next due card loads automatically.

You can practice **all topics** or filter to a single topic. The app schedules each question per-topic and per-user, so your queue is personal to you.

---

## Dashboard

Click **Dashboard** (requires login) to see:
- How many topics you've completed.
- How many questions are **due now**.
- How many you've reviewed overall.
- Your per-topic progress.

---

## Switching theme

Use the ☀️ / 🌙 button in the header to toggle between dark and light. Your choice is remembered on your device.

---

## Tips for getting the most out of it

- **Play before you read.** Break something in a playground first — you'll read the explanation with a question already in mind.
- **Use the interview tips.** The 💡 callouts are written as things to actually say in an interview.
- **Practice a little, often.** Spaced repetition works best in short, regular sessions — five minutes a day beats an hour once a week.
