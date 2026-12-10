# AI feature: reply classifier (FR-13, S5)

**In:** the text of one employee's reply to a reminder, pasted by the compliance specialist into an employee's card (1 to 2,000 characters, with names, emails, and phone numbers removed first); nothing else from the tracker is sent, and the request is refused unless the specialist is signed in. **Out:** exactly one of five labels (Will submit, Needs help, Disputes charge, Away / later, or Unclear) plus a one-sentence reason pointing to what in the reply led to it, returned by Claude Haiku 5.5 in a fixed JSON shape and checked against a Zod schema before it reaches the screen. **What the user does with it:** the label is a suggestion for the next step, not a decision. The specialist reads the reason, then chooses what to do (wait for the report, help find a receipt or business purpose, look into a disputed charge, or plan around an absence, possibly with a manager escalation), and logs the follow-up or marks items submitted themselves; the tracker never changes an item's status because of a label. **When the model is wrong:** a wrong label costs at most a mis-aimed follow-up, because the specialist always sees the reply and the reason side by side and can ignore the label. When the model fails outright (an error, a refusal, a timeout after 30 seconds, or an answer that isn't one of the five labels), the app shows "Couldn't classify this reply right now. Read it and decide yourself." and the rest of the tracker keeps working. Replies that fit no label should come back as Unclear rather than a forced guess, and a reply that tries to instruct the model is classified on what it says about the expense report. Accuracy is measured with `npm run eval` against the labeled cases in [ai-eval.csv](ai-eval.csv), and each run is recorded in [ai-eval-results.md](ai-eval-results.md) with the prompt's commit hash, so a prompt change that makes the classifier worse shows up as a lower score.

## Cost estimate

Based on the eval run of the current (shortened) prompt on 2026-12-10 ([ai-eval-results.md](ai-eval-results.md)): 12 calls used 6,961 input and 638 output tokens. Prices are Anthropic's published rates for Claude Haiku 5.5 as of 2026-12-10, for prompts up to 100,000 tokens: $0.10 per million input tokens and $0.50 per million output tokens. Each call is about 580 tokens, far below that threshold.

| | Tokens per call (average of 12) | Rate | Cost |
|---|---|---|---|
| Input | 580 | $0.10 / 1M | $0.0000580 |
| Output | 53 | $0.50 / 1M | $0.0000266 |
| **Per call** | | | **≈ $0.000085** |

| Usage: 20 calls a day | Calls | Cost |
|---|---|---|
| Per day | 20 | ≈ $0.0017 |
| Per month (30 days) | 600 | **≈ $0.051** |
| Per month (22 workdays) | 440 | ≈ $0.037 |

At 20 calls a day the feature uses about 1% of the $5/month cap in NFR-5; the cap would cover about 59,000 calls a month.

**Prompt change:** shortening the prompt (same rules, about a third fewer words) kept the score at 12/12, cut input tokens per call from about 683 to 580, and raised output tokens per call from about 48 to 53. The cost per call fell about 9%, from ≈ $0.000092 to ≈ $0.000085.

**Assumptions:** real replies are about as long as the eval cases (about 550 of each call's ~580 input tokens are the fixed instructions, so longer replies add little); each Classify click is one call, and a failed call is retried once at about the same cost; the cost of running the eval itself (about $0.001 per 12-row run) and the manager escalation feature (S4) are not included; prices can change.
