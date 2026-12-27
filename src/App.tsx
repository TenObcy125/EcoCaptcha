import { useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { createCanvasGame } from "./canvas";
import { Check, Loader2, Star } from "lucide-react";

type Feedback = {
  correct: boolean;
  message: string;
};

type CaptchaState = "idle" | "verifying" | "challenge" | "verified";

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<ReturnType<typeof createCanvasGame> | null>(null);

  const [captchaState, setCaptchaState] = useState<CaptchaState>("idle");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [progress, setProgress] = useState(1);
  const [roundResult, setRoundResult] = useState<boolean | null>(null);

  useEffect(() => {
    if (captchaState !== "challenge" || !canvasRef.current) return;

    gameRef.current = createCanvasGame(canvasRef.current, {
      onAnswer: (correct, message) => {
        setFeedback({ correct, message });
      },
      onProgress: setProgress,
      onRoundEnd: (won) => {
        setRoundResult(won);
      }
    });

    return () => {
      gameRef.current?.destroy();
      gameRef.current = null;
    };
  }, [captchaState]);

  useEffect(() => {
    if (roundResult !== true) return;

    const duration = 3500;
    const end = Date.now() + duration;

    const interval = window.setInterval(() => {
      confetti({
        particleCount: 5,
        angle: 60,
        spread: 60,
        origin: { x: 0, y: 0.8 }
      });

      confetti({
        particleCount: 5,
        angle: 120,
        spread: 60,
        origin: { x: 1, y: 0.8 }
      });

      if (Date.now() >= end) {
        window.clearInterval(interval);
      }
    }, 180);

    return () => window.clearInterval(interval);
  }, [roundResult]);

  function handleCheckboxClick() {
    if (captchaState !== "idle") return;
    setCaptchaState("verifying");

    window.setTimeout(() => {
      setCaptchaState("challenge");
    }, 650);
  }

  function handleNext() {
    setFeedback(null);
    gameRef.current?.next();
  }

  function handleRetry() {
    setRoundResult(null);
    setFeedback(null);
    setProgress(1);
    gameRef.current?.restartRound();
  }

  function handleFinishVerified() {
    setRoundResult(null);
    setFeedback(null);
    setProgress(1);
    setCaptchaState("verified");
  }

  return (
    <main className="min-h-screen w-full flex flex-col items-center justify-center bg-[#f7f7f7] px-4 py-8">
      {captchaState !== "challenge" && (
        <div className="w-full max-w-[340px] rounded-xl border border-neutral-300 bg-white px-4 py-3.5 shadow-sm flex items-center justify-between gap-4 animate-fade-in">
          <button
            type="button"
            onClick={handleCheckboxClick}
            disabled={captchaState !== "idle"}
            className="flex items-center gap-3 text-left group disabled:cursor-default"
          >
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded border-2 transition-colors ${captchaState === "verified"
                  ? "border-[#58cc02] bg-[#58cc02] text-white"
                  : captchaState === "verifying"
                    ? "border-transparent bg-transparent"
                    : "border-neutral-300 bg-white group-hover:border-neutral-400"
                }`}
            >
              {captchaState === "verifying" && (
                <Loader2 className="h-6 w-6 animate-spin text-[#1cb0f6]" />
              )}
              {captchaState === "verified" && (
                <Check className="h-5 w-5 stroke-[3]" />
              )}
            </span>

            <span className="text-[15px] font-bold text-neutral-700 select-none">
              {captchaState === "verified"
                ? "Verified!"
                : "I'm not a robot"}
            </span>
          </button>

          <div className="flex flex-col items-center shrink-0">
            <img
              src="/assets/logo.png"
              alt="Logo"
              className="w-16 object-contain"
            />
            <span className="mt-1 text-[10px] font-bold tracking-wide text-neutral-400">
              EcoCaptcha
            </span>
          </div>
        </div>
      )}

      {captchaState === "challenge" && (
        <div className="w-full max-w-[512px] animate-modal-pop">
          <div className="w-full flex justify-center mb-8">
            <img src="/assets/logo.png" className="w-48" alt="Logo" />
          </div>

          <header className="mb-5">
            <h1 className="text-2xl font-extrabold text-neutral-800">
              Solve this problem
            </h1>

            <p className="text-neutral-500">
              Match the trash with the correct bin.
            </p>
          </header>

          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold tracking-wider text-neutral-500">
                YOUR PROGRESS
              </span>

              <span className="text-sm font-bold text-neutral-600">
                {progress}/3
              </span>
            </div>

            <div className="h-3 w-full rounded-full bg-neutral-200 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#58cc02] transition-all duration-700 ease-out"
                style={{
                  width: `${(progress / 3) * 100}%`
                }}
              />
            </div>
          </div>

          <div className="relative overflow-hidden rounded-2xl shadow-sm">
            <canvas
              ref={canvasRef}
              className="block w-full"
              style={{
                aspectRatio: "512 / 600"
              }}
            />
          </div>
        </div>
      )}

      {feedback && (
        <div
          key={`${progress}-${feedback.correct}`}
          className={`fixed bottom-0 left-0 right-0 z-40 border-t-2 p-5 pb-8 animate-slide-up ${feedback.correct
              ? "bg-green-100 border-green-500"
              : "bg-red-100 border-red-500"
            }`}
        >
          <div className="mx-auto max-w-[512px]">
            <h2
              className={`text-xl font-extrabold mb-2 ${feedback.correct ? "text-green-700" : "text-red-700"
                }`}
            >
              {feedback.correct
                ? "Amazing! Correct answer!"
                : "Not quite! Try again next time."}
            </h2>

            <p className="text-neutral-700 leading-relaxed mb-5">
              {feedback.message}
            </p>

            <button
              onClick={handleNext}
              className={`w-full rounded-xl py-3 font-bold text-lg text-white border-b-4 active:translate-y-1 active:border-b-0 transition-transform ${feedback.correct
                  ? "bg-green-500 border-green-700"
                  : "bg-red-500 border-red-700"
                }`}
            >
              Continue
            </button>
          </div>
        </div>
      )}

      {roundResult !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-5 animate-fade-in">
          <div className="w-full max-w-sm rounded-3xl bg-white p-7 text-center shadow-2xl animate-modal-pop">
            {roundResult ? (
              <>
                <div className="text-7xl mb-5 animate-bounce">🏆</div>

                <h2 className="text-3xl font-extrabold text-neutral-800 mb-3">
                  Perfect!
                </h2>

                <p className="text-neutral-500 mb-7">
                  You answered all 3 questions correctly. You're an eco hero!
                </p>

                <div className="text-4xl mb-7 flex gap-2 w-full items-center justify-center">
                  <Star color="orange" fill="orange" size={36} />
                  <Star color="orange" fill="orange" size={36} />
                  <Star color="orange" fill="orange" size={36} />
                </div>

                <div className="flex flex-col gap-3">
                  <button
                    onClick={handleFinishVerified}
                    className="w-full rounded-xl bg-[#58cc02] py-3 text-lg font-bold text-white border-b-4 border-green-700 active:translate-y-1 active:border-b-0"
                  >
                    Done
                  </button>
                  <button
                    onClick={handleRetry}
                    className="w-full rounded-xl bg-neutral-100 py-2.5 text-sm font-bold text-neutral-600 hover:bg-neutral-200 transition-colors"
                  >
                    Play again
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="text-7xl mb-5">💪</div>

                <h2 className="text-3xl font-extrabold text-neutral-800 mb-3">
                  Almost there!
                </h2>

                <p className="text-neutral-500 mb-7">
                  You need 3 out of 3 correct answers to complete this challenge.
                  Don't give up!
                </p>

                <button
                  onClick={handleRetry}
                  className="w-full rounded-xl bg-[#58cc02] py-3 text-lg font-bold text-white border-b-4 border-green-700 active:translate-y-1 active:border-b-0"
                >
                  Try again
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <style>{`
        @keyframes slide-up {
          from {
            transform: translate3d(0, 100%, 0);
          }
          to {
            transform: translate3d(0, 0, 0);
          }
        }

        @keyframes fade-in {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        @keyframes modal-pop {
          from {
            opacity: 0;
            transform: scale(0.85) translateY(20px);
          }
          to {
            opacity: 1;
            transform: scale(1) translateY(0);
          }
        }

        .animate-slide-up {
          animation: slide-up 350ms cubic-bezier(0.16, 1, 0.3, 1) both;
          will-change: transform;
        }

        .animate-fade-in {
          animation: fade-in 200ms ease-out both;
        }

        .animate-modal-pop {
          animation: modal-pop 350ms cubic-bezier(0.16, 1, 0.3, 1) both;
        }
      `}</style>
    </main>
  );
}