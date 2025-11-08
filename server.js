// Load environment variables
require('dotenv').config();

const express = require('express');
const multer = require('multer');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const fs = require('fs');
const path = require('path');
const https = require('https');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = process.env.PORT || 3000;

// Workaround for SSL certificate issues on Windows (only in development)
// This allows Node.js to work with SSL certificates that might not be properly configured
if (process.env.NODE_ENV !== 'production') {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
}

// Configure Gemini AI - Using direct REST API to avoid fetch SSL issues
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
if (!GEMINI_API_KEY) {
  console.error('ERROR: GEMINI_API_KEY is not set in environment variables!');
  console.error('Please create a .env file with GEMINI_API_KEY=your_key');
  process.exit(1);
}

// Authentication configuration
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET === 'styleai-secret-key-change-in-production') {
  console.warn('WARNING: Using default JWT_SECRET. Please set a secure JWT_SECRET in .env file!');
}
const finalJWTSecret = JWT_SECRET || 'styleai-secret-key-change-in-production';
const USERS_FILE = path.join(__dirname, 'users.json');

// Helper functions for user management
function getUsers() {
  try {
    if (fs.existsSync(USERS_FILE)) {
      const data = fs.readFileSync(USERS_FILE, 'utf8');
      return JSON.parse(data);
    }
    return [];
  } catch (error) {
    console.error('Error reading users file:', error);
    return [];
  }
}

function saveUsers(users) {
  try {
    fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
    return true;
  } catch (error) {
    console.error('Error saving users file:', error);
    return false;
  }
}

function generateToken(user) {
  return jwt.sign(
    { userId: user.id, email: user.email },
    finalJWTSecret,
    { expiresIn: '7d' }
  );
}

// Middleware to verify JWT token
function verifyToken(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1] || 
                req.body.token || 
                req.query.token;

  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }

  try {
    const decoded = jwt.verify(token, finalJWTSecret);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

// Rate limiting middleware
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

// More strict rate limiting for API endpoints
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50, // limit each IP to 50 API requests per windowMs
  message: 'Too many API requests from this IP, please try again later.',
});

// Configure CORS
const corsOptions = {
  origin: process.env.FRONTEND_URL || (process.env.NODE_ENV === 'production' ? false : 'http://localhost:3000'),
  credentials: true,
  optionsSuccessStatus: 200
};

app.use(cors(corsOptions));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Apply rate limiting to API routes
app.use('/api/', apiLimiter);
app.use('/', limiter);


// Custom fetch function that handles SSL issues
function customFetch(url, options) {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const requestOptions = {
      hostname: urlObj.hostname,
      port: urlObj.port || 443,
      path: urlObj.pathname + urlObj.search,
      method: options.method || 'GET',
      headers: options.headers || {},
      rejectUnauthorized: false // Disable SSL verification
    };

    const req = https.request(requestOptions, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        resolve({
          ok: res.statusCode >= 200 && res.statusCode < 300,
          status: res.statusCode,
          statusText: res.statusMessage,
          json: () => Promise.resolve(JSON.parse(data)),
          text: () => Promise.resolve(data)
        });
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    if (options.body) {
      req.write(options.body);
    }
    req.end();
  });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = 'uploads';
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir);
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname);
  }
});

const upload = multer({ 
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only image files are allowed!'));
    }
  }
});

// Function to convert image to base64
function imageToBase64(imagePath) {
  return fs.readFileSync(imagePath).toString('base64');
}

// Function to get mime type from file extension
function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const mimeTypes = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.webp': 'image/webp'
  };
  return mimeTypes[ext] || 'image/jpeg';
}

// Function to list available models (for debugging)
async function listAvailableModels() {
  try {
    const apiVersions = ['v1beta', 'v1'];
    for (const apiVersion of apiVersions) {
      try {
        const listUrl = `https://generativelanguage.googleapis.com/${apiVersion}/models?key=${GEMINI_API_KEY}`;
        console.log(`\nAttempting to list models from ${apiVersion}...`);
        const response = await customFetch(listUrl, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json'
          }
        });
        
        console.log(`Response status: ${response.status}`);
        
        if (response.ok) {
          const data = await response.json();
          console.log(`\n=== Available models (${apiVersion}): ===`);
          if (data.models && data.models.length > 0) {
            data.models.forEach(model => {
              const methods = model.supportedGenerationMethods?.join(', ') || 'N/A';
              console.log(`- ${model.name}`);
              console.log(`  Supports: ${methods}`);
            });
            return data;
          } else {
            console.log('No models found in response');
            console.log('Full response:', JSON.stringify(data, null, 2));
          }
        } else {
          const errorData = await response.json().catch(() => ({ error: 'Could not parse error' }));
          console.log(`Failed to list models (${apiVersion}):`, JSON.stringify(errorData, null, 2));
        }
      } catch (err) {
        console.log(`Exception listing models for ${apiVersion}:`, err.message);
        console.log('Error stack:', err.stack);
      }
    }
  } catch (error) {
    console.error('Error listing models:', error);
    console.error('Error stack:', error.stack);
  }
  return null;
}

