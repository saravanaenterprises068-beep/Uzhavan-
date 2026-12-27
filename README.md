# Ulavan Rice

A React rice-shop storefront and JavaScript API for product management, free-gift tiers, checkout, and farmer-welfare certificates.

## Run locally

```powershell
npm install
npm run dev
```

Open the homepage at `http://localhost:5173/`, the shop at `/shop`, or the dashboard at `/admin`. The API listens on port 4000. Use `/signup`, `/login` and `/profile` for customer accounts. Browsing is public. Cart, Buy now, checkout and tracking require a verified customer session. Checkout runs at `/checkout`.

## Store behavior

- The protected admin page can add, edit, and remove rice products and free gifts.
- Each active gift has its own minimum rice spend. An order receives the highest qualifying active gift.
- Checkout uses MSS pickup counters. Customers can grant location access, enter a PIN, or select a counter manually. GPS coordinates stay in the browser. PIN suggestions use exact matches and the nearby PINs assigned by the admin.
- Every confirmed purchase includes a printable farmer-welfare certificate in the receiver’s name. The customer can save it as a PDF from the print dialog.
- Checkout collects only the rice total online. The pickup counter collects freight separately. Demo checkout simulates payment and does not send messages.
- Storefront sections and products reveal as they enter the viewport and fade out as they leave. Reduced-motion preferences disable these effects.

## Firebase web app

The frontend initializes the Firebase web app for `uzhavan-8b86a`. Add `VITE_FIREBASE_API_KEY` to `frontend/.env.local` and to the frontend host's build environment, then restart Vite or rebuild. Use the web API key from Firebase project settings. Vite embeds this value in the browser bundle. Never put a service account or other server credentials in a Vite variable.

The Firebase app is exported from `frontend/src/firebase.js`. Initialization does not migrate the Express store, change Resend OTP login or enable Analytics collection.

## Firestore backend

Firestore is the only persistent shop store. The backend uses Firebase Admin with application default credentials. Keep direct client access denied with `firestore.rules`. The API will fail to start if it cannot load Firestore. It never falls back to a local store.

On Windows, run `./backend/protect-firebase.ps1 -Path "C:/path/to/service-account.json"` in PowerShell 7 to save an encrypted, user-restricted copy under `backend/.secrets/`. Set `FIREBASE_WINDOWS_DPAPI=true` and `FIREBASE_PROJECT_ID=uzhavan-8b86a` in the ignored `backend/.env`. Remove the old GOOGLE_APPLICATION_CREDENTIALS entry. Restart the backend after replacing the key. The encrypted file is specific to the local Windows profile and excluded from Git.

For Render, set NODE_ENV=production and omit PORT, FIREBASE_WINDOWS_DPAPI and all emulator variables. Configure the project ID and choose one credential source.

- `FIREBASE_PROJECT_ID=uzhavan-8b86a`
- `FIREBASE_SERVICE_ACCOUNT_JSON` containing the complete, single-line JSON object from the service account file. Preserve escaped newlines in the private key. This takes precedence over the file setting. Windows development uses DPAPI first when enabled.
- Alternatively, use `GOOGLE_APPLICATION_CREDENTIALS` pointing to a private service account file outside the repository. Use a Render secret file such as `/etc/secrets/firebase-service-account.json`.

The shop lives at `shops/uzhavan` with subcollections for its records. Only a completely empty shop is seeded with starter products. Existing data is loaded at startup.

For isolated tests, run the Firestore emulator on port 8787 with project ID `demo-uzhavan` and the rules in `firestore.rules`. Set `FIRESTORE_EMULATOR_HOST=127.0.0.1:8787` in the test shell and run `node --test backend/admin.test.js backend/checkout.test.js backend/firestore.test.js backend/otp.test.js`. The admin, checkout and persistence suites skip without the emulator. Check the skipped count before relying on the results. The tests use isolated shop IDs and simulated payment and messaging services. Leave FIRESTORE_EMULATOR_HOST unset for live use.

This adapter keeps a single API instance and loads its records into memory at startup. Use the admin dashboard for changes. The order of records is kept in a shared manifest, so the adapter is intended for small stores that fit Firestore document and atomic write limits. OTPs remain temporary. Stopping the API also pauses reminder checks.

## Resend email verification for customer accounts

