---
trigger: glob
globs: "**/*.md"
description: Markdown documentation style, grammar, and keyboard punctuation guidelines.
---

# Markdown Documentation Guidelines

- Write clear, concise documentation using headings and bullet points.
- Prefer present tense and active voice.
- Include accurate file links and runnable code blocks for commands.
- Never use middle dot (`U+00B7`) or em-dash (`U+2014`) in documentation prose. Use standard keyboard punctuation (`/`, `,`, `:`, `-`) or natural conjunctions instead.
- Avoid CommonMark broken bold delimiters such as `**텍스트(영문)**조사` (closing `**` after punctuation followed immediately by a Hangul particle renders literal `**` on GitHub). Place parentheses outside (`**텍스트**(영문)조사`) or separate with a space.
