# Code base analysis: `app/`

What's inside the Expense Deadline Tracker's `app/` folder, where each piece runs, and how big
it is. Written for someone learning how web apps are built.

Analyzed on 2026-12-01, at the v1 version (data kept in the browser, no database yet).

## The big picture first

A web app has two sides:

- **The server** is a computer that waits for requests and sends back pages. When the app is
  deployed, that's Vercel's computer. When you run `npm run dev`, it's your own laptop.
- **The browser** (the client) is Chrome, Safari and so on. It receives the page, shows it, and
  runs the JavaScript that makes buttons do things.

This app is built with **Next.js**, a framework (a ready-made structure for building apps) that
lets one project hold code for both sides. A line at the top of a file decides which side it's
for: `"use client"` means "send this to the browser." Files without it stay on the server by
default.

In v1, almost all the real work happens **in the browser**. The server only sends the page
shell. Your data is saved in the browser's own storage, called **localStorage**, so it never
leaves your computer. That's why there's no database code yet; Supabase arrives in Lab 6.

## 1. Every directory and its purpose

| Directory | Purpose |
|---|---|
| `app/` | The root of the project. Holds the configuration files and the folders below. You run `npm` commands from here. |
| `app/src/` | All the source code you wrote (the code that becomes the app). |
| `app/src/app/` | The **pages** of the app. Next.js turns this folder into web addresses: `page.tsx` here becomes the home page at `/`. It also holds the main screen component and its test. |
| `app/src/lib/` | The **library**: helper code that isn't a page. Holds the business rules (deadlines, statuses, reminders) and the code that saves data. Other files import from here using the shortcut `@/lib/...`. |
| `app/public/` | **Static files**: files sent to the browser exactly as they are, such as images. It currently holds five SVG icons left over from the Next.js starter template. Nothing in the app uses them. |
| `app/node_modules/` | Code written by other people (libraries such as Next.js, React and Vitest), downloaded by `npm install`. Never edit or commit it. *Generated, git-ignored.* |
| `app/.next/` | The **build output**: Next.js's compiled, ready-to-run version of your code, made by `npm run dev` or `npm run build`. *Generated, git-ignored.* |

## 2. Where each file runs

### Runs in the browser

| File | Lines | What it does |
|---|---:|---|
| `src/app/tracker.tsx` | 496 | The whole interactive screen: the list of expense items grouped by employee, the add-item form, the reminder text, and the settings. Starts with `"use client"`, so it runs in the browser. It loads saved data when the page opens and saves after every change. |
| `src/lib/expenses.ts` | 323 | The **business rules**: how many days are left, when an item is Urgent or Overdue, how to group items, and how to write a reminder. These are plain functions with no screen code, so they're easy to test. It runs in the browser because `tracker.tsx` imports it. |
| `src/lib/storage.ts` | 53 | Saves and loads data using `window.localStorage`. Only a browser has `window`, so this file can only run there. |
| `src/app/globals.css` | 26 | Styles for the whole app. It brings in **Tailwind**, a styling tool where you style things with short class names such as `text-sm` or `px-4`. |
| `public/*.svg`, `src/app/favicon.ico` | none | Images. The favicon is the small icon on the browser tab. These aren't code, so they don't count toward lines. |

### Runs on the server

| File | Lines | What it does |
|---|---:|---|
| `src/app/layout.tsx` | 29 | The frame around every page: the `<html>` and `<body>` tags, the page title shown in the browser tab, and the fonts. |
| `src/app/page.tsx` | 19 | The home page (`/`). It draws the heading and the privacy note, then places the `<Tracker />` component inside. It's a **Server Component**: its HTML is built on the server and sent to the browser ready to show. |

> **One detail:** Next.js also builds a first draft of `tracker.tsx`'s HTML on the server, so
> the page appears quickly. At that point the tracker only shows "Loading…". Your saved data
> lives in the browser, so the server can't see it. Once the JavaScript reaches the browser, the
> tracker reads localStorage and draws your real list. Lines 63–69 of `tracker.tsx` do this
> inside `useEffect`, which is React's way of saying "run this in the browser after the page
> appears."

### Runs only on your computer during testing

These never reach users. `npm test` runs them with **Vitest**, a tool that runs tests.
**jsdom** stands in for a browser during the tests.

