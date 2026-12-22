import { GoogleGenAI } from "@google/genai";

// Loaded from .env (VITE_GEMINI_API_KEY / GEMINI_API_KEY) — never hardcode keys here
const apiKey = process.env.GEMINI_API_KEY || "";
if (!apiKey) {
  console.warn("GEMINI_API_KEY is not set. Add it to your .env file.");
}

const genAI = new GoogleGenAI({ apiKey });

export const chatModel = "gemini-flash-latest";

export interface MessagePart {
  text?: string;
  inlineData?: {
    mimeType: string;
    data: string;
  };
}

export interface Message {
  role: "user" | "model";
  parts: MessagePart[];
  timestamp: Date;
}

export async function sendMessage(
  prompt: string,
  history: Message[] = [],
  imageFile?: { data: string; mimeType: string }
) {
  try {
    // Prepare previous chat history
    const contents = history.map((msg) => ({
      role: msg.role,
      parts: msg.parts,
    }));

    // Prepare current message
    const userParts: MessagePart[] = [];

    if (imageFile) {
      userParts.push({
        inlineData: {
          mimeType: imageFile.mimeType,
          data: imageFile.data,
        },
      });
    }

    userParts.push({ text: prompt });

    contents.push({
      role: "user",
      parts: userParts,
    });

    // Call Gemini API directly
    const response = await genAI.models.generateContent({
      model: chatModel,
      contents: contents,
      config: {
        systemInstruction:
          "You are GITAM AI, a professional and highly knowledgeable AI assistant for GITAM University. Your tone is professional, precise, and helpful. Use Markdown formatting.",
      },
    });

    return response.text || "I'm sorry, I couldn't generate a response.";
  } catch (error: any) {
    console.error("Error calling Gemini API:", error);

    let userFriendlyMessage = "Failed to communicate with the AI service.";

    if (error.message) {
      if (error.message.includes("429")) {
        userFriendlyMessage = "Rate limit exceeded. Please wait.";
      } else if (
        error.message.includes("503") ||
        error.message.includes("UNAVAILABLE")
      ) {
        userFriendlyMessage =
          "AI service is overloaded. Try again in a few seconds.";
      } else if (error.message.includes("API_KEY_INVALID")) {
        userFriendlyMessage = "Invalid API Key.";
      } else {
        userFriendlyMessage = error.message;
      }
    }

    throw new Error(userFriendlyMessage);
  }
}