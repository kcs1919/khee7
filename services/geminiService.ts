import { GoogleGenAI, Modality } from "@google/genai";
import { decode, decodeAudioData } from '../utils/audioUtils';

// Global cache to prevent re-fetching audio for the same word
const audioCache: Map<string, AudioBuffer> = new Map();

// Helper to check if API key is available
const isApiKeyAvailable = (): boolean => {
  return !!process.env.API_KEY;
};

export const playThaiPronunciation = async (text: string): Promise<void> => {
  if (!isApiKeyAvailable()) {
    console.warn("API Key is missing. Pronunciation feature unavailable.");
    alert("API Key가 설정되지 않았습니다. 발음 듣기 기능을 사용할 수 없습니다.");
    return;
  }

  // Reuse audio context if possible, or create new
  const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
  const audioContext = new AudioContextClass({ sampleRate: 24000 });

  try {
    // 1. Check Cache
    if (audioCache.has(text)) {
      playBuffer(audioCache.get(text)!, audioContext);
      return;
    }

    // 2. Fetch from Gemini
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    // Using a clear prompt for Thai pronunciation
    const prompt = `Say the following Thai word clearly: ${text}`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: prompt }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' }, // 'Kore' is generally clear
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

    if (!base64Audio) {
      throw new Error("No audio data received from Gemini.");
    }

    // 3. Decode and Cache
    const audioBuffer = await decodeAudioData(
      decode(base64Audio),
      audioContext,
      24000,
      1
    );

    audioCache.set(text, audioBuffer);

    // 4. Play
    playBuffer(audioBuffer, audioContext);

  } catch (error) {
    console.error("Error generating pronunciation:", error);
    alert("발음을 불러오는 중 오류가 발생했습니다.");
  }
};

const playBuffer = (buffer: AudioBuffer, context: AudioContext) => {
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(context.destination);
  source.start();
};