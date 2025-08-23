import { NextResponse } from 'next/server';
import { Ollama } from 'ollama';
import { MongoClient } from 'mongodb';
import { warmUpModels } from '../../scripts/warm-models';
import { GoogleGenerativeAI } from '@google/generative-ai';
import pdfParse from 'pdf-parse';
import { createWorker } from 'tesseract.js';
import { v4 as uuidv4 } from 'uuid';

// Initialize Ollama client
const ollama = new Ollama({ 
  host: 'http://localhost:11434',
});

// Initialize Gemini AI client
let genAI;
if (process.env.GEMINI_API_KEY) {
  genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
}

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

// Interview helper functions
async function extractTextFromPDF(buffer) {
  try {
    const data = await pdfParse(buffer);
    return data.text;
  } catch (error) {
    console.error('PDF parsing error:', error);
    throw error;
  }
}

async function extractTextFromImage(buffer) {
  try {
    const worker = await createWorker('eng');
    const { data: { text } } = await worker.recognize(buffer);
    await worker.terminate();
    return text;
  } catch (error) {
    console.error('OCR error:', error);
    throw error;
  }
}

async function extractSkillsFromText(text) {
  if (!genAI) {
    throw new Error('Gemini API key not configured');
  }

  const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
  
  const prompt = `Analyze the following resume text and extract skills, technologies, and experiences. Return a structured JSON response with categories:

Resume text: ${text}

Please return ONLY a valid JSON object in this format:
{
  "technical_skills": ["skill1", "skill2", ...],
  "programming_languages": ["language1", "language2", ...],
  "frameworks_libraries": ["framework1", "framework2", ...],
  "databases": ["db1", "db2", ...],
  "tools_platforms": ["tool1", "tool2", ...],
  "soft_skills": ["skill1", "skill2", ...],
  "experience_areas": ["area1", "area2", ...]
}`;

  try {
    const result = await model.generateContent(prompt);
    const response = result.response.text();
    
    // Clean the response to extract JSON
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    
    // Fallback parsing
    return JSON.parse(response);
  } catch (error) {
    console.error('Skill extraction error:', error);
    // Return default structure if parsing fails
    return {
      technical_skills: [],
      programming_languages: [],
      frameworks_libraries: [],
      databases: [],
      tools_platforms: [],
      soft_skills: [],
      experience_areas: []
    };
  }
}

async function generateInterviewQuestions(selectedSkills, interviewType, questionCount = 10) {
  if (!genAI) {
    throw new Error('Gemini API key not configured');
  }

  const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
  
  const skillsText = Array.isArray(selectedSkills) ? selectedSkills.join(', ') : selectedSkills;
  
  let promptContext = '';
  switch (interviewType.toLowerCase()) {
    case 'hr':
      promptContext = 'HR and behavioral questions focusing on communication, teamwork, leadership, and cultural fit';
      break;
    case 'technical':
      promptContext = 'Technical questions focusing on coding, problem-solving, algorithms, and technology-specific knowledge';
      break;
    case 'system_design':
      promptContext = 'System design questions focusing on architecture, scalability, distributed systems, and design patterns';
      break;
    case 'behavioral':
      promptContext = 'Behavioral questions using STAR method focusing on past experiences and situational responses';
      break;
    default:
      promptContext = 'Mixed interview questions covering technical and behavioral aspects';
  }

  const prompt = `Generate ${questionCount} interview questions for a candidate with skills in: ${skillsText}

Interview type: ${promptContext}

Requirements:
1. Questions should be relevant to the candidate's skills
2. Vary difficulty from basic to advanced
3. Include both theoretical and practical questions
4. Make questions realistic for actual interviews

Please return ONLY a valid JSON array of question objects in this format:
[
  {
    "id": 1,
    "question": "Question text here",
    "type": "${interviewType}",
    "difficulty": "easy|medium|hard",
    "skills_tested": ["skill1", "skill2"],
    "expected_duration": "2-3 minutes"
  }
]`;

  try {
    const result = await model.generateContent(prompt);
    const response = result.response.text();
    
    // Clean the response to extract JSON
    const jsonMatch = response.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    
    return JSON.parse(response);
  } catch (error) {
    console.error('Question generation error:', error);
    throw error;
  }
}