// API endpoint to analyze clothing image
app.post('/api/analyze-clothing', upload.single('image'), async (req, res) => {
  try {
    // Get preferences from request body (parsed from JSON string in form data)
    let preferences = {};
    if (req.body.preferences) {
      try {
        preferences = typeof req.body.preferences === 'string' 
          ? JSON.parse(req.body.preferences) 
          : req.body.preferences;
      } catch (e) {
        console.warn('Failed to parse preferences:', e);
      }
    }
    const analysisPrefs = preferences.analysis || {};
    const scoringStrictness = analysisPrefs.scoringStrictness || 'balanced';
    const recommendationsCount = parseInt(analysisPrefs.recommendationsCount) || 3;
    if (!req.file) {
      return res.status(400).json({ error: 'No image file provided' });
    }

    const imagePath = req.file.path;
    const imageBase64 = imageToBase64(imagePath);
    const mimeType = getMimeType(imagePath);

    // Adjust prompt based on scoring strictness preference
    let strictnessInstruction = '';
    if (scoringStrictness === 'lenient') {
      strictnessInstruction = 'Be more generous with scores. Average outfits should score 50-70. Good outfits score 70-85.';
    } else if (scoringStrictness === 'strict') {
      strictnessInstruction = 'Be very critical and harsh. Average outfits should score 20-40. Good outfits score 40-60. Only exceptional outfits score above 70.';
    } else {
      strictnessInstruction = 'Be balanced. Average outfits should score 30-50. Good outfits score 50-70. Only exceptional outfits score above 70.';
    }

    // Create detailed prompt for outfit analysis
    const prompt = `You are an expert fashion stylist and fit analyst. Analyze this image of a person wearing clothing VERY CAREFULLY.

CRITICAL INSTRUCTIONS:
- You MUST identify ALL visible clothing items (top, bottom, shoes, jacket, accessories, etc.)
- For each item, provide a specific product name. DO NOT say "not visible", "not specified", "unknown", or similar phrases.
- If you cannot see a product name tag, identify the product by:
  * Brand name + product type (e.g., "Nike Dri-FIT Running Shirt", "Levi's 501 Original Jeans")
  * Style characteristics (e.g., "Classic Denim Jeans", "Polo T-Shirt")
  * Design features (e.g., "Striped Cotton T-Shirt", "Hooded Sweatshirt")
- Analyze the FIT of each clothing item: must be exactly "matches" or "doesn't match"
- Rate the overall STYLE of the outfit on a scale of 1-100. BE BRUTALLY HONEST AND CRITICAL. NO INFLATION.

CRITICAL SCORING GUIDELINES:
1. BASE YOUR SCORE ON CURRENT FASHION TRENDS (2024-2025). Research what's actually in style right now.
2. START LOW AND BE HARSH:
   - Average/basic outfit = 30-50
   - Below average outfit = 15-30
   - Poor/ugly outfit = 1-15
   - Only truly exceptional, trend-forward outfits = 70-90
   - Perfect outfits that are both trendy AND well-executed = 90-100 (EXTREMELY RARE)
3. CONSIDER THESE FACTORS STRICTLY:
   - Is this outfit CURRENTLY TRENDY? (Not just "nice" - is it actually in style right now?)
   - COLOR MATCHING: Analyze how well the colors work together. Consider:
     * Color harmony (complementary, analogous, monochromatic schemes)
     * Color contrast (too much or too little)
     * Color balance across the outfit
     * Whether colors clash or complement each other
     * Current color trend compatibility (2024-2025 palettes)
   - Do the pieces work together cohesively?
   - Is the fit appropriate for current trends?
   - Would this outfit be considered fashionable by current standards?
4. BE CRITICAL:
   - If the outfit is outdated, score it LOW (10-30)
   - If colors clash badly, deduct heavily (20-40 points)
   - If colors don't harmonize well, reduce score by 15-25 points
   - If pieces don't work together, score 20-40 MAX
   - If it's just "okay" or "average", score 30-50 MAX
   - Only score above 70 if it's GENUINELY trendy and well-executed WITH GOOD COLOR COORDINATION
   - Scores above 90 should be NEARLY IMPOSSIBLE - only for truly exceptional outfits with perfect color matching

SCORING GUIDANCE: ${strictnessInstruction}
REMEMBER: Most outfits are average. Most outfits score 30-50. Bad outfits score 1-30. Good outfits score 50-70. Great outfits score 70-85. Perfect outfits score 85-100 (almost never happens). If you're unsure, SCORE LOWER, not higher.
- Provide specific, actionable recommendations to improve the outfit (provide at least ${recommendationsCount} recommendations)

Examine these areas thoroughly:
- All visible clothing items (top, bottom, shoes, outerwear, accessories)
- Product tags, labels, brand logos
- How each item fits the person (too loose, too tight, just right)
- Color coordination and style cohesion
- Overall aesthetic and fashion sense

YOU MUST RESPOND WITH VALID JSON ONLY. No additional text before or after the JSON.

{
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
  "colorMatchScore": 80,
  "recommendations": [
    "Consider sizing down the jeans for a better fit",
    "The color coordination works well - try adding a jacket for layering",
    "Consider tucking in the t-shirt for a more polished look"
  ]
}

CRITICAL REQUIREMENTS:
- clothingItems MUST be an array with at least one item
- Each item MUST have "item", "productName", "brand", and "fit" fields
- fit MUST be exactly one of: "matches" or "doesn't match"
- styleScore MUST be a number between 1-100 representing your honest assessment of the outfit's style
- colorMatchScore MUST be a number between 1-100 representing how well the colors in the outfit match/harmonize:
  * 80-100: Excellent color coordination, colors complement each other perfectly
  * 60-79: Good color matching, colors work well together
  * 40-59: Average color coordination, some colors may clash slightly
  * 20-39: Poor color matching, colors don't work well together
  * 1-19: Very poor color coordination, colors clash badly
- recommendations MUST be an array with at least 3 items
- Return ONLY valid JSON, no markdown code blocks, no explanations`;

    // Prepare request body for Gemini API
    const requestBody = {
      contents: [{
        parts: [
          { text: prompt },
          {
            inlineData: {
              data: imageBase64,
              mimeType: mimeType
            }
          }
        ]
      }]
    };

    // Try multiple models and API versions - using actual available models
    let modelsToTry = [
      'gemini-2.5-flash',
      'gemini-2.5-pro',
      'gemini-2.0-flash',
      'gemini-flash-latest',
      'gemini-pro-latest',
      'gemini-2.5-flash-preview-05-20',
      'gemini-2.5-pro-preview-06-05'
    ];

    // First, try to list available models for debugging (only on first request)
    if (!global.modelsListed) {
      console.log('\n=== Listing available models ===');
      const availableModels = await listAvailableModels();
      if (availableModels && availableModels.models) {
        console.log('\n=== Using available models from list ===');
        // Extract model names from the list and use those
        const availableModelNames = availableModels.models
          .filter(m => m.supportedGenerationMethods && m.supportedGenerationMethods.includes('generateContent'))
          .map(m => {
            // Extract just the model name part (e.g., "models/gemini-pro" -> "gemini-pro")
            const parts = m.name.split('/');
            return parts[parts.length - 1];
          });
        
        if (availableModelNames.length > 0) {
          console.log('Found available models:', availableModelNames.join(', '));
          // Prepend available models to the list (they'll be tried first)
          modelsToTry = [...availableModelNames, ...modelsToTry];
        }
      }
      global.modelsListed = true;
    }
    // Helper function to call Gemini API and parse response
    async function analyzeImageWithModel(apiVersion, modelName, requestBody) {
      const apiUrl = `https://generativelanguage.googleapis.com/${apiVersion}/models/${modelName}:generateContent?key=${GEMINI_API_KEY}`;
      const response = await customFetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error(`API error: ${response.status} - ${JSON.stringify(errorData)}`);
      }

      const result = await response.json();
      
      // Extract text from Gemini response
      let text = '';
      if (result.candidates && result.candidates[0] && result.candidates[0].content) {
        const parts = result.candidates[0].content.parts;
        if (parts && parts[0] && parts[0].text) {
          text = parts[0].text;
        }
      }

      if (!text) {
        throw new Error('No response text from Gemini API');
      }

      // Parse the response
      let parsedResponse;
      try {
        const jsonMatch = text.match(/```json\s*([\s\S]*?)\s*```/) || text.match(/```\s*([\s\S]*?)\s*```/);
        const jsonText = jsonMatch ? jsonMatch[1] : text;
        parsedResponse = JSON.parse(jsonText);
      } catch (e) {
        // Fallback parsing if JSON parsing fails
        parsedResponse = {
          clothingItems: [],
          styleScore: 50,
          recommendations: extractRecommendations(text),
          rawResponse: text
        };
      }

      // Validate and normalize response structure
      if (!parsedResponse.clothingItems || !Array.isArray(parsedResponse.clothingItems)) {
        // Try to extract clothing items from text if array is missing
        parsedResponse.clothingItems = extractClothingItems(text);
      }
      
      // If still empty, try to extract from raw text
      if (parsedResponse.clothingItems.length === 0) {
        parsedResponse.clothingItems = extractClothingItems(text);
      }

      // Ensure styleScore is a number between 1-100
      let aiStyleScore = 50;
      if (typeof parsedResponse.styleScore !== 'number') {
        const scoreMatch = text.match(/styleScore[:\s]*(\d+)/i) || text.match(/style[:\s]*(\d+)/i);
        aiStyleScore = scoreMatch ? Math.max(1, Math.min(100, parseInt(scoreMatch[1]))) : 50;
      } else {
        aiStyleScore = Math.max(1, Math.min(100, Math.round(parsedResponse.styleScore)));
      }

      // Extract and validate color match score
      let colorMatchScore = parsedResponse.colorMatchScore;
      if (typeof colorMatchScore !== 'number' || isNaN(colorMatchScore)) {
        // Try to extract from text if not in JSON
        const colorMatchMatch = text.match(/colorMatchScore["\s:]*(\d+)/i);
        if (colorMatchMatch) {
          colorMatchScore = parseInt(colorMatchMatch[1]);
        } else {
          // Default to 50 if not found (neutral)
          colorMatchScore = 50;
        }
      }
      colorMatchScore = Math.max(1, Math.min(100, Math.round(colorMatchScore)));

      // Calculate match percentage and average with AI's style score and color matching
      if (parsedResponse.clothingItems && parsedResponse.clothingItems.length > 0) {
        const totalItems = parsedResponse.clothingItems.length;
        const matchingItems = parsedResponse.clothingItems.filter(item => 
          item.fit?.toLowerCase() === 'matches'
        ).length;
        const matchPercentage = (matchingItems / totalItems) * 100;
        
        // Weighted average: 30% match percentage, 40% AI style score, 30% color matching
        let finalScore = Math.round(
          (matchPercentage * 0.3) + 
          (aiStyleScore * 0.4) + 
          (colorMatchScore * 0.3)
        );
        
        // Apply scoring strictness adjustments
        if (scoringStrictness === 'lenient') {
          // More lenient: boost scores slightly
          finalScore = Math.min(100, Math.round(finalScore * 1.1));
        } else if (scoringStrictness === 'strict') {
          // More strict: reduce scores
          finalScore = Math.max(1, Math.round(finalScore * 0.85));
        }
        
        // Apply brutal honesty caps to prevent inflated scores
        // If AI gave an unreasonably high score, cap it
        if (aiStyleScore > 80) {
          // If AI score is very high but match percentage is low, reduce final score
          if (matchPercentage < 50) {
            finalScore = Math.min(finalScore, 40);
            console.log(`⚠ Score reduced: AI score too high (${aiStyleScore}) for poor match percentage (${matchPercentage.toFixed(1)}%)`);
          } else if (matchPercentage < 70) {
            finalScore = Math.min(finalScore, 60);
            console.log(`⚠ Score reduced: AI score too high (${aiStyleScore}) for moderate match percentage (${matchPercentage.toFixed(1)}%)`);
          }
        }
        
        // Cap extremely high scores - scores above 85 should be nearly impossible
        if (finalScore > 85) {
          const reduction = finalScore - 85;
          finalScore = 85 - Math.floor(reduction / 2);
          console.log(`⚠ Score capped: Reduced from ${Math.round((matchPercentage + aiStyleScore) / 2)} to ${finalScore} to prevent inflation`);
        }
        
        // If match percentage is very low, ensure score reflects that
        if (matchPercentage < 33 && finalScore > 30) {
          finalScore = Math.min(finalScore, 30);
          console.log(`⚠ Score reduced: Poor match percentage (${matchPercentage.toFixed(1)}%) limits score to 30`);
        }
        
        parsedResponse.styleScore = Math.max(1, Math.min(100, finalScore));
        parsedResponse.colorMatchScore = colorMatchScore;
        
        console.log(`Match percentage: ${matchPercentage.toFixed(1)}% (${matchingItems}/${totalItems} items match)`);
        console.log(`AI style score: ${aiStyleScore}`);
        console.log(`Color match score: ${colorMatchScore}`);
        console.log(`Final weighted score: ${parsedResponse.styleScore} (30% fit match: ${matchPercentage.toFixed(1)}, 40% AI style: ${aiStyleScore}, 30% color match: ${colorMatchScore}, with honesty adjustments)`);
      } else {
        // Even without items, incorporate color matching
        let finalScore = Math.round((aiStyleScore * 0.6) + (colorMatchScore * 0.4));
        if (finalScore > 70) {
          parsedResponse.styleScore = Math.min(finalScore, 70);
          console.log(`⚠ Score capped: No items detected, capping score from ${finalScore} to ${parsedResponse.styleScore}`);
        } else {
          parsedResponse.styleScore = finalScore;
        }
        parsedResponse.colorMatchScore = colorMatchScore;
      }

      // Ensure recommendations is an array and limit count based on preference
      if (!parsedResponse.recommendations || !Array.isArray(parsedResponse.recommendations)) {
        parsedResponse.recommendations = extractRecommendations(text);
      }
      // Limit recommendations to user preference
      if (parsedResponse.recommendations.length > recommendationsCount) {
        parsedResponse.recommendations = parsedResponse.recommendations.slice(0, recommendationsCount);
      }

      // Normalize clothing items
      parsedResponse.clothingItems = parsedResponse.clothingItems.map(item => ({
        item: item.item || 'Unknown Item',
        productName: item.productName ? String(item.productName).trim().replace(/^["']|["']$/g, '') : 'Unknown Product',
        brand: item.brand || 'Unknown Brand',
        fit: ['matches', "doesn't match"].includes(item.fit?.toLowerCase()) 
          ? item.fit.toLowerCase() 
          : 'matches'
      }));

      return parsedResponse;
    }

    // Find a working model/API combination
    const apiVersions = ['v1beta', 'v1'];
    let workingModel = null;
    let workingApiVersion = null;
    
    for (const apiVersion of apiVersions) {
      for (const modelName of modelsToTry) {
        try {
          console.log(`Testing model: ${apiVersion}/${modelName}`);
          await analyzeImageWithModel(apiVersion, modelName, requestBody);
          workingModel = modelName;
          workingApiVersion = apiVersion;
          console.log(`✓ Found working model: ${apiVersion}/${modelName}`);
          break;
        } catch (error) {
          if (error.message.includes('404') || error.message.includes('not found')) {
            continue;
          }
          if (error.message.includes('403') || error.message.includes('401')) {
            throw error;
          }
          continue;
        }
      }
      if (workingModel) break;
    }

    if (!workingModel) {
      throw new Error('Could not find a working model/API combination');
    }

    // Retry logic: Keep retrying until we get a valid outfit analysis
    let parsedResponse = null;
    let attempts = 0;
    const maxAttempts = 3;

    console.log('\n=== Starting outfit analysis - will retry up to 3 times if needed ===');
    
    while (attempts < maxAttempts) {
      attempts++;
      console.log(`\nAnalysis attempt ${attempts}...`);
      
      try {
        parsedResponse = await analyzeImageWithModel(workingApiVersion, workingModel, requestBody);
        
        // Check if we got valid outfit analysis data
        if (parsedResponse && parsedResponse.clothingItems && parsedResponse.clothingItems.length > 0 && parsedResponse.styleScore) {
          console.log(`✓ Found valid outfit analysis on attempt ${attempts}: ${parsedResponse.clothingItems.length} items, style score ${parsedResponse.styleScore}`);
          break;
        } else {
          console.log(`⚠ Attempt ${attempts}: Incomplete response - retrying...`);
          if (attempts < maxAttempts) {
            await new Promise(resolve => setTimeout(resolve, 500));
          }
        }
      } catch (error) {
        console.log(`⚠ Attempt ${attempts} failed: ${error.message}`);
        if (attempts < maxAttempts) {
          console.log(`   Retrying...`);
          await new Promise(resolve => setTimeout(resolve, 500));
        }
      }
    }

    // If we still don't have a valid response after attempts, try to use what we have
    if (!parsedResponse) {
      throw new Error(`Failed to analyze outfit after ${attempts} attempts. Please ensure the image shows a person wearing visible clothing.`);
    }
    
    // Log the response for debugging if no items found
    if (!parsedResponse.clothingItems || parsedResponse.clothingItems.length === 0) {
      console.log('⚠ Warning: No clothing items detected in response');
      console.log('Response structure:', JSON.stringify(parsedResponse, null, 2));
      // Don't throw error, just use empty array - frontend will show "No clothing items detected"
    }

    // Clean up uploaded file
    fs.unlinkSync(imagePath);

    res.json({
      success: true,
      data: parsedResponse
    });

  } catch (error) {
    console.error('Error analyzing image:', error);
    console.error('Error stack:', error.stack);
    console.error('Error details:', JSON.stringify(error, null, 2));
    
    // Clean up file if it exists
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    res.status(500).json({ 
      error: 'Failed to analyze image', 
      details: error.message,
      fullError: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});

// Helper function to extract field from text
function extractField(text, label, key) {
  const patterns = [
    new RegExp(`${label}:\\s*([^\\n]+)`, 'i'),
    new RegExp(`"${key}"\\s*:\\s*"([^"]+)"`, 'i'),
    new RegExp(`${key}\\s*:\\s*([^\\n,}]+)`, 'i')
  ];
  
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      return match[1].trim();
    }
  }
  return 'Not specified';
}

// Helper function to extract clothing items from text
function extractClothingItems(text) {
  const items = [];
  
  // Try to find clothingItems array in JSON
  const jsonMatch = text.match(/"clothingItems"\s*:\s*\[([\s\S]*?)\]/i);
  if (jsonMatch) {
    const itemsText = jsonMatch[1];
    // Try to extract individual items
    const itemMatches = itemsText.match(/\{[^}]+\}/g);
    if (itemMatches) {
      itemMatches.forEach(itemText => {
        try {
          const item = JSON.parse(itemText);
          if (item.item || item.productName) {
            items.push({
              item: item.item || 'Clothing Item',
              productName: item.productName || 'Unknown Product',
              brand: item.brand || 'Unknown Brand',
              fit: item.fit || 'matches'
            });
          }
        } catch (e) {
          // Try manual extraction
          const itemName = itemText.match(/"item"\s*:\s*"([^"]+)"/i)?.[1] || 
                          itemText.match(/item[:\s]*([^\n,}]+)/i)?.[1]?.trim();
          const productName = itemText.match(/"productName"\s*:\s*"([^"]+)"/i)?.[1] ||
                             itemText.match(/productName[:\s]*"([^"]+)"/i)?.[1] ||
                             itemText.match(/product[:\s]*([^\n,}]+)/i)?.[1]?.trim();
          const fit = itemText.match(/"fit"\s*:\s*"([^"]+)"/i)?.[1] ||
                     itemText.match(/fit[:\s]*"([^"]+)"/i)?.[1] ||
                     'matches';
          
          if (itemName || productName) {
            items.push({
              item: itemName || 'Clothing Item',
              productName: productName || 'Unknown Product',
              brand: 'Unknown Brand',
              fit: ['matches', "doesn't match"].includes(fit?.toLowerCase()) ? fit.toLowerCase() : 'matches'
            });
          }
        }
      });
    }
  }
  
  // If no items found, try to extract from plain text patterns
  if (items.length === 0) {
    // Look for patterns like "T-Shirt: Nike Dri-FIT" or "Item: Product Name"
    const patterns = [
      /(?:item|clothing)[:\s]*([^\n]+)/gi,
      /(t-shirt|shirt|pants|jeans|sneakers|shoes|jacket|hoodie|dress|shorts)[:\s]*([^\n]+)/gi
    ];
    
    patterns.forEach(pattern => {
      const matches = [...text.matchAll(pattern)];
      matches.forEach(match => {
        const itemType = match[1]?.trim();
        const productInfo = match[2]?.trim();
        if (itemType && productInfo && !items.some(i => i.item === itemType)) {
          items.push({
            item: itemType.charAt(0).toUpperCase() + itemType.slice(1),
            productName: productInfo,
            brand: 'Unknown Brand',
            fit: 'matches'
          });
        }
      });
    });
  }
  
  return items;
}

