# UrbanSetu Admin Email Center — End-to-End Guide

The **Admin Email Center** lets authorized administrators trigger any automated email template defined in `api/utils/emailService.js` or send ad-hoc custom/HTML emails directly from the browser.

- **Frontend URL:** `/admin/email-center` (linked from **Settings → Admin Tools → Email Center**)
- **Backend API Base:** `/api/admin/emails`
- **Access Control:** Restricted strictly to `admin`, `rootadmin`, and `isDefaultAdmin`. Unauthenticated users receive `401`; standard users receive `403`.

---

## 1. Selecting Recipients (Pinpoint Search & Select All)

The Recipient Picker appears in both **Automated Templates** and **Custom / Random Email**:

1. **Search:** Match users by **email**, **username**, **mobile number**, or **exact MongoDB `_id`**.
2. **Filter:** Narrow down by:
   - **Role:** `All`, `user`, `admin`, `rootadmin`, `agent`
   - **Status:** `All`, `active`, `suspended`, `pending`
   - **Subscriptions:** `All`, `Subscribed`, `Unsubscribed`
   - **Flashback (Current Year):** `All`, `Sent`, `Not Sent` — dynamically tracks `new Date().getFullYear()` (automatically rolls over to 2027, 2028, etc.).
   - **Terms Mail (Current Year & Quarter):** `Annual Sent / Not Sent` (`annualTermsSent`) and `Q1–Q4 Sent / Not Sent` (`quarterlyTermsSent`).
   - **Policy Consent:** `Accepted Latest` or `Pending Acceptance` — evaluated live via `api/utils/policyConsent.js` against `policyConsent.acceptedVersions`.
3. **Bulk Selection:**
   - **Select All (N):** Selects **every** user matching your active search & filters across all pages (up to `500` recipients per dispatch).
   - **Select Page** / **Table Header Checkbox:** Toggles only the users visible on the current page.
   - **Clear All:** Empties the current selection.
4. **Manual Emails:** Paste one or more arbitrary email addresses (comma, space, or newline separated) and click **Add Email**.

> All selected recipients appear as removable chips above the table. Duplicates are automatically removed on the backend.

---

## 2. Sending Automated Templates (Already in `emailService.js`)

The **Automated Templates** tab dynamically scans `api/utils/emailService.js` (currently **171** callable `send*` functions across 12 categories). Any new `export const send... = async (...)` function added to `emailService.js` automatically shows up after clicking **Rescan Templates**.

### Step-by-Step
1. Browse, search, or filter by category on the left panel.
2. Select the template you want to trigger.
3. Select your recipient(s) in the **Recipient Picker**.
4. Review the auto-generated parameter fields below the recipient table.
5. Click **Send Template (N)** and confirm.
6. Check the inline result drawer (or the **Dispatch Logs** tab) for `sent`, `skipped`, or `failed` status.

### Why Do Some Templates Show a `{}` JSON Box? (NOT an Error!)
Many functions in `emailService.js` accept a **JavaScript object parameter** (like `userDetails`, `details`, `paymentDetails`, `appointmentDetails`, or `listingDetails`) instead of separate string arguments.

- The recipient's `email` is **already** filled automatically from your selected recipients.
- The JSON box is **only** for the extra data fields the template reads inside its email body.
- The Email Center automatically inspects each template's source code to **pre-fill the expected keys** for you (for example `username`, `role`, `amount`, `reason`, etc.).
- You can use **personalization placeholders** inside any string value in the JSON box — they are replaced per user when sending to multiple recipients:
  - `{{username}}` → recipient's username
  - `{{email}}` → recipient's email
  - `{{role}}` → recipient's role (`user`, `admin`, `rootadmin`)

### Real Template Examples

#### Example A: `sendAccountActivationEmail(email, userDetails)`
- `email`: Auto-filled from each selected recipient.
- `userDetails` JSON box:
```json
{
  "username": "{{username}}",
  "role": "{{role}}"
}
```

