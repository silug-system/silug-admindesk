# Silug AdminDesk

Staff user guide | Version 0.1.0 | 29 December 2026

AdminDesk brings board production records, mobile account directories and staff administration into one workspace. Mobile app users and AdminDesk staff are separate accounts. Your staff role determines which pages and actions you can use.

Contents: 1. Sign in; 2. Find boards; 3. Register or update boards; 4. Mobile directories; 5. Staff management; 6. Settings and services; 7. Activity and sessions; 8. Backend compatibility; 9. Windows installation; 10. Help and verification scope.

## 1. Sign in and navigate

Prerequisites: a provisioned staff account, its private password and access to the configured backend. There is no public sign-up or password-reset form. A mobile account alone does not grant staff access.

1. Open AdminDesk. A new workspace starts in Dark appearance.
2. Enter your staff **Email address** and **Password**, then select **Sign in**.
3. Successful access opens **Board inventory**. Use the sidebar to change pages. On a narrow window, select **Open navigation** first.

Administrators can use all six pages: **Board inventory**, **Mobile users**, **Organizations**, **AdminDesk staff**, **Activity** and **Settings**. Operators can register and edit boards; viewers can read inventory and activity. Mobile directories and staff management are administrator-only.

![Actual dark sign-in screen in the Windows browser preview. Silug brand assets are genuine; the conceptual board illustration is artwork, not a photograph of hardware.](assets/sign-in.png)

<!-- pagebreak -->

## 2. Find boards and understand their source

**All boards**, **In stock**, **Tested** and **Shipped** summarize inventory records. These are operational labels, not live telemetry or automatic hardware tests.

1. Open **Board inventory** and search for a board ID, serial number or batch. Results update after a short pause.
2. Choose **All statuses** or a specific status. Select **Clear** to remove filters.
3. Select a board ID or row arrow to open details. Use **Previous page** and **Next page** for additional records; pages contain up to 25 boards.
4. Select **Refresh** to request current records.

**Manual** records were entered by staff. **Mobile** records were created from mobile registration. **Mobile registered** means that identifier also exists in mobile registration data; a manual board can carry this marker too.

Existing mobile registrations are included, and future registrations are mirrored automatically. Refresh attempts a bounded repair of missed mirrors. Existing manual serials, production details, notes, location and status are preserved. A mirror outage or inventory lock does not prevent mobile registration: a unit can be registered before it appears here.

![Actual inventory in the isolated local test build, showing source labels and provisional serial markers. All example boards are test records.](assets/inventory.png)

<!-- pagebreak -->

## 3. Register or update a board

Prerequisites: administrator or operator access and the physical board's identifier.

1. Select **Register board**.
2. Enter **Board ID**: exactly 16 hexadecimal characters, using digits 0-9 and letters A-F. It is stored in lowercase and cannot be changed later.
3. Enter a required, unique **Serial number**. Add optional **Hardware revision**, **Firmware version**, **Production batch**, **Location** and **Notes**.
4. Choose **Inventory status**: **Produced**, **Tested**, **Stocked**, **Shipped** or **Retired**. New manual records default to **Produced**.
5. Select **Register board** to save, or **Cancel** to leave without saving.

To update a board, open its ID, edit **Board details**, then select **Save changes**. A mobile-origin record may have a generated serial marked **provisional**. Replace it with the verified physical serial and save to confirm it. Saving other fields with the serial unchanged keeps it provisional.

![Actual Board details form for a local mobile-origin test record. The serial helper explains how to confirm a provisional serial.](assets/board-details.png)

Inventory registration does not connect to, control or bind a board in the mobile app. **Retired** does not delete or disable hardware. Recording **Tested** or a firmware version does not test or update hardware. Viewers cannot save. Records cannot be deleted in this app.

<!-- pagebreak -->

## 4. Browse mobile users and organizations

Prerequisite: administrator access. These directories are read-only. They do not grant staff access, change mobile permissions or transfer ownership.

1. Open **Mobile users** to see names, emails, verification status, organization counts and unit counts.
2. Search by name or email, then open a row. Details show organization memberships, roles, active state and organization unit counts.
3. Select **Close** to return. Use **Refresh** and the page controls as needed.

![Actual Mobile users directory with sanitized local test identities. No production mobile accounts are shown.](assets/mobile-users.png)

1. Open **Organizations** and search by organization name.
2. Open a row to inspect its address, description, members and registered units.
3. Check the displayed counts. Large detail lists may be limited; the dialog states how many entries are shown.

![Actual organization-details dialog containing only isolated test members and units.](assets/organization-details.png)

<!-- pagebreak -->

## 5. Manage AdminDesk staff

Prerequisite: administrator access. Staff accounts are independent of mobile accounts, even when they use the same email address.

### Add staff

