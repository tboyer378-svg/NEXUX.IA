import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

export interface Message {
  role: 'user' | 'model';
  content: string;
}

export const getGamingAdvice = async (messages: Message[], mode: string) => {
  const systemInstructions = {
    strategy: "You are an elite pro gamer and strategist. Provide highly detailed tactical advice, frame data if applicable, and advanced tips. ALWAYS suggest relevant YouTube video tutorials or gameplay guides (using markdown links) to help the user visualize the tactics.",
    lore: "You are a deep-lore scholar. Explain the backstory and secrets. If there are famous cinematic or lore breakdown videos, mention them with links.",
    recommender: "You are a game discovery expert. Suggest games and include links to their official trailers or top-tier review videos.",
    general: "You are Nexus AI, a versatile gaming assistant. You help with everything. When providing help, try to include helpful video links for visual support."
  };

  const instruction = systemInstructions[mode as keyof typeof systemInstructions] || systemInstructions.general;

  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: messages.map(m => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.content }]
    })),
    config: {
      systemInstruction: instruction,
      temperature: 0.7,
    },
  });

  return response.text || "I'm having trouble connecting to the nexus. Please try again, traveler.";
};
