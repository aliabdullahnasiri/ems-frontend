# EMS interface direction

EMS is an exchange-management workspace. Prioritize account confidence, task clarity,
readable financial data, and equally usable English, Dari, and Pashto layouts.

## Reference and interpretation

Reference: https://www.instagram.com/reel/DfqWmHCmU9p/ (buildwithomar).
Reviewed the downloaded video key frames and full post caption. Applicable principles:
clear type scale, one surface language, grouped hierarchy, actions near their context,
restrained interaction feedback, consolidated navigation, and a command palette.
The reel's desert wallpaper is an aesthetic example; EMS keeps its existing palette.
The navbar already implements a working Ctrl/Cmd+K page palette.

## Tokens

- Ink: #0f172a; secondary text: #64748b; divider: #e2e8f0.
- Canvas: #f8fafc; surface: #ffffff; action: #256ae0.
- Dark mode uses existing neutral surfaces and #60a5ff for actions.
- Public Sans for Latin text; Noto Sans Arabic for Dari and Pashto, with Vazirmatn as a fallback. RTL text uses zero letter spacing and generous line height (1.5 for headings, 1.75 for body text).
- Heading scale: 36, 30, 26, 24, 20, 18 px; body: 15 px; small: 13 px.
- Surfaces: 16 px corners, a subtle border, no decorative gradients or repeated shadows.
- Inputs/buttons: 10 px corners; visible focus; floating labels; no required asterisks.
- UUIDs outside tables and record-picker menus use small outlined badges matching status chips and copy the full UUID when clicked. Preserve the existing UUID styles inside tables.

## Workspace composition

The dashboard opens with the page title and two Recharts figures for the working shop. Exchange volume compares received and paid amounts in one currency. A doughnut shows the distribution of hawala statuses. Align these figures with the account and organization cards below, using two columns on desktop and one on mobile. Keep the profile and security links, membership details and copyable organization UUID in their existing cards. Report tools belong on the dedicated report pages.

## Customers and agents

- Give Customers and Agents separate sidebar entries and routes. Redirect the old contacts route to Customers. Both directories use the Currencies page layout with a working-shop summary, advanced filters, a role-specific add action, and a paginated table.
- Assign new contacts the role of the directory they are added from. The add and edit forms omit role checkboxes. Editing preserves existing roles, and contacts with both roles appear in both directories.
- Open contact details in a single dialog that keeps its dimensions across Current balances, Statement, and Details. Scroll long content inside the dialog.
- Group phone, address, and permitted identification in a single contact profile. Keep the copyable UUID in its heading and give multiline notes a separate reading area that stacks below the fields on mobile.
- Use a rounded Statement header card with the title, description, and actions. Give the title and description an 8 px gap and use a 28 px card radius. Place the movements table below the card without a separate visible heading, and let the table scroll horizontally on narrow screens.
- In the customer Current balances tab, use the same rounded summary card, with a wallet icon, a short description, and the Post opening balance action. Place posting feedback and the balances table below it.
- Put From, To, and Currency in the Statement's Advanced filters dialog. Align CSV download with Advanced filters in one action row. Stack the actions on phones. Show applied filters and Clear filters together below both actions. CSV export includes all currencies for the applied date range.

## Motion

Use 120 ms for press feedback, 160–180 ms for control states, and 220–240 ms for
page panels and overlays. Page panels enter together once the skeleton finishes;
menus, dialogs, collapses, inputs, checkboxes and feedback respond to interactions.
Do not animate static copy or add idle loops. Reduced-motion preferences disable
transforms and shorten both CSS and JavaScript transition durations.

### Table pagination and record selection

Ledger entries, cash movements, and trade history use API pagination. Each request includes the active filters, an offset, and one extra row to determine whether another page exists. Changing a filter or page size returns to the first page. A trailing plus in the displayed range means more records are available. Server-paged grids preserve the API ordering. Tables backed by complete collections, including rate history, filter and sort all available rows before paginating locally.

