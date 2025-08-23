'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  Bot, 
  Image as ImageIcon, 
  FileText, 
  Mic, 
  BarChart3,
  Zap,
  CheckCircle,
  AlertCircle,
  Upload,
  Loader2,
  Sparkles,
  Edit3,
  Camera,
  Activity,
  Users,
  MessageSquare,
  Brain
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { Toaster } from '@/components/ui/toaster';
import { useDropzone } from 'react-dropzone';

const App = () => {
  const [systemHealth, setSystemHealth] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('story');
  const { toast } = useToast();

  // Story Improver State
  const [storyText, setStoryText] = useState('');
  const [storyResult, setStoryResult] = useState(null);
  const [storyAction, setStoryAction] = useState('improve');

  // Image Caption State
  const [captionResult, setCaptionResult] = useState(null);
  const [uploadedImage, setUploadedImage] = useState(null);

  // Dashboard State
  const [stats, setStats] = useState({
    stories: [],
    captions: [],
    totalStories: 0,
    totalCaptions: 0
  });

  // AI Interview State
  const [interviewState, setInterviewState] = useState('setup'); // setup, skills, interview, complete
  const [resumeFile, setResumeFile] = useState(null);
  const [extractedSkills, setExtractedSkills] = useState(null);
  const [manualSkills, setManualSkills] = useState('');
  const [selectedSkills, setSelectedSkills] = useState([]);
  const [interviewType, setInterviewType] = useState('technical');
  const [questionCount, setQuestionCount] = useState(10);
  const [currentInterview, setCurrentInterview] = useState(null);
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [currentAnswer, setCurrentAnswer] = useState('');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [evaluationResult, setEvaluationResult] = useState(null);
  const [interviewReport, setInterviewReport] = useState(null);

  // Check system health
  useEffect(() => {
    checkSystemHealth();
  }, []);

  // Add this to your App component useEffect
  // useEffect(() => {
  //   const warmUpModels = async () => {
  //     if (systemHealth?.status === 'healthy') {
  //       console.log('🔥 Auto-warming models...');
  //       try {
  //         const response = await fetch('/api/warm');
  //         const data = await response.json();
  //         if (data.status === 'success') {
  //           toast({
  //             title: "🚀 Models Ready!",
  //             description: "AI models warmed up - responses will be fast now"
  //           });
  //         }
  //       } catch (error) {
  //         console.log('Auto-warming failed:', error);
  //       }
  //     }
  //   };

  //   // Auto-warm after 2 seconds
  //   const timer = setTimeout(warmUpModels, 2000);
  //   return () => clearTimeout(timer);
  // }, [systemHealth]);

  const checkSystemHealth = async () => {
    try {
      const response = await fetch('/api/health');
      const data = await response.json();
      setSystemHealth(data);
    } catch (error) {
      console.error('Health check failed:', error);
      setSystemHealth({ status: 'unhealthy', ollama_connected: false });
    }
  };

  const loadStats = async () => {
    try {
      const [storiesRes, captionsRes] = await Promise.all([
        fetch('/api/stories'),
        fetch('/api/captions')
      ]);
      
      const storiesData = await storiesRes.json();
      const captionsData = await captionsRes.json();
      
      setStats({
        stories: storiesData.stories || [],
        captions: captionsData.captions || [],
        totalStories: storiesData.stories?.length || 0,
        totalCaptions: captionsData.captions?.length || 0
      });
    } catch (error) {
      console.error('Failed to load stats:', error);
    }
  };

  // Story Improvement Functions
  const handleStoryImprove = async () => {
    if (!storyText.trim()) {
      toast({
        title: "Error",
        description: "Please enter some text to improve.",
        variant: "destructive"
      });
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/text/improve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: storyText,
          action: storyAction
        })
      });

      const data = await response.json();
      
      if (response.ok) {
        setStoryResult(data);
        toast({
          title: "Success!",
          description: `Story ${storyAction}d in ${data.processing_time.toFixed(2)}s`,
        });
        loadStats();
      } else {
        throw new Error(data.error || 'Failed to process text');
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  // Image Caption Functions
  const onDropImage = async (acceptedFiles) => {
    const file = acceptedFiles[0];
    if (!file) return;

    setUploadedImage({
      file,
      preview: URL.createObjectURL(file)
    });

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/image/caption', {
        method: 'POST',
        body: formData
      });

      const data = await response.json();
      
      if (response.ok) {
        setCaptionResult(data);
        toast({
          title: "Caption Generated!",
          description: `Image captioned in ${data.processing_time.toFixed(2)}s`,
        });
        loadStats();
      } else {
        throw new Error(data.error || 'Failed to caption image');
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: onDropImage,
    accept: {
      'image/*': ['.png', '.jpg', '.jpeg', '.gif', '.bmp', '.webp']
    },
    maxFiles: 1,
    disabled: loading
  });

  // Interview Functions
  const handleResumeUpload = async (acceptedFiles) => {
    const file = acceptedFiles[0];
    if (!file) return;

    setResumeFile(file);
    setLoading(true);
    
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/interview/upload', {
        method: 'POST',
        body: formData
      });

      const data = await response.json();
      
      if (response.ok) {
        setExtractedSkills(data.skills);
        setInterviewState('skills');
        toast({
          title: "Resume Processed!",
          description: "Skills extracted successfully from your resume",
        });
      } else {
        throw new Error(data.error || 'Failed to process resume');
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleManualSkills = async () => {
    if (!manualSkills.trim()) {
      toast({
        title: "Error",
        description: "Please enter your skills",
        variant: "destructive"
      });
      return;
    }

    setLoading(true);
    
    try {
      const skillsArray = manualSkills.split(',').map(s => s.trim()).filter(s => s);
      
      const response = await fetch('/api/interview/skills', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ skills: skillsArray })
      });

      const data = await response.json();
      
      if (response.ok) {
        setExtractedSkills({
          technical_skills: skillsArray,
          programming_languages: [],
          frameworks_libraries: [],
          databases: [],
          tools_platforms: [],
          soft_skills: [],
          experience_areas: []
        });
        setInterviewState('skills');
        toast({
          title: "Skills Added!",
          description: "Your skills have been saved",
        });
      } else {
        throw new Error(data.error || 'Failed to save skills');
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const startInterview = async () => {
    if (selectedSkills.length === 0) {
      toast({
        title: "Error",
        description: "Please select at least one skill",
        variant: "destructive"
      });
      return;
    }

    setLoading(true);
    
    try {
      const response = await fetch('/api/interview/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          selectedSkills,
          interviewType,
          questionCount
        })
      });

      const data = await response.json();
      
      if (response.ok) {
        setCurrentInterview(data.interviewId);
        setCurrentQuestion(data.questions[0]);
        setQuestionIndex(0);
        setInterviewState('interview');
        toast({
          title: "Interview Started!",
          description: "Your AI interview has begun",
        });
      } else {
        throw new Error(data.error || 'Failed to start interview');
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const submitAnswer = async () => {
    if (!currentAnswer.trim()) {
      toast({
        title: "Error",
        description: "Please provide an answer",
        variant: "destructive"
      });
      return;
    }

    setLoading(true);
    
    try {
      const response = await fetch('/api/interview/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          interviewId: currentInterview,
          questionIndex,
          answer: currentAnswer
        })
      });

      const data = await response.json();
      
      if (response.ok) {
        setEvaluationResult(data.evaluation);
        
        // Get next question or complete interview
        setTimeout(async () => {
          if (data.nextQuestionIndex < questionCount) {
            const nextResponse = await fetch('/api/interview/question', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                interviewId: currentInterview,
                questionIndex: data.nextQuestionIndex
              })
            });

            const nextData = await nextResponse.json();
            
            if (nextResponse.ok && !nextData.completed) {
              setCurrentQuestion(nextData.question);
              setQuestionIndex(data.nextQuestionIndex);
              setCurrentAnswer('');
              setEvaluationResult(null);
            } else {
              completeInterview();
            }
          } else {
            completeInterview();
          }
        }, 3000);
        
      } else {
        throw new Error(data.error || 'Failed to evaluate answer');
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const completeInterview = async () => {
    setLoading(true);
    
    try {
      const response = await fetch('/api/interview/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          interviewId: currentInterview
        })
      });

      const data = await response.json();
      
      if (response.ok) {
        setInterviewReport(data.report);
        setInterviewState('complete');
        toast({
          title: "Interview Complete!",
          description: "Your performance report is ready",
        });
      } else {
        throw new Error(data.error || 'Failed to generate report');
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const resetInterview = () => {
    setInterviewState('setup');
    setResumeFile(null);
    setExtractedSkills(null);
    setManualSkills('');
    setSelectedSkills([]);
    setInterviewType('technical');
    setQuestionCount(10);
    setCurrentInterview(null);
    setCurrentQuestion(null);
    setCurrentAnswer('');
    setQuestionIndex(0);
    setEvaluationResult(null);
    setInterviewReport(null);
  };

  const { getRootProps: getResumeRootProps, getInputProps: getResumeInputProps, isDragActive: isResumeDragActive } = useDropzone({
    onDrop: handleResumeUpload,
    accept: {
      'application/pdf': ['.pdf'],
      'image/*': ['.png', '.jpg', '.jpeg', '.gif', '.bmp', '.webp']
    },
    maxFiles: 1,
    disabled: loading
  });

  // System Health Component
  const SystemHealthBadge = () => {
    if (!systemHealth) {
      return (
        <Badge variant="outline" className="mb-4">
          <Loader2 className="w-3 h-3 mr-1 animate-spin" />
          Checking system...
        </Badge>
      );
    }

    const isHealthy = systemHealth.status === 'healthy' && 
                     systemHealth.ollama_connected && 
                     systemHealth.phi3_ready;

    return (
      <Badge variant={isHealthy ? "default" : "destructive"} className="mb-4">
        {isHealthy ? (
          <CheckCircle className="w-3 h-3 mr-1" />
        ) : (
          <AlertCircle className="w-3 h-3 mr-1" />
        )}
        {isHealthy ? 'All Systems Operational' : 'System Issues Detected'}
      </Badge>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <div className="flex items-center justify-center mb-4">
            <Bot className="w-12 h-12 text-blue-600 mr-3" />
            <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
              Personal AI Hub
            </h1>
            <Sparkles className="w-8 h-8 text-yellow-500 ml-3" />
          </div>
          
          <p className="text-lg text-gray-600 mb-6">
            Local AI-powered tools for story improvement and image captioning
          </p>
          
          <SystemHealthBadge />
        </motion.div>

        {/* Main Content */}
        <div className="max-w-6xl mx-auto">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full grid-cols-4 mb-8">
              <TabsTrigger value="story" className="flex items-center gap-2">
                <Edit3 className="w-4 h-4" />
                Story Improver
              </TabsTrigger>
              <TabsTrigger value="caption" className="flex items-center gap-2">
                <Camera className="w-4 h-4" />
                Image Caption
              </TabsTrigger>
              <TabsTrigger value="interview" className="flex items-center gap-2">
                <Users className="w-4 h-4" />
                AI Interview
              </TabsTrigger>
              <TabsTrigger value="dashboard" className="flex items-center gap-2">
                <Activity className="w-4 h-4" />
                Dashboard
              </TabsTrigger>
            </TabsList>

            {/* Story Improver Tab */}
            <TabsContent value="story" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Edit3 className="w-5 h-5" />
                    Story Improver & Generator
                  </CardTitle>
                  <CardDescription>
                    Paste your story and let AI help improve it or continue writing
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Action Type:</label>
                    <div className="flex gap-2">
                      <Button
                        variant={storyAction === 'improve' ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setStoryAction('improve')}
                      >
                        Improve
                      </Button>
                      <Button
                        variant={storyAction === 'continue' ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setStoryAction('continue')}
                      >
                        Continue
                      </Button>
                      <Button
                        variant={storyAction === 'analyze' ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setStoryAction('analyze')}
                      >
                        Analyze
                      </Button>
                    </div>
                  </div>

                  <Textarea
                    placeholder="Paste your story here..."
                    value={storyText}
                    onChange={(e) => setStoryText(e.target.value)}
                    className="min-h-[200px]"
                  />

                  <Button 
                    onClick={handleStoryImprove}
                    disabled={loading || !storyText.trim()}
                    className="w-full"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Processing...
                      </>
                    ) : (
                      <>
                        <Zap className="w-4 h-4 mr-2" />
                        {storyAction.charAt(0).toUpperCase() + storyAction.slice(1)} Story
                      </>
                    )}
                  </Button>

                  {storyResult && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="space-y-4 mt-6"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="text-lg font-semibold">AI Result:</h3>
                        <Badge variant="outline">
                          {storyResult.processing_time.toFixed(2)}s
                        </Badge>
                      </div>
                      
                      <div className="bg-gray-50 rounded-lg p-4">
                        <p className="whitespace-pre-wrap text-gray-800">
                          {storyResult.improved}
                        </p>
                      </div>
                    </motion.div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Image Caption Tab */}
            <TabsContent value="caption" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Camera className="w-5 h-5" />
                    Thumbnail & Caption Generator
                  </CardTitle>
                  <CardDescription>
                    Upload an image to generate catchy captions and thumbnails
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div
                    {...getRootProps()}
                    className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-all ${
                      isDragActive
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-300 hover:border-gray-400'
                    } ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    <input {...getInputProps()} />
                    
                    {uploadedImage ? (
                      <div className="space-y-4">
                        <img 
                          src={uploadedImage.preview} 
                          alt="Preview" 
                          className="max-w-xs mx-auto rounded-lg shadow-md"
                        />
                        <p className="text-sm text-gray-600">
                          {uploadedImage.file.name}
                        </p>
                      </div>
                    ) : (
                      <>
                        <Upload className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                        {isDragActive ? (
                          <p className="text-blue-600">Drop the image here...</p>
                        ) : (
                          <div>
                            <p className="text-gray-600 mb-2">
                              Drag & drop an image here, or click to select
                            </p>
                            <p className="text-sm text-gray-400">
                              Supports PNG, JPG, JPEG, GIF, BMP, WebP
                            </p>
                          </div>
                        )}
                      </>
                    )}
                    
                    {loading && (
                      <div className="mt-4">
                        <Loader2 className="w-6 h-6 mx-auto animate-spin text-blue-500" />
                        <p className="text-sm text-blue-600 mt-2">
                          Generating caption...
                        </p>
                      </div>
                    )}
                  </div>

                  {captionResult && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="space-y-4 mt-6"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="text-lg font-semibold">Generated Caption:</h3>
                        <Badge variant="outline">
                          {captionResult.processing_time.toFixed(2)}s
                        </Badge>
                      </div>
                      
                      <div className="bg-gray-50 rounded-lg p-4">
                        <p className="text-gray-800">
                          {captionResult.caption}
                        </p>
                      </div>
                    </motion.div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* AI Interview Tab */}
            <TabsContent value="interview" className="space-y-6">
              {interviewState === 'setup' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Resume Upload */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Upload className="w-5 h-5" />
                        Upload Resume
                      </CardTitle>
                      <CardDescription>
                        Upload your PDF resume or image to extract skills automatically
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div
                        {...getResumeRootProps()}
                        className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-all ${
                          isResumeDragActive
                            ? 'border-blue-500 bg-blue-50'
                            : 'border-gray-300 hover:border-gray-400'
                        } ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}
                      >
                        <input {...getResumeInputProps()} />
                        
                        {resumeFile ? (
                          <div className="space-y-2">
                            <FileText className="w-12 h-12 mx-auto text-green-500" />
                            <p className="text-sm text-green-600">
                              {resumeFile.name}
                            </p>
                            <p className="text-xs text-gray-400">
                              Processing...
                            </p>
                          </div>
                        ) : (
                          <>
                            <Upload className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                            {isResumeDragActive ? (
                              <p className="text-blue-600">Drop your resume here...</p>
                            ) : (
                              <div>
                                <p className="text-gray-600 mb-2">
                                  Drag & drop your resume here, or click to select
                                </p>
                                <p className="text-sm text-gray-400">
                                  Supports PDF and image files
                                </p>
                              </div>
                            )}
                          </>
                        )}
                        
                        {loading && (
                          <div className="mt-4">
                            <Loader2 className="w-6 h-6 mx-auto animate-spin text-blue-500" />
                            <p className="text-sm text-blue-600 mt-2">
                              Extracting skills from resume...
                            </p>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>

                  {/* Manual Skills Entry */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Brain className="w-5 h-5" />
                        Manual Skills Entry
                      </CardTitle>
                      <CardDescription>
                        Or enter your skills manually (comma-separated)
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <Textarea
                        placeholder="Enter your skills separated by commas. e.g., JavaScript, React, Node.js, Python, MongoDB..."
                        value={manualSkills}
                        onChange={(e) => setManualSkills(e.target.value)}
                        className="min-h-[150px]"
                        disabled={loading}
                      />

                      <Button 
                        onClick={handleManualSkills}
                        disabled={loading || !manualSkills.trim()}
                        className="w-full"
                      >
                        {loading ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Processing...
                          </>
                        ) : (
                          <>
                            <Brain className="w-4 h-4 mr-2" />
                            Save Skills
                          </>
                        )}
                      </Button>
                    </CardContent>
                  </Card>
                </div>
              )}

              {interviewState === 'skills' && extractedSkills && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <CheckCircle className="w-5 h-5" />
                      Select Skills & Setup Interview
                    </CardTitle>
                    <CardDescription>
                      Choose skills to be tested and configure your interview
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {/* Skills Selection */}
                    <div className="space-y-4">
                      <h3 className="text-lg font-semibold">Extracted Skills:</h3>
                      
                      {Object.entries(extractedSkills).map(([category, skills]) => (
                        skills.length > 0 && (
                          <div key={category} className="space-y-2">
                            <h4 className="font-medium capitalize text-gray-700">
                              {category.replace(/_/g, ' ')}:
                            </h4>
                            <div className="flex flex-wrap gap-2">
                              {skills.map((skill, index) => (
                                <Button
                                  key={`${category}-${index}`}
                                  variant={selectedSkills.includes(skill) ? "default" : "outline"}
                                  size="sm"
                                  onClick={() => {
                                    setSelectedSkills(prev => 
                                      prev.includes(skill) 
                                        ? prev.filter(s => s !== skill)
                                        : [...prev, skill]
                                    );
                                  }}
                                >
                                  {skill}
                                </Button>
                              ))}
                            </div>
                          </div>
                        )
                      ))}
                    </div>

                    {/* Interview Configuration */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-gray-50 rounded-lg">
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Interview Type:</label>
                        <select 
                          value={interviewType} 
                          onChange={(e) => setInterviewType(e.target.value)}
                          className="w-full p-2 border rounded-md"
                        >
                          <option value="technical">Technical</option>
                          <option value="hr">HR & Behavioral</option>
                          <option value="system_design">System Design</option>
                          <option value="behavioral">Behavioral</option>
                          <option value="mixed">Mixed</option>
                        </select>
                      </div>

                      <div className="space-y-2">
                        <label className="text-sm font-medium">Number of Questions:</label>
                        <select 
                          value={questionCount} 
                          onChange={(e) => setQuestionCount(parseInt(e.target.value))}
                          className="w-full p-2 border rounded-md"
                        >
                          <option value={5}>5 Questions</option>
                          <option value={10}>10 Questions</option>
                          <option value={15}>15 Questions</option>
                          <option value={20}>20 Questions</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex gap-4">
                      <Button 
                        onClick={startInterview}
                        disabled={loading || selectedSkills.length === 0}
                        className="flex-1"
                      >
                        {loading ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Starting Interview...
                          </>
                        ) : (
                          <>
                            <Zap className="w-4 h-4 mr-2" />
                            Start Interview ({selectedSkills.length} skills selected)
                          </>
                        )}
                      </Button>
                      
                      <Button variant="outline" onClick={resetInterview}>
                        Reset
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}

              {interviewState === 'interview' && currentQuestion && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <span className="flex items-center gap-2">
                        <MessageSquare className="w-5 h-5" />
                        Interview in Progress
                      </span>
                      <Badge variant="outline">
                        Question {questionIndex + 1} of {questionCount}
                      </Badge>
                    </CardTitle>
                    <CardDescription>
                      Take your time and provide detailed answers
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {/* Progress Bar */}
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span>Progress</span>
                        <span>{Math.round(((questionIndex + 1) / questionCount) * 100)}%</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div 
                          className="bg-blue-500 h-2 rounded-full transition-all"
                          style={{ width: `${((questionIndex + 1) / questionCount) * 100}%` }}
                        />
                      </div>
                    </div>

                    {/* Current Question */}
                    <div className="space-y-4">
                      <div className="p-4 bg-blue-50 rounded-lg border-l-4 border-blue-500">
                        <h3 className="font-semibold text-blue-900 mb-2">
                          {currentQuestion.type?.toUpperCase()} - {currentQuestion.difficulty?.toUpperCase()}
                        </h3>
                        <p className="text-gray-800">{currentQuestion.question}</p>
                        {currentQuestion.skills_tested && (
                          <p className="text-sm text-gray-600 mt-2">
                            Skills tested: {currentQuestion.skills_tested.join(', ')}
                          </p>
                        )}
                      </div>

                      <Textarea
                        placeholder="Type your answer here..."
                        value={currentAnswer}
                        onChange={(e) => setCurrentAnswer(e.target.value)}
                        className="min-h-[200px]"
                        disabled={loading}
                      />

                      {evaluationResult && (
                        <motion.div
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="p-4 bg-green-50 rounded-lg border border-green-200"
                        >
                          <div className="flex items-center justify-between mb-3">
                            <h4 className="font-semibold text-green-900">AI Feedback</h4>
                            <Badge variant="outline" className="text-green-700">
                              Score: {evaluationResult.score}/100
                            </Badge>
                          </div>
                          
                          <div className="space-y-2 text-sm">
                            <p><strong>Overall:</strong> {evaluationResult.feedback.overall}</p>
                            
                            {evaluationResult.feedback.strengths.length > 0 && (
                              <p><strong>Strengths:</strong> {evaluationResult.feedback.strengths.join(', ')}</p>
                            )}
                            
                            {evaluationResult.feedback.improvements.length > 0 && (
                              <p><strong>Improvements:</strong> {evaluationResult.feedback.improvements.join(', ')}</p>
                            )}
                          </div>
                        </motion.div>
                      )}

                      <Button 
                        onClick={submitAnswer}
                        disabled={loading || !currentAnswer.trim() || evaluationResult}
                        className="w-full"
                      >
                        {loading ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Evaluating Answer...
                          </>
                        ) : evaluationResult ? (
                          <>
                            <CheckCircle className="w-4 h-4 mr-2" />
                            Moving to Next Question...
                          </>
                        ) : (
                          <>
                            <Zap className="w-4 h-4 mr-2" />
                            Submit Answer
                          </>
                        )}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}

              {interviewState === 'complete' && interviewReport && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <CheckCircle className="w-5 h-5 text-green-500" />
                      Interview Complete - Performance Report
                    </CardTitle>
                    <CardDescription>
                      Here's your comprehensive interview performance analysis
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {/* Overall Score */}
                    <div className="text-center p-6 bg-gradient-to-r from-blue-50 to-green-50 rounded-lg">
                      <div className="text-4xl font-bold text-blue-600 mb-2">
                        {Math.round(interviewReport.overall_score)}/100
                      </div>
                      <div className="text-2xl font-semibold text-gray-700 mb-2">
                        Grade: {interviewReport.grade}
                      </div>
                      <p className="text-gray-600">{interviewReport.summary}</p>
                    </div>

                    {/* Skill Breakdown */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      {Object.entries(interviewReport.skill_breakdown || {}).map(([skill, score]) => (
                        <div key={skill} className="text-center p-4 border rounded-lg">
                          <div className="text-2xl font-bold text-blue-600">{score}</div>
                          <div className="text-sm text-gray-600 capitalize">
                            {skill.replace(/_/g, ' ')}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Detailed Feedback */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-3">
                        <h3 className="text-lg font-semibold text-green-700">Strengths</h3>
                        <ul className="space-y-1">
                          {interviewReport.strengths.map((strength, index) => (
                            <li key={index} className="flex items-start gap-2 text-sm">
                              <CheckCircle className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                              {strength}
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="space-y-3">
                        <h3 className="text-lg font-semibold text-orange-700">Areas for Improvement</h3>
                        <ul className="space-y-1">
                          {interviewReport.weaknesses.map((weakness, index) => (
                            <li key={index} className="flex items-start gap-2 text-sm">
                              <AlertCircle className="w-4 h-4 text-orange-500 mt-0.5 flex-shrink-0" />
                              {weakness}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {/* Recommendations */}
                    <div className="space-y-3">
                      <h3 className="text-lg font-semibold text-blue-700">Recommendations</h3>
                      <ul className="space-y-2">
                        {interviewReport.recommendations.map((rec, index) => (
                          <li key={index} className="flex items-start gap-2 text-sm bg-blue-50 p-2 rounded">
                            <Sparkles className="w-4 h-4 text-blue-500 mt-0.5 flex-shrink-0" />
                            {rec}
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Next Steps */}
                    <div className="space-y-3">
                      <h3 className="text-lg font-semibold text-purple-700">Next Steps</h3>
                      <ul className="space-y-2">
                        {interviewReport.next_steps.map((step, index) => (
                          <li key={index} className="flex items-start gap-2 text-sm bg-purple-50 p-2 rounded">
                            <Zap className="w-4 h-4 text-purple-500 mt-0.5 flex-shrink-0" />
                            {step}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="flex gap-4 pt-4">
                      <Button onClick={resetInterview} className="flex-1">
                        <Brain className="w-4 h-4 mr-2" />
                        Take Another Interview
                      </Button>
                      <Button variant="outline" onClick={() => window.print()}>
                        <FileText className="w-4 h-4 mr-2" />
                        Print Report
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            {/* Dashboard Tab */}
            <TabsContent value="dashboard" className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center">
                      <Edit3 className="h-8 w-8 text-blue-500" />
                      <div className="ml-4">
                        <p className="text-2xl font-bold">{stats.totalStories}</p>
                        <p className="text-xs text-gray-500">Stories Improved</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                
                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center">
                      <Camera className="h-8 w-8 text-green-500" />
                      <div className="ml-4">
                        <p className="text-2xl font-bold">{stats.totalCaptions}</p>
                        <p className="text-xs text-gray-500">Captions Generated</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                
                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center">
                      <Bot className="h-8 w-8 text-purple-500" />
                      <div className="ml-4">
                        <p className="text-2xl font-bold">
                          {systemHealth?.available_models?.length || 0}
                        </p>
                        <p className="text-xs text-gray-500">AI Models</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                
                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center">
                      <Zap className="h-8 w-8 text-yellow-500" />
                      <div className="ml-4">
                        <p className="text-2xl font-bold">
                          {stats.totalStories + stats.totalCaptions}
                        </p>
                        <p className="text-xs text-gray-500">Total Generations</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <Button onClick={loadStats} variant="outline">
                <BarChart3 className="w-4 h-4 mr-2" />
                Refresh Statistics
              </Button>

              {/* Recent Activity */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Recent Stories</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {stats.stories.slice(0, 3).map((story) => (
                        <div key={story.id} className="text-sm border-l-2 border-blue-200 pl-3">
                          <p className="text-gray-600 truncate">
                            {story.original.substring(0, 50)}...
                          </p>
                          <p className="text-xs text-gray-400">
                            {story.action} • {new Date(story.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Recent Captions</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {stats.captions.slice(0, 3).map((caption) => (
                        <div key={caption.id} className="text-sm border-l-2 border-green-200 pl-3">
                          <p className="text-gray-600 truncate">
                            {caption.caption.substring(0, 50)}...
                          </p>
                          <p className="text-xs text-gray-400">
                            {caption.filename} • {new Date(caption.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>
      
      <Toaster />
    </div>
  );
};

export default App;