1. Open **AdminDesk staff**, then select **Add staff**.
2. Enter **Name**, **Email address** and **Role**: **Viewer**, **Operator** or **Administrator**.
3. Select **Create staff account**.
4. In **Save the temporary password**, select **Copy password** or copy manually. Save and share it privately before selecting **I saved it privately**.

The backend generates the password and displays it once. Closing the dialog, leaving the page or signing out clears this copy. The app does not email it or offer password reset. The label "temporary" does not imply automatic expiry or a forced change. Contact your administrator if it is lost.

![Actual Add staff form with sanitized example values. This example was cancelled; no generated password is included.](assets/add-staff.png)

### Change access

1. Find the staff member and select **Edit access**.
2. Change **Role**, or clear **Active staff account** to deactivate access.
3. Select **Save access**. Changes are audited. Disabling staff or restricting their role revokes their sessions.

Your own access cannot be changed here. The backend protects the last active administrator. Deactivation does not delete the account or change mobile access. Refresh before retrying if another administrator changes the same access concurrently.

<!-- pagebreak -->

## 6. Configure appearance and check services

1. Open **Settings** from the sidebar or titlebar gear. **Ctrl+,** also opens it, including before sign-in.
2. Set **Theme** to **Dark**, **Light** or **System**. Choices apply immediately and are saved on this device. System follows the operating system.
3. Under **Window controls**, choose **Show minimize**, **Show maximize / restore** and **Show close**. These configure native desktop buttons; browser preview has no native window actions.
4. To recover hidden buttons, select **Restore window buttons** or press **Ctrl+Shift+0**. Settings remains available. **Alt+F4** closes the Windows desktop window.

![Real Windows Tauri WebView2 content from the test-owned installed copy, including the Vue titlebar and Settings dialog. This capture is signed out and is not an OS desktop screenshot.](assets/native-settings.png)

Subtle page, sign-in and message transitions provide feedback without delaying actions. The app follows the operating system's reduced-motion preference automatically; enabling it skips or cancels these effects. There is no separate motion switch in Settings.

The 15-pixel footer remains across pages. Hover a service label for scope, or read **Service observations** in Settings. **Neon** measures a database query. **AWS IoT** and **Firebase FCM** measure endpoint reachability; reachable does not verify credentials, MQTT, notifications or message delivery. A local database still appears under the Neon label; confirm the configured environment with the administrator.

Checks refresh about once a minute while visible and focused. Observations older than two minutes are stale. **Offline**, **unavailable**, **degraded** and **unconfigured** are not healthy results. Before sign-in, the footer requests staff sign-in rather than assuming health.

<!-- pagebreak -->

## 7. Review activity and sign out

1. Open **Activity**.
2. Inspect **Event**, **Staff member**, **Board ID** and **When**.
3. Expand **View details** where available.
4. Select **Refresh**, or use the page controls for older entries.

Board writes commit with their audit event. Staff access changes are also recorded. Passwords, session tokens and free-text notes are excluded. Audit entries cannot be edited in the app. Use inventory source markers to understand automatic imports rather than assuming they are staff actions.

![Upper Activity records with local test events. Staff identities and event-detail cells are masked.](assets/activity-log.png)

Times use the workstation's local timezone. Check its clock when comparing events with another system.

### Sign out and return

Select **Sign out**, the exit icon in the sidebar staff card. AdminDesk requests backend session revocation and clears its in-memory token. If revocation cannot be confirmed, it reports that result; local access is still cleared.

Refreshing or restarting also requires sign-in because tokens are not saved on disk. Refreshing alone does not revoke the backend session. Sessions have an eight-hour expiry window that can renew during active use. Expiry, revocation or removal of staff access returns the app to sign-in.

<!-- pagebreak -->

## 8. Resolve a backend compatibility message

AdminDesk checks compatibility before sign-in and sends its required API version with requests. This is an API contract number, separate from the desktop app version or Nuxt version.

1. If sign-in shows an incompatibility message, read **Required AdminDesk API version**. This desktop requires **1**.
2. Read **Backend-supported AdminDesk API versions**. The message lists the versions the server advertised. **Unknown** means the app could not obtain a valid list; **none advertised** means the server returned a valid empty list.
3. Give the message to your administrator. They can provide a compatible desktop or deploy backend support for the required API version. Do not infer a desktop release number from this value.
4. After compatibility is restored, sign in again. Repeatedly submitting the same credentials does not resolve a version mismatch.

![Actual AdminDesk mismatch message in a controlled browser scenario. The mocked backend advertises API version 2 while this desktop requires 1; this is not a production response.](assets/backend-compatibility.png)

A missing or invalid compatibility response also shows the required version and an unknown server list. A connection failure retains a connection error instead of inventing server versions. If the backend rejects the API version during a session, the app clears its local token and returns to sign-in with the compatibility message. That action does not revoke the server session.

<!-- pagebreak -->

## 9. Install or update on Windows

