import { NextResponse } from 'next/server';
import { Ollama } from 'ollama';
import { MongoClient } from 'mongodb';
import { warmUpModels } from '../../scripts/warm-models';
import { handleInterviewRequest } from '../interview/handler.js'; // <-- STEP 1: Import the new handler


// Initialize Ollama client
const ollama = new Ollama({ 
  host: 'http://localhost:11434',
});

// const response = await ollama.chat({
//   model: 'tinyllama',
//   messages: [{ role: 'user', content: prompt }],
//   keep_alive: '120m',  // Add this line
//   options: {
//     temperature: 0.7,
//     num_predict: 500,
//     num_ctx: 2048,
//   }
// });



// MongoDB connection
let client;
let clientPromise;

if (!client) {
  client = new MongoClient(process.env.MONGO_URL);
  clientPromise = client.connect();
}

async function getDatabase() {
  const client = await clientPromise;
  return client.db(process.env.DB_NAME || 'ai_hub');
}

// Helper function to save to database
async function saveToDatabase(type, data) {
  try {
    const db = await getDatabase();
    const collection = db.collection(type);
    
    const document = {
      id: data.id || new Date().getTime().toString(),
      ...data,
      createdAt: new Date(),
    };
    
    await collection.insertOne(document);
    return document;
  } catch (error) {
    console.error('Database save error:', error);
    throw error;
  }
}

// Helper function to get from database
async function getFromDatabase(type, limit = 50) {
  try {
    const db = await getDatabase();
    const collection = db.collection(type);
    
    const documents = await collection
      .find({})
      .sort({ createdAt: -1 })
      .limit(limit)
      .toArray();
    
    return documents;
  } catch (error) {
    console.error('Database fetch error:', error);
    return [];
  }
}

// Main route handler
export async function GET(request, { params }) {
  const path = params?.path || [];
  const [firstSegment, ...restOfPath] = path;


  // --- STEP 2: Add routing logic for interview requests ---
  if (firstSegment === 'interview') {
    // If the path starts with 'interview', delegate to the interview handler
    return handleInterviewRequest(request, { method: 'GET', path: restOfPath });
  }
  
  const endpoint = path.join('/');

  try {
    switch (endpoint) {
      case '':
        return NextResponse.json({ 
          message: 'Personal AI Hub API',
          version: '1.0.0',
          endpoints: {
            health: '/api/health',
            text_improve: '/api/text/improve',
            image_caption: '/api/image/caption',
            stories: '/api/stories',
            captions: '/api/captions',
            interview_features: '/api/interview/*'
            // warm : '/api/warm'
          }
        });

      case 'health':
        try {
          // Check Ollama connectivity
          const models = await ollama.list();
          const availableModels = models.models.map(m => m.name);
          
          const phi3Available = availableModels.some(m => m.includes('phi3'));
          const visionAvailable = availableModels.some(m => m.includes('llava') || m.includes('vision'));
          
          return NextResponse.json({
            status: 'healthy',
            ollama_connected: true,
            available_models: availableModels,
            phi3_ready: phi3Available,
            vision_ready: visionAvailable,
            timestamp: new Date().toISOString()
          });
        } catch (error) {
          return NextResponse.json({
            status: 'unhealthy',
            ollama_connected: false,
            error: error.message,
            timestamp: new Date().toISOString()
          }, { status: 500 });
        }

      case 'stories':
        const stories = await getFromDatabase('stories');
        return NextResponse.json({ stories });

      case 'captions':
        const captions = await getFromDatabase('captions');
        return NextResponse.json({ captions });

      case 'warm' : 
        try {
          await warmUpModels();
          return NextResponse.json({ status: 'success', message: 'Models warmed up!' });
        } catch (error) {
          return NextResponse.json(
            { status: 'failed', error: error.message },
            { status: 500 }
          );
        }
      default:
        return NextResponse.json({ error: 'Endpoint not found' }, { status: 404 });
    }
  } catch (error) {
    console.error('API Error:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      message: error.message 
    }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  const path = params?.path || [];

  const [firstSegment, ...restOfPath] = path;
  // --- STEP 3: Add routing logic for interview requests ---
  if (firstSegment === 'interview') {
    // Delegate to the interview handler for POST requests as well
    return handleInterviewRequest(request, { method: 'POST', path: restOfPath });
  }

  const endpoint = path.join('/');

  try {
    switch (endpoint) {
      case 'text/improve':
        const textData = await request.json();
        const { text, action = 'improve' } = textData;

        if (!text) {
          return NextResponse.json({ error: 'Text is required' }, { status: 400 });
        }

        let prompt;
        switch (action) {
          case 'improve':
            prompt = `Please analyze and improve the following story. Focus on:
1. Grammar and clarity
2. Flow and pacing  
3. Character development
4. Narrative structure

Original text: ${text}

Provide your improved version:`;
            break;
          
          case 'continue':
            prompt = `Continue this story in a natural and engaging way. Keep the same tone and style:

${text}

Continue the story:`;
            break;
            
          case 'analyze':
            prompt = `Analyze this story and provide detailed feedback on:
1. Strengths and weaknesses
2. Areas for improvement
3. Suggestions for character development
4. Plot structure feedback

Story: ${text}

Analysis:`;
            break;
            
          default:
            prompt = `Improve this text: ${text}`;
        }

        const startTime = Date.now();
        
        const response = await ollama.chat({
          model: 'tinyllama',
          messages: [{ role: 'user', content: prompt }],
          options: {
            temperature: 0.7,
            num_predict: 1000,
            top_k: 20,
            top_p: 0.9
          },
          stream: false,
        });

        const processingTime = (Date.now() - startTime) / 1000;

        const result = {
          id: Date.now().toString(),
          original: text,
          improved: response.message.content,
          action,
          processing_time: processingTime,
          model: 'tinyllama'
        };

        // Save to database
        await saveToDatabase('stories', result);

        return NextResponse.json(result);

      case 'image/caption':
        try {
          const formData = await request.formData();
          const file = formData.get('file');

          if (!file) {
            return NextResponse.json({ error: 'No file provided' }, { status: 400 });
          }

          // Convert file to base64
          const bytes = await file.arrayBuffer();
          const buffer = Buffer.from(bytes);
          const base64 = buffer.toString('base64');

          const startTime = Date.now();

          // Use vision model for captioning
          const response = await ollama.chat({
            model: 'llava:latest',
            messages: [
              {
                role: 'user',
                content: 'Analyze this image and create a short, catchy caption suitable for social media. Focus on the key elements, mood, and interesting details.',
                images: [base64]
              }
            ],
            options: {
              temperature: 0.8,
              num_predict: 200,
              top_k: 20,
              top_p: 0.9
          },
          stream: false,
          });

          const processingTime = (Date.now() - startTime) / 1000;

          const result = {
            id: Date.now().toString(),
            caption: response.message.content,
            filename: file.name,
            file_size: file.size,
            processing_time: processingTime,
            model: 'llava:latest'
          };

          // Save to database
          await saveToDatabase('captions', result);

          return NextResponse.json(result);

        } catch (error) {
          console.error('Image caption error:', error);
          return NextResponse.json({ 
            error: 'Image captioning failed',
            message: error.message 
          }, { status: 500 });
        }

      default:
        return NextResponse.json({ error: 'Endpoint not found' }, { status: 404 });
    }
  } catch (error) {
    console.error('API Error:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      message: error.message 
    }, { status: 500 });
  }
}