#### Example B: `sendCoinAdjustmentEmail(email, details)`
- `email`: Auto-filled from each selected recipient.
- `details` JSON box (`type` is `"credit"` to add coins or `"debit"` to revoke coins):
```json
{
  "type": "credit",
  "amount": 100,
  "reason": "Referral bonus adjustment",
  "newBalance": 650
}
```

#### Example C: `sendYearInReviewEmail(email, username, year, role, reviewToken)`
- `email`, `username`, `role`: Auto-filled per recipient when left blank.
- `year`: e.g. `2026`.
- `reviewToken`: **Leave blank!** The backend automatically calls `getOrCreateYearInReviewToken(userId, year)` so each user receives their **unique tokenized Flashback URL** plus the standard auto-redirect URL.
- Check **Also mark this year in user's `yearInReviewSent` list** if you want the Flashback unlocked immediately on their Profile page.

#### Example D: Annual & Quarterly Terms Updates (`sendAnnualTermsUpdateEmail` / `sendQuarterlyTermsUpdateEmail`)
- Filter users first by **Terms Mail** or **Policy Consent** to see exactly who received the email (`A: ✓`, `Q4: ✓`) and who accepted (`Accepted` vs `Pending`).
- Select the matching year (e.g. `2026`, auto-updates in `2027`) and quarter dropdown (`Q1`–`Q4`).
- Check **Record in `annualTermsSent` / `quarterlyTermsSent` & emit live policy prompt** to update tracking and notify online users immediately.

#### Example E: OTP Templates (e.g. `sendAccountDeletionOTPEmail`)
- Every `otp` parameter enforces **exactly 6 numeric digits (`0–9`)** on both the frontend input (`maxLength={6}`) and backend API (`400` if invalid).
- Click the **Generate** button beside the OTP input to insert a valid random 6-digit code.

#### Example F: Destructured Object Templates (e.g. `sendCallLinkEmail({ ... })`)
- Functions taking a single destructured object show one JSON box pre-filled with the parameter keys.
- If the object includes `to`, `email`, or `username`, leaving them blank auto-fills from each selected recipient.

---

## 3. Sending Custom / Random Emails

Switch to the **Custom / Random Email** tab to send any ad-hoc message that doesn't require an existing template.

### Fields
| Field | Purpose |
| --- | --- |
| **Subject \*** | Email subject line (supports `{{username}}`, `{{email}}`, `{{role}}`). |
| **Category** | `Essential` (always sent) or `Promotional` (automatically skips users with `isSubscribed: false`). |
| **Heading** | Branded Mode title displayed inside the email header card. |
| **Preheader** | Optional short inbox preview text shown next to the subject in email clients. |
| **Message Body \*** | Plain text message (Branded Mode preserves line breaks safely) OR full HTML/CSS (Raw HTML Mode). |
| **CTA Button Text & URL** | Optional button in Branded Mode (`https://` or `http://` URLs only). |
| **Reply-To** | Optional email address for recipient replies. |

### Branded Rich Mode vs. Raw HTML Mode
- **Branded Rich Mode:** Includes a formatting toolbar (more powerful than `BlogEditModal`) that compiles into **email-safe inline CSS** — the **Live Preview** matches what Gmail, Outlook, and Apple Mail actually render!
- **Raw HTML Mode:** Sends your exact HTML and CSS verbatim. Use the **Live Preview** pane's **Light / Dark** canvas toggle to confirm readability on both white (Gmail/Outlook default) and dark email backgrounds.
- Preview updates dynamically on every keystroke, including inline styles, `<style>` blocks, and personalization tokens.

