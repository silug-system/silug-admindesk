# Silug AdminDesk

Website user guide | App version 0.1.0 | 29 December 2026

AdminDesk brings board inventory, mobile directories and staff administration
into one browser workspace. Mobile users and AdminDesk staff are separate accounts.

Contents: 1. Sign in; 2. Find boards; 3. Register/update boards;
4. Stored operations/location; 5. Mobile directories; 6. Staff management;
7. Settings/services; 8. Activity/sessions; 9. Compatibility/help.

## 1. Sign in and navigate

Prerequisites: the deployed AdminDesk website address, an active staff account,
its private password and backend connectivity. The intended production address is
`https://admindesk.silugsystem.com`; the owner deploys the website. This guide does
not establish that deployment is live. A mobile account alone does not grant access.

1. Open the website in your browser. Dark is the default appearance.
2. Enter **Email address** and **Password**, then select **Sign in**.
3. Successful access opens **Board inventory**. Use the sidebar to change pages.
   On a narrow screen, select **Open navigation** first.

On reload, **Checking your session…** restores an unexpired session before opening
protected pages. A session-check outage shows **Session unavailable** and **Try again**.
Expiry or revoked access requires sign-in. The sign-in form is sized for browser use.

Admin staff have **Board inventory**, **Mobile users**, **Organizations**,
**AdminDesk staff**, **Activity** and **Settings**. Admin can write inventory and
manage staff; Viewer can read inventory/activity. Mobile directories, precise
location and telemetry require Admin. There is no public sign-up or password-reset form.

![Actual website sign-in and branded browser header. The board illustration is conceptual artwork, not a photograph of hardware.](assets/sign-in.png)

<!-- pagebreak -->

## 2. Find boards and understand their source

**All boards**, **In stock**, **Tested** and **Shipped** summarize records, not live
telemetry or automatic hardware testing.

1. Open **Board inventory**. Search by board ID, serial or batch; results update
   after a short pause.
