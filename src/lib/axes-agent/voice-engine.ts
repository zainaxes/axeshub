// Zero-Cost Browser Neural Audio & Speech Recognition Engine
// Uses Web Speech Recognition and Web Speech Synthesis with natural voice selection.

export interface SpeechRecognitionOptions {
  onTranscript: (text: string, isFinal: boolean) => void;
  onError?: (err: string) => void;
  onEnd?: () => void;
}

class BrowserVoiceEngine {
  private recognition: any = null;
  private isListening = false;
  private synth: SpeechSynthesis | null = null;
  private preferredVoice: SpeechSynthesisVoice | null = null;

  constructor() {
    if (typeof window !== "undefined") {
      this.synth = window.speechSynthesis || null;
      this.initVoice();
      if (this.synth && this.synth.onvoiceschanged !== undefined) {
        this.synth.onvoiceschanged = () => this.initVoice();
      }
    }
  }

  private initVoice() {
    if (!this.synth) return;
    const voices = this.synth.getVoices();
    // Prioritize natural neural English voices (Google US English, Microsoft Jenny/Andrew, Samantha)
    const natural = voices.find(
      (v) =>
        v.lang.startsWith("en") &&
        (v.name.includes("Natural") ||
          v.name.includes("Online") ||
          v.name.includes("Neural") ||
          v.name.includes("Google") ||
          v.name.includes("Jenny") ||
          v.name.includes("Guy") ||
          v.name.includes("Samantha"))
    );
    this.preferredVoice = natural || voices.find((v) => v.lang.startsWith("en")) || voices[0] || null;
  }

  public isSpeechSupported(): boolean {
    if (typeof window === "undefined") return false;
    return Boolean(
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    );
  }

  public startListening(opts: SpeechRecognitionOptions): boolean {
    if (!this.isSpeechSupported()) {
      opts.onError?.("Speech recognition not supported in this browser.");
      return false;
    }

    if (this.isListening) {
      this.stopListening();
    }

    try {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      this.recognition = new SpeechRecognition();
      this.recognition.continuous = true;
      this.recognition.interimResults = true;
      this.recognition.lang = "en-US";

      this.recognition.onresult = (event: any) => {
        let interim = "";
        let final = "";
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            final += event.results[i][0].transcript;
          } else {
            interim += event.results[i][0].transcript;
          }
        }
        if (final) {
          opts.onTranscript(final.trim(), true);
        } else if (interim) {
          opts.onTranscript(interim.trim(), false);
        }
      };

      this.recognition.onerror = (event: any) => {
        opts.onError?.(event.error || "Speech recognition error");
      };

      this.recognition.onend = () => {
        this.isListening = false;
        opts.onEnd?.();
      };

      this.recognition.start();
      this.isListening = true;
      return true;
    } catch (err: any) {
      opts.onError?.(err?.message || "Failed to start microphone.");
      return false;
    }
  }

  public stopListening() {
    if (this.recognition && this.isListening) {
      try {
        this.recognition.stop();
      } catch {}
      this.isListening = false;
    }
  }

  public speak(text: string, onDone?: () => void) {
    if (!this.synth) {
      onDone?.();
      return;
    }

    // Strip markdown formatting before speaking
    const cleanText = text
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/[*_#`~]/g, "")
      .replace(/\n+/g, " ")
      .trim();

    if (!cleanText) {
      onDone?.();
      return;
    }

    this.synth.cancel(); // Stop any active speech

    const utterance = new SpeechSynthesisUtterance(cleanText);
    if (this.preferredVoice) {
      utterance.voice = this.preferredVoice;
    }
    utterance.rate = 1.05; // Slightly faster natural conversational pace
    utterance.pitch = 1.0;
    utterance.onend = () => onDone?.();
    utterance.onerror = () => onDone?.();

    this.synth.speak(utterance);
  }

  public stopSpeaking() {
    if (this.synth) {
      this.synth.cancel();
    }
  }
}

export const browserVoice = new BrowserVoiceEngine();
