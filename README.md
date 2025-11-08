# AI Clothing Scanner

An AI-powered clothing scanner that uses Google Gemini to analyze images of clothing and extract product information including name, price, brand, category, color, and description.

## Features

- 📸 Upload clothing images via drag-and-drop or file picker
- 🤖 AI-powered analysis using Google Gemini Vision
- 💰 Extracts product name and price from images
- 🏷️ Identifies brand, category, and color
- 📝 Provides detailed product descriptions
- 🎨 Modern, responsive UI

## Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Start the server:**
   ```bash
   npm start
   ```

3. **Open your browser:**
   Navigate to `http://localhost:3000`

## Usage

1. Click the upload area or drag and drop a clothing image
2. Preview your image
3. Click "Analyze Clothing" button
4. View the AI-generated results including product name and price

## API Endpoint

### POST `/api/analyze-clothing`

Upload an image file to analyze clothing.

**Request:**
- Method: POST
- Content-Type: multipart/form-data
- Body: Form data with `image` field containing the image file

**Response:**
```json
{
  "success": true,
  "data": {
    "productName": "Nike Air Max 270",
    "price": "$150.00",
    "brand": "Nike",
    "category": "Sneakers",
    "color": "Black/White",
    "description": "Athletic sneakers with air cushioning"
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
- The AI will extract visible information from price tags, labels, and product images
- If price is not visible, the AI will provide an estimate based on brand and quality

