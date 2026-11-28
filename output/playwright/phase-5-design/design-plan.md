# Customers and agents design plan

Use **Currencies** as the reference for finding a contact and **Cashboxes** as the reference for inspecting one. Both screens already answer the operator’s first questions in order: where am I working, which record do I want, and what can I do with it?

## What the app shows today

Desktop captures are 1440 × 960. The upper row shows Currencies and the contact directory. The lower row shows Cashboxes and a contact detail. These are Chromium captures of the local production build with sample API responses. They show the current interface, including work in progress in the finance screens.

![Desktop reference and current Phase 5 screens](desktop-comparison.jpg)

At 390 × 960 in Dari, the directory spends three rows on filters. The phone wraps into four lines, the international prefix reads awkwardly, and the pager contains the English word “of”. In the reference, the shop or organization summary, actions and table have distinct boundaries even at this width.

![Dari mobile reference, directory and detail](mobile-comparison.jpg)

## Proposed screens

### 1. Find a customer or agent

Keep the dashboard shell and the **Customers and agents** title. Add the single-line description “Find a contact and review what they owe or are owed.” Inside the white workspace panel, use the existing finance summary with the shop icon, the label **Working shop**, and the selected shop name. Place **Filters** and **+ Add contact** together at its trailing edge, as on Currencies. Only show counts if the API supplies totals across all pages.

Keep one name-or-phone search field above the grid because it is the operator’s frequent action. Move role and status into the existing advanced-filter dialog. Use the shared workspace grid’s tinted header, row spacing, status chips and localized pagination. Make the contact name the keyboard-accessible link to the detail. Give the phone its own unbroken left-to-right value. Keep role and active status as distinct fields.

Use the existing server-side search and pagination for the grid and filters. Applying them should reset the page. Returning from a contact should restore the search, filters, page and focus to the contact that was opened.

### 2. Inspect a contact

The Contact details modal opens with a title and description, followed by the same summary card used for Working shop. Beneath the contact name, show one small outlined badge for each assigned role, then one for the current status.

| Badge | Icon | Appearance |
|---|---|---|
| Customer | Person outline | Neutral outline |
| Agent | ID badge | Neutral outline |
| Active | Circled check | Success outline |
| Inactive | Circled pause | Neutral outline |

Dual-role contacts show both role badges. Use the translated label alongside each decorative icon. Keep 6 px between badges and let them wrap in reading order on narrow screens. The badges are informational and have no click action. Align the permitted edit, deactivate, upload and download actions in a single row of icon buttons at the trailing edge of the summary card. Use translated tooltips and accessible names. Phone, address and notes belong in the Details tab.

Immediately below, show **Current balances** with one row per role and currency and two numeric columns, **Owes us** and **We owe**. Align amounts to the end using tabular numerals. For a dual-role contact with USD in both roles, the operator should see two USD rows and both gross amounts in each. Keep approved opening-balance entry accessible beside this section for eligible owners.

### 3. Read a statement

Give **Statement** its own section like ledger history. Group Kabul date range and currency under Filters. Summarize active filters beside the section heading. Label the export **CSV · All currencies** so its scope is visible when a single currency is selected on screen.

Within the section, present opening balances, movements and closing balances in that order. Use one quiet empty-state message for a period with no activity and still show any opening or closing balance returned by the backend. Keep identity uploads and edits outside the ledger reading path.

### 4. Fit the same workflow to mobile and RTL

Follow the Currencies mobile summary with the shop identity first and buttons on the next line. On the directory, prioritize name and status in the first visible columns. Allow horizontal scrolling inside the grid for remaining fields. Keep the whole phone number on one line with bidirectional isolation. Use the existing locale-aware pagination and mirror the back arrow and action alignment in Dari and Pashto.

## Implementation and review order

1. Rework the directory using FinanceSummary, TableFilters and WorkspaceTable. Add support for server-controlled filters and pagination where the shared grid needs it. Compare the result side by side with the Currencies capture.
2. Rework the detail header and balance table using the Cashboxes record layout. Review active, inactive, dual-role and read-only examples.
3. Group the statement controls, then check the selected date range, original-currency amounts, all-currency export and owner posting review against the existing tests.
4. Capture the same routes again at 1440 and 390 pixels. At mobile width, verify one-line phones, localized pagination, visible focus and grid-only horizontal scrolling. Check both RTL locales and the existing dark theme before accepting the redesign.

## Full-resolution captures

- [Desktop currencies](en-currencies.png)
- [Desktop cashboxes](en-cashboxes.png)
- [Desktop contact directory](en-contacts.png)
- [Desktop contact detail](en-detail.png)
- [Mobile Dari currencies](fa-currencies.png)
- [Mobile Dari contact directory](fa-contacts.png)
- [Mobile Dari contact detail](fa-detail.png)