async function evaluateAnswer(question, answer, skills) {
  if (!genAI) {
    throw new Error('Gemini API key not configured');
  }

  const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
  
  const prompt = `Evaluate this interview answer and provide detailed feedback.

Question: ${question}
Answer: ${answer}
Candidate Skills: ${Array.isArray(skills) ? skills.join(', ') : skills}

Please analyze the answer and return ONLY a valid JSON object in this format:
{
  "score": 85,
  "feedback": {
    "strengths": ["strength1", "strength2"],
    "weaknesses": ["weakness1", "weakness2"],
    "improvements": ["improvement1", "improvement2"],
    "overall": "Overall assessment of the answer"
  },
  "correctness": "high|medium|low",
  "clarity": "high|medium|low",
  "depth": "high|medium|low",
  "relevance": "high|medium|low"
}

Score should be 0-100. Be constructive and specific in feedback.`;

  try {
    const result = await model.generateContent(prompt);
    const response = result.response.text();
    
    // Clean the response to extract JSON
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    
    return JSON.parse(response);
  } catch (error) {
    console.error('Answer evaluation error:', error);
    // Return default evaluation if parsing fails
    return {
      score: 50,
      feedback: {
        strengths: ["Answer provided"],
        weaknesses: ["Unable to evaluate"],
        improvements: ["Please try again"],
        overall: "Unable to evaluate this response"
      },
      correctness: "medium",
      clarity: "medium",
      depth: "medium",
      relevance: "medium"
    };
  }
}

async function generatePerformanceReport(interviewData) {
  if (!genAI) {
    throw new Error('Gemini API key not configured');
  }

  const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
  
  const { questions, answers, evaluations, selectedSkills, interviewType } = interviewData;
  
const avgScore = evaluations.reduce((sum, evaluation) => sum + evaluation.score, 0) / evaluations.length;
  
  const prompt = `Generate a comprehensive interview performance report based on the following data:

Interview Type: ${interviewType}
Skills Tested: ${selectedSkills.join(', ')}
Average Score: ${avgScore}
Total Questions: ${questions.length}

Question & Answer Analysis:
${questions.map((q, i) => `
Q${i + 1}: ${q.question}
Answer: ${answers[i]}
Score: ${evaluations[i].score}
Feedback: ${evaluations[i].feedback.overall}
`).join('\n')}

Please generate a detailed performance report in JSON format:
{
  "overall_score": ${avgScore},
  "grade": "A+|A|B+|B|C+|C|D|F",
  "summary": "Overall performance summary",
  "strengths": ["strength1", "strength2"],
  "weaknesses": ["weakness1", "weakness2"],
  "recommendations": ["recommendation1", "recommendation2"],
  "skill_breakdown": {
    "technical_knowledge": 85,
    "communication": 90,
    "problem_solving": 80,
    "clarity": 85
  },
  "next_steps": ["step1", "step2"]
}`;

  try {
    const result = await model.generateContent(prompt);
    const response = result.response.text();
    
    // Clean the response to extract JSON
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    
    return JSON.parse(response);
  } catch (error) {
    console.error('Report generation error:', error);
    // Return default report if parsing fails
    return {
      overall_score: avgScore,
      grade: avgScore >= 90 ? 'A+' : avgScore >= 80 ? 'A' : avgScore >= 70 ? 'B' : avgScore >= 60 ? 'C' : 'D',
      summary: "Interview completed successfully",
      strengths: ["Completed the interview"],
      weaknesses: ["Report generation failed"],
      recommendations: ["Please review your answers"],
      skill_breakdown: {
        technical_knowledge: Math.round(avgScore * 0.9),
        communication: Math.round(avgScore * 1.1),
        problem_solving: Math.round(avgScore),
        clarity: Math.round(avgScore)
      },
      next_steps: ["Continue practicing", "Review feedback"]
    };
  }
}

