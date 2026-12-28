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
