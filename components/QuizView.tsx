import React, { useState } from 'react';
import { QuizQuestion } from '../types';
import { Trophy, Medal, Star } from 'lucide-react';

interface QuizViewProps {
  questions: QuizQuestion[];
}

const QuizView: React.FC<QuizViewProps> = ({ questions }) => {
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [score, setScore] = useState(0);

  const currentQuestion = questions[currentQuestionIdx];

  const handleOptionSelect = (index: number) => {
    if (showResult) return; // Prevent changing after result is shown
    setSelectedOption(index);
  };

  const handleNext = () => {
    if (selectedOption === currentQuestion.correctIndex) {
      setScore(s => s + 1);
    }
    
    // Briefly show explanation then move
    setShowResult(true);
  };

  const handleContinue = () => {
    if (currentQuestionIdx < questions.length - 1) {
      setCurrentQuestionIdx(p => p + 1);
      setSelectedOption(null);
      setShowResult(false);
    } else {
      // End of quiz
      setCurrentQuestionIdx(p => p + 1);
    }
  };

  if (currentQuestionIdx >= questions.length) {
    const isPerfect = score === questions.length;
    
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-center animate-fade-in relative overflow-hidden">
        {isPerfect && (
          <div className="absolute inset-0 pointer-events-none">
            {/* Simple confetti dots */}
            <div className="absolute top-10 left-1/4 w-3 h-3 bg-red-400 rounded-full animate-bounce delay-75"></div>
            <div className="absolute top-20 right-1/4 w-3 h-3 bg-blue-400 rounded-full animate-bounce delay-150"></div>
            <div className="absolute top-1/2 left-10 w-4 h-4 bg-yellow-400 rounded-full animate-pulse"></div>
            <div className="absolute top-1/3 right-10 w-2 h-2 bg-green-400 rounded-full animate-ping"></div>
          </div>
        )}
        
        <div className={`w-32 h-32 rounded-full flex items-center justify-center mb-6 shadow-xl ${isPerfect ? 'bg-gradient-to-br from-yellow-200 to-yellow-500' : 'bg-slate-100'}`}>
          {isPerfect ? (
            <Trophy className="w-16 h-16 text-white animate-scale-in" />
          ) : score > questions.length / 2 ? (
            <Medal className="w-16 h-16 text-indigo-500" />
          ) : (
            <Star className="w-16 h-16 text-slate-400" />
          )}
        </div>

        <h2 className="text-3xl font-bold text-slate-800 mb-2">
          {isPerfect ? '太棒了！全对达成！' : '测试完成!'}
        </h2>
        
        <p className="text-lg text-slate-600 mb-8">
          你的得分: <span className={`font-bold text-2xl ${isPerfect ? 'text-yellow-600' : 'text-primary'}`}>{score}</span> / {questions.length}
        </p>

        {isPerfect && (
           <div className="mb-8 px-6 py-3 bg-yellow-50 border border-yellow-200 rounded-xl text-yellow-800 font-medium flex items-center animate-pulse">
             <Medal className="w-5 h-5 mr-2" />
             恭喜你获得「知识大师」成就徽章！
           </div>
        )}

        <button 
          onClick={() => {
            setCurrentQuestionIdx(0);
            setScore(0);
            setShowResult(false);
            setSelectedOption(null);
          }}
          className="px-8 py-3 bg-primary text-white rounded-xl shadow-lg hover:bg-indigo-700 transition transform hover:scale-105"
        >
          重新测试
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto py-6 px-4">
      <div className="flex justify-between items-center mb-6">
        <span className="text-sm font-semibold text-slate-500 uppercase tracking-wide">
          随堂测验
        </span>
        <div className="flex items-center space-x-2">
           <span className="text-xs font-bold text-slate-400">正确率: {Math.round((score / Math.max(1, currentQuestionIdx)) * 100)}%</span>
           <span className="px-3 py-1 bg-slate-100 rounded-full text-xs font-medium text-slate-600">
             {currentQuestionIdx + 1} / {questions.length}
           </span>
        </div>
      </div>

      <div className="mb-8 min-h-[100px]">
        <h3 className="text-xl font-bold text-slate-900 leading-relaxed">
          {currentQuestion.question}
        </h3>
      </div>

      <div className="space-y-3 mb-8">
        {currentQuestion.options.map((option, idx) => {
          let optionClass = "border-slate-200 hover:border-secondary hover:bg-slate-50";
          
          if (showResult) {
            if (idx === currentQuestion.correctIndex) {
              optionClass = "border-green-500 bg-green-50 text-green-700";
            } else if (idx === selectedOption) {
              optionClass = "border-red-300 bg-red-50 text-red-700";
            } else {
              optionClass = "border-slate-100 opacity-60";
            }
          } else if (selectedOption === idx) {
            optionClass = "border-primary bg-indigo-50 text-primary ring-1 ring-primary";
          }

          return (
            <button
              key={idx}
              onClick={() => handleOptionSelect(idx)}
              disabled={showResult}
              className={`w-full text-left p-4 rounded-xl border-2 transition-all duration-200 flex items-start ${optionClass}`}
            >
              <span className={`w-6 h-6 rounded-full border flex-shrink-0 mr-3 flex items-center justify-center text-xs font-bold
                 ${selectedOption === idx || (showResult && idx === currentQuestion.correctIndex) ? 'border-current' : 'border-slate-300 text-slate-400'}
              `}>
                {String.fromCharCode(65 + idx)}
              </span>
              <span className="pt-0.5">{option}</span>
            </button>
          );
        })}
      </div>

      {showResult && (
        <div className="mb-6 p-4 bg-blue-50 border border-blue-100 rounded-lg text-blue-800 animate-fade-in-up">
          <p className="font-semibold mb-1 flex items-center"><Star className="w-4 h-4 mr-1 fill-current"/> 解析：</p>
          <p className="text-sm opacity-90">{currentQuestion.explanation}</p>
        </div>
      )}

      <div className="flex justify-end">
        {!showResult ? (
          <button
            onClick={handleNext}
            disabled={selectedOption === null}
            className="px-6 py-2 bg-primary text-white rounded-lg shadow-md hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            提交答案
          </button>
        ) : (
           <button
            onClick={handleContinue}
            className="px-6 py-2 bg-slate-800 text-white rounded-lg shadow-md hover:bg-slate-900 transition flex items-center"
          >
            {currentQuestionIdx === questions.length - 1 ? '查看结果' : '下一题'}
            <svg className="w-4 h-4 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3"/></svg>
          </button>
        )}
      </div>
    </div>
  );
};

export default QuizView;