// Helper function to extract recommendations array from text
function extractRecommendations(text) {
  const recommendations = [];
  
  // Try to find recommendations array in JSON
  const jsonMatch = text.match(/"recommendations"\s*:\s*\[([^\]]+)\]/i);
  if (jsonMatch) {
    const items = jsonMatch[1].match(/"([^"]+)"/g);
    if (items) {
      return items.map(item => item.replace(/"/g, ''));
    }
  }
  
  // Try to find numbered or bulleted recommendations
  const patterns = [
    /recommendation[s]?[:\s]*\n?([^\n]+(?:\n[^\n]+)*)/i,
    /(\d+[\.\)]\s*[^\n]+)/g,
    /([•\-\*]\s*[^\n]+)/g
  ];
  
  for (const pattern of patterns) {
    const matches = text.match(pattern);
    if (matches) {
      matches.forEach(match => {
        const cleaned = match.replace(/^\d+[\.\)]\s*/, '').replace(/^[•\-\*]\s*/, '').trim();
        if (cleaned && cleaned.length > 10 && !cleaned.toLowerCase().includes('recommendation')) {
          recommendations.push(cleaned);
        }
      });
      if (recommendations.length > 0) break;
    }
  }
  
  return recommendations.length > 0 ? recommendations : ['No specific recommendations available'];
}

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
    uptime: process.uptime()
  });
});

