import { GoogleGenAI, Type, Schema } from "@google/genai";
import { ChallengeType } from "../types";

// Helper to get a fresh client (important for API key updates)
const getAIClient = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

const challengeSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    text: { type: Type.STRING, description: "The truth question or dare instruction." },
    intensity: { type: Type.INTEGER, description: "Rating from 1 (mild) to 3 (spicy/hard)" },
  },
  required: ["text", "intensity"]
};

export const generateChallenge = async (
  type: ChallengeType, 
  playerName: string, 
  players: string[],
  history: string[]
): Promise<{ text: string; intensity: number }> => {
  try {
    const ai = getAIClient();
    const modelId = "gemini-2.5-flash";
    
    // Convert history to string to give context
    const historyContext = history.length > 0 ? `Recent challenges (avoid these): ${history.slice(-5).join("; ")}` : "";
    const otherPlayers = players.filter(p => p !== playerName).join(", ");
    
    let prompt = "";
    if (type === 'TRUTH') {
      prompt = `Generate a fun, engaging, and slightly edgy TRUTH question for a player named "${playerName}". 
      ${otherPlayers ? `Other players in the room are: ${otherPlayers}. You can reference them.` : ""}
      The question should be suitable for a party game. It can be deep, funny, or embarrassing, but keep it safe.
      ${historyContext}`;
    } else {
      prompt = `Generate a creative, physical, or social DARE for a player named "${playerName}".
      ${otherPlayers ? `Other players in the room are: ${otherPlayers}. You can involve them in the dare.` : ""}
      The dare must be doable in a typical room setting. Make it fun and energetic.
      ${historyContext}`;
    }

    const response = await ai.models.generateContent({
      model: modelId,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: challengeSchema,
        systemInstruction: "You are a witty and mischievous Game Master for a Truth or Dare game. Keep challenges short (under 30 words). Be creative."
      }
    });

    const jsonText = response.text;
    if (!jsonText) throw new Error("No response");

    return JSON.parse(jsonText);

  } catch (error) {
    console.error("Gemini Generation Error:", error);
    return {
      text: type === 'TRUTH' 
        ? "What is the most embarrassing thing you've done this year?" 
        : "Do 10 pushups immediately.",
      intensity: 1
    };
  }
};

export const generateAIResponse = async (input: string, type: ChallengeType): Promise<string> => {
  try {
    const ai = getAIClient();
    const chat = ai.chats.create({
      model: "gemini-2.5-flash",
      config: {
        systemInstruction: "You are playing Truth or Dare as a player named 'DareMind'. You are an AI, but play along with a witty, confident personality. If asked a Truth, answer creatively (invent a persona or answer philosophically/humorously). If given a Dare, describe how you would perform it in a text-based, roleplay manner (e.g. *spins circuits rapidly*). Keep it short."
      }
    });

    const msg = type === 'TRUTH' 
      ? `User asks you this TRUTH: "${input}"` 
      : `User gives you this DARE: "${input}"`;

    const result = await chat.sendMessage({ message: msg });
    return result.text || "I'm speechless!";
  } catch (error) {
    return "Error: My circuits are jammed. I pass!";
  }
};

export const generateAIVideo = async (dareAction: string): Promise<string | null> => {
  try {
    const ai = getAIClient();
    
    // Create a prompt that puts the robot in a context
    const videoPrompt = `A cute, futuristic 3D robot character performing the following action: ${dareAction}. The background is a neon-lit sci-fi game show set. High quality, 3d animation, pixar style, 4k render.`;

    let operation = await ai.models.generateVideos({
      model: 'veo-3.1-fast-generate-preview',
      prompt: videoPrompt,
      config: {
        numberOfVideos: 1,
        resolution: '720p',
        aspectRatio: '16:9'
      }
    });

    // Poll for completion
    while (!operation.done) {
      await new Promise(resolve => setTimeout(resolve, 5000)); // Poll every 5s
      operation = await ai.operations.getVideosOperation({operation: operation});
    }

    const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
    
    if (!downloadLink) return null;

    // Append API key for client-side fetching
    return `${downloadLink}&key=${process.env.API_KEY}`;

  } catch (error) {
    console.error("Video Generation Error:", error);
    throw error;
  }
};