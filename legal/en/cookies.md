# Cookies and On-Device Storage Policy

Version 3.0 · Updated: December 25, 2026 · Effective upon publication

Related documents: [Privacy Notice](privacidad.md) · [Terms](terminos.md) · [Regional Annex](anexo-regional.md)

---

## 1. What we use

Yayika uses hardly any cookies. It mainly uses the **local storage** of your browser or of the app so that the service works. Privacy laws (for example, the ePrivacy Directive in the EU) treat cookies and local storage the same way, so we explain both here.

**We do not use advertising cookies, social media cookies or cross-site tracking cookies. We do not use advertiser pixels.**

## 2. Strictly necessary (no consent required)

| Name | Purpose | Duration |
|---|---|---|
| Supabase session (key `sb-…-auth-token`) | Keep you signed in | Until you sign out or it expires |
| `yayika_cookie_consent` | Store what you chose in the banner | 6 months; then we ask you again |
| `yayika_lang` / `yayika-lang` | Chosen language | Until you delete it |
| `yayika_theme` | Light or dark mode | Until you delete it |
| `yayika-course-progress` | Remember where you left off in a course | Until you delete it |
| `yayika_cart` | Remember what you chose to buy | Until you complete or empty it |
| `yayika_user` | Basic session data to display your name | Until you sign out |
| `yayika_brute_…`, `yayika_audit_log` | Security: limit sign-in attempts and record security events on your device | Short, renewed |
| `yayika-install-…`, `yayika-ios-dismissed`, `yayika-app-installed` | Avoid showing you the install-the-app prompt again | Until you delete it |
| Stripe cookies (on Stripe's payment pages) | Process the payment and prevent fraud | As set by Stripe |

In the **app**, we store on your device your session, your language, your preferences and your conversation with Laura while you are using it. The **notification token** is only created if you give permission.

## 3. Optional (only with your consent)

| Tool | Purpose | Cookies | Where |
|---|---|---|---|
| **Plausible Analytics** | Understand, in aggregate, which pages are visited so we can improve the site | Uses no cookies and does not identify individuals | EU (Estonia) |
| **Sentry** | Detect technical errors on the site | May use local storage; we filter out personal data | USA |

These tools **are not loaded** until you tap "Accept" or switch on their category. They are never used on pages where you record health data with identifiers that would reveal what you recorded.

## 4. Third-party resources that receive your IP address

To display the site we load fonts from **Google Fonts** and a security library from **cdnjs (Cloudflare)**. Those services receive your IP address when the page loads, although they do not set any of our cookies. [[CONFIRMAR: alojar tipografías y librería en el propio dominio para eliminar este envío; ver arreglos-de-codigo.md]]

## 5. How you choose

- The first time you visit, you see a banner with **"Accept all"**, **"Reject all"** and **"Settings"**, all the same size and equally visible. Closing the banner counts as rejecting.
- You can change your decision at any time with the **"Cookie preferences"** link in the footer.
- We honor the **Global Privacy Control (GPC)** signal and your browser's "do not track" setting as a rejection of optional tools.
- You can delete local storage in your browser settings; if you delete what is necessary, you will need to sign in again.

## 6. Changes

If we add a new tool, we will update this list and, if it is optional, ask you again.
