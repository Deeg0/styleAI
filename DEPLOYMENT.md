# Deployment Guide

This guide will help you deploy your StyleAI application to a live website.

## Prerequisites

- ✅ Code is ready (environment variables configured)
- ✅ `.env` file with your API keys (local only, won't be deployed)
- ✅ Git repository (GitHub recommended)

## Step 1: Push to GitHub

If you haven't already, create a GitHub repository and push your code:

```bash
# Initialize git (if not already done)
git init

# Add all files
git add .

# Commit
git commit -m "Initial commit - ready for deployment"

# Create a GitHub repo, then:
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO_NAME.git
git branch -M main
git push -u origin main
```

**Important**: Make sure `.env` is in `.gitignore` (it already is) - never commit your API keys!

## Step 2: Choose a Hosting Platform

### Option A: Railway (Recommended - Easiest)

**Why Railway?**
- Free tier available ($5 credit/month)
- Automatic HTTPS
- Easy environment variable setup
- Auto-deploys on git push

**Steps:**

1. **Sign up**: Go to [railway.app](https://railway.app) and sign up with GitHub
2. **New Project**: Click "New Project" → "Deploy from GitHub repo"
3. **Select Repository**: Choose your repository
4. **Add Environment Variables**: 
   - Go to your project → Settings → Variables
   - Add these variables:
     ```
     GEMINI_API_KEY=your_actual_api_key_here
     JWT_SECRET=your_generated_secret_here
     NODE_ENV=production
     FRONTEND_URL=https://your-app-name.railway.app
     ```
   - Note: Railway sets `PORT` automatically, don't add it
5. **Deploy**: Railway will automatically detect Node.js and deploy
6. **Get Your URL**: Railway will give you a URL like `https://your-app.railway.app`

### Option B: Render (Also Great)

**Why Render?**
- Free tier available
- Automatic HTTPS
- Easy setup

**Steps:**

1. **Sign up**: Go to [render.com](https://render.com) and sign up
2. **New Web Service**: Click "New" → "Web Service"
3. **Connect Repository**: Connect your GitHub repository
4. **Configure**:
   - **Name**: chromeai-clothing-scanner (or your choice)
   - **Environment**: Node
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Plan**: Free (or paid if you want)
5. **Add Environment Variables**:
   - Scroll down to "Environment Variables"
   - Add:
     ```
     GEMINI_API_KEY=your_actual_api_key_here
     JWT_SECRET=your_generated_secret_here
     NODE_ENV=production
     FRONTEND_URL=https://your-app-name.onrender.com
     PORT=10000 (Render uses port 10000, but server.js will use PORT env var)
     ```
6. **Deploy**: Click "Create Web Service"
7. **Get Your URL**: Render will give you a URL like `https://your-app.onrender.com`

### Option C: Vercel (Frontend) + Railway/Render (Backend)

If you want to separate frontend and backend:

1. Deploy backend to Railway/Render (as above)
2. Deploy frontend to Vercel:
   - Go to [vercel.com](https://vercel.com)
   - Import your GitHub repo
   - Set build command: None (static files)
   - Update CORS in `server.js` to allow your Vercel domain

## Step 3: Update CORS (Important!)

After deployment, update your `FRONTEND_URL` environment variable to match your actual deployed URL.

**For Railway:**
```
FRONTEND_URL=https://your-app-name.railway.app
```

**For Render:**
```
FRONTEND_URL=https://your-app-name.onrender.com
```

## Step 4: Test Your Deployment

1. **Health Check**: Visit `https://your-url.com/api/health`
   - Should return: `{"status":"ok","timestamp":"...","environment":"production",...}`

2. **Main App**: Visit `https://your-url.com`
   - Should load your homepage

3. **Test Upload**: Try uploading an image and analyzing it

## Step 5: Share Your Website! 🎉

Your website is now live! Share the URL with friends.

## Troubleshooting

### Server won't start
- Check environment variables are set correctly
- Check logs in Railway/Render dashboard
- Make sure `GEMINI_API_KEY` is set

### CORS errors
- Update `FRONTEND_URL` environment variable to your actual domain
- Make sure it includes `https://` and no trailing slash

### 404 errors
- Make sure `server.js` is serving static files from `public` folder
- Check that your routes are correct

### Port errors
- Railway: Don't set PORT, Railway handles it automatically
- Render: Set `PORT=10000` in environment variables

## Next Steps (Optional)

1. **Custom Domain**: Add your own domain in Railway/Render settings
2. **Database**: Consider moving from `users.json` to MongoDB/PostgreSQL
3. **Monitoring**: Add error tracking (Sentry)
4. **Analytics**: Add Google Analytics or similar

## Support

If you run into issues:
- Check the deployment platform's logs
- Verify all environment variables are set
- Make sure your code is pushed to GitHub
- Check that `.env` is NOT committed to git