// Test endpoint to verify API key (must be before static files)
app.get('/api/test-key', async (req, res) => {
  try {
    console.log('\n=== Testing API Key ===');
    const testUrl = `https://generativelanguage.googleapis.com/v1beta/models?key=${GEMINI_API_KEY}`;
    console.log('Testing URL:', testUrl.replace(GEMINI_API_KEY, 'API_KEY_HIDDEN'));
    
    const response = await customFetch(testUrl, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json'
      }
    });
    
    console.log('Response status:', response.status);
    
    if (response.ok) {
      const data = await response.json();
      res.json({
        success: true,
        message: 'API key is valid!',
        modelsFound: data.models?.length || 0,
        models: data.models?.map(m => ({
          name: m.name,
          displayName: m.displayName,
          supportedMethods: m.supportedGenerationMethods
        })) || []
      });
    } else {
      const errorData = await response.json().catch(() => ({ error: 'Could not parse error' }));
      res.status(response.status).json({
        success: false,
        error: 'API key test failed',
        status: response.status,
        details: errorData
      });
    }
  } catch (error) {
    console.error('Test error:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      stack: error.stack
    });
  }
});

// Authentication Routes

// Async error wrapper helper
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// Signup endpoint
app.post('/api/auth/signup', async (req, res) => {
  try {
    // Get data from request body
    const body = req.body;
    
    // Extract fields
    const username = body.username;
    const email = body.email;
    const password = body.password;

    // Basic validation
    if (!username || typeof username !== 'string' || username.trim().length === 0) {
      return res.status(400).json({ error: 'Username is required' });
    }
    
    if (!email || typeof email !== 'string' || email.trim().length === 0) {
      return res.status(400).json({ error: 'Email is required' });
    }
    
    if (!password || typeof password !== 'string' || password.length === 0) {
      return res.status(400).json({ error: 'Password is required' });
    }

    // Trim values
    const trimmedUsername = username.trim();
    const trimmedEmail = email.trim().toLowerCase();

    // Validate password length
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    // Check for existing users
    const users = getUsers();
    const emailExists = users.some(u => {
      if (!u || !u.email) return false;
      return u.email.toLowerCase() === trimmedEmail;
    });
    const usernameExists = users.some(u => {
      if (!u || !u.username) return false;
      return u.username.toLowerCase() === trimmedUsername.toLowerCase();
    });
    
    if (emailExists) {
      return res.status(400).json({ error: 'Email already registered' });
    }
    
    if (usernameExists) {
      return res.status(400).json({ error: 'Username already taken' });
    }

    // Hash password
    let hashedPassword;
    try {
      hashedPassword = await bcrypt.hash(password, 10);
    } catch (hashError) {
      console.error('Password hashing error:', hashError);
      return res.status(500).json({ error: 'Failed to process password' });
    }

    // Create user object
    const newUser = {
      id: Date.now().toString(),
      username: trimmedUsername,
      email: trimmedEmail,
      password: hashedPassword,
      createdAt: new Date().toISOString()
    };

    // Save user
    users.push(newUser);
    if (!saveUsers(users)) {
      return res.status(500).json({ error: 'Failed to save user' });
    }

    // Generate token
    let token;
    try {
      token = generateToken(newUser);
    } catch (tokenError) {
      console.error('Token generation error:', tokenError);
      return res.status(500).json({ error: 'Failed to generate authentication token' });
    }

    // Return success response
    const userResponse = {
      id: newUser.id,
      username: newUser.username,
      email: newUser.email,
      createdAt: newUser.createdAt
    };

    res.status(201).json({
      success: true,
      message: 'Account created successfully',
      user: userResponse,
      token: token
    });

  } catch (error) {
    console.error('=== SIGNUP ERROR ===');
    console.error('Error message:', error.message);
    console.error('Error name:', error.name);
    console.error('Error stack:', error.stack);
    console.error('Full error:', error);
    console.error('===================');
    if (!res.headersSent) {
      res.status(500).json({ 
        error: 'Server error',
        message: error.message || 'Unknown error occurred'
      });
    }
  }
});

