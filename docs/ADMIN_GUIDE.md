# ESSL Website Admin Guide

For ESSL staff who manage the website content. No technical knowledge is needed.

- Admin panel address: `https://<your-website-address>/admin`
- Public website: the same address without `/admin`

---

## 1. Signing in

1. Go to `/admin`. If you are not signed in you are taken to the login page.
2. Enter your email address and password. Use the eye icon to check what you typed.
3. After signing in you land on the **Dashboard**.

**Forgot your password?** Choose “Forgot password” on the login page, enter your email address and open the link we send you. If the email does not arrive within a few minutes, check your spam folder, then ask a Super Admin to resend your invitation.

**Signing out:** use “Sign out” at the top right. Always sign out on shared computers.

If you see “account disabled”, a Super Admin has switched your access off. Contact them.

---

## 2. Roles: who can do what

| | Super Admin | Editor |
|---|:---:|:---:|
| Pages, Services, FAQs, People, CSR, Accreditations, News | Yes | Yes |
| Media library | Yes | Yes |
| Enquiries (view, change status, add notes) | Yes | Yes |
| Delete an enquiry | Yes | No |
| SEO overview, Redirects, Coverage, Settings | Yes | No |
| Analytics, Backups | Yes | No |
| Users and roles, Activity log | Yes | No |

Menu items an Editor cannot use are hidden. If an Editor opens one by address, they see “Access restricted”.

---

## 3. Finding your way around

The left-hand menu is grouped:

- **Dashboard**: overview and shortcuts.
- **Content**: Pages, Services, FAQs, People, CSR, Accreditations, News.
- **Enquiries**: messages sent through the website forms.
- **Media**: your library of images and PDFs.
- **Website** (Super Admin): SEO, Redirects, Coverage, Settings.
- **System** (Super Admin): Analytics, Backups, Users, Activity.

On a phone, open the menu with the button at the top left.

**Good to know**

- Changes are saved when you press **Save**. Green messages confirm success; red messages explain what went wrong.
- Destructive actions (delete) always ask you to confirm.
- Every change is recorded in the Activity log with your name and the time.

---

## 4. Editing content

### Pages
**Content → Pages** lists the editable pages (home, about, innovation, privacy policy, contact, impact, CSR, people and others). Open a page, change the text or images, fill in the SEO fields at the bottom and press **Save**.

### Services
**Content → Services** lists every service. Open one to edit its title, short description, hero image, introduction, “what’s included” cards, “why choose us” points and its own FAQs. Use the up/down arrows in the list to change the order. Switch **Published** off to hide a service from the website without deleting it.

Be careful when changing a service’s **web address (slug)**. Links that other websites or Google already hold will stop working unless you add a redirect (see section 9).

### FAQs
**Content → FAQs** manages the questions shown on the homepage. Service-specific FAQs are edited inside each service.

### People, CSR, Accreditations
Each works the same way: add an item, fill in the fields, choose an image from the library, set the order with the arrows and use the **Published** switch to show or hide it.

---

## 5. Publishing news

1. **Content → News → New post**.
2. Enter a **title**. The web address is created automatically; you can edit it.
3. Add a short **excerpt** (shown in lists) and a **featured image**.
4. Build the article with blocks: headings, paragraphs and bullet lists. Use the arrows to move blocks.
5. Check the preview panel.
6. Fill in the SEO title and description (see section 8).
7. Choose the status:
   - **Draft**: saved but not visible on the website.
   - **Published**: visible on the website. The publication date is set to today if you leave it empty.
8. Press **Save** (or **Publish**).

To take an article offline, set it back to **Draft** and save.

---

## 6. Uploading and managing images (Media library)

Open **Media** in the menu.

**Upload**

- Drag files onto the dashed box, or click it to browse.
- Allowed: JPG, PNG, WebP, SVG and PDF. Maximum **8 MB** per file.
- You can upload several files at once. A progress bar shows each upload.

**Choosing a file inside another screen**
Wherever you see **Choose from library**, a window opens. Pick a file (or open the **Upload** tab to add a new one) and press **Use selected file**.

**Working with a file**
Click any file to open its details panel:

- **Public link**: copy it to use the file elsewhere.
- **Alt text** (images): a short description for people using screen readers. It also helps search engines. Always fill it in, for example “Security officer at a retail entrance”.
- **Replace file**: upload a new version of the same type. The link stays the same, so every page using it updates automatically. Some browsers may show the old version for up to an hour.
- **Delete file**: removes it for good. Pages still using it will show a broken image, so check first.

**Tips for good images**