Opening balances and exchange forms use a searchable record picker for currencies, cashboxes, and customers. Operators can search by display label, ID, or the UUID shown below the label. Arrow keys navigate matching records and Enter selects one. Only selected identifiers enter the form payload. Role and permission assignments use the same option rows with selection indicators and removable chips. User UUID entry remains available for invitations because the API exposes no searchable username directory.

Opening trade-history filters loads the permitted cashier, contact, and currency directories on demand. Filters also accept a positive numeric ID for historical records. Joining an organization, adding a member, opening a shop without directory access, and retrieving a private file retain validated identifier entry when no searchable directory is available.

Center resting autocomplete labels vertically within the outlined input. Focused and populated fields float the label into the outline. Helper and validation text occupy a separate row. Record-picker menus have a 6 px gap from the input, including when they open above it. Each option has a leading icon, a title, and a secondary description. Currency options show the localized currency name directly beneath the title. When a description and UUID are both present, a middle dot separates the description from the first 12 characters of the UUID in plain text. The full UUID is available on hover and in search. The input opens on click or keyboard navigation and has no trailing clear or dropdown icons.

All tabular records use the shared MUI X DataGrid, including directory lists, statement movements, balance summaries, and ledger entry lines. Compact detail grids keep the shared column headers and empty state and show pagination when the rows exceed one page. API-paged grids preserve the endpoint ordering and apply filters across the full result set.

## Exchange history

Place the primary New exchange button beside Advanced filters. It opens the exchange form in a dialog with Review quote below the final field. Successful posting opens the receipt and refreshes the history using the current filters.

## Form choices and spacing

| Input | Control | Used in |
| --- | --- | --- |
| On or off | Labeled switch | Cashbox Active status |
| Consent or optional participation | Checkbox | Financial posting approval, credit terms, registration terms |
| Mutually exclusive short choices | Toggle buttons with one selection | Buy or sell, opening-balance role, debt direction |
| Status filter | All statuses, Active, Inactive toggles | Customer, agent, and currency filters |
| Record or language selection | Searchable picker | Currency, cashbox, customer, and shop language |

Keep 12 px between a switch or checkbox and its label. The whole labeled row is clickable and at least 44 px tall. Align the control with the surrounding fields and allow long labels to wrap in either text direction.

In edit dialogs, keep 20 px between fields and align the content and footer to the same horizontal inset. Use 16 px on phones and 24 px from the small-screen breakpoint upward.

## Payments, hawalas and daily operations

Customer payments and agent settlements have separate pages. Each starts with the contact picker and shows outstanding amounts in their original currency and direction. Allocation fields show the remaining amount beside the obligation number. For a different-currency customer payment, select an existing unpaid exchange after posting it. Its open legs can be recovered after navigating away or reloading.

Hawala details show payout, agent settlement, fee recognition and refund balances separately. Draft edits stop at confirmation. Record local and partner payouts with beneficiary verification and evidence. Use the original confirmation snapshot for reprints.

Keep expense and transfer entry available to cashiers with posting permission. History, current business day and saved closing reports require report access. Counts show expected cash, physical count and difference by box and currency. Owners review the saved cutoff and discrepancies before confirmation.

## Financial reporting

Cash reports identify movement when a start is supplied. Show historical AFN book values beside original currency amounts, with gross receivables, payables, pending hawalas and refund liabilities identifiable separately. Report exports reuse the displayed cutoff and applied filters. The audit view requires both reporting and audit grants.

Use the rate-history layout for operations and reports. Place the shop icon, working shop name and record count in the inset summary. Align advanced filters and the primary action at its trailing edge. Use the shared data grid below it. Expense categories, settlement details and report sections have tabs so an operator can focus on one set of records at a time.

On payment and agent settlement history, choose the customer or agent inside Advanced filters. Show the applied contact as a removable chip. The record-entry action opens its own contact picker when needed.