// Login endpoint
app.post('/api/auth/login', asyncHandler(async (req, res) => {
  try {
    // Set content type to JSON
    res.setHeader('Content-Type', 'application/json');
    
    const { emailOrUsername, password } = req.body;

    // Validation
    if (!emailOrUsername || !password) {
      return res.status(400).json({ error: 'Email/username and password are required' });
    }

    // Find user by email or username
    const users = getUsers();
    const loginValue = emailOrUsername.toLowerCase().trim();
    const user = users.find(u => {
      if (!u) return false;
      const userEmail = u.email && typeof u.email === 'string' ? u.email.toLowerCase() : '';
      const userUsername = u.username && typeof u.username === 'string' ? u.username.toLowerCase() : '';
      return userEmail === loginValue || userUsername === loginValue;
    });

    if (!user) {
      return res.status(401).json({ error: 'Invalid email/username or password' });
    }

    // Verify password
    if (!user.password) {
      return res.status(401).json({ error: 'Invalid email/username or password' });
    }

    let isValidPassword;
    try {
      isValidPassword = await bcrypt.compare(password, user.password);
    } catch (compareError) {
      console.error('Password comparison error:', compareError);
      return res.status(500).json({ error: 'Error verifying password' });
    }

    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid email/username or password' });
    }

    // Generate token
    let token;
    try {
      token = generateToken(user);
    } catch (tokenError) {
      console.error('Token generation error:', tokenError);
      return res.status(500).json({ error: 'Failed to generate authentication token' });
    }

    // Return user data (without password)
    const { password: _, ...userWithoutPassword } = user;

    res.json({
      success: true,
      message: 'Login successful',
      user: userWithoutPassword,
      token
    });

  } catch (error) {
    console.error('=== LOGIN ERROR ===');
    console.error('Error message:', error.message);
    console.error('Error name:', error.name);
    console.error('Error stack:', error.stack);
    console.error('===================');
    if (!res.headersSent) {
      res.setHeader('Content-Type', 'application/json');
      res.status(500).json({ 
        error: 'Internal server error', 
        message: error.message || 'Unknown error occurred'
      });
    }
  }
}));