- Aim for photos around 1600 px wide. Larger files slow the website down.
- Compress photos before uploading (free tools such as Squoosh work well).
- Use descriptive file names; they are cleaned up automatically.

---

## 7. Managing enquiries

**Enquiries** lists messages from the contact and quote forms. You are also emailed when a new one arrives.

- Use the search box and filters (status, type, service, dates) to find enquiries.
- Change the **status** from the list or the detail page: New → In Progress → Contacted → Completed.
- Open an enquiry to see everything the visitor sent, **assign** it to a colleague and add internal **notes** (visitors never see notes).
- **Reply by email** opens your email program with the visitor’s address filled in.
- **Export CSV** downloads the current filtered list.

Enquiries contain personal data. Only share them with people who need them, and do not leave exported files on shared computers.

---

## 8. Search engine settings (SEO)

Most editing screens have SEO fields:

- **SEO title**: shown as the blue headline in Google. Keep it around 60 characters or fewer.
- **SEO description**: the grey text under it. Aim for 120–160 characters and describe the page honestly.

The counters turn red when a field is too long, and a preview shows roughly how it will look in search results. Super Admins can review every page, service and article at once under **Website → SEO**.

---

## 9. Redirects (Super Admin)

Use **Website → Redirects** when a web address changes or is removed, so visitors and Google are sent to the right place.

- **From**: the old path, starting with `/`, for example `/old-service`.
- **To**: the new path, for example `/manned-guarding`.
- Choose **301** for a permanent move (usual choice) or **302** for a temporary one.
- You can import and export redirects as CSV.

Avoid loops (A → B and B → A). The form warns you.

---

## 10. Coverage (Super Admin)

**Website → Coverage** controls which UK postcode areas are shown as covered for each service (Manned Guarding, Stewards, Key Holding).

- Switch a single area on or off, or use the region buttons and multi-select for many at once.
- The summary shows how many of the 117 areas are enabled.
- You can also click an area on the map.

Changes apply immediately.

---

## 11. Settings (Super Admin)

**Website → Settings** holds company-wide details: contact phone and email, offices, registration and VAT numbers, social links, navigation menu, footer and default SEO values. The same phone number is used for call and WhatsApp links everywhere on the site.

It is also where the **Google Analytics measurement ID** is entered.

---

## 12. Users and roles (Super Admin)

**System → Users**

- **Invite**: enter the person’s email and choose a role. They receive an email to set their password.
- **Change role**: switch between Super Admin and Editor.
- **Deactivate**: blocks sign-in without deleting the person or their history. You can reactivate later.
- **Resend invite** if the original email was lost.
- **Delete** removes the account for good.

Safeguards: you cannot demote or deactivate yourself, and there must always be at least one active Super Admin. Give Super Admin rights only to people who really need them.

---

## 13. Activity log (Super Admin)

**System → Activity** shows who changed what and when. Filter by person, action, type or date, search, expand a row for details and export to CSV. Use it to answer “who changed this page?”.

---

## 14. Analytics (Super Admin)

**System → Analytics** shows whether Google Analytics 4 is connected.

- If not connected, follow the step-by-step card and enter the measurement ID in Settings.
- Once connected you can open Google Analytics from here, embed a Looker Studio traffic report, and run **Test tracking** to confirm the website is reporting visits.

UK rules normally require visitor consent for analytics cookies. Keep the cookie notice and privacy policy up to date.

---

## 15. Backups (Super Admin)

**System → Backups**

- Shows what your Supabase plan provides and lets you record a checklist (daily backups on, point-in-time recovery, restore tested).
- **Download content export (JSON)** saves a copy of all website content. Tick the extra box only if you also need enquiries (personal data).
- Download an export **at least monthly** and store it somewhere safe and private.

This page is **not** a managed disaster-recovery service. Image and PDF files are not inside the export or the database backups, so keep your original files elsewhere too.

---

## 16. Quick troubleshooting

| Problem | What to try |
|---|---|
| I changed something but the website looks the same | Refresh with Ctrl/Cmd + Shift + R. Check the item is set to **Published** and you pressed **Save**. |
| An image will not upload | Check it is JPG, PNG, WebP, SVG or PDF and under 8 MB. |
| I replaced an image but still see the old one | Browsers cache images; wait a little or refresh the page without cache. |
| “Access restricted” | That area is for Super Admins only. |
| I am signed out unexpectedly | Your session expired or your account was deactivated. Sign in again or contact a Super Admin. |
| A red error message appears when saving | Read the message, fix the field it mentions and try again. If it persists, note the time and tell your developer. |

For anything technical, see `TECHNICAL_HANDOVER.md` or contact your website developer.
