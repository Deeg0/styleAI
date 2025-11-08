# StyleAI - Outfit Analyzer

An AI-powered outfit analyzer that uses Google Gemini to analyze photos of people wearing clothing. Identifies all clothing items, provides style scores (1-100), analyzes fit, and gives personalized style recommendations.

## Features

- 📸 Upload photos via drag-and-drop or file picker
- 🤖 AI-powered outfit analysis using Google Gemini Vision
- 👕 Identifies all visible clothing items with product names
- 📊 Style score rating (1-100) with visual indicator
- 📏 Fit analysis for each clothing item (matches or doesn't match)
- 💡 Personalized style recommendations to improve your outfit
- 🎨 Modern, responsive UI with dark theme

## Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   - Copy `.env.example` to `.env`
   - Fill in your actual values:
     - `GEMINI_API_KEY`: Get from [Google AI Studio](https://makersuite.google.com/app/apikey)
     - `JWT_SECRET`: Generate a secure random string (at least 32 characters)
       ```bash
       node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
       ```
     - `NODE_ENV`: Set to `development` for local, `production` for deployment
     - `PORT`: Server port (default: 3000)
     - `FRONTEND_URL`: Your frontend URL (for CORS)

3. **Start the server:**
   ```bash
   # Development mode
   npm run dev
   
   # Production mode
   npm run production
   
   # Or use default
   npm start
   ```

4. **Open your browser:**
   Navigate to `http://localhost:3000`

## Production Deployment

### Quick Deploy Options

**Railway (Recommended):**
1. Sign up at [railway.app](https://railway.app)
2. Connect your GitHub repository
3. Add environment variables in Railway dashboard
4. Deploy automatically

**Render:**
1. Sign up at [render.com](https://render.com)
2. Create a new Web Service
3. Connect your repository
4. Add environment variables
5. Deploy

### Pre-Deployment Checklist

- [x] Environment variables configured (`.env` file)
- [x] API keys moved to environment variables
- [x] Rate limiting enabled
- [x] CORS configured for production
- [x] SSL certificate validation enabled (production only)
- [x] Health check endpoint added (`/api/health`)
- [ ] Database setup (consider replacing `users.json` with MongoDB/PostgreSQL)
- [ ] Error monitoring (consider Sentry)
- [ ] Logging configured

## Usage

1. Click the upload area or drag and drop a photo of yourself wearing clothing
2. Preview your image
3. Click "Analyze Outfit" button
4. View your style score, identified clothing items with fit analysis, and personalized recommendations

## API Endpoint

### POST `/api/analyze-clothing`

Upload an image file to analyze an outfit.

**Request:**
- Method: POST
- Content-Type: multipart/form-data
- Body: Form data with `image` field containing the image file

**Response:**
```json
{
  "success": true,
  "data": {
    "clothingItems": [
      {
        "item": "T-Shirt",
        "productName": "Nike Dri-FIT Running Shirt",
        "brand": "Nike",
        "fit": "matches"
      },
      {
        "item": "Jeans",
        "productName": "Levi's 501 Original Jeans",
        "brand": "Levi's",
        "fit": "doesn't match"
      },
      {
        "item": "Sneakers",
        "productName": "Adidas Ultraboost Running Shoes",
        "brand": "Adidas",
        "fit": "matches"
      }
    ],
    "styleScore": 75,
    "recommendations": [
      "Consider sizing down the jeans for a better fit",
      "The color coordination works well - try adding a jacket for layering",
      "Consider tucking in the t-shirt for a more polished look"
    ]
  }
}
```

## Technologies Used

- Node.js & Express - Backend server
- Google Gemini AI - Image analysis
- Multer - File upload handling
- HTML/CSS/JavaScript - Frontend interface

## Notes

- Supported image formats: JPEG, PNG, GIF, WebP
- Maximum file size: 10MB
- The AI analyzes photos of people wearing clothing - ensure clothing items are clearly visible
- Style score is rated on a scale of 1-100 based on color coordination, fit, style cohesion, and trends
- Fit analysis evaluates each clothing item individually (matches or doesn't match)
- Recommendations are personalized and actionable to help improve your outfit

