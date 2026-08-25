# Form intake (Vercel)
#
# Architecture (recommended for this static site on Vercel):
#
#   Browser form  →  POST /api/quote  →  Resend email to NOTIFY_EMAIL
#                                  ↳  optional Telegram
#                                  ↳  optional WEBHOOK_URL (Sheets / Make / n8n)
#
# Why this design:
# - No WordPress / database required
# - Fits static HTML + Vercel Serverless
# - You get every lead in your inbox immediately
# - History lives in email (and Telegram / webhook if enabled)
#
# Setup:
# 1. Create a free Resend account: https://resend.com
# 2. Copy API key → Vercel Project → Settings → Environment Variables
# 3. Set NOTIFY_EMAIL to the inbox that should receive leads
# 4. For production: verify a domain in Resend, then set
#    RESEND_FROM="Crest Peptide <noreply@yourdomain.com>"
# 5. Redeploy
#
# Local test (optional):
#   npx vercel dev
#
# Forms already post FormData to /api/quote (homepage + Get Quote modal).
