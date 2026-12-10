# User stories: Expense Deadline Tracker v1

Source: the Must requirements in [discovery/requirements.md](../discovery/requirements.md).
Acceptance criteria use the EARS pattern ("WHEN… THE SYSTEM SHALL…"). Each one can be checked with yes or no.

**Terms used below**
- **Days since charge** = today's date minus the item's charge date, in whole days.
- **Days left** = auto-approval day (fixed at 45, set by the expense platform) minus days since charge.
- **Status:** *Past auto-approval* if days left ≤ 0. Otherwise *Urgent* if days left ≤ 5. Otherwise *Overdue* if days since charge ≥ the submission deadline (setting, default 30). Otherwise *On track*.

---

### S1 (FR-1, FR-2): See who to chase first

As the **expense compliance specialist**, I want **to add open expense items and see them sorted by how close they are to auto-approval** so that **I chase the most urgent people first**.

Acceptance criteria:
1. WHEN the compliance specialist submits the add-item form with an employee, merchant, amount, and charge date, THE SYSTEM SHALL add the item to the open list.
2. WHEN the open list is shown, THE SYSTEM SHALL group items by employee, list the employee with the fewest days left first, and sort each employee's items by fewest days left first.
3. THE SYSTEM SHALL show each item's days left and a status label (On track, Overdue, Urgent, or Past auto-approval) using the rules above.
4. WHEN the compliance specialist changes the submission deadline in Settings, THE SYSTEM SHALL recalculate days left and status for every item. The auto-approval day is shown in Settings but can't be changed.
5. WHEN the page is reloaded, THE SYSTEM SHALL still show every item and setting entered before.
6. IF the employee, merchant, or charge date is empty, or the amount is not a number greater than 0, THE SYSTEM SHALL show an error naming the field and SHALL NOT save the item.
7. IF the charge date is in the future, THE SYSTEM SHALL show "Charge date can't be in the future" and SHALL NOT save the item.
8. IF the submission deadline entered in Settings is not less than the auto-approval day (45), THE SYSTEM SHALL show an error and keep the previous settings.
9. IF there are no open items, THE SYSTEM SHALL show "No open items. Add one above, or load sample data."

### S2 (FR-3): Write a personal reminder

As the **expense compliance specialist**, I want **a ready-to-send reminder listing everything an employee still owes** so that **I can paste it into Teams or a text instead of writing each follow-up from scratch**.

Acceptance criteria:
1. WHEN the compliance specialist clicks "Write reminder" for an employee, THE SYSTEM SHALL show a message that names the employee and lists each of their open items with merchant, amount, charge date, and days left.
2. WHEN any of that employee's open items is a reimbursement, THE SYSTEM SHALL add the line "You won't be paid back for the reimbursement items until the report is submitted."
3. WHEN an item in the reminder is past auto-approval, THE SYSTEM SHALL describe it as "past the auto-approval date" instead of giving days left.
4. WHEN the compliance specialist clicks "Copy", THE SYSTEM SHALL copy the message to the clipboard and show "Copied".
5. IF copying to the clipboard fails, THE SYSTEM SHALL show "Couldn't copy. Select the text and copy it yourself." and leave the message on screen.
6. THE SYSTEM SHALL let the compliance specialist write and copy a reminder in 3 clicks or fewer (NFR-2).

### S3 (FR-4): Log follow-ups and close items

As the **expense compliance specialist**, I want **to record each follow-up and mark items submitted** so that **I know who I've already contacted and stop chasing people who are done**.

Acceptance criteria:
1. WHEN the compliance specialist logs a follow-up for an employee and picks a channel (Teams, Text, Email, or In person), THE SYSTEM SHALL save the date, time, and channel on each of that employee's open items.
2. THE SYSTEM SHALL show each employee's most recent follow-up as "Last contacted <date> via <channel>" and the number of follow-ups so far.
3. IF an employee has never been followed up, THE SYSTEM SHALL show "Not contacted yet".
4. WHEN the compliance specialist marks an item "Submitted", THE SYSTEM SHALL remove it from the open list and show it in a Submitted list with the date it was marked.
5. WHEN the compliance specialist clicks "Undo" on a submitted item, THE SYSTEM SHALL move it back to the open list with its follow-up history unchanged.
6. WHEN the compliance specialist clicks "Delete" on an item, THE SYSTEM SHALL ask "Delete this item?" and remove it only after the compliance specialist confirms.
7. IF the compliance specialist cancels the delete, THE SYSTEM SHALL keep the item unchanged.

### S4 (FR-5): Write an AI escalation message to the manager

As the **expense compliance specialist**, I want **an escalation message to an employee's manager, written for me by AI, listing that employee's open items and days left** so that **the manager can step in before the expenses auto-approve, without me writing each escalation from scratch**.

