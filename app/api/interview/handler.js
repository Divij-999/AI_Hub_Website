// In: app/api/interview/handler.js
// This version uses dynamic imports to prevent cold start timeouts.

import { NextResponse } from 'next/server';
import { MongoClient } from 'mongodb';
// Note: Heavy libraries are NOT imported at the top level anymore.
import { v4 as uuidv4 } from 'uuid';

// --- Database Connection ---
let client;
let clientPromise;

// This pattern is recommended for database connections in serverless environments
if (!process.env.MONGO_URL) {
  throw new Error('Please define the MONGO_URL environment variable');
}

if (process.env.NODE_ENV === 'development') {
  if (!global._mongoClientPromise) {
    client = new MongoClient(process.env.MONGO_URL);
    global._mongoClientPromise = client.connect();
  }
  clientPromise = global._mongoClientPromise;
} else {
  client = new MongoClient(process.env.MONGO_URL);
  clientPromise = client.connect();
}

async function getDatabase() {
  const client = await clientPromise;
  return client.db(process.env.DB_NAME || 'ai_hub');
}

async function saveToDatabase(type, data) {
  try {
    const db = await getDatabase();
    const collection = db.collection(type);
    const document = { id: data.id || uuidv4(), ...data, createdAt: new Date() };
    await collection.insertOne(document);
    return document;
  } catch (error) {
    console.error('Database save error:', error);
    throw error;
  }
}

async function getFromDatabase(type, limit = 50) {
    try {
      const db = await getDatabase();
      const collection = db.collection(type);
      const documents = await collection.find({}).sort({ createdAt: -1 }).limit(limit).toArray();
      return documents;
    } catch (error) {
      console.error('Database fetch error:', error);
      return [];
    }
}


// --- DYNAMICALLY INITIALIZED Gemini AI Client ---
let genAI;
async function getGeminiClient() {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('Gemini API key not configured');
  }
  // Load the library only on the first call
  if (!genAI) {
    console.log('Dynamically importing and initializing Gemini AI client...');
    const { GoogleGenerativeAI } = await import('@google/generative-ai');
    genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  }
  return genAI;
}

// --- Interview Helper Functions with Dynamic Imports ---
async function extractTextFromPDF(buffer) {
  try {
    // Dynamically import pdf-parse here
    const pdf = (await import('pdf-parse/lib/pdf-parse.js')).default;
    const data = await pdf(buffer);
    return data.text;
  } catch (error) {
    console.error('PDF parsing error:', error);
    throw error;
  }
}

