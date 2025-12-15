
export interface MindMapNode {
  id: string;
  label: string;
  children?: MindMapNode[];
}

export interface QuizQuestion {
  id: number;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface VisualSummary {
  mainConcept: string;
  dimensions: {
    label: string;
    items: string[];
  }[];
}

export interface AnalysisResult {
  title: string;
  overview: string;
  keyPoints: string[];
  detailedAnalysis: string; // Markdown/HTML compatible string
  mindMap: MindMapNode;
  suggestedQuestions: string[];
  visualSummary: VisualSummary; // New field for the Info Graph
}

export interface FileData {
  name: string;
  mimeType: string;
  data: string; // Base64
}

export enum AppState {
  UPLOAD = 'UPLOAD',
  ANALYZING = 'ANALYZING',
  DASHBOARD = 'DASHBOARD',
}

export enum Tab {
  OVERVIEW = 'OVERVIEW',
  MINDMAP = 'MINDMAP',
  QUIZ = 'QUIZ',
}