// Main route handler
export async function GET(request, { params }) {
  const path = params?.path || [];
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
            // Interview endpoints
            interview_upload: '/api/interview/upload',
            interview_skills: '/api/interview/skills',
            interview_create: '/api/interview/create',
            interview_question: '/api/interview/question',
            interview_evaluate: '/api/interview/evaluate',
            interview_report: '/api/interview/report',
            interviews: '/api/interviews'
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

      case 'interviews':
        const interviews = await getFromDatabase('interviews');
        return NextResponse.json({ interviews });

      case 'interview/sessions':
        try {
          const url = new URL(request.url);
          const sessionId = url.searchParams.get('sessionId');
          
          if (sessionId) {
            const session = await getFromDatabase('interviews');
            const foundSession = session.find(s => s.id === sessionId);
            return NextResponse.json({ session: foundSession });
          }
          
          return NextResponse.json({ sessions: await getFromDatabase('interviews') });
        } catch (error) {
          return NextResponse.json({ error: error.message }, { status: 500 });
        }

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

      // Interview endpoints
      case 'interview/upload':
        try {
          const formData = await request.formData();
          const file = formData.get('file');
          
          if (!file) {
            return NextResponse.json({ error: 'No file provided' }, { status: 400 });
          }

          const buffer = Buffer.from(await file.arrayBuffer());
          let extractedText = '';

          // Determine file type and extract text
          if (file.type === 'application/pdf') {
            extractedText = await extractTextFromPDF(buffer);
          } else if (file.type.startsWith('image/')) {
            extractedText = await extractTextFromImage(buffer);
          } else {
            return NextResponse.json({ error: 'Unsupported file type' }, { status: 400 });
          }

          // Extract skills from the text
          const skills = await extractSkillsFromText(extractedText);

          const result = {
            id: uuidv4(),
            filename: file.name,
            extractedText,
            skills,
            createdAt: new Date()
          };

          // Save to database
          await saveToDatabase('resume_uploads', result);

          return NextResponse.json({ 
            success: true, 
            skills, 
            extractedText: extractedText.substring(0, 1000) + '...' // Truncate for response
          });

        } catch (error) {
          console.error('Resume upload error:', error);
          return NextResponse.json({ 
            error: 'Resume processing failed', 
            message: error.message 
          }, { status: 500 });
        }

      case 'interview/skills':
        try {
          const { skills } = await request.json();
          
          if (!skills || !Array.isArray(skills)) {
            return NextResponse.json({ error: 'Invalid skills data' }, { status: 400 });
          }

          const result = {
            id: uuidv4(),
            skills,
            source: 'manual',
            createdAt: new Date()
          };

          await saveToDatabase('manual_skills', result);

          return NextResponse.json({ success: true, skills });

        } catch (error) {
          console.error('Manual skills error:', error);
          return NextResponse.json({ 
            error: 'Skills processing failed', 
            message: error.message 
          }, { status: 500 });
        }

      case 'interview/create':
        try {
          const { selectedSkills, interviewType, questionCount = 10 } = await request.json();
          
          if (!selectedSkills || selectedSkills.length === 0) {
            return NextResponse.json({ error: 'Please select at least one skill' }, { status: 400 });
          }

          if (!interviewType) {
            return NextResponse.json({ error: 'Interview type is required' }, { status: 400 });
          }

          // Generate interview questions
          const questions = await generateInterviewQuestions(selectedSkills, interviewType, questionCount);

          const interview = {
            id: uuidv4(),
            selectedSkills,
            interviewType,
            questionCount,
            questions,
            answers: [],
            evaluations: [],
            status: 'created',
            currentQuestionIndex: 0,
            createdAt: new Date()
          };

          await saveToDatabase('interviews', interview);

          return NextResponse.json({ 
            success: true, 
            interviewId: interview.id,
            questions: questions.slice(0, 1) // Return only first question
          });

        } catch (error) {
          console.error('Interview creation error:', error);
          return NextResponse.json({ 
            error: 'Interview creation failed', 
            message: error.message 
          }, { status: 500 });
        }

      case 'interview/question':
        try {
          const { interviewId, questionIndex } = await request.json();
          
          if (!interviewId) {
            return NextResponse.json({ error: 'Interview ID is required' }, { status: 400 });
          }

          const db = await getDatabase();
          const interview = await db.collection('interviews').findOne({ id: interviewId });
          
          if (!interview) {
            return NextResponse.json({ error: 'Interview not found' }, { status: 404 });
          }

          const currentIndex = questionIndex || interview.currentQuestionIndex || 0;
          
          if (currentIndex >= interview.questions.length) {
            return NextResponse.json({ 
              success: true, 
              completed: true,
              message: 'Interview completed' 
            });
          }

          return NextResponse.json({ 
            success: true,
            question: interview.questions[currentIndex],
            questionIndex: currentIndex,
            totalQuestions: interview.questions.length,
            progress: Math.round(((currentIndex + 1) / interview.questions.length) * 100)
          });

        } catch (error) {
          console.error('Question fetch error:', error);
          return NextResponse.json({ 
            error: 'Failed to fetch question', 
            message: error.message 
          }, { status: 500 });
        }

      case 'interview/evaluate':
        try {
          const { interviewId, questionIndex, answer } = await request.json();
          
          if (!interviewId || questionIndex === undefined || !answer) {
            return NextResponse.json({ 
              error: 'Interview ID, question index, and answer are required' 
            }, { status: 400 });
          }

          const db = await getDatabase();
          const interview = await db.collection('interviews').findOne({ id: interviewId });
          
          if (!interview) {
            return NextResponse.json({ error: 'Interview not found' }, { status: 404 });
          }

          const question = interview.questions[questionIndex];
          if (!question) {
            return NextResponse.json({ error: 'Question not found' }, { status: 404 });
          }

          // Evaluate the answer
          const evaluation = await evaluateAnswer(question.question, answer, interview.selectedSkills);

          // Update interview with answer and evaluation
          const updatedAnswers = [...(interview.answers || [])];
          const updatedEvaluations = [...(interview.evaluations || [])];
          
          updatedAnswers[questionIndex] = answer;
          updatedEvaluations[questionIndex] = evaluation;

          await db.collection('interviews').updateOne(
            { id: interviewId },
            { 
              $set: { 
                answers: updatedAnswers,
                evaluations: updatedEvaluations,
                currentQuestionIndex: questionIndex + 1,
                updatedAt: new Date()
              }
            }
          );

          return NextResponse.json({ 
            success: true,
            evaluation,
            nextQuestionIndex: questionIndex + 1
          });

        } catch (error) {
          console.error('Answer evaluation error:', error);
          return NextResponse.json({ 
            error: 'Answer evaluation failed', 
            message: error.message 
          }, { status: 500 });
        }

      case 'interview/report':
        try {
          const { interviewId } = await request.json();
          
          if (!interviewId) {
            return NextResponse.json({ error: 'Interview ID is required' }, { status: 400 });
          }

          const db = await getDatabase();
          const interview = await db.collection('interviews').findOne({ id: interviewId });
          
          if (!interview) {
            return NextResponse.json({ error: 'Interview not found' }, { status: 404 });
          }

          if (!interview.evaluations || interview.evaluations.length === 0) {
            return NextResponse.json({ 
              error: 'No evaluations found for this interview' 
            }, { status: 400 });
          }

          // Generate performance report
          const report = await generatePerformanceReport({
            questions: interview.questions,
            answers: interview.answers,
            evaluations: interview.evaluations,
            selectedSkills: interview.selectedSkills,
            interviewType: interview.interviewType
          });

          // Update interview with report
          await db.collection('interviews').updateOne(
            { id: interviewId },
            { 
              $set: { 
                report,
                status: 'completed',
                completedAt: new Date()
              }
            }
          );

          // Save report separately
          const reportDocument = {
            id: uuidv4(),
            interviewId,
            report,
            createdAt: new Date()
          };

          await saveToDatabase('interview_reports', reportDocument);

          return NextResponse.json({ 
            success: true,
            report
          });

        } catch (error) {
          console.error('Report generation error:', error);
          return NextResponse.json({ 
            error: 'Report generation failed', 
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