2. Choose **All statuses** or a status. Select **Clear** to remove filters.
3. Open a board ID or row arrow. Use **Previous page**/**Next page** for additional
   results; pages hold up to 25 boards.
4. Select **Refresh** for current records.

**Manual** means staff entered the record. **Mobile** means a mobile registration
created it. **Mobile registered** means that identifier also exists in mobile
registration data; manual boards can carry this marker too.

Existing registrations are included and future registrations mirror automatically.
Refresh attempts bounded repair of missed mirrors. Existing manual serials,
production details, notes, location and status are preserved. Inventory outages
or locks do not prevent mobile registration: a unit may register before appearing here.

![Actual website inventory with controlled test records and source/provisional labels.](assets/inventory.png)

<!-- pagebreak -->

## 3. Register or update a board

Prerequisites: Admin staff access and the physical board identifier.

1. Select **Register board**.
2. Enter **Board ID**: exactly 16 hexadecimal characters, digits 0-9 or letters
   A-F. It is stored lowercase and cannot be changed later.
3. Enter a required, unique **Serial number**. Optional fields are **Hardware revision**, **Firmware version**, **Production batch**, **Location** and **Notes**.
4. Choose **Inventory status**: **Produced**, **Tested**, **Stocked**, **Shipped** or
   **Retired**. New manual records default to Produced.
5. Select **Register board**, or **Cancel** without saving.

Opening a board navigates to its full page at `/boards/<board ID>`. Under
**Inventory record**, edit the metadata, then select **Save changes**. Replace a
mobile-generated **provisional** serial with the verified physical serial and save
to confirm it. Saving other fields with that serial unchanged keeps it provisional.

![Actual full-page board record and inline metadata editor with controlled test data.](assets/board-details.png)

Inventory registration does not bind or control hardware. Retired does not delete
or disable a board. Selecting Tested or entering firmware does not test or update
hardware. Viewers cannot save; the website has no record deletion action.
**Inventory location** is staff-entered metadata, separate from reported GPS.
Use **Back to inventory** to return; reloading a board URL restores a valid session.
Refresh rebases an unchanged form. If a refreshed record differs while you have an
unsaved draft, review the warning and choose **Load refreshed record** to replace
the draft before saving; the website does not silently discard it.

<!-- pagebreak -->

## 4. Inspect stored operations and location

Admin staff access is required for mobile associations, precise GPS and telemetry.
Viewer sees inventory metadata and an explicit access restriction instead.

1. Open a board and inspect **Registration**, **Operational snapshot** and
   **Last reported location**. Select **Refresh** for the latest stored response.
2. Read **Last merged report** and its recent/stale label. This is a merged database
   snapshot, not a live stream. Recent reporting does not prove each field is current
   or the board is online. Battery is in millivolts; status/alarm values are raw codes.
3. Inspect location state, coordinates, altitude, satellites and quality/fix codes.
   The snapshot report time is **not the GPS fix time**; coordinates may be stale.
4. Select **Show map** only when you want to display valid stored coordinates.
   It shares those coordinates with OpenStreetMap, without module/account identifiers.
   No map account, API key or paid mapping service is required. No browser GPS is requested.

![Actual administrator operational panels. Coordinates are synthetic fixtures; the map has not been loaded.](assets/board-operational.png)

**Not reported** means no stored report/value is available, not a zero measurement.
**No fix** or invalid coordinates do not produce a map. Zero latitude/longitude can
be valid coordinates and are not automatically treated as missing. Unknown values
remain Not reported or a dash. History, signal strength and individual GPS/battery
timestamps are not stored; no historical track or real-time hardware verification is implied.

<!-- pagebreak -->

## 5. Browse mobile users and organizations

Admin staff access is required. These directories are read-only; they do not
grant staff access, change mobile permissions or transfer ownership.

1. Open **Mobile users** to see names, emails, verification, organization and unit counts.
2. Search by name/email and open a row for memberships, roles, active state and counts.
3. Select **Close**, **Refresh** or page controls as needed.

![Actual website Mobile users directory with controlled example identities.](assets/mobile-users.png)

1. Open **Organizations**, search by name and open a row.
2. Inspect address, description, members and registered units.
3. Check the shown counts: large detail lists may be limited by the server.

![Actual organization details containing controlled example members and units.](assets/organization-details.png)

<!-- pagebreak -->

## 6. Manage AdminDesk staff

Admin staff access is required. AdminDesk has only **Admin** and **Viewer** staff
roles. Admin is stored internally as `administrator`. Staff and mobile accounts
remain separate, including when their email addresses match.

1. Open **AdminDesk staff**, then **Add staff**.
2. Enter **Name**, **Email address** and **Role**: **Viewer** or **Admin**. The form
   explains each role's access before you create the account.
3. Select **Create staff account**.
4. In **Save the temporary password**, use **Copy password** or copy manually.
   Save/share it privately before selecting **I saved it privately**.

The password is displayed once. Closing the dialog, leaving the page or signing
out clears this copy. It is not emailed. The label temporary does not imply an
expiry or forced change. Ask your administrator if it is lost; no reset form exists.

![Actual Add staff form with Admin selected and its access explained. Exactly two roles are available: Viewer and Admin. The example was cancelled; no account or password was created.](assets/add-staff.png)

To change access, find the person, select **Edit access**, change **Role** or clear
**Active staff account**, then **Save access**. Disabling staff or restricting a
role revokes sessions. Your own access and the last active administrator are
protected. Deactivation does not delete the account or alter mobile access.

The staff-role migration converts legacy AdminDesk Operator grants to Viewer.
Mobile account and organization membership roles are unchanged; a mobile Operator
role does not grant AdminDesk staff access.

<!-- pagebreak -->

## 7. Configure appearance and inspect services

1. Open **Settings** in the sidebar or select **Open Settings** in the website header.
   It opens the full `/settings` page, available before sign-in too. Signed-out
   users can select **Back to sign in**; service checks require authentication.
2. Select **Theme**: **Dark**, **Light** or **System**. System follows the OS appearance.
3. Choices apply immediately and save in this browser when storage is permitted.
   If storage is unavailable, a warning appears and the current choice remains active.

Subtle sign-in, page and message transitions follow the OS reduced-motion preference
automatically. There is no separate motion switch in Settings.

![Actual website Settings: Appearance and Service observations, using controlled service responses.](assets/settings.png)

![Signed-out full Settings page with Back to sign in. Appearance remains available; service observations require sign-in.](assets/settings-signed-out.png)

The 15-pixel footer persists across pages. Hover labels for scope or read
**Service observations** in Settings. Neon measures a database query. AWS IoT and
Firebase FCM measure endpoint reachability, not credentials, MQTT, notifications
or delivery. Checks refresh about once a minute while visible/focused; results
older than two minutes are stale. Offline, degraded, unavailable and unconfigured
are not healthy results. Before sign-in, services are not assumed healthy.

<!-- pagebreak -->

## 8. Review activity and sign out

1. Open **Activity**. Inspect **Event**, **Staff member**, **Board ID** and **When**.
2. Expand **View details** where available.
3. Select **Refresh** or use page controls for older entries.

Board writes commit with an audit event; staff access changes are also recorded.
Passwords, tokens and free-text notes are excluded. Audit entries cannot be edited.
Use inventory source markers to understand automatic imports.

![Actual website Activity with example events; staff identity and detail cells are masked.](assets/activity-log.png)

Times use the workstation's local timezone. Check its clock when comparing systems.

Select **Sign out**, the exit icon in the sidebar staff card. The website requests
backend revocation and clears the current screen. A Secure, HttpOnly API cookie
allows valid sessions to restore after reload; no bearer is saved in browser storage.
Sessions have an eight-hour expiry window that can renew during use. Successful
sign-out prevents restoration. If revocation cannot be confirmed, the server session
may remain active and reload may restore it. Reconnect, reload to restore any valid
session, then sign out again before leaving a shared browser. Expiry or revoked
access returns to sign-in.

<!-- pagebreak -->

## 9. Compatibility, help and evidence

The website requires **AdminDesk API version 1**, distinct from the website version.
If compatibility fails, read **Required AdminDesk API version** and
**Backend-supported AdminDesk API versions**. Unknown means no valid list was obtained;
none advertised means an empty list. Give this message to your administrator to
align the website/backend, then reload and sign in. Repeating credentials does not
fix a mismatch. HTTP 426 clears local authentication without revoking the server session.

![Actual website mismatch message with a mocked server advertising API 2 while the website requires API 1.](assets/backend-compatibility.png)

- Sign-in rejected: check staff credentials/active access; repeated attempts may be limited.
- Records unavailable: check connectivity and use **Try again**/**Refresh**; no demo data substitutes an outage.
- Duplicate ID/serial: search inventory and update an imported record rather than registering it again.
- Save rejected: IDs need 16 hex characters; serial/hardware/firmware/batch allow 100 characters, location 150, notes 2,000.
- Mobile unit absent: refresh; registration remains valid while the mirror is delayed.

Figures show the real website rendered in fresh headless Chrome with controlled
API responses and example identities. No production personal data, credentials,
database or cloud services were used for these captures. Forms were cancelled.
Brand assets are genuine; illustrations are conceptual. Browser evidence does not
prove real backend authorization, persistence, cloud delivery or physical-board behavior.

Use the [website setup guide](../README.md) for Vercel configuration and exact-origin
backend access. Deployment is the owner's action; no live website is asserted here.
This repository is private and GitHub source links require access. The PDF links
target current website source on GitHub main.
