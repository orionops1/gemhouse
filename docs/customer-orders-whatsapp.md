# Customer orders, tracking links and WhatsApp updates

## Order tracking

Gemhouse keeps all business records private to the owner. A customer receives a long, unguessable read-only URL for one order only. The page shows the order reference, item/service description, current stage, received and estimated-ready dates, and updates explicitly marked as customer-visible. It does **not** expose contact information, quotations, deposits, invoices, purchase costs, private notes, or other stock.

Tracking URLs use 256-bit random tokens. The database stores a SHA-256 lookup hash and an authenticated-encrypted copy so the owner can retrieve a link to share again. Links expire after 365 days. From the order screen, the owner can rotate a link (invalidating the old one) or revoke it immediately. Public pages are no-index, no-follow and set a no-referrer policy.

The customer page is read-only. Customers cannot edit orders, sign in, or see any other order.

## WhatsApp Cloud API setup

WhatsApp sends are optional. Tracking links work without WhatsApp credentials. Without Cloud API credentials, Gemhouse prepares a customer-specific `wa.me` message with the latest customer-visible update and read-only tracking URL; you review it and press Send yourself. With Cloud API configured, the owner can send through the approved utility template directly from the order workspace.

Configure these **Production** environment variables in the Gemhouse Vercel project:

- `WHATSAPP_ACCESS_TOKEN`: Meta system-user access token with WhatsApp messaging permissions.
- `WHATSAPP_PHONE_NUMBER_ID`: the sending number ID from WhatsApp Manager.
- `WHATSAPP_ORDER_UPDATE_TEMPLATE`: approved utility template name. Default: `gemhouse_order_update`.
- `WHATSAPP_TEMPLATE_LANGUAGE`: approved template language code. Default: `en`.
- `WHATSAPP_API_VERSION`: Graph API version. Default: `v27.0`.
- `NEXT_PUBLIC_APP_URL`: production origin, e.g. `https://gemhouse-chi.vercel.app`.
- `ORDER_TRACKING_SECRET`: optional long random secret for encrypting tracking tokens. When absent, the key is derived from `BETTER_AUTH_SECRET`. Keep it stable; changing it requires active links to be rotated.

Create and submit a WhatsApp **Utility** template in WhatsApp Manager. The default template name is `gemhouse_order_update`. Use this body with six positional placeholders:

`Hello {{1}}, there is an update to order {{2}} ({{3}}). Current stage: {{4}}. Update: {{5}}. Track your order securely: {{6}}`

Provide an example value for each placeholder when submitting it. Gemhouse passes customer name, order number, order title, status, latest customer-visible update and the private tracking URL in that order. The approved template must match this parameter structure; update the implementation if you choose a materially different template.

The owner must record that the customer agreed to receive order-related WhatsApp updates before sending or preparing a message. The UI requires recorded consent and a valid customer phone number for both manual and Cloud API routes. Cloud API sends additionally enforce an active tracking link and the latest update being customer-visible. It sends only the approved utility template; it does not provide bulk marketing or arbitrary promotional messaging. The system records the provider message ID and whether WhatsApp accepted or rejected the request. “Accepted” is not a delivery receipt.

## Database deployment

The production build runs `drizzle-kit migrate` before building Next.js. The migration `drizzle/0001_advanced_workspace.sql` upgrades the original inventory database and creates the business modules and order-tracking tables. Do not replace this with a permanent schema-push command.
