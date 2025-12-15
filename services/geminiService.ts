
import { GoogleGenAI, Type } from "@google/genai";
import { AnalysisResult, FileData, QuizQuestion } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// Helper to strip markdown code blocks if the model adds them to JSON
const cleanJSON = (text: string) => {
  const match = text.match(/```json([\s\S]*?)```/);
  if (match) return match[1];
  const matchB = text.match(/```([\s\S]*?)```/);
  if (matchB) return matchB[1];
  return text;
};

// Helper to decode Base64 to UTF-8 string
const decodeBase64ToText = (base64: string): string => {
  try {
    const binString = atob(base64);
    const bytes = Uint8Array.from(binString, (m) => m.codePointAt(0)!);
    return new TextDecoder().decode(bytes);
  } catch (e) {
    console.error("Failed to decode base64 text", e);
    return "";
  }
};

export const analyzeContent = async (files: FileData[]): Promise<AnalysisResult> => {
  const modelId = "gemini-2.5-flash"; 

  const parts = files.map(file => {
    // Determine if it's a text-based file that should be sent as text part
    const isText = file.mimeType.startsWith('text/') || file.mimeType === 'application/json';
    
    if (isText) {
      const textContent = decodeBase64ToText(file.data);
      if (textContent) {
        return { text: `文件名: ${file.name}\n内容:\n${textContent}` };
      }
    }

    // Default to inlineData for PDFs, Images, and Office Docs (Word/PPT/Excel)
    return {
      inlineData: {
        mimeType: file.mimeType,
        data: file.data
      }
    };
  });

  const prompt = `
    你是一个专业的学习助手。请分析提供的文件内容，并生成一个详细的学习指南。
    
    请输出纯净的 JSON 格式（不要使用 Markdown 代码块），包含以下字段：
    1. title: 给内容起一个简洁的标题。
    2. overview: 200字左右的内容摘要。
    3. keyPoints: 提取5-8个核心知识点（字符串数组）。
    4. detailedAnalysis: 对内容进行深入分析，识别重要概念和它们之间的联系。重要要求：请输出**纯文本**段落，**不要**包含任何 Markdown 格式。请使用自然语言分段。
    5. mindMap: 一个层级结构的思维导图对象。根节点是主题，children包含子节点。结构为 { id: string, label: string, children: [] }。请生成至少3层深度。
    6. suggestedQuestions: 基于内容生成3-5个值得思考的深度问题。
    7. visualSummary: 用于生成“知识信息图”的数据。结构为 { mainConcept: "核心主题词", dimensions: [{ label: "维度名称(如：背景/影响/关键数据)", items: ["要点1", "要点2"] }] }。请生成4个关键维度，每个维度2-3个要点。

    请确保所有输出内容使用简体中文。
  `;

  const response = await ai.models.generateContent({
    model: modelId,
    contents: {
      parts: [...parts, { text: prompt }]
    },
    config: {
      responseMimeType: "application/json",
    }
  });

  const text = response.text;
  if (!text) throw new Error("No response from Gemini");
  
  try {
    const jsonStr = cleanJSON(text);
    return JSON.parse(jsonStr) as AnalysisResult;
  } catch (e) {
    console.error("Failed to parse JSON", text);
    throw new Error("Analysis failed parsing.");
  }
};

export const generateQuiz = async (previousAnalysis: AnalysisResult): Promise<QuizQuestion[]> => {
  const modelId = "gemini-2.5-flash";

  const prompt = `
    基于以下的学习材料分析，生成 5 道单项选择题来测试用户的理解程度。
    
    分析概览: ${previousAnalysis.overview}
    重点: ${previousAnalysis.keyPoints.join(", ")}
    
    请返回 JSON 格式，是一个对象数组，每个对象包含：
    - id: 数字
    - question: 问题描述
    - options: 4个选项的字符串数组
    - correctIndex: 正确选项的索引 (0-3)
    - explanation: 为什么该选项是正确的解释

    请确保输出为简体中文。
  `;

  const response = await ai.models.generateContent({
    model: modelId,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.INTEGER },
            question: { type: Type.STRING },
            options: { type: Type.ARRAY, items: { type: Type.STRING } },
            correctIndex: { type: Type.INTEGER },
            explanation: { type: Type.STRING }
          },
          required: ["id", "question", "options", "correctIndex", "explanation"]
        }
      }
    }
  });

  const text = response.text;
  if (!text) throw new Error("No quiz generated");

  try {
    const jsonStr = cleanJSON(text);
    return JSON.parse(jsonStr) as QuizQuestion[];
  } catch (e) {
    console.error("Failed to parse Quiz JSON", text);
    return [];
  }
};
