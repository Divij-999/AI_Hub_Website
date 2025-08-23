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
  Activity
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
            <TabsList className="grid w-full grid-cols-3 mb-8">
              <TabsTrigger value="story" className="flex items-center gap-2">
                <Edit3 className="w-4 h-4" />
                Story Improver
              </TabsTrigger>
              <TabsTrigger value="caption" className="flex items-center gap-2">
                <Camera className="w-4 h-4" />
                Image Caption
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