async function extractTextFromImage(buffer) {
  try {
    // Dynamically import tesseract.js here
    const { createWorker } = await import('tesseract.js');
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
  const client = await getGeminiClient(); // Await the client
  const model = client.getGenerativeModel({ model: "gemini-1.5-flash" });
  
  const prompt = `Analyze the following resume text and extract skills, technologies, and experiences. Return a structured JSON response with categories:\n\nResume text: ${text}\n\nPlease return ONLY a valid JSON object in this format:\n{\n  "technical_skills": ["skill1", "skill2", ...],\n  "programming_languages": ["language1", "language2", ...],\n  "frameworks_libraries": ["framework1", "framework2", ...],\n  "databases": ["db1", "db2", ...],\n  "tools_platforms": ["tool1", "tool2", ...],\n  "soft_skills": ["skill1", "skill2", ...],\n  "experience_areas": ["area1", "area2", ...]\n}`;

  try {
    const result = await model.generateContent(prompt);
    const response = result.response.text();
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(response);
  } catch (error) {
    console.error('Skill extraction error:', error);
    return { technical_skills: [], programming_languages: [], frameworks_libraries: [], databases: [], tools_platforms: [], soft_skills: [], experience_areas: [] };
  }
}

async function generateInterviewQuestions(selectedSkills, interviewType, questionCount = 10) {
  const client = await getGeminiClient();
  const model = client.getGenerativeModel({ model: "gemini-1.5-flash" });
  
  const skillsText = Array.isArray(selectedSkills) ? selectedSkills.join(', ') : selectedSkills;
  
  let promptContext = '';
  switch (interviewType.toLowerCase()) {
    case 'hr': promptContext = 'HR and behavioral questions focusing on communication, teamwork, leadership, and cultural fit'; break;
    case 'technical': promptContext = 'Technical questions focusing on coding, problem-solving, algorithms, and technology-specific knowledge'; break;
    case 'system_design': promptContext = 'System design questions focusing on architecture, scalability, distributed systems, and design patterns'; break;
    case 'behavioral': promptContext = 'Behavioral questions using STAR method focusing on past experiences and situational responses'; break;
    default: promptContext = 'Mixed interview questions covering technical and behavioral aspects';
  }

  const prompt = `Generate ${questionCount} interview questions for a candidate with skills in: ${skillsText}\n\nInterview type: ${promptContext}\n\nRequirements:\n1. Questions should be relevant to the candidate's skills\n2. Vary difficulty from basic to advanced\n3. Include both theoretical and practical questions\n4. Make questions realistic for actual interviews\n\nPlease return ONLY a valid JSON array of question objects in this format:\n[\n  {\n    "id": 1,\n    "question": "Question text here",\n    "type": "${interviewType}",\n    "difficulty": "easy|medium|hard",\n    "skills_tested": ["skill1", "skill2"],\n    "expected_duration": "2-3 minutes"\n  }\n]`;

  try {
    const result = await model.generateContent(prompt);
    const response = result.response.text();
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
  const client = await getGeminiClient();
  const model = client.getGenerativeModel({ model: "gemini-1.5-flash" });
  
  const prompt = `Evaluate this interview answer and provide detailed feedback.\n\nQuestion: ${question}\nAnswer: ${answer}\nCandidate Skills: ${Array.isArray(skills) ? skills.join(', ') : skills}\n\nPlease analyze the answer and return ONLY a valid JSON object in this format:\n{\n  "score": 85,\n  "feedback": {\n    "strengths": ["strength1", "strength2"],\n    "weaknesses": ["weakness1", "weakness2"],\n    "improvements": ["improvement1", "improvement2"],\n    "overall": "Overall assessment of the answer"\n  },\n  "correctness": "high|medium|low",\n  "clarity": "high|medium|low",\n  "depth": "high|medium|low",\n  "relevance": "high|medium|low"\n}\n\nScore should be 0-100. Be constructive and specific in feedback.`;

  try {
    const result = await model.generateContent(prompt);
    const response = result.response.text();
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(response);
  } catch (error) {
    console.error('Answer evaluation error:', error);
    return { score: 50, feedback: { strengths: ["Answer provided"], weaknesses: ["Unable to evaluate"], improvements: ["Please try again"], overall: "Unable to evaluate this response" }, correctness: "medium", clarity: "medium", depth: "medium", relevance: "medium" };
  }
}

async function generatePerformanceReport(interviewData) {
    const client = await getGeminiClient();
    const model = client.getGenerativeModel({ model: "gemini-1.5-flash" });
    
    const { questions, answers, evaluations, selectedSkills, interviewType } = interviewData;
    const avgScore = evaluations.reduce((sum, evaluation) => sum + evaluation.score, 0) / evaluations.length;
    
    const prompt = `Generate a comprehensive interview performance report based on the following data:\n\nInterview Type: ${interviewType}\nSkills Tested: ${selectedSkills.join(', ')}\nAverage Score: ${avgScore}\nTotal Questions: ${questions.length}\n\nQuestion & Answer Analysis:\n${questions.map((q, i) => `\nQ${i + 1}: ${q.question}\nAnswer: ${answers[i]}\nScore: ${evaluations[i].score}\nFeedback: ${evaluations[i].feedback.overall}\n`).join('\n')}\n\nPlease generate a detailed performance report in JSON format:\n{\n  "overall_score": ${avgScore},\n  "grade": "A+|A|B+|B|C+|C|D|F",\n  "summary": "Overall performance summary",\n  "strengths": ["strength1", "strength2"],\n  "weaknesses": ["weakness1", "weakness2"],\n  "recommendations": ["recommendation1", "recommendation2"],\n  "skill_breakdown": {\n    "technical_knowledge": 85,\n    "communication": 90,\n    "problem_solving": 80,\n    "clarity": 85\n  },\n  "next_steps": ["step1", "step2"]\n}`;

    try {
      const result = await model.generateContent(prompt);
      const response = result.response.text();
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      return JSON.parse(response);
    } catch (error) {
      console.error('Report generation error:', error);
      return { overall_score: avgScore, grade: 'C', summary: "Interview completed successfully", strengths: ["Completed the interview"], weaknesses: ["Report generation failed"], recommendations: ["Please review your answers"], skill_breakdown: {}, next_steps: ["Continue practicing", "Review feedback"] };
    }
}


// --- Main Handler Function ---
export async function handleInterviewRequest(request, { method, path }) {
  if (method === 'GET') {
    return handleGet(request, path);
  }

  if (method === 'POST') {
    return handlePost(request, path);
  }

  return NextResponse.json({ error: `Method ${method} not allowed for this endpoint` }, { status: 405 });
}


// --- Internal GET Handler ---
async function handleGet(request, path) {
    const endpoint = path.join('/');

    try {
        switch (endpoint) {
            case '': // This handles GET /api/interview
                const interviews = await getFromDatabase('interviews');
                return NextResponse.json({ interviews });

            case 'sessions':
                const url = new URL(request.url);
                const sessionId = url.searchParams.get('sessionId');
                if (sessionId) {
                    const sessions = await getFromDatabase('interviews');
                    const foundSession = sessions.find(s => s.id === sessionId);
                    return NextResponse.json({ session: foundSession });
                }
                const allSessions = await getFromDatabase('interviews');
                return NextResponse.json({ sessions: allSessions });

            default:
                return NextResponse.json({ error: 'Interview GET endpoint not found' }, { status: 404 });
        }
    } catch (error) {
        console.error(`API Error in GET /interview/${endpoint}:`, error);
        return NextResponse.json({ error: 'Internal server error', message: error.message }, { status: 500 });
    }
}


// --- Internal POST Handler ---
async function handlePost(request, path) {
  const endpoint = path.join('/');

  try {
    switch (endpoint) {
      case 'upload': {
        const formData = await request.formData();
        const file = formData.get('file');
        if (!file) return NextResponse.json({ error: 'No file provided' }, { status: 400 });
        
        const buffer = Buffer.from(await file.arrayBuffer());
        let extractedText = '';

        if (file.type === 'application/pdf') {
          extractedText = await extractTextFromPDF(buffer);
        } else if (file.type.startsWith('image/')) {
          extractedText = await extractTextFromImage(buffer);
        } else {
          return NextResponse.json({ error: 'Unsupported file type' }, { status: 400 });
        }

        const skills = await extractSkillsFromText(extractedText);
        const result = { id: uuidv4(), filename: file.name, extractedText, skills, createdAt: new Date() };
        await saveToDatabase('resume_uploads', result);

        return NextResponse.json({ success: true, skills, extractedText: extractedText.substring(0, 1000) + '...' });
      }

      case 'skills': {
        const { skills } = await request.json();
        if (!skills || !Array.isArray(skills)) return NextResponse.json({ error: 'Invalid skills data' }, { status: 400 });
        
        const result = { id: uuidv4(), skills, source: 'manual', createdAt: new Date() };
        await saveToDatabase('manual_skills', result);

        return NextResponse.json({ success: true, skills });
      }

      case 'create': {
        const { selectedSkills, interviewType, questionCount = 10 } = await request.json();
        if (!selectedSkills || selectedSkills.length === 0) return NextResponse.json({ error: 'Please select at least one skill' }, { status: 400 });
        if (!interviewType) return NextResponse.json({ error: 'Interview type is required' }, { status: 400 });

        const questions = await generateInterviewQuestions(selectedSkills, interviewType, questionCount);
        const interview = { id: uuidv4(), selectedSkills, interviewType, questionCount, questions, answers: [], evaluations: [], status: 'created', currentQuestionIndex: 0, createdAt: new Date() };
        await saveToDatabase('interviews', interview);

        return NextResponse.json({ success: true, interviewId: interview.id, questions: questions.slice(0, 1) });
      }

      case 'question': {
        const { interviewId, questionIndex } = await request.json();
        if (!interviewId) return NextResponse.json({ error: 'Interview ID is required' }, { status: 400 });

        const db = await getDatabase();
        const interview = await db.collection('interviews').findOne({ id: interviewId });
        if (!interview) return NextResponse.json({ error: 'Interview not found' }, { status: 404 });

        const currentIndex = questionIndex ?? interview.currentQuestionIndex ?? 0;
        if (currentIndex >= interview.questions.length) {
          return NextResponse.json({ success: true, completed: true, message: 'Interview completed' });
        }
        return NextResponse.json({ success: true, question: interview.questions[currentIndex], questionIndex: currentIndex, totalQuestions: interview.questions.length, progress: Math.round(((currentIndex + 1) / interview.questions.length) * 100) });
      }

      case 'evaluate': {
        const { interviewId, questionIndex, answer } = await request.json();
        if (!interviewId || questionIndex === undefined || !answer) return NextResponse.json({ error: 'Interview ID, question index, and answer are required' }, { status: 400 });

        const db = await getDatabase();
        const interview = await db.collection('interviews').findOne({ id: interviewId });
        if (!interview) return NextResponse.json({ error: 'Interview not found' }, { status: 404 });

        const question = interview.questions[questionIndex];
        if (!question) return NextResponse.json({ error: 'Question not found' }, { status: 404 });

        const evaluation = await evaluateAnswer(question.question, answer, interview.selectedSkills);

        const updatedAnswers = [...(interview.answers || [])];
        const updatedEvaluations = [...(interview.evaluations || [])];
        updatedAnswers[questionIndex] = answer;
        updatedEvaluations[questionIndex] = evaluation;

        await db.collection('interviews').updateOne({ id: interviewId }, { $set: { answers: updatedAnswers, evaluations: updatedEvaluations, currentQuestionIndex: questionIndex + 1, updatedAt: new Date() } });

        return NextResponse.json({ success: true, evaluation, nextQuestionIndex: questionIndex + 1 });
      }

      case 'report': {
        const { interviewId } = await request.json();
        if (!interviewId) return NextResponse.json({ error: 'Interview ID is required' }, { status: 400 });
        
        const db = await getDatabase();
        const interview = await db.collection('interviews').findOne({ id: interviewId });
        if (!interview) return NextResponse.json({ error: 'Interview not found' }, { status: 404 });
        if (!interview.evaluations || interview.evaluations.length === 0) return NextResponse.json({ error: 'No evaluations found' }, { status: 400 });

        const report = await generatePerformanceReport(interview);
        await db.collection('interviews').updateOne({ id: interviewId }, { $set: { report, status: 'completed', completedAt: new Date() } });
        await saveToDatabase('interview_reports', { id: uuidv4(), interviewId, report, createdAt: new Date() });

        return NextResponse.json({ success: true, report });
      }
      
      default:
        return NextResponse.json({ error: 'Interview POST endpoint not found' }, { status: 404 });
    }
  } catch (error) {
    console.error(`API Error in POST /interview/${endpoint}:`, error);
    return NextResponse.json({ error: 'Internal server error', message: error.message }, { status: 500 });
  }
}
