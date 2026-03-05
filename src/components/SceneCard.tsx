import React from 'react';
import { Scene } from '../types';
import { Loader2, Film, Mic, Play, CheckCircle, AlertCircle, Download } from 'lucide-react';

interface SceneCardProps {
  scene: Scene;
  index: number;
  onUpdatePrompt: (id: string, prompt: string) => void;
  onUpdateNarration: (id: string, narration: string) => void;
}

export const SceneCard: React.FC<SceneCardProps> = ({ scene, index, onUpdatePrompt, onUpdateNarration }) => {
  const handleDownload = () => {
    if (!scene.videoBlobUrl) return;
    const a = document.createElement('a');
    a.href = scene.videoBlobUrl;
    a.download = `scene-${index + 1}.mp4`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex flex-col gap-4 relative overflow-hidden">
      <div className="flex items-center justify-between">
        <h3 className="text-zinc-100 font-semibold text-lg">Scene {index + 1}</h3>
        <div className="flex items-center gap-3">
          {scene.status === 'done' && scene.videoBlobUrl && (
            <button 
              onClick={handleDownload}
              className="text-zinc-400 hover:text-white transition-colors flex items-center gap-1.5 text-xs font-medium bg-zinc-800 hover:bg-zinc-700 px-2.5 py-1 rounded-full"
              title="Download Video"
            >
              <Download size={12} /> Download
            </button>
          )}
          <StatusBadge status={scene.status} />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-zinc-400 text-xs font-medium uppercase tracking-wider flex items-center gap-2">
          <Film size={14} /> Visual Prompt
        </label>
        <textarea
          className="bg-zinc-950 border border-zinc-800 rounded-lg p-3 text-sm text-zinc-300 focus:outline-none focus:border-indigo-500 transition-colors resize-none h-24"
          value={scene.visualPrompt}
          onChange={(e) => onUpdatePrompt(scene.id, e.target.value)}
          disabled={scene.status !== 'idle' && scene.status !== 'error'}
        />
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-zinc-400 text-xs font-medium uppercase tracking-wider flex items-center gap-2">
          <Mic size={14} /> Dialogue / Narration
        </label>
        <textarea
          className="bg-zinc-950 border border-zinc-800 rounded-lg p-3 text-sm text-zinc-300 focus:outline-none focus:border-indigo-500 transition-colors resize-none h-16"
          value={scene.narration}
          onChange={(e) => onUpdateNarration(scene.id, e.target.value)}
          disabled={scene.status !== 'idle' && scene.status !== 'error'}
          placeholder="What the character says..."
        />
      </div>

      {scene.error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-xs text-red-400 flex items-start gap-2">
          <AlertCircle size={14} className="mt-0.5 shrink-0" />
          <p>{scene.error}</p>
        </div>
      )}
    </div>
  );
};

const StatusBadge = ({ status }: { status: Scene['status'] }) => {
  switch (status) {
    case 'idle':
      return <span className="bg-zinc-800 text-zinc-400 text-xs px-2 py-1 rounded-full font-medium">Ready</span>;
    case 'generating':
      return (
        <span className="bg-indigo-500/20 text-indigo-400 text-xs px-2 py-1 rounded-full font-medium flex items-center gap-1.5">
          <Loader2 size={12} className="animate-spin" /> Generating
        </span>
      );
    case 'done':
      return (
        <span className="bg-emerald-500/20 text-emerald-400 text-xs px-2 py-1 rounded-full font-medium flex items-center gap-1.5">
          <CheckCircle size={12} /> Complete
        </span>
      );
    case 'error':
      return (
        <span className="bg-red-500/20 text-red-400 text-xs px-2 py-1 rounded-full font-medium flex items-center gap-1.5">
          <AlertCircle size={12} /> Error
        </span>
      );
  }
};
