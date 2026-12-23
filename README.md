# Vector HUB

![Vector HUB: run your organization in one place](images/01-cover.png)

Vector HUB is a web and Windows desktop app for running an organization. Chat, projects, calendar, shifts, finance, files and the org chart live in one place, and each person sees only what their role allows.

**[Open the live preview](https://vectorhub-demo.vercel.app)**. There is no sign-in. The company in it is made up, your changes stay in your browser, and you can install it from the browser menu.

This repository presents the project. The full source code is private; [four samples with their tests](samples) are here to read.

## What it does

| | |
|---|---|
| ![Chat](images/02-chat.png) | ![Project board](images/03-project-board.png) |
| Channels, threads, direct messages and files, with a line that marks what is new. | Projects with a board, a deadline and an approval step. |
| ![Calendar](images/04-calendar.png) | ![Finance](images/05-finance.png) |
| One calendar for the whole organization, in a dark or a light theme. | Cash, revenue, payables and budgets in one view. |
| ![Shift schedule](images/06-shift-schedule.png) | ![Org structure](images/07-org-structure.png) |
| A weekly schedule that won't publish while someone is double-booked. | Positions, seats and open roles for every department. |
| ![Built-in tools](images/08-built-in-tools.png) | ![Phone](images/09-phone.png) |
| Ten tools for documents, forms, reports, invoices, PDFs, spreadsheets, diagrams, images, QR codes and scans. | The same app in a phone browser, with its own bottom navigation. |

The full app also has voice rooms and meetings, a Discord integration, and Vectra, an AI assistant that answers from what the person asking is allowed to open. Those need a server, so they are off in the preview.

All screenshots use sample data.

## How it fits together

```mermaid
flowchart LR
  web["Web app<br/>React, TypeScript"]
  desktop["Windows app<br/>Tauri"]
  subgraph supabase["Supabase"]
    fn["Edge Functions"]
    db[("Postgres<br/>data and access rules")]
    store["Auth, Storage, Realtime"]
  end
  livekit["LiveKit<br/>voice and screen sharing"]
  claude["Claude API<br/>Vectra"]
  discord["Discord"]

  web --> supabase
  desktop --> supabase
  web <--> livekit
  desktop <--> livekit
  fn --> claude
  fn <--> discord
```

**Access rules live in the database.** Postgres row-level security decides who can read or change a row, so the rule holds even if a screen gets it wrong.

**Live updates follow the same rules.** Supabase Realtime delivers changes by default. A second path through Ably is built behind a setting: Postgres works out who may see a change and sends only those people a notice with ids in it, never the content.

**Secrets stay on the server.** The app never calls Discord or the AI model directly. Edge Functions hold the keys and check permissions first.

**The preview can't reach the real system.** It is a separate build that always uses in-browser sample data, contains no keys, and has a content security policy that blocks outside connections.

## Built with

| Part | Tools |
|---|---|
| Interface | React 19, TypeScript, Tailwind CSS 4, Radix UI, Motion |
| Data in the app | TanStack Query, Zustand, Zod |
| Backend | Supabase: Postgres, Auth, Storage, Edge Functions |
| Live features | Supabase Realtime, LiveKit, Ably (optional) |
| Desktop | Tauri 2 (Rust) |
| Tools | Tiptap, pdf-lib, PDF.js, ExcelJS, Tesseract.js |
| Testing | Vitest, Testing Library, Playwright |

As of December 2026 the project has 280 database migrations, 15 Edge Functions, 954 unit and component test files and 62 Playwright specs.

## Rights

Copyright © 2026 Luwis Hengdriano. All rights reserved. The images, text and code samples here are for viewing as part of a portfolio.