Acceptance criteria:
1. WHEN the compliance specialist clicks "Write escalation" for an employee, THE SYSTEM SHALL show a message addressed to the manager of the employee's department that names the employee (initials or ID) and lists each of their open items with merchant, amount, charge date, and days left.
2. THE SYSTEM SHALL include in the message how many times the employee has been followed up and the date of the last follow-up, or say they haven't been contacted yet.
3. WHEN an item in the escalation is past auto-approval, THE SYSTEM SHALL describe it as "past the auto-approval date" instead of giving days left.
4. THE SYSTEM SHALL send the AI only the employee's initials or ID, department, and item details (merchant, amount, charge date, days left, type, follow-ups). It SHALL NOT send names, emails, or phone numbers (NFR-1).
5. WHILE the message is being written, THE SYSTEM SHALL show "Writing…" and disable the button.
6. IF the AI request fails or takes longer than 30 seconds, THE SYSTEM SHALL show "Couldn't write the escalation right now. Try again, or send the reminder instead." and the rest of the tracker SHALL keep working.
7. IF the written message leaves out any open item's merchant, THE SYSTEM SHALL show "Check this message: it may be missing an item." above it.
8. WHEN the compliance specialist clicks "Copy", THE SYSTEM SHALL copy the message and show "Copied", or show "Couldn't copy. Select the text and copy it yourself." if copying fails.
9. IF the request does not come from a signed-in user, THE SYSTEM SHALL refuse it and SHALL NOT call the AI.

### S5: Classify an employee's reply with AI

As the **expense compliance specialist**, I want **AI to label an employee's reply to a reminder** so that **I can see at a glance what to do next: wait, help them, look into a dispute, or plan around their absence**.

Labels:
- **Will submit**: the employee says they'll submit or already did.
- **Needs help**: they can't find a receipt, don't remember the business purpose, or don't know how to submit.
- **Disputes charge**: they say the charge isn't theirs or isn't a business expense.
- **Away / later**: they're traveling or out of office, or give a later date.
- **Unclear**: the reply fits none of the above.

Acceptance criteria:
1. WHEN the compliance specialist pastes an employee's reply into an employee's card and clicks "Classify", THE SYSTEM SHALL show exactly one of the five labels as a chip, with a one-sentence reason.
2. IF the reply box is empty, THE SYSTEM SHALL show "Paste the employee's reply first." and SHALL NOT call the AI.
3. IF the reply is longer than 2,000 characters, THE SYSTEM SHALL show "That reply is too long (2,000 characters max)." and SHALL NOT call the AI.
4. THE SYSTEM SHALL show "Remove names, emails, and phone numbers before classifying." next to the reply box, and SHALL send the AI only the reply text (NFR-1).
5. WHILE the reply is being classified, THE SYSTEM SHALL show "Classifying…" and disable the button.
6. IF the AI request fails, takes longer than 30 seconds, or returns something other than one of the five labels, THE SYSTEM SHALL show "Couldn't classify this reply right now. Read it and decide yourself." and the rest of the tracker SHALL keep working.
7. THE SYSTEM SHALL NOT change any item's status based on the label; the compliance specialist decides what to do.
8. IF the request does not come from a signed-in user, THE SYSTEM SHALL refuse it and SHALL NOT call the AI.

### S6 (FR-14): Warn about deadlines near holidays

As the **expense compliance specialist**, I want **to see upcoming holidays and be warned when an item's deadline lands near one** so that **I can chase that employee earlier, before a long weekend eats the days they had left**.

**Terms:** an item's **deadline** is its charge date plus the submission deadline (Settings, default 30 days); its **auto-approval date** is its charge date plus 45 days. A date is **near** a holiday if it falls on the holiday or up to 3 days after it.

Acceptance criteria:
1. WHEN the tracker opens, THE SYSTEM SHALL show an "Upcoming holidays" box listing the next 3 US public holidays on or after today, soonest first, each with its date and name.
2. WHILE the holidays are loading, THE SYSTEM SHALL show "Loading holidays…" in the box.
3. WHEN an open item's deadline or auto-approval date is still to come and is near a holiday, THE SYSTEM SHALL show "⚠ Deadline falls near <holiday>." or "⚠ Auto-approval falls near <holiday>." under that item.
4. THE SYSTEM SHALL NOT warn about a deadline or auto-approval date that has already passed.
5. IF there are no upcoming holidays, THE SYSTEM SHALL show "No upcoming holidays found."
6. IF the holiday service is down, takes longer than 5 seconds, or sends data in an unexpected format, THE SYSTEM SHALL show "Holiday info is unavailable right now.", "Holiday info took too long to load.", or "Holiday info came back in an unexpected format." in the box, show no holiday warnings, and the rest of the tracker SHALL keep working.
7. THE SYSTEM SHALL get holidays only through its own /api/holidays route, which calls the Nager.Date public holiday API from the server and keeps a successful answer for a day.

### S7 (FR-15): See the process flow at a glance

As the **expense compliance specialist**, I want **a color-coded process flow showing how many items, and how much money, are in each stage** so that **I can see where items are piling up and how much is close to auto-approving without review**.

Acceptance criteria:
1. WHEN the tracker is shown, THE SYSTEM SHALL show a "Process flow" section at the top of the page with the stages On track → Overdue → Urgent → Past auto-approval in that order, and Submitted shown apart from them as the way items leave the flow.
2. THE SYSTEM SHALL show each stage's number of items and their total amount, placing each open item by the status rules at the top of this file and counting every submitted item under Submitted.
3. THE SYSTEM SHALL show each open stage's time frame in days since the charge, from the current Settings (with the defaults: On track day 0–29, Overdue day 30–39, Urgent day 40–44, Past auto-approval day 45+).
4. THE SYSTEM SHALL give each stage its own color, in the same color family as that status's label on the items, together with an icon and the stage name, so color is never the only cue.
5. WHEN an item is added, submitted, undone, or deleted, or the submission deadline changes, THE SYSTEM SHALL update the counts, totals, and time frames.
6. IF a stage has no items, THE SYSTEM SHALL show 0 items and $0.00 for it.
7. On a phone-width screen, THE SYSTEM SHALL stack the stages vertically (NFR-6).