| File | Lines | What it tests |
|---|---:|---|
| `src/lib/expenses.test.ts` | 201 | The business rules in `expenses.ts`, checked against the acceptance criteria in `specs/user-stories.md`. |
| `src/app/tracker.test.tsx` | 140 | The screen in `tracker.tsx`: it fills in forms and clicks buttons, then checks what appears. |

### Configuration

These files are settings for the tools. They tell the tools how to build, check and test the
app, but they aren't part of the app users see.

| File | Lines | What it configures |
|---|---:|---|
| `package.json` | 33 | The project's ID card: the libraries it needs (**dependencies**) and the shortcut commands (`npm run dev`, `npm test`, `npm run build`). |
| `package-lock.json` | 8,431 | The exact version of every library and of every library *those* libraries need. `npm` writes it automatically so every computer installs the same versions. Never edit it by hand. |
| `tsconfig.json` | 34 | Settings for **TypeScript**, which is JavaScript with types: labels such as "this is a number" that catch mistakes before the code runs. It also sets up the `@/` shortcut. |
| `next.config.ts` | 17 | Next.js settings, including hooking Tailwind into the CSS build. |
| `vitest.config.mts` | 13 | Test settings: use jsdom as a pretend browser and understand React code. |
| `eslint.config.mjs` | 18 | Settings for **ESLint**, a "linter" that reads your code and warns about likely mistakes (`npm run lint`). |
| `.gitignore` | 41 | Tells Git which files never to commit: `node_modules/`, `.next/`, and `.env*` files (where secrets such as API keys go). |
| `next-env.d.ts` | 7 | Type information Next.js writes for TypeScript. Generated and git-ignored. |
| `tsconfig.tsbuildinfo` | none | A cache that helps TypeScript check code faster. Generated and git-ignored. |

### Documentation

| File | Lines | What it is |
|---|---:|---|
| `README.md` | 36 | The starter template's default instructions for running the app. It hasn't been customized yet. |
| `AGENTS.md` | 9 | Notes for AI coding tools, written by `next dev`, warning that this version of Next.js is newer than they may expect. |

## 3. Lines of code

Counted on 2026-12-01. Excludes `node_modules/` and the generated `.next/` build folder. Images
are left out because they aren't text.

| Group | Files | Lines | Non-blank lines |
|---|---:|---:|---:|
| App code you wrote (`.tsx`, `.ts`, `.css` in `src/`) | 6 | **946** | 857 |
| Tests | 2 | **341** | 301 |
| Configuration you can edit (`package.json`, `tsconfig.json`, `next.config.ts`, `vitest.config.mts`, `eslint.config.mjs`, `.gitignore`) | 6 | **156** | 142 |
| Documentation (`README.md`, `AGENTS.md`) | 2 | **45** | 28 |
| **Total written by people** | **16** | **1,488** | **1,328** |
| `package-lock.json` (written by `npm`) | 1 | 8,431 | 8,431 |
| `next-env.d.ts` (written by Next.js) | 1 | 7 | — |
| **Everything, including generated files** | **18** | **9,926** | — |

**The number to remember:** the app itself is about **950 lines**, plus about **340 lines of
tests**. Most of the code is in two files: `tracker.tsx` (the screen, 496 lines) and
`expenses.ts` (the rules, 323 lines). Over 8,000 of the lines in the folder are in
`package-lock.json`, a file no person wrote.

To recount yourself, run this from the `app/` folder (`git ls-files` lists only committed
files, so `node_modules` and `.next` are left out automatically):

```bash
git ls-files | grep -v -e '\.svg$' -e '\.ico$' | xargs wc -l
```

## How the pieces connect

```
Browser asks for "/"
        │
        ▼
Server (Next.js on Vercel)
  layout.tsx  ─ wraps ─▶  page.tsx  ─ includes ─▶  <Tracker />  (sent as "Loading…")
        │
        ▼  HTML + JavaScript travel to the browser
Browser
  tracker.tsx ── uses rules from ──▶ expenses.ts
       │
       └── loads and saves through ──▶ storage.ts ──▶ localStorage (inside this browser)
```

## What will change in Lab 6

When Supabase (the database and sign-in service) is added, data will move off the browser and
onto a server. Expect new files that run on the server and talk to the database. Expect secret
keys in `app/.env.local`, which `.gitignore` already keeps out of Git. And `storage.ts` will be
replaced or rewritten. This document should be updated then.