// Get current user endpoint (protected)
app.get('/api/auth/me', verifyToken, asyncHandler(async (req, res) => {
  try {
    const users = getUsers();
    const user = users.find(u => u.id === req.user.userId);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const { password: _, ...userWithoutPassword } = user;

    res.json({
      success: true,
      user: userWithoutPassword
    });

  } catch (error) {
    console.error('Get user error:', error);
    if (!res.headersSent) {
      res.setHeader('Content-Type', 'application/json');
      res.status(500).json({ error: 'Internal server error' });
    }
  }
}));

// Logout endpoint (client-side, but included for completeness)
app.post('/api/auth/logout', (req, res) => {
  res.json({
    success: true,
    message: 'Logged out successfully'
  });
});

// Change password endpoint (protected)
app.post('/api/auth/change-password', verifyToken, asyncHandler(async (req, res) => {
  try {
    res.setHeader('Content-Type', 'application/json');
    
    const { currentPassword, newPassword } = req.body;

    // Validation
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters long' });
    }

    // Find user
    const users = getUsers();
    const user = users.find(u => u.id === req.user.userId);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Verify current password
    const isValidPassword = await bcrypt.compare(currentPassword, user.password);

    if (!isValidPassword) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update password
    user.password = hashedPassword;

    if (!saveUsers(users)) {
      return res.status(500).json({ error: 'Failed to update password' });
    }

    res.json({
      success: true,
      message: 'Password changed successfully'
    });

  } catch (error) {
    console.error('Change password error:', error);
    if (!res.headersSent) {
      res.setHeader('Content-Type', 'application/json');
      res.status(500).json({ 
        error: 'Internal server error', 
        details: error.message,
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
      });
    }
  }
}));

