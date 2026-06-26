# CNVS AI

A creative workspace for building interactive web designs with AI, where generations become persistent artifacts you can move, edit, inspect, and remix, not messages that disappear into a chat thread.

## Why I built this

Every AI design tool I tried had the same problem: you prompt, you get HTML, you copy it somewhere, you lose context, you start over. CNVS treats each generation as a canvas node — it lives on a spatial board, connects to its revisions, and stays editable at the element level.

## What it does

- Generate web designs from prompts via Gemini, with a style system that pushes outputs toward distinct visual languages (Swiss, Holographic, Editorial, Terminal, and others) instead of generic templates
- Two generation modes: Architect for complex first-pass layouts, Editor for targeted changes to existing designs
- Spatial canvas: drag cards, zoom, pan, minimap, see revision edges between a design and its iterations
- Live preview inside a sandboxed iframe with console output captured and navigation blocked
- Click any element in the preview to annotate it and request specific changes
- Component inspector: select a DOM element, extract it as a JSX/Tailwind snippet
- Screenshot export, HTML download, project history, public/private projects
- Community gallery with remix counts, public profiles, and search
- BYOK: paste your own Gemini API key (free at ai.google.dev), no subscription needed

## Tech

Next.js · React · TypeScript · Tailwind · Framer Motion · Supabase · Vercel AI SDK · Google Gemini · Puppeteer · Sharp · Shiki

## Run it locally

1. Clone the repo
2. Copy `.env.example` to `.env.local` and fill in your Supabase credentials
3. `npm install` then `npm run dev`
4. Open settings and paste your Gemini API key to start generating

## Demo

[Live demo →](https://cnvs2ai.vercel.app)

![CNVS AI demo](./demo.gif)