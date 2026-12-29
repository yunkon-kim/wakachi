---
name: git-commit
description: Generate conventional commit messages for Wakachi based on staged Git changes.
---

# Generate Conventional Commit Message

1. **Identify Staged Changes**
   // turbo
   Run `git diff --cached --name-status` to list staged files.
2. **Handle Empty Staging Area**
   If no files are staged, tell the user to stage changes (`git add`) first.
3. **Analyze Diff Content**
   // turbo
   Run `git diff --cached` to inspect functional impact. Treat `package-lock.json` as lower-priority context.
4. **Select Type and Scope**
   - **Types**: `feat`, `fix`, `refactor`, `enhance`, `update`, `docs`, `test`, `context`, `chore`, `ci`
   - **Scopes**: `data`, `ui`, `theme`, `search`, `offline`, `scripts`, `ci`, `docs`
5. **Compose Commit Message**
   - **Title**: `type(scope): description` (`<= 50` chars, imperative mood, lowercase start, no `&`).
   - **Body**: Max 5 bullets, each `<= 60` chars, starting with a capital letter. Focus on functional impact only.
   - **Breaking Changes**: Append `!` before `:` and add `BREAKING CHANGE: <reason>` footer if schema or public structure breaks.
6. **Output Result**
   Return the commit message in a plain code block ready to copy (do not wrap in `git commit`).