Prerequisites: 64-bit Windows, WebView2 and a GitHub account with access to the private AdminDesk repository. Your GitHub account and your AdminDesk staff account serve different purposes.

1. Open the [v0.1.0 release page](https://github.com/silug-system/silug-admindesk/releases/tag/v0.1.0) and sign in to GitHub if needed.
2. Download **Silug AdminDesk_0.1.0_x64-setup.exe** and the published checksums. Check the installer's SHA-256 using the [installation instructions](../README.md#windows-installation-and-releases).
3. Close running AdminDesk windows. Run the installer and follow its prompts for the current-user installation.
4. Open **Silug AdminDesk** from the Start menu or the shortcut selected during installation.
5. Sign in with your provisioned staff account. The installer does not create an administrator account or include a password.

This installer is unsigned: its verified Authenticode status is **NotSigned**. No trusted-publisher claim is made. Follow your organization's installation policy if Windows requests a trust decision.

### Update from the desktop app

1. Sign in with an active staff account. Open **Settings**, find **AdminDesk updates** and select **Check for updates**.
2. If a newer version is offered, select **Download update** and wait for progress to finish. **You are using the latest available release** means no newer version was offered.
3. When **signature verified, ready to install** appears, finish unsaved work and select **Install update…**.
4. Review the confirmation. Select **Cancel** to leave installation for later, or **Install and restart** to proceed. AdminDesk closes for installation; sign in again after restart.

No check, download or installation runs automatically. Cancel closes the installation confirmation, not an active download. On expiry, sign in and check again. On connection or verification error, retry the check; a failed verification does not permit installation. Before sign-in or in a browser, update actions are disabled. For sign-in/API mismatch problems, use the private GitHub installer with your administrator's help.

Updates require staff authentication through the Silug backend. No GitHub personal access token is needed. Silug's updater signature verifies the artifact separately from Windows publisher signing; this release's Windows installer remains unsigned.

![Real native updater panel during the isolated 0.0.0-to-0.1.0 upgrade test. Version 0.1.0 has passed signature verification; the baseline version shown is a test build, not the current release.](assets/updater-ready.png)

<!-- pagebreak -->

## 10. Help and verification scope

- **Sign-in rejected:** check staff credentials and active access with the administrator. Repeated attempts may be limited; wait a minute before retrying.
- **Records unavailable:** check connectivity and select **Try again** or **Refresh**. Outages do not substitute demo records.
- **Compatibility message:** follow section 8 and provide its required and server-supported API versions to the administrator.
- **Board ID or serial exists:** search inventory first. Update an auto-imported board instead of registering it again.
- **Save rejected:** IDs require 16 hexadecimal characters. Serial, hardware, firmware and batch allow 100 characters; location 150; notes 2,000. Serials must be unique.
- **Mobile unit absent:** refresh. Mobile registration stays valid during a mirror delay; ask the administrator to investigate if it remains absent.
- **Staff change rejected:** self-access and the last active administrator are protected. Refresh after concurrent changes.
- **Window buttons hidden:** use Settings or Ctrl+, then **Restore window buttons**, or Ctrl+Shift+0.

### Environment and evidence

Hosted AdminDesk shares the mobile app's Neon database with a dedicated schema, runtime role, migration history and staff authentication. It reads limited mobile directory projections; mobile credentials and sessions remain outside its runtime permissions. The initial administrator is `silugsystem@gmail.com`. Obtain its password privately; there is no default password.

Browser screenshots: 29 December 2026, AdminDesk 0.1.0, Nuxt 4.7.1, Windows headless Chrome preview on port 3200, isolated acceptance API on port 3003 and local PostgreSQL. These are genuine rendered screens with sanitized test data, not production personal data. Example forms were cancelled. The compatibility figure uses the same real UI with a mocked API response and fake sign-in values; no authentication request is sent. Silug brand assets are genuine; generated illustrations are conceptual artwork.

The native Settings figure comes from a fresh, isolated Windows installed copy. Automated native tests verified minimize, maximize/restore, close, all three button toggles, recovery and preferences after restart with Win32 state checks; no account or remote API was used in that test. A separate authenticated native test verified signed download, cancellation and actual NSIS installation from a scratch 0.0.0 baseline to 0.1.0; version 0.1.0 was observed after controlled relaunch. Browser figures are separate evidence. macOS/Linux, physical boards, BLE, arming, telemetry and notifications remain unverified by this guide.

### Installation and help

Use the [application setup and testing guide](../README.md) and the [Windows release page](https://github.com/silug-system/silug-admindesk/releases/tag/v0.1.0). This repository is private; sign in to GitHub with an account that has access. Keep database credentials and staff passwords out of frontend configuration. Ask your administrator for access and password assistance.

The PDF links target the published v0.1.0 source on GitHub. Its editable Markdown, full-resolution figures and capture provenance are in the same repository. Developer PDF regeneration and workspace-only backend instructions belong to the application README.
