import { GoogleGenAI, Modality } from "@google/genai";

// Private utility functions for base64 and audio decoding
function decode(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
): Promise<AudioBuffer> {
    const sampleRate = 24000;
    const numChannels = 1;
    const dataInt16 = new Int16Array(data.buffer);
    const frameCount = dataInt16.length / numChannels;
    const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

    for (let channel = 0; channel < numChannels; channel++) {
        const channelData = buffer.getChannelData(channel);
        for (let i = 0; i < frameCount; i++) {
        channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
        }
    }
    return buffer;
}


class AudioService {
    private ai: GoogleGenAI;
    private audioContext: AudioContext | null = null;
    private currentSource: AudioBufferSourceNode | null = null;

    constructor() {
        if (!process.env.API_KEY) {
            console.error("API_KEY environment variable not set.");
            // In a real app, you might want to handle this more gracefully.
            // For this example, we'll proceed but API calls will fail.
        }
        this.ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
    }

    private getAudioContext(): AudioContext {
        if (!this.audioContext || this.audioContext.state === 'closed') {
            this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({
                sampleRate: 24000
            });
        }
        return this.audioContext;
    }

    public stopCurrentSpeech(): void {
        if (this.currentSource) {
            this.currentSource.stop();
            this.currentSource = null;
        }
    }
    
    public playBeep(): void {
        const context = this.getAudioContext();
        if (context.state === 'suspended') {
            context.resume();
        }
        const oscillator = context.createOscillator();
        const gainNode = context.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(context.destination);

        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(880, context.currentTime); // A5 note
        gainNode.gain.setValueAtTime(0.5, context.currentTime);

        oscillator.start(context.currentTime);
        oscillator.stop(context.currentTime + 0.1); // Beep for 100ms
    }

    public generateAndPlaySpeech(text: string): Promise<void> {
        return new Promise(async (resolve, reject) => {
            this.stopCurrentSpeech(); // Stop any currently playing speech before starting a new one.

            try {
                const response = await this.ai.models.generateContent({
                    model: "gemini-2.5-flash-preview-tts",
                    contents: [{ parts: [{ text }] }],
                    config: {
                        responseModalities: [Modality.AUDIO],
                        speechConfig: {
                            voiceConfig: {
                                prebuiltVoiceConfig: { voiceName: 'Kore' }, // A female voice
                            },
                        },
                    },
                });

                const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

                if (base64Audio) {
                    const audioBytes = decode(base64Audio);
                    const context = this.getAudioContext();
                    if (context.state === 'suspended') {
                        await context.resume();
                    }
                    const audioBuffer = await decodeAudioData(audioBytes, context);
                    
                    const source = context.createBufferSource();
                    source.buffer = audioBuffer;
                    source.connect(context.destination);
                    
                    // When playback finishes, clear the reference and resolve the promise.
                    source.onended = () => {
                        if (this.currentSource === source) {
                            this.currentSource = null;
                        }
                        resolve();
                    };

                    source.start();
                    this.currentSource = source; // Keep track of the current source.

                } else {
                    console.error("No audio data received from API.");
                    reject(new Error("No audio data received from API."));
                }
            } catch (error) {
                console.error("Error generating or playing speech:", error);
                reject(error);
            }
        });
    }
}

// Export a singleton instance of the service
export const audioService = new AudioService();