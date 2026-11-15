"use client";

import { sanitizeGeminiSchema } from "@/lib/agent/providers/types";

export interface LiveToolDeclaration {
  name: string;
  description: string;
  parameters: Record<string, any>;
}

export interface LiveSessionConfig {
  ephemeralToken?: string;
  connectionKey?: string;
  model: string;
  voiceName: string;
  systemInstruction: string;
  tools: LiveToolDeclaration[];
}

export interface LiveSessionCallbacks {
  onStatusChange: (status: "connecting" | "listening" | "speaking" | "executing" | "closed" | "error", detail?: string) => void;
  onTranscript: (role: "user" | "assistant" | "tool", text: string) => void;
  onToolExecuted?: (name: string, resultMessage: string, ok: boolean) => void;
}

/**
 * Real-time Gemini Multimodal Live API WebSocket client (16kHz PCM in / 24kHz PCM out + live tool calling).
 */
export class GeminiLiveVoiceClient {
  private ws: WebSocket | null = null;
  private audioCtx: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private nextPlayTime = 0;
  private active = false;
  private callbacks: LiveSessionCallbacks;

  constructor(callbacks: LiveSessionCallbacks) {
    this.callbacks = callbacks;
  }

  public async start(config: LiveSessionConfig): Promise<void> {
    this.active = true;
    this.callbacks.onStatusChange("connecting", "Connecting to Gemini Live...");

    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch {
      this.callbacks.onStatusChange("error", "Microphone access denied.");
      this.stop();
      return;
    }

    const wsUrl = config.ephemeralToken
      ? `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=${encodeURIComponent(
          config.ephemeralToken
        )}`
      : `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(
          config.connectionKey || ""
        )}`;

    this.ws = new WebSocket(wsUrl);

    this.ws.onopen = () => {
      if (!this.ws || !this.active) return;

      const setupPayload = {
        setup: {
          model: config.model || "models/gemini-2.0-flash-exp",
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: config.voiceName || "Aoede",
                },
              },
            },
          },
          systemInstruction: {
            parts: [{ text: config.systemInstruction }],
          },
          tools: [
            {
              functionDeclarations: (config.tools || []).slice(0, 40).map((t) => ({
                name: t.name,
                description: t.description,
                parameters: sanitizeGeminiSchema(t.parameters),
              })),
            },
          ],
        },
      };

      this.ws.send(JSON.stringify(setupPayload));
    };

    this.ws.onmessage = async (event) => {
      if (!this.active) return;
      try {
        const rawText =
          typeof event.data === "string"
            ? event.data
            : await (event.data as Blob).text();
        const msg = JSON.parse(rawText);

        if (msg.setupComplete) {
          this.callbacks.onStatusChange("listening", "Live — speak anytime");
          await this.startMicStreaming();
          return;
        }

        if (msg.toolCall?.functionCalls && Array.isArray(msg.toolCall.functionCalls)) {
          this.callbacks.onStatusChange("executing", "Executing live store action...");
          const functionResponses: any[] = [];

          for (const fc of msg.toolCall.functionCalls) {
            this.callbacks.onTranscript("tool", `Running ${fc.name}...`);
            try {
              const res = await fetch("/api/axes-agent/live", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: fc.name, args: fc.args || {} }),
              });
              const data = await res.json();
              const resultObj = data.result || { success: false, message: "No result" };
              this.callbacks.onToolExecuted?.(fc.name, resultObj.message || "Done", Boolean(resultObj.success));
              this.callbacks.onTranscript("tool", `${fc.name}: ${resultObj.message}`);
              functionResponses.push({
                id: fc.id,
                name: fc.name,
                response: { result: resultObj },
              });
            } catch (err) {
              const errMsg = err instanceof Error ? err.message : "Tool error";
              this.callbacks.onToolExecuted?.(fc.name, errMsg, false);
              functionResponses.push({
                id: fc.id,
                name: fc.name,
                response: { result: { success: false, message: errMsg } },
              });
            }
          }

          if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(
              JSON.stringify({
                toolResponse: { functionResponses },
              })
            );
          }
          this.callbacks.onStatusChange("listening", "Listening...");
          return;
        }

        const serverContent = msg.serverContent;
        if (serverContent?.modelTurn?.parts) {
          for (const part of serverContent.modelTurn.parts) {
            if (part.text) {
              this.callbacks.onTranscript("assistant", part.text);
            }
            if (part.inlineData?.data && part.inlineData?.mimeType?.includes("audio/pcm")) {
              this.callbacks.onStatusChange("speaking", "Axes Agent speaking...");
              this.playPcm24k(part.inlineData.data);
            }
          }
        }

        if (serverContent?.turnComplete) {
          this.callbacks.onStatusChange("listening", "Live — speak anytime");
        }
      } catch {
        // Ignore malformed frames
      }
    };

    this.ws.onerror = () => {
      if (this.active) {
        this.callbacks.onStatusChange("error", "Live WebSocket connection error.");
      }
    };

    this.ws.onclose = () => {
      if (this.active) {
        this.stop();
      }
    };
  }

  private async startMicStreaming(): Promise<void> {
    if (!this.mediaStream) return;
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    this.audioCtx = new AudioCtx({ sampleRate: 16000 });
    if (this.audioCtx.state === "suspended") {
      await this.audioCtx.resume();
    }

    this.sourceNode = this.audioCtx.createMediaStreamSource(this.mediaStream);

    const pushPcmFrame = (input: Float32Array) => {
      if (!this.active || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
      const pcm16 = float32ToPcm16(input);
      const base64 = arrayBufferToBase64(pcm16.buffer as ArrayBuffer);
      this.ws.send(
        JSON.stringify({
          realtimeInput: {
            mediaChunks: [{ mimeType: "audio/pcm;rate=16000", data: base64 }],
          },
        })
      );
    };

    if (this.audioCtx.audioWorklet) {
      const workletCode = `
        class PcmCaptureProcessor extends AudioWorkletProcessor {
          constructor() {
            super();
            this._buf = [];
          }
          process(inputs) {
            const ch = inputs[0]?.[0];
            if (ch) {
              for (let i = 0; i < ch.length; i++) this._buf.push(ch[i]);
              if (this._buf.length >= 2048) {
                this.port.postMessage(new Float32Array(this._buf));
                this._buf = [];
              }
            }
            return true;
          }
        }
        registerProcessor("pcm-capture-processor", PcmCaptureProcessor);
      `;
      const blobUrl = URL.createObjectURL(
        new Blob([workletCode], { type: "application/javascript" })
      );
      try {
        await this.audioCtx.audioWorklet.addModule(blobUrl);
        this.workletNode = new AudioWorkletNode(this.audioCtx, "pcm-capture-processor");
        this.workletNode.port.onmessage = (ev) => pushPcmFrame(ev.data as Float32Array);
        this.sourceNode.connect(this.workletNode);
        this.workletNode.connect(this.audioCtx.destination);
        return;
      } finally {
        URL.revokeObjectURL(blobUrl);
      }
    }

    // Fallback for environments without AudioWorklet
    this.processorNode = this.audioCtx.createScriptProcessor(4096, 1, 1);
    this.processorNode.onaudioprocess = (ev) => pushPcmFrame(ev.inputBuffer.getChannelData(0));
    this.sourceNode.connect(this.processorNode);
    this.processorNode.connect(this.audioCtx.destination);
  }

  private playPcm24k(base64Data: string): void {
    try {
      if (!this.audioCtx) {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        this.audioCtx = new AudioCtx();
      }
      const bytes = base64ToUint8Array(base64Data);
      const view = new DataView(bytes.buffer);
      const sampleCount = bytes.byteLength / 2;
      const floatSamples = new Float32Array(sampleCount);
      for (let i = 0; i < sampleCount; i++) {
        floatSamples[i] = view.getInt16(i * 2, true) / 32768;
      }

      const audioBuffer = this.audioCtx.createBuffer(1, sampleCount, 24000);
      audioBuffer.copyToChannel(floatSamples, 0);

      const source = this.audioCtx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(this.audioCtx.destination);

      const now = this.audioCtx.currentTime;
      const startAt = Math.max(now, this.nextPlayTime);
      source.start(startAt);
      this.nextPlayTime = startAt + audioBuffer.duration;
    } catch {
      // Ignore playback race
    }
  }

  public stop(): void {
    this.active = false;
    try {
      this.workletNode?.disconnect();
      this.processorNode?.disconnect();
      this.sourceNode?.disconnect();
      this.mediaStream?.getTracks().forEach((t) => t.stop());
      this.ws?.close();
      this.audioCtx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.workletNode = null;
    this.processorNode = null;
    this.sourceNode = null;
    this.mediaStream = null;
    this.ws = null;
    this.audioCtx = null;
    this.nextPlayTime = 0;
    this.callbacks.onStatusChange("closed");
  }
}

function float32ToPcm16(float32: Float32Array): Int16Array {
  const out = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}
