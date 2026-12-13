import { useEffect, useState } from "react";
import { Volume2, Square } from "lucide-react";
import { Button } from "@/components/ui/button";

type ArabicListenButtonProps = {
  /** Arabic text to pronounce. Include harakat for the clearest result. */
  text: string;
  className?: string;
};

/**
 * Reads Arabic lesson text using the Arabic voice installed in the
 * student's browser/device. This is browser speech, not an AI/Qur'an reciter.
 */
export function ArabicListenButton({
  text,
  className,
}: ArabicListenButtonProps) {
  const [speaking, setSpeaking] = useState(false);
  const [supported, setSupported] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setSupported(false);
      return;
    }

    const synthesis = window.speechSynthesis;
    const stop = () => setSpeaking(false);
    synthesis.addEventListener?.("voiceschanged", stop);

    return () => {
      synthesis.cancel();
      synthesis.removeEventListener?.("voiceschanged", stop);
    };
  }, []);

  const handleClick = () => {
    if (!supported || !text.trim()) return;

    const synthesis = window.speechSynthesis;

    if (speaking) {
      synthesis.cancel();
      setSpeaking(false);
      return;
    }

    synthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text.trim());
    utterance.lang = "ar-SA";
    utterance.rate = 0.78;
    utterance.pitch = 1;

    const arabicVoice = synthesis
      .getVoices()
      .find((voice) => voice.lang.toLowerCase().startsWith("ar"));

    if (arabicVoice) utterance.voice = arabicVoice;

    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);

    setSpeaking(true);
    synthesis.speak(utterance);
  };

  if (!supported) return null;

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={handleClick}
      disabled={!text.trim()}
      aria-label={speaking ? "Stop Arabic pronunciation" : "Listen to Arabic pronunciation"}
      className={className}
    >
      {speaking ? <Square /> : <Volume2 />}
      {speaking ? "Stop" : "Listen"}
    </Button>
  );
}

export default ArabicListenButton;