// Delete account endpoint (protected)
app.delete('/api/auth/delete-account', verifyToken, asyncHandler(async (req, res) => {
  try {
    res.setHeader('Content-Type', 'application/json');
    
    const users = getUsers();
    const userIndex = users.findIndex(u => u.id === req.user.userId);

    if (userIndex === -1) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Remove user from array
    users.splice(userIndex, 1);

    if (!saveUsers(users)) {
      return res.status(500).json({ error: 'Failed to delete account' });
    }

    res.json({
      success: true,
      message: 'Account deleted successfully'
    });

  } catch (error) {
    console.error('Delete account error:', error);
    if (!res.headersSent) {
      res.setHeader('Content-Type', 'application/json');
      res.status(500).json({ 
        error: 'Internal server error', 
        details: error.message,
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
      });
    }
  }
}));

// Serve static files
app.use(express.static('public'));

// Catch-all handler for unmatched API routes (must be before error handler)
app.use('/api/*', (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.status(404).json({ error: 'API endpoint not found' });
});

// Error handler middleware for JSON responses (must be last)
// This catches any unhandled errors - must have 4 parameters
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  console.error('Error stack:', err.stack);
  // Only handle if headers haven't been sent
  if (!res.headersSent) {
    res.setHeader('Content-Type', 'application/json');
    res.status(err.status || 500).json({
      error: err.message || 'Internal server error',
      ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    });
  } else {
    next(err);
  }
});

// Start server
const HOST = process.env.NODE_ENV === 'production' ? '0.0.0.0' : 'localhost';
app.listen(PORT, HOST, () => {
  console.log(`Server running on http://${HOST}:${PORT}`);
  console.log('Upload clothing images to analyze product name and price!');
  if (process.env.NODE_ENV !== 'production') {
    console.log(`\nTo test your API key, visit: http://localhost:${PORT}/api/test-key`);
  }
});

