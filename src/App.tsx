import React, { useState } from 'react';
import { Scene } from './types';
import { generateStoryboard, generateVideo, fetchVideoBlobUrl, generateCharacterImage } from './lib/ai';
import { SceneCard } from './components/SceneCard';
import { Player } from './components/Player';
import { Wand2, Film, PlayCircle, Loader2, AlertCircle } from 'lucide-react';

export default function App() {
  const [story, setStory] = useState('');
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [characterPrompt, setCharacterPrompt] = useState<string>('');
  const [characterImageBase64, setCharacterImageBase64] = useState<string | null>(null);
  const [isGeneratingStoryboard, setIsGeneratingStoryboard] = useState(false);
  const [isGeneratingMedia, setIsGeneratingMedia] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerateStoryboard = async () => {
    if (!story.trim()) return;
    
    setIsGeneratingStoryboard(true);
    setError(null);
    
    try {
      const { characterPrompt: cp, scenes: generatedScenes } = await generateStoryboard(story);
      setCharacterPrompt(cp);
      
      setScenes(
        generatedScenes.map((scene, index) => ({
          ...scene,
          id: `scene-${Date.now()}-${index}`,
          status: 'idle',
        }))
      );

      // Generate character reference image
      try {
        const imageBase64 = await generateCharacterImage(cp);
        setCharacterImageBase64(imageBase64);
      } catch (imgErr) {
        console.warn("Failed to generate character image, continuing without it", imgErr);
      }

    } catch (err: any) {
      setError(err.message || 'Failed to generate storyboard');
    } finally {
      setIsGeneratingStoryboard(false);
    }
  };

  const handleGenerateMedia = async () => {
    if (scenes.length === 0) return;
    
    setIsGeneratingMedia(true);
    setError(null);

    // Process scenes sequentially to avoid rate limits and manage memory
    for (let i = 0; i < scenes.length; i++) {
      const scene = scenes[i];
      if (scene.status === 'done') continue;

      // Update status to generating
      setScenes(prev => prev.map(s => s.id === scene.id ? { ...s, status: 'generating', error: undefined } : s));

      try {
        // Combine visual prompt and narration for Veo to generate audio
        const fullPrompt = scene.narration 
          ? `${scene.visualPrompt} The character says: "${scene.narration}"`
          : scene.visualPrompt;

        // Generate Video (This takes a while)
        const videoUri = await generateVideo(fullPrompt, characterImageBase64 || undefined);
        const videoBlobUrl = await fetchVideoBlobUrl(videoUri);

        // Update scene with media
        setScenes(prev => prev.map(s => s.id === scene.id ? { 
          ...s, 
          status: 'done',
          videoUri,
          videoBlobUrl
        } : s));

      } catch (err: any) {
        console.error(`Error generating media for scene ${i}:`, err);
        setScenes(prev => prev.map(s => s.id === scene.id ? { 
          ...s, 
          status: 'error',
          error: err.message || 'Failed to generate media'
        } : s));
        // Stop the loop if one fails, or continue? Let's stop to save resources.
        setError(`Failed at Scene ${i + 1}: ${err.message}`);
        break;
      }
    }

    setIsGeneratingMedia(false);
  };

  const updateScenePrompt = (id: string, prompt: string) => {
    setScenes(prev => prev.map(s => s.id === id ? { ...s, visualPrompt: prompt } : s));
  };

  const updateSceneNarration = (id: string, narration: string) => {
    setScenes(prev => prev.map(s => s.id === id ? { ...s, narration } : s));
  };

  return (
    <div className="min-h-screen bg-black text-zinc-100 font-sans selection:bg-indigo-500/30">
      {/* Header */}
      <header className="border-b border-zinc-800 bg-zinc-950/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-indigo-500 flex items-center justify-center">
              <Film size={18} className="text-white" />
            </div>
            <h1 className="text-xl font-semibold tracking-tight">AI Short Drama Studio</h1>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-xs font-medium text-zinc-500 uppercase tracking-wider">
              Powered by Veo & Gemini
            </div>
            <button
              onClick={async () => {
                // @ts-ignore
                if (window.aistudio && window.aistudio.openSelectKey) {
                  // @ts-ignore
                  await window.aistudio.openSelectKey();
                }
              }}
              className="text-xs bg-zinc-800 hover:bg-zinc-700 text-zinc-300 px-3 py-1.5 rounded-full transition-colors border border-zinc-700"
            >
              Change API Key
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Left Column: Input & Storyboard */}
          <div className="lg:col-span-7 flex flex-col gap-8">
            
            {/* Story Input */}
            <section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-xl">
              <h2 className="text-lg font-medium mb-4 flex items-center gap-2">
                <Wand2 size={18} className="text-indigo-400" />
                1. Write your story
              </h2>
              <textarea
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-4 text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all resize-none h-32 mb-4"
                placeholder="A cyberpunk detective walks into a neon-lit noodle bar. He orders a bowl, but the chef is a robot with a glitch..."
                value={story}
                onChange={(e) => setStory(e.target.value)}
              />
              <div className="flex justify-end">
                <button
                  onClick={handleGenerateStoryboard}
                  disabled={!story.trim() || isGeneratingStoryboard || isGeneratingMedia}
                  className="bg-white text-black hover:bg-zinc-200 disabled:bg-zinc-800 disabled:text-zinc-500 px-6 py-2.5 rounded-full font-medium transition-colors flex items-center gap-2"
                >
                  {isGeneratingStoryboard ? (
                    <><Loader2 size={18} className="animate-spin" /> Analyzing Story...</>
                  ) : (
                    <>Generate Storyboard</>
                  )}
                </button>
              </div>
            </section>

            {/* Error Display */}
            {error && (
              <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 flex items-start gap-3 text-red-400">
                <AlertCircle size={20} className="shrink-0 mt-0.5" />
                <p className="text-sm">{error}</p>
              </div>
            )}

            {/* Storyboard List */}
            {scenes.length > 0 && (
              <section className="flex flex-col gap-4">
                
                {/* Character Reference */}
                {characterImageBase64 && (
                  <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-xl mb-4">
                    <h2 className="text-lg font-medium mb-4 flex items-center gap-2">
                      <Wand2 size={18} className="text-indigo-400" />
                      Character Reference
                    </h2>
                    <div className="flex gap-4 items-start">
                      <img 
                        src={`data:image/jpeg;base64,${characterImageBase64}`} 
                        alt="Character Reference" 
                        className="w-32 h-auto rounded-lg border border-zinc-700 object-cover aspect-video"
                      />
                      <p className="text-sm text-zinc-400 italic">"{characterPrompt}"</p>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between mb-2">
                  <h2 className="text-lg font-medium flex items-center gap-2">
                    <Film size={18} className="text-indigo-400" />
                    2. Review Storyboard
                  </h2>
                  <button
                    onClick={handleGenerateMedia}
                    disabled={isGeneratingMedia || scenes.every(s => s.status === 'done')}
                    className="bg-indigo-600 hover:bg-indigo-500 disabled:bg-zinc-800 disabled:text-zinc-500 text-white px-5 py-2 rounded-full font-medium transition-colors flex items-center gap-2 text-sm"
                  >
                    {isGeneratingMedia ? (
                      <><Loader2 size={16} className="animate-spin" /> Generating Media...</>
                    ) : (
                      <><PlayCircle size={16} /> Generate All Media</>
                    )}
                  </button>
                </div>
                
                <div className="flex flex-col gap-4">
                  {scenes.map((scene, index) => (
                    <SceneCard
                      key={scene.id}
                      scene={scene}
                      index={index}
                      onUpdatePrompt={updateScenePrompt}
                      onUpdateNarration={updateSceneNarration}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* Right Column: Player */}
          <div className="lg:col-span-5">
            <div className="sticky top-24">
              <h2 className="text-lg font-medium mb-4 flex items-center gap-2">
                <PlayCircle size={18} className="text-indigo-400" />
                3. Preview
              </h2>
              <Player scenes={scenes} isGenerating={isGeneratingMedia} />
            </div>
          </div>

        </div>
      </main>
    </div>
  );
}
