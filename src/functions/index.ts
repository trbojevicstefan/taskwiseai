// src/functions/index.ts
import { setGlobalOptions } from 'firebase-functions/v2/options';
import { onRequest } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params'; // Corrected import
import { GoogleGenerativeAI } from '@google/generative-ai';

// Set the region for all functions
setGlobalOptions({ region: 'us-central1' });

// We will re-add other functions as we create them.
// export * from './googleOAuth';
// export * from './trelloOAuth';
// export * from './invitations';
export * from './firefliesWebhook';

// Declare the secret
const geminiApiKey = defineSecret("GEMINI_API_KEY");

// Export the new function
export const myGeminiFunction = onRequest({
  secrets: [geminiApiKey],
}, async (request, response) => {
  try {
    const genAI = new GoogleGenerativeAI(geminiApiKey.value()); 
    const model = genAI.getGenerativeModel({ model: "gemini-pro" });
    const prompt = "Write a short summary about the Firebase platform.";
    const result = await model.generateContent(prompt);
    const text = result.response.text();
    
    response.status(200).send(text);

  } catch (error) {
    console.error("Error calling Gemini API:", error);
    response.status(500).send("Error generating content from Gemini.");
  }
});