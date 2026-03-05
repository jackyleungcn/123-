import { GoogleGenAI, Type, Modality, VideoGenerationReferenceType } from "@google/genai";
import { Scene, StoryboardResponse } from "../types";

// Helper to get the correct API key for Veo (requires user selection)
export const getVeoApiKey = () => {
  return process.env.API_KEY || process.env.GEMINI_API_KEY;
};

export const getGeminiApiKey = () => {
  return process.env.GEMINI_API_KEY;
};

export const checkAndSelectKey = async () => {
  // @ts-ignore
  if (window.aistudio && window.aistudio.hasSelectedApiKey) {
    // @ts-ignore
    const hasKey = await window.aistudio.hasSelectedApiKey();
    if (!hasKey) {
      // @ts-ignore
      await window.aistudio.openSelectKey();
    }
  }
};

export const generateStoryboard = async (story: string): Promise<StoryboardResponse> => {
  const ai = new GoogleGenAI({ apiKey: getGeminiApiKey() });
  const promptText = `Break down the following story into a sequence of micro-scenes for a short video drama (16:9 aspect ratio). 
    
    CRITICAL INSTRUCTION FOR TIMING (5-SECOND RULE):
    The video generation model produces EXACTLY 5-second clips. You MUST break the story down into 5-second micro-scenes. 
    The 'narration' for each scene MUST be short enough to be spoken in 5 seconds (maximum 10-15 words). If a character has a longer speech or an action takes longer, split it across multiple consecutive scenes.

    CRITICAL INSTRUCTION FOR VISUAL IMPACT (NO DEAD AIR):
    To prevent boring, static "empty shots" during the 5 seconds, EVERY visual prompt MUST contain a full 5 seconds of continuous, high-impact action or dynamic camera movement.
    - Use aggressive camera directions: "crash zoom", "whip pan", "rapid tracking", "handheld shaky cam", "dynamic orbit", "fast push-in".
    - Describe a sequence of events for the 5 seconds: e.g., "Starts with [Action A], suddenly [Action B], ending with [Action C]".
    - Ensure strong visual impact, dramatic lighting, and fast pacing. NEVER write a static, passive, or slow scene. Make it visually striking!

    CRITICAL INSTRUCTION FOR CHARACTER CONSISTENCY:
    1. First, create a 'characterPrompt' for an image generator (e.g., "A highly detailed portrait of a 30-year-old Asian man with sharp cheekbones, short messy black hair, wearing a worn-out brown leather jacket and silver aviator glasses, cinematic lighting").
    2. In the 'scenes' array, you MUST repeat this EXACT same physical description and clothing in the 'visualPrompt' of EVERY single scene they appear in. Do not use pronouns like "he" or "she" or just their name in the visual prompt; always use the full description to ensure the video model generates the same person.
    
    For each scene, provide:
    - visualPrompt: A highly detailed, ACTION-PACKED prompt for a video generation model (include exact character description, dynamic camera movement, and a 5-second sequence of actions).
    - narration: The dialogue or narration for the scene (MAX 15 WORDS). This will be spoken by the character.
    
    Return ONLY a JSON object with 'characterPrompt' and 'scenes' (array of objects).
    Story: ${story}`;
    
  const config = {
    responseMimeType: "application/json",
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        characterPrompt: { type: Type.STRING, description: "Detailed prompt for an image generator to create the main character reference" },
        scenes: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              visualPrompt: { type: Type.STRING, description: "Detailed prompt for video generation, including exact character descriptions" },
              narration: { type: Type.STRING, description: "Dialogue or narration for the scene (max 15 words)" }
            },
            required: ["visualPrompt", "narration"]
          }
        }
      },
      required: ["characterPrompt", "scenes"]
    }
  };

  let response;
  try {
    // Try the highest quality model first
    response = await ai.models.generateContent({
      model: "gemini-3.1-pro-preview",
      contents: promptText,
      // @ts-ignore
      config: config
    });
  } catch (error: any) {
    console.warn("Primary model (gemini-3.1-pro-preview) failed, falling back to stable model (gemini-3-flash-preview):", error.message);
    // Fallback to the faster/stable model
    response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: promptText,
      // @ts-ignore
      config: config
    });
  }

  const text = response.text;
  if (!text) throw new Error("Failed to generate storyboard");
  
  try {
    const scenes = JSON.parse(text);
    return scenes;
  } catch (e) {
    throw new Error("Failed to parse storyboard JSON");
  }
};

export const generateCharacterImage = async (prompt: string): Promise<string> => {
  await checkAndSelectKey();
  const apiKey = getVeoApiKey();
  if (!apiKey) throw new Error("API Key not found for image generation");

  const ai = new GoogleGenAI({ apiKey });
  const response = await ai.models.generateContent({
    model: 'gemini-3.1-flash-image-preview',
    contents: {
      parts: [{ text: prompt }],
    },
    config: {
      imageConfig: {
        aspectRatio: "16:9",
        imageSize: "1K"
      }
    },
  });

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return part.inlineData.data; // Base64 string
    }
  }
  throw new Error("Failed to generate character image");
};

export const generateVideo = async (prompt: string, referenceImageBase64?: string, onProgress?: (msg: string) => void): Promise<string> => {
  await checkAndSelectKey();
  const apiKey = getVeoApiKey();
  if (!apiKey) throw new Error("API Key not found for video generation");

  const ai = new GoogleGenAI({ apiKey });
  
  onProgress?.("Starting video generation...");
  
  const config: any = {
    numberOfVideos: 1,
    resolution: '720p',
    aspectRatio: '16:9' // Forced to 16:9 for referenceImages support
  };

  if (referenceImageBase64) {
    config.referenceImages = [{
      image: {
        imageBytes: referenceImageBase64,
        mimeType: 'image/jpeg',
      },
      referenceType: VideoGenerationReferenceType.ASSET,
    }];
  }

  let operation;
  try {
    operation = await ai.models.generateVideos({
      model: referenceImageBase64 ? 'veo-3.1-generate-preview' : 'veo-3.1-fast-generate-preview',
      prompt: prompt,
      config
    });
  } catch (error: any) {
    console.warn("Fast video model failed, falling back to standard model:", error.message);
    onProgress?.("Fast model busy, retrying with standard model...");
    await new Promise(resolve => setTimeout(resolve, 2000)); // Brief pause before retry
    operation = await ai.models.generateVideos({
      model: 'veo-3.1-generate-preview',
      prompt: prompt,
      config
    });
  }

  onProgress?.("Waiting for video to complete...");
  while (!operation.done) {
    await new Promise(resolve => setTimeout(resolve, 10000));
    operation = await ai.operations.getVideosOperation({ operation: operation });
  }

  const uri = operation.response?.generatedVideos?.[0]?.video?.uri;
  if (!uri) throw new Error("Video generation failed to return a URI");
  
  return uri;
};

export const fetchVideoBlobUrl = async (uri: string): Promise<string> => {
  const apiKey = getVeoApiKey();
  const response = await fetch(uri, {
    method: 'GET',
    headers: {
      'x-goog-api-key': apiKey || '',
    },
  });
  
  if (!response.ok) {
    throw new Error(`Failed to fetch video: ${response.statusText}`);
  }
  
  const blob = await response.blob();
  return URL.createObjectURL(blob);
};
