# Runway Treasury - Vercel Deployment Guide

## 🎯 Goal
Deploy the Runway Treasury application so the wallet connection works at:
`https://runway-nine-sooty.vercel.app/`

---

## ✅ Prerequisites
- GitHub account with the Runway repository
- Vercel account (free tier works)
- Node.js installed (optional, for local testing)

---

## 📦 Step 1: Push to GitHub
If not already done, push this repository to GitHub:
```bash
git remote add origin git@github.com:your-username/runway-treasury.git
git push -u origin main
```

---

## Step 2: Deploy the API Server to Vercel

### 2.1 Create API Project
1. Go to [Vercel Dashboard](https://vercel.com/dashboard)
2. Click **"Add New Project"**
3. Import your GitHub repository
4. Set **Root Directory** to: `apps/api`
5. Click **"Import"**

### 2.2 Configure Environment Variables
In the project Settings → Environment Variables, add:

| Variable | Value |
|----------|-------|
| `PORT` | `8080` |
| `DATABASE_URL` | `file:./data/runway.db` |
| `JWT_SECRET` | `-iMbsfDRdboq-j5pOYQXhvtSc3JaRXNdf-OSIAiFnWVRwWxYvAFyY6pK5aNySrn3` |
| `SIWS_DOMAIN` | `runway-nine-sooty.vercel.app` |
| `ALLOWED_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173,https://runway-nine-sooty.vercel.app` |
| `COINGECKO_API_KEY` | `CG-iABj41uRammqtZAiANfsWcuh` |
| `VAPID_PUBLIC_KEY` | `BPp5ckt9Eysqt8cMIzo-MqTrm5v_ZJ2_ovyMhEkIUIS1OI3gKx9hwyP4SYdFixR-gS5wHDqZGMCybkHd5FBrPg8` |
| `VAPID_PRIVATE_KEY` | `tdnZJK-fBlTKcyeNnkzvA0QodTLV3jXRSK83U-xgxgM` |
| `VAPID_SUBJECT` | `mailto:alerts@runwaytreasury.example` |
| `ALERT_INTERVAL_SECONDS` | `300` |

### 2.3 Deploy
- Click **"Deploy"**
- Note the API URL (e.g., `https://runway-api-xxx.vercel.app`)

---

## Step 3: Update Web App API Base URL

### 3.1 Configure Web App
1. Go to your **web app** project on Vercel (or create new)
2. Go to **Settings** → **Environment Variables**
3. Add/update:
   - `NEXT_PUBLIC_API_BASE_URL` → `https://runway-api-xxx.vercel.app/api/v1`
   *(replace `runway-api-xxx` with your actual API URL from Step 2)*

4. Click **"Deploy"**

---

## Step 4: Test the Application

### 4.1 Visit Your Web App
Navigate to: `https://runway-nine-sooty.vercel.app/`

### 4.2 Test Wallet Connection
1. Click **"Connect Wallet"**
2. Select your Solana wallet (Phantom, Solflare, etc.)
3. Complete the signature request in your wallet
4. You should see your wallet address displayed

### 4.3 Expected Behavior
- ✅ No CORS errors
- ✅ Wallet connects successfully
- ✅ Treasury data loads
- ✅ No "Unable to reach the Runway API server" error

---

## 🔧 Troubleshooting

### If you still see: "Unable to reach the Runway API server"

Check these items:

1. **API is deployed and running**
   - Visit: `https://runway-api-xxx.vercel.app/api/v1/health`
   - Should return: `{"ok":true,"service":"runway-api"}`

2. **ALLOWED_ORIGINS includes your domain**
   - Verify in API's Vercel env vars
   - Must include: `https://runway-nine-sooty.vercel.app`

3. **NEXT_PUBLIC_API_BASE_URL is correct**
   - Should point to your API URL
   - Format: `https://your-api-url.vercel.app/api/v1`

4. **CORS headers**
   - Open browser dev tools → Network tab
   - Check the `access-control-allow-origin` header
   - Should be: `https://runway-nine-sooty.vercel.app`

### Common Issues

| Problem | Solution |
|---------|----------|
| Wallet connection times out | Check API is deployed; verify DATABASE_URL works |
| "Invalid domain" error | Ensure SIWS_DOMAIN matches ALLOWED_ORIGINS |
| Push notifications not working | Verify VAPID keys are valid |
| Database errors | Consider persistent DB (PostgreSQL, MongoDB) |

---

## 🗄️ Database Note

The current setup uses `file:./data/runway.db`. For Vercel serverless:

- ⚠️ **Not persistent** - data lost on redeployment
- ✅ **Recommended**: Use Vercel PostgreSQL addon or MongoDB
- ✅ **Alternative**: Use external database (Supabase, PlanetScale, etc.)

Update `DATABASE_URL` to connect to a persistent service if needed.

---

## 📞 Need Help?

If you encounter issues:

1. **Share the error messages** - I can help diagnose
2. **Check the Vercel logs** - Go to Project → Logs
3. **Verify environment variables** - Ensure all are set correctly
4. **Test locally first** - Run `docker-compose up -d` locally before deploying

---

## ✅ Deployment Checklist

- [ ] API deployed to Vercel with env vars
- [ ] Web app deployed with NEXT_PUBLIC_API_BASE_URL
- [ ] ALLOWED_ORIGINS includes runway-nine-sooty.vercel.app
- [ ] Wallet connection tested and working
- [ ] No CORS errors in browser console
- [ ] (Optional) Persistent database configured

---

**Once completed, your users can visit `https://runway-nine-sooty.vercel.app/` and connect their wallets without the "Unable to reach the Runway API server" error.**