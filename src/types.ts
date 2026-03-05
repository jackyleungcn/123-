export type Scene = {
  id: string;
  visualPrompt: string;
  narration: string;
  status: 'idle' | 'generating' | 'done' | 'error';
  videoUri?: string;
  videoBlobUrl?: string;
  error?: string;
};

export type StoryboardResponse = {
  characterPrompt: string;
  scenes: Omit<Scene, 'id' | 'status'>[];
};