### Rich Text Styling Cheatsheet (Branded Rich Mode)
| Style | Syntax | Result |
| --- | --- | --- |
| Headings | `# H1`, `## H2`, `### H3` | Large bold section titles |
| Bold / Italic | `**bold**` / `_italic_` | **bold** / *italic* |
| Underline / Strike | `__underline__` / `~~strike~~` | Underlined / strikethrough |
| Highlight | `==important==` | Yellow highlight pill |
| Text Color | `{color:#60a5fa\|text}` | Inline colored text (Blue/Green/Amber/Red swatches in toolbar) |
| Lists | `- item` / `1. item` | Bulleted / numbered list |
| Blockquote | `> Quote text` | Left-bordered quote block |
| Inline / Block Code | `` `code` `` / ```` ```...``` ```` | Monospace chip / dark code block |
| Links & Images | `[label](https://...)` / `![alt](https://...)` | Clickable link / responsive image |
| Callout Boxes | `:::info` / `:::success` / `:::warning` ... `:::` | Styled left-accent alert box |
| Center & Divider | `:::center ... :::` / `---` | Centered block / horizontal rule |

#### Branded Rich Mode Example
```markdown
## Welcome back, {{username}}!
We rolled out **new features** with ==instant preview== and __clean styling__.

:::info
Your registered email is {{email}} ({{role}}).
:::

- Explore the updated dashboard
- Review the latest Terms & Privacy update

[Open UrbanSetu](https://urbansetu.vercel.app)
```

#### Raw HTML Example (works cleanly in both Light & Dark inboxes)
```html
<div style="padding:24px;border-radius:12px;border:1px solid #e2e8f0;background:#f8fafc;color:#0f172a;font-family:'Segoe UI',sans-serif;">
  <h2 style="color:#2563eb;margin-top:0;">Hi {{username}}!</h2>
  <p style="line-height:1.6;">Your account (<strong>{{email}}</strong>) has an important update from UrbanSetu.</p>
  <a href="https://urbansetu.vercel.app" style="display:inline-block;padding:10px 22px;background:#2563eb;color:#ffffff;border-radius:8px;text-decoration:none;font-weight:600;">
    Open UrbanSetu
  </a>
</div>
```

> **Tip:** Avoid leaving text unstyled on a dark-only preview background. Gmail and most email clients default to **black text (`#000`) on a white background (`#fff`)**, so specify explicit `background` and `color` styles if you design a dark HTML card.

---

## 4. Dispatch Logs & Auditing

Every template and custom email send is logged in MongoDB (`AdminEmailLog`) and visible in the **Dispatch Logs** tab:
- Search by recipient email, name, template name, or subject.
- Filter by **Mode** (`template` / `custom`) and **Status** (`sent` / `skipped` / `failed`).
- Shows the sending admin, provider (`brevo` / `gmail`), error reason (if failed), and timestamp.
- Top KPI cards track **Live Templates**, **Sent (24h)**, **Failed (24h)**, and **Total Logged**.

---

## 5. Adding New Templates to `emailService.js`

1. Export an async function starting with `send` in `api/utils/emailService.js`:
   ```js
   export const sendMyNewPromoEmail = async (email, username, details = {}) => {
     // ...
   };
   ```
2. Open `/admin/email-center` and click **Rescan Templates**.
3. Your new template appears automatically with its category, line number, signature, and detected parameter fields (including nested `details.*` keys).

---

## 6. Architecture Reference

| File | Responsibility |
| --- | --- |
| `api/utils/emailTemplateRegistry.js` | Dynamically scans `api/utils/emailService.js` (mtime-cached), categorizes templates, and extracts param signatures + nested object keys. |
| `api/models/adminEmailLog.model.js` | Stores audit logs for all admin-dispatched template and custom emails. |
| `api/routes/adminEmail.route.js` | Admin-only endpoints: `/templates`, `/users` (`?all=true` for Select All), `/send-template`, `/send-custom`, `/logs`. |
| `web/src/pages/AdminEmailCenter.jsx` | Frontend console with Automated Templates, Custom/HTML Email + Light/Dark Live Preview, Dispatch Logs, and in-app Admin Manual. |
| `api/utils/richEmailRenderer.js` & `web/src/utils/richEmailRenderer.js` | Shared email-safe Markdown → inline CSS HTML renderer so Live Preview and delivered emails match identically. |
| `api/utils/emailService.js` | Source of all automated email templates + `sendEmailWithRetry` (Brevo API primary, Gmail SMTP fallback). |