Signup and login send a six-digit code using the Resend SDK and [Resend HTTPS API](https://resend.com/docs/api-reference/emails/send-email). This avoids the SMTP port restrictions on [Render Free](https://render.com/docs/free).

1. [Verify a sender domain](https://resend.com/domains) in Resend using the DNS records it provides.
2. [Create a sending API key](https://resend.com/api-keys). Set `RESEND_API_KEY` in the backend environment only.
3. Set `RESEND_FROM_EMAIL` to a plain address on the verified domain, for example `otp@yourdomain.com`. For testing only, `onboarding@resend.dev` can send to the Resend account owner's email.
4. Save and redeploy the backend. Missing credentials or a rejected send prevent account creation and login. Shopping requires a verified customer session. Admin access is separate.


Codes expire after five minutes or five failed guesses. Resending after 60 seconds replaces the prior code. Pending codes are held in memory on the single backend instance. Request a new code after restarting it. The emulator tests use a mocked mailer.

## WhatsApp requests and follow-up

Complete the sender setup below. Set WHATSAPP_STAFF_NUMBER to a separate receiving WhatsApp number with country code, digits only. Configure approved templates with these body parameters in order.

| Server variable | Parameters |
| --- | --- |
| WHATSAPP_STAFF_TEMPLATE | Request type, ID, submitted details |
| WHATSAPP_ENQUIRY_TEMPLATE | Name, request type, ID, quantity or volume |
| WHATSAPP_REPLY_TEMPLATE | Name, ID, admin reply |
| WHATSAPP_TRACKING_TEMPLATE | Name, order ID, GC number, pickup counter, MSS tracker URL |
| WHATSAPP_REMINDER_TEMPLATE | Name, order ID, days |

Admin → Requests stores enquiries even without Meta credentials. Review unsent messages manually. Enter the MSS GC number in Admin → Orders to trigger tracking. Checkout requires an estimate of 1–730 days. With separate opt-in, the reminder is due that many days after order creation. Keep one persistent backend running. It checks at startup and every minute, retrying unsuccessful reminders hourly.

## MSS checkout setup

1. Open **Admin → Pickup hubs** to set counter addresses, phone numbers, coordinates, service PINs, freight and availability. Seven Chennai counters are seeded from the [MSS directory](https://www.metturtransports.com/locations.php). Verify each counter, its PIN and the initial ₹109 per bag tariff with the carrier before accepting orders. Inactive hubs disappear from checkout. Existing orders retain their original counter and rate.
2. To go live, run `npm run build` and serve `frontend/dist` with an SPA fallback to index.html. Route same-origin **/api/** requests to the Express backend through a reverse proxy. The frontend requires the API. Configure the proxy before the SPA fallback, including on Vercel. Backend secrets never belong in the frontend. Use HTTPS, NODE_ENV=production, ADMIN_ACCESS_CODE and the Firestore credentials described above. Use one API instance. Set TRUST_PROXY=1 only behind one trusted proxy. A production API without Razorpay credentials blocks checkout.
3. Set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET on the API. Use [Razorpay Standard Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/), enable automatic capture, and configure payment.captured at /api/razorpay/webhook. Test keys suppress WhatsApp. The backend verifies the payment signature, amount, currency, order and captured status. If the browser closes, the signed webhook can still complete the order. Abandoned payment drafts are pruned on new payment starts after seven days. Stock is deducted on capture. Check orders flagged for stock review if inventory changed during payment.
4. For opted-in confirmations, set WHATSAPP_PHONE_ID (the Meta phone number ID for +91 99524 99582), WHATSAPP_TOKEN, WHATSAPP_GRAPH_VERSION (including the v prefix), WHATSAPP_TEMPLATE, and WHATSAPP_LANGUAGE (defaults to en). The token must be able to read display_phone_number for that ID and send messages. The backend blocks sends if the lookup fails or the number differs. Use an approved utility template with four positional body parameters, in order — receiver, order ID, rupee amount including the currency symbol, and counter name. Example template text is “Hello {{1}}, Uzhavan order {{2}} for {{3}} is confirmed. Your MSS pickup counter is {{4}}. Freight is payable at pickup.” Approval and customer consent are required. Admin → Orders shows the submission status. Accepted means Meta accepted the request. It does not confirm delivery. Failed or unconfigured notifications need manual follow-up.
5. After booking with MSS, enter the GC/LR number in **Admin → Orders**. The receipt and shop tracking link open the [official MSS tracker](https://www.metturtransports.com/tracking/) where the customer enters their GC/LR and booking mobile number. The shop remembers only the latest tracking token in this browser. MSS booking and live tracking take place on the carrier side.

## Razorpay website review

For a single Render web service use the repository root, build with `npm ci --include=dev && npm run build` and start with `npm start`. Set `SERVE_FRONTEND=true`, `NODE_ENV=production`, a private `ADMIN_ACCESS_CODE` and the Firestore configuration above. For separate hosting keep the API proxy described above. Demo orders are limited to a non-production Firestore emulator.

Before sharing the public HTTPS URL, confirm registered name, physical address, email, phone, applicable registrations and approved shipping, cancellation, return and refund wording in the admin homepage editor. Verify product availability, INR prices, pickup counters and freight. Send a contact request and verify receipt in Admin. Check the following paths signed out.

- About and contact at `/about-us/` and `/contact-us/`
- Pricing at `/shop`. Pricing is public. Cart, Buy now, checkout and order tracking require customer login. Provide reviewers with a dedicated test account and arrange OTP access.
- `/terms-and-conditions/`, `/privacy-policy/`, `/cancellation-and-refund-policy/` and `/shipping-and-delivery/`

Follow [Razorpay's website instructions](https://razorpay.com/docs/payments/dashboard/account-settings/business-website-details). Payment review is accessible before credentials are configured. Complete a test payment with test keys on an isolated store before accepting payments. Test captures still create orders and change inventory.

## Before production

The admin API requires a server-side session issued after a valid access code; repeated incorrect attempts are temporarily rate-limited. The development fallback access code is `Admin123$1`; production startup fails unless `ADMIN_ACCESS_CODE` is set. Use HTTPS so the secure session cookie is enabled. The access code is intentionally not included in the frontend.


## Company site

The root and public information pages use the static templates in `frontend/src/company` and assets in `frontend/public/rice`. Quote and private label forms save to Admin → Requests. Logo files are stored privately in Firestore. Contact requests appear in the same inbox for email follow-up. Messaging, maps, videos and documents use third-party destinations.

The templates, photography, branding and theme are adapted from [Ramajeyam Rice](https://ramajeyamrice.com/). Its WordPress theme declares GPL v2 or later in the stylesheet. The local adaptation changes routing, styling, media loading and forms, and removes tracking. See `frontend/src/company/COPYING`. Confirm permission for the branding, images and editorial material before publishing.

