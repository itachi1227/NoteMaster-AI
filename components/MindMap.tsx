
import React, { useState } from 'react';
import { MindMapNode } from '../types';
import { Plus, Minus } from 'lucide-react';

interface MindMapProps {
  node: MindMapNode;
  depth?: number;
  isFirst?: boolean;
  isLast?: boolean;
  isRoot?: boolean;
}

const MindMap: React.FC<MindMapProps> = ({ 
  node, 
  depth = 0, 
  isFirst = false, 
  isLast = false, 
  isRoot = true 
}) => {
  const [expanded, setExpanded] = useState(true);
  const hasChildren = node.children && node.children.length > 0;

  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (hasChildren) {
      setExpanded(!expanded);
    }
  };

  // Modern Node Styling based on depth
  const getNodeStyles = (d: number) => {
    switch(d) {
      case 0: 
        return "bg-slate-900 text-white border-4 border-indigo-100 shadow-2xl text-lg font-bold px-8 py-4 rounded-2xl min-w-[160px]";
      case 1: 
        return "bg-white text-indigo-700 border-2 border-indigo-50 shadow-lg text-base font-semibold px-6 py-3 rounded-xl min-w-[140px]";
      case 2: 
        return "bg-indigo-50/80 text-slate-800 border border-indigo-100 shadow-sm text-sm font-medium px-5 py-2.5 rounded-lg";
      default: 
        return "bg-white text-slate-600 border border-slate-200 text-xs px-4 py-2 rounded-md hover:border-indigo-300 transition-colors";
    }
  };

  return (
    <div className="flex items-center">
      
      {/* Node Representation */}
      <div 
        onClick={handleToggle}
        className={`
          relative z-10 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl text-center select-none
          ${getNodeStyles(depth)}
          ${hasChildren ? 'cursor-pointer' : ''}
          ${!expanded && hasChildren ? 'ring-2 ring-indigo-200 ring-offset-2' : ''}
        `}
      >
        {/* Incoming Connection Dot (Left) - Not needed for Root */}
        {!isRoot && (
           <div className={`absolute -left-2 top-1/2 w-3 h-3 -mt-1.5 rounded-full border-2 border-white z-20 ${depth === 1 ? 'bg-indigo-500' : 'bg-slate-400'}`}></div>
        )}
        
        {node.label}

        {/* Outgoing Connection Toggle (Right) */}
        {hasChildren && (
           <div 
             onClick={handleToggle}
             className={`
               absolute -right-3 top-1/2 w-6 h-6 -mt-3 rounded-full flex items-center justify-center z-30 
               transition-all duration-200 shadow-sm cursor-pointer hover:scale-110
               ${expanded 
                 ? 'bg-white border border-indigo-200 text-indigo-500' 
                 : 'bg-indigo-500 border-2 border-white text-white'
               }
             `}
           >
             {expanded ? <Minus size={12} strokeWidth={3} /> : <Plus size={12} strokeWidth={3} />}
           </div>
        )}
      </div>

      {/* Children Container - Animated */}
      {hasChildren && (
        <div 
           className={`
             grid transition-all duration-500 ease-in-out
             ${expanded ? 'grid-cols-[1fr] opacity-100' : 'grid-cols-[0fr] opacity-0'}
           `}
        >
          <div className="overflow-hidden flex items-center min-h-[50px]">
             
             {/* Horizontal Spacer from Parent to Spine */}
             <div className="w-12 h-[2px] bg-indigo-300 flex-shrink-0"></div>

             {/* Vertical List of Children */}
             <div className="flex flex-col">
                {node.children!.map((child, idx) => {
                   const isChildFirst = idx === 0;
                   const isChildLast = idx === node.children!.length - 1;
                   const isOnlyChild = node.children!.length === 1;

                   return (
                     <div key={child.id || idx} className="flex items-center relative pl-0">
                        
                        {/* Connector Lines Logic */}
                        <div className="w-10 h-full flex items-center relative flex-shrink-0" aria-hidden="true">
                           
                           {/* 
                              1. Curve for Top Child (Up then Right) -> Looks like └ 
                              height: calc(50% + 1px) ensures the top edge of this box lands exactly 
                              on the visual centerline (offsetting the border-t width/2 logic).
                           */}
                           {!isOnlyChild && isChildFirst && (
                              <div className="absolute left-0 bottom-0 w-full h-[calc(50%+1px)] border-l-[2px] border-t-[2px] border-indigo-300 rounded-tl-xl"></div>
                           )}

                           {/* 
                              2. Curve for Bottom Child (Down then Right) -> Looks like ┌ 
                              height: calc(50% + 1px) ensures the bottom edge lands exactly 
                              on the visual centerline.
                           */}
                           {!isOnlyChild && isChildLast && (
                              <div className="absolute left-0 top-0 w-full h-[calc(50%+1px)] border-l-[2px] border-b-[2px] border-indigo-300 rounded-bl-xl"></div>
                           )}

                           {/* 3. Straight Vertical Line for Middle Children (T-Junction) */}
                           {!isOnlyChild && !isChildFirst && !isChildLast && (
                              <>
                                {/* Full vertical spine segment */}
                                <div className="absolute left-0 top-0 w-[2px] h-full bg-indigo-300"></div>
                                {/* Horizontal branch to node */}
                                <div className="absolute left-0 top-1/2 w-full h-[2px] bg-indigo-300 -mt-[1px]"></div>
                              </>
                           )}

                           {/* 4. Simple Straight Horizontal Line for Single Child */}
                           {isOnlyChild && (
                              <div className="absolute left-0 top-1/2 w-full h-[2px] bg-indigo-300 -mt-[1px]"></div>
                           )}

                        </div>

                        {/* Recursive Render with Spacing */}
                        <div className="py-3">
                          <MindMap 
                            node={child} 
                            depth={depth + 1} 
                            isFirst={isChildFirst} 
                            isLast={isChildLast} 
                            isRoot={false}
                          />
                        </div>
                     </div>
                   )
                })}
             </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MindMap;
