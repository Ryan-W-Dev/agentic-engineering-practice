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
3. **Check the staged snapshot matches what was tested.** Jest tests the files in the working tree, but a commit only takes what is staged. If anything is staged (`git diff --cached --name-only` is not empty) and any of those files also has unstaged changes (`git diff --name-only`), the staged version is not what passed. Do not report the changes as ready to commit: list those files, tell the user to review and stage the intended changes, then run `/verify-app` again. Do not stage anything yourself.
4. **Report the result clearly.** Give one of:
   - **All passing:** "All N tests passing across M suites; all endpoints verified." Mention anything you fixed in step 2.
   - **Failures remaining:** list each failing test (suite and test name), the error, and what still needs addressing.
   - **Staged snapshot out of date:** tests pass, but list the files from step 3 whose staged version differs from the tested one.

Do not commit as part of this command. It only verifies.
