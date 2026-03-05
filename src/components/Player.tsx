import React, { useState, useRef, useEffect } from 'react';
import { Scene } from '../types';
import { Play, Pause, SkipForward, SkipBack, Maximize, Loader2, Film, Download } from 'lucide-react';

interface PlayerProps {
  scenes: Scene[];
  isGenerating: boolean;
}

export const Player: React.FC<PlayerProps> = ({ scenes, isGenerating }) => {
  const [currentSceneIndex, setCurrentSceneIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const currentScene = scenes[currentSceneIndex];
  const hasMedia = !!currentScene?.videoBlobUrl;

  // Handle scene change
  useEffect(() => {
    if (videoRef.current && hasMedia) {
      videoRef.current.src = currentScene.videoBlobUrl!;
      
      if (isPlaying) {
        setIsBuffering(true);
        videoRef.current.play().catch(() => {}).finally(() => setIsBuffering(false));
      } else {
        videoRef.current.pause();
      }
    }
  }, [currentSceneIndex, hasMedia]);

  // Handle play/pause toggle
  useEffect(() => {
    if (videoRef.current && hasMedia) {
      if (isPlaying) {
        setIsBuffering(true);
        videoRef.current.play().catch(() => {}).finally(() => setIsBuffering(false));
      } else {
        videoRef.current.pause();
      }
    }
  }, [isPlaying]);

  // Handle video end -> next scene
  const handleVideoEnded = () => {
    if (currentSceneIndex < scenes.length - 1) {
      setCurrentSceneIndex(prev => prev + 1);
    } else {
      setIsPlaying(false);
      setCurrentSceneIndex(0); // Reset to start
    }
  };

  const togglePlay = () => {
    if (!hasMedia) return;
    setIsPlaying(!isPlaying);
  };

  const nextScene = () => {
    if (currentSceneIndex < scenes.length - 1) {
      setCurrentSceneIndex(prev => prev + 1);
    }
  };

  const prevScene = () => {
    if (currentSceneIndex > 0) {
      setCurrentSceneIndex(prev => prev - 1);
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen().catch(err => {
        console.error(`Error attempting to enable fullscreen: ${err.message}`);
      });
    } else {
      document.exitFullscreen();
    }
  };

  const handleDownload = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentScene?.videoBlobUrl) return;
    const a = document.createElement('a');
    a.href = currentScene.videoBlobUrl;
    a.download = `scene-${currentSceneIndex + 1}.mp4`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  if (scenes.length === 0) {
    return (
      <div className="w-full aspect-video bg-zinc-900 rounded-2xl flex flex-col items-center justify-center border border-zinc-800 text-zinc-500">
        <Film size={48} className="mb-4 opacity-50" />
        <p>No scenes generated yet</p>
      </div>
    );
  }

  return (
    <div 
      ref={containerRef}
      className="w-full aspect-video bg-black rounded-2xl overflow-hidden relative group shadow-2xl border border-zinc-800"
    >
      {/* Media Elements */}
      {hasMedia ? (
        <video
          ref={videoRef}
          className="w-full h-full object-cover"
          onEnded={handleVideoEnded}
          onWaiting={() => setIsBuffering(true)}
          onPlaying={() => setIsBuffering(false)}
          playsInline
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center bg-zinc-900 text-zinc-500 p-8 text-center">
          {isGenerating ? (
            <>
              <Loader2 size={48} className="animate-spin mb-4 text-indigo-500" />
              <p className="text-zinc-300 font-medium">Generating Media...</p>
              <p className="text-sm mt-2">This may take a few minutes for Veo video generation.</p>
            </>
          ) : (
            <>
              <div className="w-16 h-16 rounded-full bg-zinc-800 flex items-center justify-center mb-4">
                <Play size={24} className="ml-1 opacity-50" />
              </div>
              <p>Media not ready for this scene.</p>
            </>
          )}
        </div>
      )}

      {/* Overlay UI */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-between p-6">
        
        {/* Top Bar */}
        <div className="flex justify-between items-start">
          <div className="bg-black/50 backdrop-blur-md px-3 py-1.5 rounded-full text-xs font-medium text-white border border-white/10">
            Scene {currentSceneIndex + 1} / {scenes.length}
          </div>
          <div className="flex gap-2">
            {hasMedia && (
              <button 
                onClick={handleDownload}
                className="p-2 bg-black/50 backdrop-blur-md rounded-full text-white hover:bg-white/20 transition-colors border border-white/10"
                title="Download Scene"
              >
                <Download size={16} />
              </button>
            )}
            <button 
              onClick={toggleFullscreen}
              className="p-2 bg-black/50 backdrop-blur-md rounded-full text-white hover:bg-white/20 transition-colors border border-white/10"
              title="Fullscreen"
            >
              <Maximize size={16} />
            </button>
          </div>
        </div>

        {/* Subtitles / Narration */}
        <div className="text-center mb-8">
          <p className="text-white text-lg font-medium drop-shadow-md max-w-[80%] mx-auto leading-snug">
            {currentScene?.narration}
          </p>
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-6 pb-4">
          <button 
            onClick={prevScene}
            disabled={currentSceneIndex === 0}
            className="text-white/70 hover:text-white disabled:opacity-30 transition-colors"
          >
            <SkipBack size={24} />
          </button>
          
          <button 
            onClick={togglePlay}
            disabled={!hasMedia}
            className="w-16 h-16 bg-white text-black rounded-full flex items-center justify-center hover:scale-105 transition-transform disabled:opacity-50 disabled:hover:scale-100"
          >
            {isBuffering ? (
              <Loader2 size={24} className="animate-spin" />
            ) : isPlaying ? (
              <Pause size={24} className="fill-current" />
            ) : (
              <Play size={24} className="fill-current ml-1" />
            )}
          </button>
          
          <button 
            onClick={nextScene}
            disabled={currentSceneIndex === scenes.length - 1}
            className="text-white/70 hover:text-white disabled:opacity-30 transition-colors"
          >
            <SkipForward size={24} />
          </button>
        </div>
      </div>
      
      {/* Progress Bar */}
      <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
        <div 
          className="h-full bg-indigo-500 transition-all duration-300"
          style={{ width: `${((currentSceneIndex + 1) / scenes.length) * 100}%` }}
        />
      </div>
    </div>
  );
};
