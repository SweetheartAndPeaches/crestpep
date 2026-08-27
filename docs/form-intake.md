# Form intake (Vercel) — store & download

## How it works

```
Visitor form → POST /api/quote → save JSON into Vercel Blob
You          → open /admin/ → enter password → download CSV/JSON
```

Email (Resend) is **optional**. Storage + download is enough.

## Setup (no Resend needed)

1. Vercel project → **Storage** → **Create** → **Blob**
2. Connect the Blob store to this project  
   (`BLOB_READ_WRITE_TOKEN` is added automatically)
3. **Settings → Environment Variables** add:
   - `LEADS_DOWNLOAD_KEY` = 一串你自己设的密码（例如随机长字符串）
4. Redeploy
5. Open `https://你的域名/admin/`，输入密码，下载 CSV（可用 Excel 打开）

## Optional email

If you also want inbox alerts, set `NOTIFY_EMAIL` + `RESEND_API_KEY`.

## Files

- `api/quote.js` — receive & store
- `api/leads.js` — download API
- `admin/index.html` — download page
