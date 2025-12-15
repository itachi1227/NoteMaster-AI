import React, { useState, useRef, useEffect } from 'react';
import { BookOpen, BrainCircuit, GraduationCap, LayoutDashboard, Loader2, Sparkles, FileText, ChevronLeft, Link as LinkIcon, Plus, Download, Play, HelpCircle, Info, X } from 'lucide-react';
import html2canvas from 'html2canvas';

import { AppState, Tab, FileData, AnalysisResult, QuizQuestion } from './types';
import { analyzeContent, generateQuiz } from './services/geminiService';
import FileUpload from './components/FileUpload';
import MindMap from './components/MindMap';
import QuizView from './components/QuizView';
import InfoGraph from './components/InfoGraph';

// Helper to safely encode Unicode strings (like Chinese) to Base64
const utf8_to_b64 = (str: string) => {
  return window.btoa(unescape(encodeURIComponent(str)));
};

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>(AppState.UPLOAD);
  const [activeTab, setActiveTab] = useState<Tab>(Tab.OVERVIEW);
  const [files, setFiles] = useState<FileData[]>([]);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [quiz, setQuiz] = useState<QuizQuestion[] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDragOverlayOpen, setIsDragOverlayOpen] = useState(false);

  // We use this ref to capture the content wrapper inside the scroll view
  const mindMapContentRef = useRef<HTMLDivElement>(null);

  // Global Drag and Drop handlers
  useEffect(() => {
    const handleDragEnter = (e: DragEvent) => {
      e.preventDefault();
      // Only show overlay if we have files in drag data
      if (e.dataTransfer?.types.includes('Files') && appState === AppState.DASHBOARD && !isLoading) {
        setIsDragOverlayOpen(true);
      }
    };

    window.addEventListener('dragenter', handleDragEnter);
    return () => window.removeEventListener('dragenter', handleDragEnter);
  }, [appState, isLoading]);


  const handleFilesSelected = async (selectedFiles: FileData[]) => {
    setIsDragOverlayOpen(false);
    // Append new files to existing ones
    const updatedFiles = [...files, ...selectedFiles];
    setFiles(updatedFiles);
    startAnalysis(updatedFiles);
  };

  const handleUrlSubmit = () => {
    if (!urlInput.trim()) return;
    
    try {
      // Create a "file" from the URL/Text
      // Properly encode UTF-8 text to Base64
      const newFile: FileData = {
        name: urlInput.startsWith('http') ? new URL(urlInput).hostname : '文本输入',
        mimeType: 'text/plain',
        data: utf8_to_b64(urlInput) 
      };

      const updatedFiles = [...files, newFile];
      setFiles(updatedFiles);
      startAnalysis(updatedFiles);
      setUrlInput('');
      setShowUrlInput(false);
    } catch (e) {
      setErrorMessage("文本编码失败，请重试");
    }
  };

  const startAnalysis = async (filesToAnalyze: FileData[]) => {
    setAppState(AppState.ANALYZING);
    setIsLoading(true);
    setLoadingMessage('正在阅读内容并构建知识图谱...');
    setErrorMessage(null);

    try {
      const result = await analyzeContent(filesToAnalyze);
      setAnalysis(result);
      setAppState(AppState.DASHBOARD);
      
      // Generate quiz in background
      generateQuiz(result).then(q => setQuiz(q)).catch(console.error);
      
    } catch (error: any) {
      console.error(error);
      setErrorMessage(error.message || "分析失败，请重试。");
      // If we failed, go back to UPLOAD state, but keep files so user can try again or remove bad ones?
      // For now, simple error shows in UPLOAD state
      setAppState(AppState.UPLOAD);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownloadMindMap = async () => {
    if (mindMapContentRef.current) {
      try {
        const element = mindMapContentRef.current;
        
        const canvas = await html2canvas(element, {
          backgroundColor: '#ffffff',
          scale: 2, // Higher resolution
          useCORS: true,
          logging: false,
          width: element.scrollWidth + 40,
          height: element.scrollHeight + 40,
          x: -20,
          y: -20
        });
        
        const link = document.createElement('a');
        link.download = `mindmap-${analysis?.title || 'notemaster'}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
      } catch (e) {
        console.error("Failed to download image", e);
      }
    }
  };

  const resetSession = () => {
    if (window.confirm("确定要清空当前所有内容并重新开始吗？")) {
      setAppState(AppState.UPLOAD);
      setFiles([]);
      setAnalysis(null);
      setQuiz(null);
      setActiveTab(Tab.OVERVIEW);
      setErrorMessage(null);
    }
  };

  const addContent = () => {
    // Switch to upload mode but keep existing files
    setAppState(AppState.UPLOAD);
    setErrorMessage(null);
    setShowUrlInput(false);
  };

  const cancelUpload = () => {
    // Go back to dashboard if we have analysis
    if (analysis) {
      setAppState(AppState.DASHBOARD);
    }
  };

  const renderContent = () => {
    if (!analysis) return null;

    switch (activeTab) {
      case Tab.OVERVIEW:
        return (
          <div className="space-y-6 animate-fade-in pb-12">
            
            {/* 1. Core Overview Card */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
              <h3 className="text-lg font-semibold text-slate-800 mb-3 flex items-center">
                <Sparkles className="w-5 h-5 text-yellow-500 mr-2" /> 核心概览
              </h3>
              <p className="text-slate-600 leading-relaxed text-lg">{analysis.overview}</p>
            </div>

            {/* 2. Key Points & Deep Analysis */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left Column: Key Points */}
              <div className="lg:col-span-2 space-y-6">
                
                {/* Visual Info Graph Section (New) */}
                {analysis.visualSummary && (
                   <InfoGraph data={analysis.visualSummary} title={analysis.title} />
                )}

                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
                  <h3 className="text-lg font-semibold text-slate-800 mb-4">重点摘要</h3>
                  <div className="space-y-3">
                    {analysis.keyPoints.map((point, i) => (
                      <div key={i} className="flex items-start p-4 bg-slate-50 rounded-xl border border-slate-100 hover:border-secondary/30 transition-colors">
                        <span className="flex-shrink-0 w-6 h-6 bg-primary text-white rounded-full flex items-center justify-center text-xs font-bold mr-3 mt-0.5 shadow-sm">
                          {i + 1}
                        </span>
                        <span className="text-slate-700 font-medium">{point}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
                   <h3 className="text-lg font-semibold text-slate-800 mb-4">深度解析</h3>
                   <div className="prose prose-slate max-w-none text-slate-600">
                     {analysis.detailedAnalysis.split('\n').map((line, i) => (
                       line.trim() && <p key={i} className="mb-4 leading-relaxed">{line}</p>
                     ))}
                   </div>
                </div>
              </div>

              {/* Right Column: Sidebar Widgets */}
              <div className="lg:col-span-1 space-y-6">
                 
                 {/* Visual Audio Overview Card (Mock) */}
                 <div className="bg-slate-900 text-white p-6 rounded-2xl shadow-lg relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-10">
                       <BrainCircuit className="w-24 h-24" />
                    </div>
                    <h3 className="text-lg font-semibold mb-1 z-10 relative">音频概览</h3>
                    <p className="text-slate-400 text-sm mb-6 z-10 relative">深入探讨 • 两位主持人</p>
                    
                    <div className="flex items-center justify-between mb-2">
                       <button className="w-12 h-12 rounded-full bg-white text-slate-900 flex items-center justify-center hover:scale-105 transition-transform">
                          <Play className="w-5 h-5 ml-1 fill-current" />
                       </button>
                       <div className="flex-1 mx-4 h-8 flex items-center space-x-1">
                          {/* Fake waveform visualization */}
                          {[40, 60, 30, 80, 50, 90, 40, 60, 20, 70, 50, 30].map((h, i) => (
                             <div key={i} className="w-1 bg-slate-500 rounded-full animate-pulse" style={{height: `${h}%`, animationDelay: `${i * 0.1}s`}}></div>
                          ))}
                       </div>
                       <span className="text-xs font-mono text-slate-400">生成中...</span>
                    </div>
                 </div>

                 {/* Suggested Questions / FAQ */}
                 <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
                    <h3 className="text-lg font-semibold text-slate-800 mb-4 flex items-center">
                       <HelpCircle className="w-5 h-5 text-secondary mr-2" /> 延伸思考
                    </h3>
                    <div className="space-y-3">
                       {analysis.suggestedQuestions && analysis.suggestedQuestions.length > 0 ? (
                         analysis.suggestedQuestions.map((q, i) => (
                           <div key={i} className="p-3 bg-indigo-50/50 border border-indigo-100 rounded-lg text-sm text-indigo-900 font-medium cursor-pointer hover:bg-indigo-50 transition-colors">
                              {q}
                           </div>
                         ))
                       ) : (
                         <div className="text-slate-400 text-sm italic">正在分析潜在问题...</div>
                       )}
                    </div>
                 </div>

                 {/* Tags */}
                 <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
                    <h3 className="text-lg font-semibold text-slate-800 mb-4 flex items-center">
                       <Info className="w-5 h-5 text-slate-400 mr-2" /> 知识标签
                    </h3>
                    <div className="flex flex-wrap gap-2">
                       {analysis.keyPoints.slice(0, 5).map((kp, i) => {
                          const tag = kp.length > 8 ? kp.substring(0, 8) + '...' : kp;
                          return (
                            <span key={i} className="px-3 py-1 bg-slate-100 text-slate-600 rounded-full text-xs font-medium border border-slate-200">
                              #{tag}
                            </span>
                          )
                       })}
                       <span className="px-3 py-1 bg-slate-50 text-slate-400 rounded-full text-xs border border-dashed border-slate-300">
                         + 更多
                       </span>
                    </div>
                 </div>

              </div>
            </div>
          </div>
        );
      
      case Tab.MINDMAP:
        return (
          <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-100 animate-fade-in relative flex flex-col h-[750px]">
             <div className="flex items-center justify-between mb-6 pb-2 border-b border-slate-100">
                <h3 className="text-lg font-semibold text-slate-800 flex items-center">
                  <BrainCircuit className="w-5 h-5 text-primary mr-2" /> 知识图谱
                </h3>
                <button 
                  onClick={handleDownloadMindMap}
                  className="flex items-center px-4 py-2 bg-indigo-50 hover:bg-indigo-100 text-primary rounded-lg text-sm font-medium transition border border-indigo-100"
                >
                  <Download className="w-4 h-4 mr-2" />
                  保存长图
                </button>
            </div>
            
            <div className="flex-1 overflow-auto bg-slate-50/50 rounded-xl border border-slate-100 p-8 relative">
               <div ref={mindMapContentRef} className="min-w-max min-h-full inline-block p-16 bg-white rounded-xl">
                 <div className="flex justify-center">
                    <MindMap node={analysis.mindMap} />
                 </div>
               </div>
            </div>
          </div>
        );

      case Tab.QUIZ:
        return (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 min-h-[500px] animate-fade-in">
            {quiz ? (
              <QuizView questions={quiz} />
            ) : (
              <div className="flex flex-col items-center justify-center h-96">
                <Loader2 className="w-8 h-8 text-primary animate-spin mb-4" />
                <p className="text-slate-500 font-medium">正在根据学习内容生成专属测验...</p>
              </div>
            )}
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="flex h-screen bg-[#F0F4F9] text-slate-800 font-sans selection:bg-primary/20 relative">
      
      {/* Global Drag Overlay */}
      {isDragOverlayOpen && (
        <div 
          className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-10 animate-fade-in"
          onDragLeave={(e) => {
            if (e.relatedTarget === null) {
              setIsDragOverlayOpen(false);
            }
          }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
             e.preventDefault();
             // FileUpload inside will handle the drop, but we need to ensure the overlay doesn't block it
             // Actually, simplest is to let FileUpload handle it, but we need to close overlay if dropped outside?
             // No, just putting FileUpload centered is enough.
          }}
        >
          <div className="bg-white p-8 rounded-3xl shadow-2xl max-w-3xl w-full relative">
             <button 
               onClick={() => setIsDragOverlayOpen(false)}
               className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full"
             >
               <X className="w-6 h-6" />
             </button>
             <h2 className="text-2xl font-bold text-center mb-6 text-slate-800">添加到当前知识库</h2>
             <FileUpload onFilesSelected={handleFilesSelected} isLoading={isLoading} />
          </div>
        </div>
      )}

      {/* Sidebar - Only visible in Dashboard mode */}
      {appState === AppState.DASHBOARD && (
        <aside className="w-72 bg-white border-r border-slate-200 flex flex-col hidden md:flex z-10 shadow-[4px_0_24px_rgba(0,0,0,0.02)]">
          <div className="p-6 border-b border-slate-100 flex items-center">
             <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center text-white font-bold mr-3 shadow-lg shadow-primary/30">
               N
             </div>
             <span className="font-bold text-xl tracking-tight text-slate-900">NoteMaster</span>
          </div>
          
          <div className="p-5 flex-1 overflow-y-auto">
            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">学习资料 ({files.length})</div>
            <div className="space-y-2 mb-6 max-h-[200px] overflow-y-auto">
              {files.map((f, i) => (
                <div key={i} className="flex items-center px-3 py-2.5 text-sm text-slate-700 rounded-lg bg-slate-50 border border-slate-100 group hover:border-primary/30 transition-all">
                  <div className="w-8 h-8 rounded-full bg-white border border-slate-200 flex items-center justify-center mr-3 flex-shrink-0 text-slate-500">
                    <FileText className="w-4 h-4" />
                  </div>
                  <span className="truncate font-medium">{f.name}</span>
                </div>
              ))}
              <button onClick={addContent} className="w-full flex items-center justify-center px-3 py-2 text-sm text-primary border border-dashed border-primary/30 rounded-lg hover:bg-primary/5 transition-colors mt-2">
                <Plus className="w-4 h-4 mr-2" /> 添加更多内容
              </button>
            </div>

            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 mt-8">工具箱</div>
            <nav className="space-y-1">
              <button
                onClick={() => setActiveTab(Tab.OVERVIEW)}
                className={`w-full flex items-center px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${
                  activeTab === Tab.OVERVIEW ? 'bg-primary/10 text-primary shadow-sm' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <LayoutDashboard className={`w-5 h-5 mr-3 ${activeTab === Tab.OVERVIEW ? 'text-primary' : 'text-slate-400'}`} />
                知识概览
              </button>
              <button
                onClick={() => setActiveTab(Tab.MINDMAP)}
                className={`w-full flex items-center px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${
                  activeTab === Tab.MINDMAP ? 'bg-primary/10 text-primary shadow-sm' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <BrainCircuit className={`w-5 h-5 mr-3 ${activeTab === Tab.MINDMAP ? 'text-primary' : 'text-slate-400'}`} />
                思维导图
              </button>
              <button
                onClick={() => setActiveTab(Tab.QUIZ)}
                className={`w-full flex items-center px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${
                  activeTab === Tab.QUIZ ? 'bg-primary/10 text-primary shadow-sm' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <GraduationCap className={`w-5 h-5 mr-3 ${activeTab === Tab.QUIZ ? 'text-primary' : 'text-slate-400'}`} />
                随堂测验
              </button>
            </nav>
          </div>
        </aside>
      )}

      {/* Main Area */}
      <main className="flex-1 flex flex-col h-full overflow-hidden relative">
        
        {/* Mobile Header */}
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 flex-shrink-0 md:hidden">
          <span className="font-bold text-lg text-primary">NoteMaster</span>
           {appState === AppState.DASHBOARD && (
             <button onClick={resetSession} className="text-sm text-slate-500 font-medium">清空</button>
           )}
        </header>

        {/* Desktop Header (Title Bar in Dashboard) */}
        {appState === AppState.DASHBOARD && (
           <header className="h-20 bg-white/80 backdrop-blur-md border-b border-slate-200 flex items-center justify-between px-10 flex-shrink-0 hidden md:flex sticky top-0 z-20">
             <div>
                <h1 className="text-2xl font-bold text-slate-800 truncate max-w-2xl">
                  {analysis?.title || '未命名学习会话'}
                </h1>
                <p className="text-xs text-slate-500 mt-1">AI 学习助手已准备就绪</p>
             </div>
             
             <div className="flex space-x-3">
                <button 
                  onClick={resetSession} 
                  className="px-4 py-2 text-sm text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors font-medium"
                >
                  清空会话
                </button>
             </div>
           </header>
        )}

        <div className="flex-1 overflow-y-auto p-4 md:p-10 scroll-smooth">
          
          {appState === AppState.UPLOAD && (
            <div className="flex flex-col items-center justify-center min-h-[85vh] animate-fade-in-up">
              <div className="text-center mb-10 max-w-2xl px-4">
                <div className="inline-flex items-center justify-center p-4 bg-white rounded-2xl shadow-xl shadow-indigo-100 mb-8 ring-1 ring-slate-100">
                   <BookOpen className="w-12 h-12 text-primary" />
                </div>
                
                {files.length > 0 ? (
                  <>
                    <h1 className="text-4xl font-extrabold text-slate-900 mb-4 tracking-tight">
                      添加更多内容
                    </h1>
                    <p className="text-lg text-slate-600 mb-8 max-w-lg mx-auto">
                      当前已有 {files.length} 个文件。上传新文件将重新生成综合分析。
                    </p>
                  </>
                ) : (
                  <>
                    <h1 className="text-4xl md:text-6xl font-extrabold text-slate-900 mb-6 tracking-tight leading-tight">
                      将您的笔记转化为<br/><span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-purple-600">超级知识库</span>
                    </h1>
                    <p className="text-lg md:text-xl text-slate-600 mb-8 max-w-lg mx-auto">
                      上传课件、论文或提供网页链接，AI 将为您生成深度摘要、思维导图和互动测验。
                    </p>
                  </>
                )}

                <div className="flex justify-center space-x-4 mb-8">
                   <button 
                      onClick={() => { setShowUrlInput(false); setErrorMessage(null); }}
                      className={`px-6 py-2 rounded-full font-medium transition-all ${!showUrlInput ? 'bg-slate-900 text-white shadow-lg' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
                   >
                     上传文件
                   </button>
                   <button 
                      onClick={() => { setShowUrlInput(true); setErrorMessage(null); }}
                      className={`px-6 py-2 rounded-full font-medium transition-all ${showUrlInput ? 'bg-slate-900 text-white shadow-lg' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
                   >
                     粘贴文本/链接
                   </button>
                </div>

                {files.length > 0 && (
                   <button 
                     onClick={cancelUpload}
                     className="mb-8 text-sm text-slate-500 hover:text-slate-800 underline underline-offset-4"
                   >
                     返回知识库
                   </button>
                )}

                {errorMessage && (
                  <div className="mb-6 p-3 bg-red-50 text-red-600 rounded-lg text-sm border border-red-100 max-w-md mx-auto">
                    {errorMessage}
                  </div>
                )}
              </div>

              {showUrlInput ? (
                <div className="w-full max-w-2xl bg-white p-8 rounded-3xl shadow-xl border border-slate-100 animate-fade-in">
                   <h3 className="text-lg font-semibold mb-4 text-slate-800">输入文本或链接内容</h3>
                   <textarea
                     value={urlInput}
                     onChange={(e) => setUrlInput(e.target.value)}
                     placeholder="请在此粘贴文章内容、笔记文本或网页的正文内容..."
                     className="w-full h-48 p-4 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary/50 focus:border-primary outline-none resize-none text-slate-700"
                   />
                   <div className="mt-4 flex justify-between items-center">
                      <span className="text-xs text-slate-500">支持 Markdown 或纯文本</span>
                      <button 
                        onClick={handleUrlSubmit}
                        disabled={!urlInput.trim()}
                        className="px-6 py-2.5 bg-primary text-white rounded-xl font-medium shadow-md hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                      >
                        添加到分析
                      </button>
                   </div>
                </div>
              ) : (
                <FileUpload onFilesSelected={handleFilesSelected} isLoading={false} />
              )}
            </div>
          )}

          {appState === AppState.ANALYZING && (
            <div className="flex flex-col items-center justify-center h-[70vh]">
              <div className="relative mb-8">
                <div className="w-24 h-24 rounded-full border-4 border-slate-100 border-t-primary animate-spin"></div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <Sparkles className="w-8 h-8 text-primary animate-pulse" />
                </div>
              </div>
              <h2 className="text-2xl font-bold text-slate-800 mb-3">{loadingMessage}</h2>
              <p className="text-slate-500 text-sm max-w-md text-center">
                 正在综合分析 {files.length} 个文件内容，构建全新的知识图谱...
              </p>
              <div className="flex space-x-2 text-slate-500 mt-6">
                <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{animationDelay: '0s'}}></div>
                <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
                <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{animationDelay: '0.4s'}}></div>
              </div>
            </div>
          )}

          {appState === AppState.DASHBOARD && (
             <div className="max-w-6xl mx-auto pb-10">
               {renderContent()}
             </div>
          )}

        </div>
      </main>
    </div>
  );
};

export default App;