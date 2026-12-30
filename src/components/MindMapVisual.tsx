import React from 'react';
import type { MindMapBranch } from '../types/course';

interface MindMapVisualProps {
  centralNode: string;
  branches: MindMapBranch[];
}

export function MindMapVisual({ centralNode, branches }: MindMapVisualProps) {
  return (
    <div className="bg-canvas/70 border border-line rounded-xl p-6 overflow-x-auto">
      <div className="min-w-[680px] flex flex-col items-center gap-6">
        {/* Central Topic Node */}
        <div className="px-6 py-3.5 rounded-lg bg-navy-900 text-white text-center max-w-md border border-navy-950">
          <p className="text-[10px] font-medium text-navy-100">Core Concept</p>
          <p className="font-display text-lg font-semibold leading-snug mt-0.5">{centralNode}</p>
        </div>

        {/* Vertical Stem */}
        <div className="w-px h-5 bg-line-strong -my-6" />

        {/* Horizontal Connector Line */}
        <div className="w-full relative pt-5">
          <div className="absolute top-0 left-[8%] right-[8%] h-px bg-line-strong" />
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
            {branches.map((branch, idx) => (
              <div key={`${branch.label}_${idx}`} className="relative flex flex-col items-center">
                <div className="w-px h-5 bg-line-strong absolute -top-5 left-1/2 -translate-x-1/2" />
                <div className="w-full h-full bg-surface border border-line rounded-lg p-4 flex flex-col">
                  <h4 className="text-xs font-semibold text-crimson-700 pb-2 mb-2.5 border-b border-line">
                    {branch.label}
                  </h4>
                  <ul className="space-y-1.5 text-xs text-ink leading-relaxed">
                    {branch.children.map((child, cIdx) => (
                      <li key={cIdx} className="flex items-start gap-2">
                        <span className="text-navy-900 font-mono-tabular text-[10px] mt-0.5 shrink-0">
                          {idx + 1}.{cIdx + 1}
                        </span>
                        <span>{child}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
