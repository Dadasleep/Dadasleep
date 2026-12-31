Local-only delivery rehearsal

Run `node --test tests/private.cjs` from the repository root (Node 22+).
The test starts a loopback server with two sample files copied into a temporary
directory. No Firebase, Moyasar or email connection is used. The static
staging storefront still serves public dummy PDFs separately.

Orders, used payment IDs and link hashes are in memory. Issuing a new link
invalidates the prior one. A successful request consumes it. Email scanners
can follow GET links, so use a confirmation page and explicit download action
before enabling real mail.

Before connecting the storefront, replace synthetic orders and identities with
server-side order storage, verified Firebase tokens, a trusted Moyasar payment
lookup and private object storage. Use transactional redemption and refund
handling, rate-limited email verification, HTTPS and redacted request logs.
Do not upload customer files or secrets to GitHub or Hosting.

## Private R2 preview (staging consultant only)

The preview in the store manager is independent from the demo checkout and
the local rehearsal above. It never grants a customer entitlement, emails,
or charges. Use a dedicated private R2 Standard bucket named
dada-delivery-staging. Leave r2.dev and custom domains disabled. Upload only
assets/demo-weaning.pdf and assets/demo-sijil.pdf at the root with MIME
application/pdf. Never put purchased material in Hosting or version control.

Create R2 object read-only credentials scoped only to this bucket. In a
trusted terminal store a JSON object with keys account (Cloudflare account ID),
accessKeyId and secretAccessKey in Firebase Secret Manager via the masked
prompt. Never use the client bundle, chat, shell history or Git for credentials.
Firebase Functions deployment requires billing. From the staging branch:

    cd delivery/functions && npm ci && npm test && cd ../..
    firebase functions:secrets:set DADA_R2_PREVIEW --config firebase.delivery.json --project dada-sleep-staging
    firebase deploy --only functions:previewDelivery --config firebase.delivery.json --project dada-sleep-staging

Build and deploy staging Hosting separately using firebase.staging.json.
In the consultant store manager check both downloads against tests/demo.sha256.
The URL is reusable by its holder for 15 minutes. Do not forward or log it.
Live payment verification, email, and library access are not wired to this preview.
