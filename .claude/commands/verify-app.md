---
description: Run the full verification suite for this project. Run after any significant change, before committing.
---

Run the full verification suite for this project. Run this after any significant change, before committing.

The test suite uses supertest and exercises every API endpoint directly against the Express app (with an in-memory SQLite database). If all tests pass, the server and all endpoints are working correctly, so no separate build or server start is needed.

Follow these steps in order:

1. **Run the full test suite serially.** Run `npm test -- --runInBand`.
2. **Fix until green.** If any test fails, read the failure, fix the implementation, and run step 1 again. Repeat until every test passes.
   - Fix the implementation, not the test, unless the test itself is wrong. If you change a test, say why.
   - If a failure still can't be fixed after a reasonable attempt, stop and report it instead of looping forever.
3. **Check the staged snapshot matches what was tested.** Jest tests the files in the working tree, but a commit only takes what is staged. If anything is staged (`git diff --cached --name-only` is not empty), the working tree must match the staged snapshot exactly: no unstaged changes to any tracked file (`git diff --name-only` is empty) and no untracked, non-ignored files (`git ls-files --others --exclude-standard` is empty). Otherwise the tests may have passed only because of changes the commit will leave out (for example, a staged router that depends on an unstaged service change). In that case, do not report the changes as ready to commit: list the differing files, tell the user to review and stage the intended changes (or stash the rest), then run `/verify-app` again. Do not stage, stash or discard anything yourself.
4. **Report the result clearly.** Give one of:
   - **All passing:** "All N tests passing across M suites; all endpoints verified." Mention anything you fixed in step 2.
   - **Failures remaining:** list each failing test (suite and test name), the error, and what still needs addressing.
   - **Staged snapshot differs from what was tested:** tests pass, but list the unstaged and untracked files from step 3 that the commit would leave out.

Do not commit as part of this command. It only verifies.
