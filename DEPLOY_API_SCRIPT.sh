#!/bin/bash
# Runway Treasury API Deployment Script
# This script deploys the API to Vercel with proper environment variables

echo "🚀 Starting Runway Treasury API Deployment..."
echo ""

# Step 1: Check if Vercel CLI is installed
echo "📦 Checking Vercel CLI..."
if ! command -v vercel &> /dev/null; then
    echo "Installing Vercel CLI..."
    npm i -g vercel
    if [ $? -ne 0 ]; then
        echo "❌ Failed to install Vercel CLI"
        exit 1
    fi
fi
echo "✅ Vercel CLI is available"
echo ""

# Step 2: Login to Vercel
echo "🔐 Logging in to Vercel..."
vercel login
if [ $? -ne 0 ]; then
    echo "❌ Vercel login failed"
    echo "Please run 'vercel login' manually and follow the prompts"
    exit 1
fi
echo "✅ Successfully logged in"
echo ""

# Step 3: Deploy the API
echo "🌐 Deploying API server..."
echo "Select your Vercel project or create a new one when prompted"
echo ""

vercel --directory apps/api

echo ""
echo "========================================="
echo "⚠️  IMPORTANT: During deployment, you'll need to set environment variables"
echo "========================================="
echo ""
echo "When asked, set these variables:"
echo ""
echo "  PORT:                              8080"
echo "  DATABASE_URL:                      file:./data/runway.db"
echo "  JWT_SECRET:                        -iMbsfDRdboq-j5pOYQXhvtSc3JaRXNdf-OSIAiFnWVRwWxYvAFyY6pK5aNySrn3"
echo "  SIWS_DOMAIN:                       runway-nine-sooty.vercel.app"
echo "  ALLOWED_ORIGINS:                   http://localhost:5173,http://127.0.0.1:5173,https://runway-nine-sooty.vercel.app"
echo "  COINGECKO_API_KEY:                 CG-iABj41uRammqtZAiANfsWcuh"
echo "  VAPID_PUBLIC_KEY:                  BPp5ckt9Eysqt8cMIzo-MqTrm5v_ZJ2_ovyMhEkIUIS1OI3gKx9hwyP4SYdFixR-gS5wHDqZGMCybkHd5FBrPg8"
echo "  VAPID_PRIVATE_KEY:                 tdnZJK-fBlTKcyeNnkzvA0QodTLV3jXRSK83U-xgxgM"
echo "  VAPID_SUBJECT:                     mailto:alerts@runwaytreasury.example"
echo "  ALERT_INTERVAL_SECONDS:            300"
echo ""
echo "========================================="
read -p "Press Enter after you've completed the deployment and set env vars..."

# Step 4: Verify API is running
echo "🔍 Verifying API deployment..."
API_URL=$(vercel --get url 2>/dev/null || echo "your-api-url.vercel.app")

echo "Your API URL: https://$API_URL"
echo ""

# Test the health endpoint
echo "Testing API health endpoint..."
HEALTH_RESPONSE=$(curl -s "https://$API_URL/api/v1/health")
echo "Response: $HEALTH_RESPONSE"

if echo "$HEALTH_RESPONSE" | grep -q '"ok":true'; then
    echo "✅ API is healthy and running!"
else
    echo "⚠️  API health check unexpected response"
    echo "This might be OK if using mock mode or different setup"
fi

echo ""
echo "========================================="
echo "📱 Next: Deploy the Web App"
echo "========================================="
echo ""
echo "Run these commands to deploy the web app:"
echo ""
echo "  vercel --directory apps/web"
echo ""
echo "Then set environment variable:"
echo "  NEXT_PUBLIC_API_BASE_URL: https://$API_URL/api/v1"
echo ""
echo "========================================="
echo "🎉 After both deployments, test at:"
echo "  https://runway-nine-sooty.vercel.app/"
echo "========================================="