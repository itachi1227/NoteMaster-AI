import React, { useCallback, useState } from 'react';
import { FileData } from '../types';
// @ts-ignore
import * as mammoth from 'mammoth';
// @ts-ignore
import JSZip from 'jszip';
// @ts-ignore
import * as XLSX from 'xlsx';

interface FileUploadProps {
  onFilesSelected: (files: FileData[]) => void;
  isLoading: boolean;
  className?: string;
}

// Helpers for encoding
const encodeText = (str: string) => window.btoa(unescape(encodeURIComponent(str)));
const arrayBufferToBase64 = (buffer: ArrayBuffer) => {
  let binary = '';
  const bytes = new Uint8Array(buffer);
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
};

// --- Parsing Logic ---

const parseDocx = async (buffer: ArrayBuffer): Promise<string> => {
  try {
    const result = await mammoth.extractRawText({ arrayBuffer: buffer });
    return result.value || "";
  } catch (e) {
    console.error("Docx parse error", e);
    throw new Error("Word 解析失败");
  }
};

const parsePptx = async (buffer: ArrayBuffer): Promise<string> => {
  try {
    const zip = await JSZip.loadAsync(buffer);
    const slideFiles = Object.keys(zip.files).filter(name => name.match(/ppt\/slides\/slide\d+\.xml/));
    
    slideFiles.sort((a, b) => {
      const numA = parseInt(a.match(/slide(\d+)\.xml/)![1]);
      const numB = parseInt(b.match(/slide(\d+)\.xml/)![1]);
      return numA - numB;
    });

    let fullText = "";
    const parser = new DOMParser();

    for (const fileName of slideFiles) {
       const xmlContent = await zip.file(fileName)!.async("string");
       const doc = parser.parseFromString(xmlContent, "application/xml");
       const textNodes = doc.getElementsByTagName("a:t");
       let slideText = "";
       for (let i = 0; i < textNodes.length; i++) {
          slideText += textNodes[i].textContent + " ";
       }
       if (slideText.trim()) {
          fullText += `[Slide ${fileName}]: ${slideText}\n`;
       }
    }
    return fullText;
  } catch (e) {
    console.error("PPTX parse error", e);
    throw new Error("PPT 解析失败");
  }
};

const parseExcel = async (buffer: ArrayBuffer): Promise<string> => {
  try {
    const wb = XLSX.read(buffer, { type: 'array' });
    let fullText = "";
    wb.SheetNames.forEach((sheetName: string) => {
       const sheet = wb.Sheets[sheetName];
       const text = XLSX.utils.sheet_to_txt(sheet);
       fullText += `[Sheet: ${sheetName}]\n${text}\n`;
    });
    return fullText;
  } catch (e) {
    console.error("Excel parse error", e);
    throw new Error("Excel 解析失败");
  }
};

const FileUpload: React.FC<FileUploadProps> = ({ onFilesSelected, isLoading, className = "" }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const processFiles = useCallback(async (fileList: FileList) => {
    setError(null);
    const processedFiles: FileData[] = [];
    const errors: string[] = [];
    
    const processingPromises = Array.from(fileList).map(async (file) => {
      if (file.size > 20 * 1024 * 1024) { 
        errors.push(`${file.name} (超过20MB)`);
        return;
      }

      try {
        const arrayBuffer = await file.arrayBuffer();
        let fileData: FileData;
        
        const isDocx = file.name.endsWith('.docx');
        const isPptx = file.name.endsWith('.pptx');
        const isExcel = file.name.endsWith('.xlsx');
        const isText = file.type === 'text/plain' || file.name.endsWith('.md') || file.type === 'application/json' || file.name.endsWith('.txt');

        if (isDocx) {
          const text = await parseDocx(arrayBuffer);
          fileData = { name: file.name, mimeType: 'text/plain', data: encodeText(text) };
        } else if (isPptx) {
          const text = await parsePptx(arrayBuffer);
          fileData = { name: file.name, mimeType: 'text/plain', data: encodeText(text) };
        } else if (isExcel) {
          const text = await parseExcel(arrayBuffer);
          fileData = { name: file.name, mimeType: 'text/plain', data: encodeText(text) };
        } else if (isText) {
            const text = await file.text();
            fileData = { name: file.name, mimeType: 'text/plain', data: encodeText(text) };
        } else {
            // Treat as binary
            const base64 = arrayBufferToBase64(arrayBuffer);
            let mimeType = file.type;
            if (file.name.endsWith('.pdf')) mimeType = 'application/pdf';
            fileData = { name: file.name, mimeType: mimeType || 'application/octet-stream', data: base64 };
        }

        processedFiles.push(fileData);
      } catch (e: any) {
        console.error("Processing failed", e);
        errors.push(`${file.name} (${e.message || '处理失败'})`);
      }
    });

    await Promise.all(processingPromises);

    if (errors.length > 0) {
      setError(`部分文件导入失败: ${errors.join(", ")}`);
    }
    
    if (processedFiles.length > 0) {
      onFilesSelected(processedFiles);
    }
  }, [onFilesSelected]);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation(); // Important to prevent event bubbling
    setIsDragging(false);
    if (isLoading) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFiles(e.dataTransfer.files);
    }
  }, [processFiles, isLoading]);

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isLoading) setIsDragging(true);
  }, [isLoading]);

  const onDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processFiles(e.target.files);
    }
  };

  return (
    <div className={`w-full max-w-2xl mx-auto ${className}`}>
      <div
        onDrop={onDrop}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        className={`
          relative flex flex-col items-center justify-center w-full h-80 rounded-3xl border-2 border-dashed transition-all duration-300
          ${isDragging 
            ? 'border-primary bg-primary/10 scale-[1.02] shadow-xl' 
            : 'border-slate-300 bg-white hover:border-secondary hover:bg-slate-50'
          }
          ${isLoading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
        `}
      >
        <input
          type="file"
          multiple
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
          onChange={onInputChange}
          disabled={isLoading}
          accept=".pdf,.txt,.md,.json,.jpg,.png,.webp,.jpeg,.docx,.pptx,.xlsx"
        />
        
        <div className="flex flex-col items-center justify-center pt-5 pb-6 text-center px-4 pointer-events-none">
          <div className={`p-4 rounded-full mb-4 transition-colors ${isDragging ? 'bg-primary text-white' : 'bg-slate-100 text-slate-400'}`}>
            <svg className="w-10 h-10" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 20 16">
              <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 13h3a3 3 0 0 0 0-6h-.025A5.56 5.56 0 0 0 16 6.5 5.5 5.5 0 0 0 5.207 5.021C5.137 5.017 5.071 5 5 5a4 4 0 0 0 0 8h2.167M10 15V6m0 0L8 8m2-2 2 2"/>
            </svg>
          </div>
          <p className="mb-2 text-xl font-medium text-slate-700">
            {isLoading ? '正在分析...' : isDragging ? '释放以添加文件' : '拖入多个文件 或 点击上传'}
          </p>
          <p className="text-sm text-slate-500">
            支持同时上传 Word, PPT, Excel, PDF, TXT, 图片等
          </p>
          {error && <p className="mt-4 text-red-600 font-medium text-sm bg-red-50 px-4 py-2 rounded-lg border border-red-100 animate-fade-in">{error}</p>}
        </div>
      </div>
    </div>
  );
};

export default FileUpload;