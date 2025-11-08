const express = require('express');
const multer = require('multer');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const https = require('https');

const app = express();
const PORT = 3000;

// Workaround for SSL certificate issues on Windows
// This allows Node.js to work with SSL certificates that might not be properly configured
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

// Configure Gemini AI - Using direct REST API to avoid fetch SSL issues
const GEMINI_API_KEY = 'AIzaSyDW38LqwkqeG1raH2YOwFuuk-IsWjr0_Ko';

// Configure CORS
app.use(cors());
app.use(express.json());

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
    if (!req.file) {
      return res.status(400).json({ error: 'No image file provided' });
    }

    const imagePath = req.file.path;
    const imageBase64 = imageToBase64(imagePath);
    const mimeType = getMimeType(imagePath);

    // Create detailed prompt for clothing analysis with emphasis on careful examination
    const prompt = `You are an expert at identifying clothing products. Analyze this clothing image VERY CAREFULLY.

CRITICAL INSTRUCTIONS:
- You MUST identify the product name. DO NOT say "not visible", "not specified", "unknown", or similar phrases.
- If you cannot see a product name tag, identify the product by:
  * Brand name + product type (e.g., "Nike Athletic Shirt", "Adidas Running Shorts")
  * Style characteristics (e.g., "Classic Denim Jeans", "Polo T-Shirt")
  * Design features (e.g., "Striped Cotton T-Shirt", "Hooded Sweatshirt")
- Look at EVERY detail: logos, tags, labels, stitching, design patterns, material texture
- Even if there's no visible tag, you can identify it by brand logo, style, and design
- Be creative and specific - combine what you see to create an accurate product name

Examine these areas thoroughly:
- Product tags and labels (front, back, inside)
- Brand logos and emblems
- Price tags or stickers
- Size labels
- Material tags
- Design patterns and style
- Any text on the clothing itself

Provide the following information in JSON format:

{
  "productName": "[MUST be a specific product name - combine brand + style/type. Examples: 'Nike Dri-FIT Running Shirt', 'Levi's 501 Original Jeans', 'Adidas Classic T-Shirt'. DO NOT use 'not visible' or generic terms]",
  "price": "[Exact price if visible, otherwise estimate based on brand/quality]",
  "brand": "[Brand name from logo/tag if visible]",
  "category": "[Type: shirt, pants, dress, jacket, etc.]",
  "color": "[Primary and secondary colors]",
  "description": "[Detailed description including style, features, material]"
}

REMEMBER: You MUST provide a real product name. If you see a brand logo, use that brand name. If you see a style, describe it. Never say "not visible" - always provide an identifiable product name based on what you can see.`;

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
        parsedResponse = {
          productName: extractField(text, 'Product Name', 'productName'),
          price: extractField(text, 'Price', 'price'),
          brand: extractField(text, 'Brand', 'brand'),
          category: extractField(text, 'Category', 'category'),
          color: extractField(text, 'Color', 'color'),
          description: extractField(text, 'Description', 'description'),
          rawResponse: text
        };
      }

      // Normalize productName - remove quotes, trim, handle null/undefined
      if (parsedResponse.productName) {
        parsedResponse.productName = String(parsedResponse.productName).trim().replace(/^["']|["']$/g, '');
      }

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

    // Function to check if product name is valid (not generic/empty/not visible)
    function isValidProductName(name) {
      if (!name) {
        console.log('  ❌ Validation failed: name is null/undefined');
        return false;
      }
      
      // Convert to string and clean up
      const cleanName = String(name).trim().replace(/^["']|["']$/g, '');
      
      if (cleanName === '') {
        console.log('  ❌ Validation failed: name is empty');
        return false;
      }
      
      const lowerName = cleanName.toLowerCase();
      console.log(`  🔍 Validating product name: "${cleanName}"`);
      
      // Reject common "not found" responses - check for exact matches FIRST
      const invalidResponses = [
        'not specified',
        'not visible',
        'not available',
        'not found',
        'cannot determine',
        'unable to determine',
        'not clear',
        'not readable',
        'n/a',
        'na',
        'none',
        'unknown',
        'unidentified',
        'not discernible',
        'not identifiable',
        'cannot see',
        'not shown',
        'not displayed',
        'not present',
        'not apparent',
        'not applicable',
        'not provided',
        'not indicated',
        'not stated',
        'not mentioned',
        'not listed',
        'not given',
        'not included',
        'not seen',
        'not detected',
        'not recognized',
        'not identified',
        'cannot identify',
        'unable to identify',
        'cannot be determined',
        'unable to see',
        'not discernable',
        'not legible',
        'not shown in image',
        'not visible in image',
        'cannot be seen',
        'unable to see it'
      ];
      
      // Check exact match first (most common case)
      if (invalidResponses.includes(lowerName)) {
        console.log(`  ❌ Validation failed: exact match with invalid response "${lowerName}"`);
        return false;
      }
      
      // Check if name contains any invalid phrase (case-insensitive)
      for (const term of invalidResponses) {
        if (lowerName.includes(term)) {
          console.log(`  ❌ Validation failed: contains invalid phrase "${term}"`);
          return false;
        }
      }
      
      // Check if it's too generic
      const genericTerms = ['clothing', 'item', 'product', 'garment', 'apparel', 'piece'];
      for (const term of genericTerms) {
        if (lowerName === term || lowerName === term + 's' || lowerName === 'a ' + term || lowerName === 'an ' + term) {
          console.log(`  ❌ Validation failed: too generic "${lowerName}"`);
          return false;
        }
      }
      
      // Must have at least 3 characters
      if (lowerName.length < 3) {
        console.log(`  ❌ Validation failed: too short (${lowerName.length} chars)`);
        return false;
      }
      
      console.log(`  ✅ Validation passed: "${cleanName}"`);
      return true;
    }

    // Retry logic: Keep retrying until we find a REAL product name (not "not visible" or generic)
    let parsedResponse = null;
    let attempts = 0;
    const maxAttempts = 100; // Increased limit - keep trying until we find a real name

    console.log('\n=== Starting analysis - will retry until real product name is found ===');
    
    while (attempts < maxAttempts) {
      attempts++;
      console.log(`\nAnalysis attempt ${attempts}...`);
      
      try {
        parsedResponse = await analyzeImageWithModel(workingApiVersion, workingModel, requestBody);
        
        // Check if we got a valid product name (not "not visible", "not specified", etc.)
        if (isValidProductName(parsedResponse.productName)) {
          console.log(`✓ Found REAL product name on attempt ${attempts}: "${parsedResponse.productName}"`);
          break;
        } else {
          console.log(`⚠ Attempt ${attempts}: Invalid response - "${parsedResponse.productName}"`);
          console.log(`   This is not a real product name. Retrying until we find one...`);
          // Wait before retrying (give AI more time to "think")
          await new Promise(resolve => setTimeout(resolve, 2000));
        }
      } catch (error) {
        console.log(`⚠ Attempt ${attempts} failed: ${error.message}`);
        console.log(`   Retrying...`);
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    }

    // If we still don't have a valid response after many attempts, throw error
    if (!parsedResponse || !isValidProductName(parsedResponse.productName)) {
      throw new Error(`Failed to find valid product name after ${attempts} attempts. Last attempt returned: "${parsedResponse?.productName || 'no response'}". The product name must be visible in the image or identifiable from brand/design.`);
    }

    // Now run analysis again to compare results - keep retrying until we find a REAL name
    console.log('\n=== Running second analysis for comparison - will retry until real name found ===');
    let secondResponse = null;
    let comparisonAttempts = 0;
    const maxComparisonAttempts = 100; // Increased limit - keep trying until we find a real name
    
    while (comparisonAttempts < maxComparisonAttempts) {
      comparisonAttempts++;
      try {
        secondResponse = await analyzeImageWithModel(workingApiVersion, workingModel, requestBody);
        if (isValidProductName(secondResponse.productName)) {
          console.log(`✓ Second analysis found REAL product name on attempt ${comparisonAttempts}: "${secondResponse.productName}"`);
          break;
        } else {
          console.log(`⚠ Comparison attempt ${comparisonAttempts}: Invalid response - "${secondResponse.productName}"`);
          console.log(`   This is not a real product name. Retrying until we find one...`);
          await new Promise(resolve => setTimeout(resolve, 2000));
        }
      } catch (error) {
        console.log(`⚠ Comparison attempt ${comparisonAttempts} failed: ${error.message}`);
        console.log(`   Retrying...`);
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    }
    
    // Ensure we have a valid second response
    if (!secondResponse || !isValidProductName(secondResponse.productName)) {
      console.log(`⚠ Second analysis did not find valid product name after ${comparisonAttempts} attempts. Using first result.`);
    }

    // Compare the two results and pick the best one
    if (secondResponse && isValidProductName(secondResponse.productName)) {
      console.log('\nComparing results...');
      console.log(`First:  ${parsedResponse.productName}`);
      console.log(`Second: ${secondResponse.productName}`);
      
      // Prefer the one with more specific product name (longer, more detailed)
      const firstScore = parsedResponse.productName.length + (parsedResponse.brand ? parsedResponse.brand.length : 0);
      const secondScore = secondResponse.productName.length + (secondResponse.brand ? secondResponse.brand.length : 0);
      
      // Also check if they match - if they do, use the more detailed one
      const namesMatch = parsedResponse.productName.toLowerCase() === secondResponse.productName.toLowerCase() ||
                        parsedResponse.productName.toLowerCase().includes(secondResponse.productName.toLowerCase()) ||
                        secondResponse.productName.toLowerCase().includes(parsedResponse.productName.toLowerCase());
      
      if (namesMatch) {
        // If names match, use the one with more details
        parsedResponse = secondScore > firstScore ? secondResponse : parsedResponse;
        console.log(`✓ Names match, using more detailed result`);
      } else {
        // If names don't match, prefer the longer/more specific one
        parsedResponse = secondScore > firstScore ? secondResponse : parsedResponse;
        console.log(`✓ Using more specific result`);
      }
    } else {
      console.log('⚠ Second analysis did not find valid product name, using first result');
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

// Serve static files
app.use(express.static('public'));

// Start server
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log('Upload clothing images to analyze product name and price!');
  console.log(`\nTo test your API key, visit: http://localhost:${PORT}/api/test-key`);
});

