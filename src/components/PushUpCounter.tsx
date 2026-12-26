"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { Coins, RotateCcw, VideoOff } from "lucide-react";
import PushUpFigure from "@/components/PushUpFigure";
import * as tf from "@tensorflow/tfjs";
import "@tensorflow/tfjs-backend-webgl";
import * as poseDetection from "@tensorflow-models/pose-detection";

type Keypoint = poseDetection.Keypoint;
type Phase = "init" | "up" | "down";

const DOWN_ANGLE = 95;
const UP_ANGLE = 155;
const MIN_SCORE = 0.35;
const READY_FRAMES = 5;

function angleAt(a: Keypoint, b: Keypoint, c: Keypoint) {
  const v1x = a.x - b.x, v1y = a.y - b.y;
  const v2x = c.x - b.x, v2y = c.y - b.y;
  const dot = v1x * v2x + v1y * v2y;
  const mag = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
  if (mag === 0) return 180;
  return (Math.acos(Math.max(-1, Math.min(1, dot / mag))) * 180) / Math.PI;
}

function elbowAngle(kps: Keypoint[]) {
  const map: Record<string, Keypoint> = {};
  for (const k of kps) if (k.name) map[k.name] = k;
  const angles: number[] = [];
  let visibleSides = 0;
  for (const side of ["left", "right"] as const) {
    const sh = map[`${side}_shoulder`];
    const el = map[`${side}_elbow`];
    const wr = map[`${side}_wrist`];
    if (
      sh && el && wr &&
      (sh.score ?? 0) > MIN_SCORE &&
      (el.score ?? 0) > MIN_SCORE &&
      (wr.score ?? 0) > MIN_SCORE
    ) {
      visibleSides++;
      angles.push(angleAt(sh, el, wr));
    }
  }
  if (!angles.length) return { angle: null, visibleSides };
  return {
    angle: angles.reduce((a, b) => a + b, 0) / angles.length,
    visibleSides,
  };
}

interface Props {
  target?: number;
  cooldownDays?: number;
  onSuccess?: (info: { reps: number; coinsAwarded: number }) => void;
  onCount?: (n: number) => void;
}

export default function PushUpCounter({ target = 10, cooldownDays = 5, onSuccess, onCount }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const detectorRef = useRef<poseDetection.PoseDetector | null>(null);
  const rafRef = useRef<number | null>(null);
  const phaseRef = useRef<Phase>("init");
  const readyCountRef = useRef(0);
  const audioRef = useRef<AudioContext | null>(null);
  const lastCountRef = useRef(0);

  const [count, setCount] = useState(0);
  const [angle, setAngle] = useState<number | null>(null);
  const [phase, setPhase] = useState<Phase>("init");
  const [detected, setDetected] = useState(false);
  const [pulse, setPulse] = useState(0);
  const [loading, setLoading] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [consented, setConsented] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [coinsAwarded, setCoinsAwarded] = useState<number | null>(null);
  const [submitError, setSubmitError] = useState("");
  const running = consented;

  const beep = useCallback(() => {
    try {
      if (!audioRef.current) {
        audioRef.current = new (window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      }
      const ctx = audioRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 880;
      osc.type = "sine";
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.2);
    } catch {}
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      try { navigator.vibrate(40); } catch {}
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    let stream: MediaStream | null = null;

    async function init() {
      try {
        setLoading("Камер асаж байна...");
        setError("");
        await tf.setBackend("webgl");
        await tf.ready();

        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: 640, height: 480 },
          audio: false,
        });
        if (cancelled) return;

        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await new Promise<void>((res) => {
          if (video.readyState >= 2) return res();
          video.onloadedmetadata = () => res();
        });
        await video.play();

        setLoading("Тоолуур ачаалж байна...");
        const detector = await poseDetection.createDetector(
          poseDetection.SupportedModels.MoveNet,
          // Our own copy, so no other company learns who counts push-ups
          { modelType: poseDetection.movenet.modelType.SINGLEPOSE_LIGHTNING, modelUrl: "/models/movenet-lightning-4/model.json" },
        );
        if (cancelled) {
          detector.dispose();
          return;
        }
        detectorRef.current = detector;
        setLoading("");
        loop();
      } catch (e) {
        if (!cancelled) {
          const name = e instanceof Error ? e.name : "";
          setError(
            name === "NotAllowedError" ? "Камерын зөвшөөрөл алга. Утас эсвэл браузерынхаа тохиргооноос SideQuest-д камер зөвшөөрөөрэй."
              : name === "NotFoundError" ? "Энэ төхөөрөмжид камер олдсонгүй."
              : name === "NotReadableError" ? "Камерыг өөр апп ашиглаж байна. Түүнийг хаагаад дахин оролдоорой."
              : "Камер асаж чадсангүй. Интернетээ шалгаад дахин оролдоорой.",
          );
        }
      }
    }

    async function loop() {
      if (cancelled) return;
      const video = videoRef.current;
      const detector = detectorRef.current;
      if (!video || !detector || video.readyState < 2) {
        rafRef.current = requestAnimationFrame(loop);
        return;
      }
      try {
        const poses = await detector.estimatePoses(video, { flipHorizontal: false });
        const kps = poses[0]?.keypoints;
        if (kps) {
          const { angle: a, visibleSides } = elbowAngle(kps);
          drawSkeleton(kps, phaseRef.current);

          if (a !== null && visibleSides >= 1) {
            readyCountRef.current = Math.min(readyCountRef.current + 1, READY_FRAMES);
            if (readyCountRef.current >= READY_FRAMES) setDetected(true);
            setAngle(a);

            if (phaseRef.current === "init" && a > UP_ANGLE) {
              phaseRef.current = "up";
              setPhase("up");
            } else if (phaseRef.current === "up" && a < DOWN_ANGLE) {
              phaseRef.current = "down";
              setPhase("down");
            } else if (phaseRef.current === "down" && a > UP_ANGLE) {
              phaseRef.current = "up";
              setPhase("up");
              setCount((c) => c + 1);
            }
          } else {
            readyCountRef.current = 0;
            setDetected(false);
            setAngle(null);
          }
        } else {
          readyCountRef.current = 0;
          setDetected(false);
        }
      } catch {
        // skip frame
      }
      rafRef.current = requestAnimationFrame(loop);
    }

    function drawSkeleton(kps: Keypoint[], ph: Phase) {
      const canvas = canvasRef.current;
      const video = videoRef.current;
      if (!canvas || !video || !video.videoWidth) return;
      if (canvas.width !== video.videoWidth) canvas.width = video.videoWidth;
      if (canvas.height !== video.videoHeight) canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const armPairs: [string, string][] = [
        ["left_shoulder", "left_elbow"],
        ["left_elbow", "left_wrist"],
        ["right_shoulder", "right_elbow"],
        ["right_elbow", "right_wrist"],
      ];
      const bodyPairs: [string, string][] = [
        ["left_shoulder", "right_shoulder"],
        ["left_shoulder", "left_hip"],
        ["right_shoulder", "right_hip"],
        ["left_hip", "right_hip"],
        ["left_hip", "left_knee"],
        ["right_hip", "right_knee"],
        ["left_knee", "left_ankle"],
        ["right_knee", "right_ankle"],
      ];
      const map: Record<string, Keypoint> = {};
      for (const k of kps) if (k.name) map[k.name] = k;

      const armColor = ph === "down" ? "#FF4D9A" : ph === "up" ? "#C8FF3D" : "#FFC83D";

      ctx.lineWidth = 5;
      ctx.strokeStyle = armColor;
      ctx.shadowColor = armColor;
      ctx.shadowBlur = 12;
      for (const [a, b] of armPairs) {
        const A = map[a], B = map[b];
        if (!A || !B) continue;
        if ((A.score ?? 0) < MIN_SCORE || (B.score ?? 0) < MIN_SCORE) continue;
        ctx.beginPath();
        ctx.moveTo(A.x, A.y);
        ctx.lineTo(B.x, B.y);
        ctx.stroke();
      }

      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(200,255,61,0.6)";
      ctx.shadowBlur = 0;
      for (const [a, b] of bodyPairs) {
        const A = map[a], B = map[b];
        if (!A || !B) continue;
        if ((A.score ?? 0) < MIN_SCORE || (B.score ?? 0) < MIN_SCORE) continue;
        ctx.beginPath();
        ctx.moveTo(A.x, A.y);
        ctx.lineTo(B.x, B.y);
        ctx.stroke();
      }

      ctx.fillStyle = "#ffffff";
      ctx.shadowBlur = 8;
      ctx.shadowColor = armColor;
      for (const k of kps) {
        if ((k.score ?? 0) < MIN_SCORE) continue;
        ctx.beginPath();
        ctx.arc(k.x, k.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
    }

    if (running) init();
    return () => {
      cancelled = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      detectorRef.current?.dispose();
      detectorRef.current = null;
      stream?.getTracks().forEach((t) => t.stop());
      const v = videoRef.current;
      if (v) v.srcObject = null;
    };
  }, [running]);

  useEffect(() => {
    if (count > lastCountRef.current) {
      lastCountRef.current = count;
      onCount?.(count);
      beep();
      setPulse((p) => p + 1);
    }
  }, [count, beep, onCount]);

  useEffect(() => {
    let cancelled = false;
    async function finish() {
      if (done || count < target || submitting) return;
      setDone(true);
      setSubmitting(true);
      setSubmitError("");
      try {
        const res = await fetch("/api/pushups/complete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reps: count }),
        });
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok) {
          setSubmitError(data.error || `HTTP ${res.status}`);
          return;
        }
        setCoinsAwarded(data.coinsAwarded);
        onSuccess?.({ reps: data.reps, coinsAwarded: data.coinsAwarded });
      } catch (e) {
        if (!cancelled) {
          setSubmitError(e instanceof Error ? e.message : "Сүлжээний алдаа");
        }
      } finally {
        if (!cancelled) setSubmitting(false);
      }
    }
    finish();
    return () => {
      cancelled = true;
    };
  }, [count, target, done, submitting, onSuccess]);

  function reset() {
    setCount(0);
    setDone(false);
    setPhase("init");
    setAngle(null);
    setDetected(false);
    setCoinsAwarded(null);
    setSubmitError("");
    phaseRef.current = "init";
    readyCountRef.current = 0;
    lastCountRef.current = 0;
  }

  const progress = Math.min(count / target, 1);
  const angleProgress =
    angle === null
      ? 0
      : Math.max(0, Math.min(1, (UP_ANGLE - angle) / (UP_ANGLE - DOWN_ANGLE)));

  const status = error ? "Алдаа" : loading ? "Ачаалж байна" : detected ? "Харж байна" : "Биеэ харуул";

  return (
    <div className="w-full max-w-xl mx-auto space-y-3 lg:max-w-none">
      <div className="relative aspect-[3/4] sm:aspect-[4/3] bg-black rounded-3xl overflow-hidden lg:aspect-[16/9]">
        <video
          ref={videoRef}
          playsInline
          muted
          className="absolute inset-0 w-full h-full object-cover"
          style={{ transform: "scaleX(-1)" }}
        />
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none"
          style={{ transform: "scaleX(-1)" }}
        />

        {/* Whether the camera sees the body */}
        <span className="absolute left-3 top-3 inline-flex items-center gap-2 rounded-xl bg-black/75 px-3 py-2 text-sm font-semibold text-white" role="status">
          <span className={`h-2.5 w-2.5 rounded-full ${error ? "bg-[#FF5470]" : detected ? "bg-[#C8FF3D]" : "bg-[#FFC83D]"}`} /> {status}
        </span>

        <button onClick={reset} aria-label="Эхнээс нь" className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-xl bg-black/75 text-white">
          <RotateCcw size={19} aria-hidden="true" />
        </button>

        {/* How deep the current rep is */}
        <div className="absolute right-3 top-1/2 h-40 w-3 -translate-y-1/2 overflow-hidden rounded-full bg-white/20" aria-hidden="true">
          <div className="absolute inset-0 origin-bottom bg-[#C8FF3D] transition-transform duration-150" style={{ transform: `scaleY(${angleProgress})` }} />
        </div>

        {/* The count, readable from the floor */}
        <div className="absolute inset-x-3 bottom-3 text-white [text-shadow:0_2px_14px_rgb(0_0_0/0.8)]">
          <div className="flex items-end justify-between">
            <span key={pulse} className="font-display text-8xl font-black leading-[0.85] tnum animate-in zoom-in-75 duration-200">
              {count}<span className="text-3xl font-bold text-white/80">/{target}</span>
            </span>
            <span className="font-display text-2xl font-bold">{phase === "down" ? "Доош" : phase === "up" ? "Дээш" : "Бэлтгэ"}</span>
          </div>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-white/25">
            <div className="h-full origin-left rounded-full bg-[#C8FF3D] transition-transform duration-300" style={{ transform: `scaleX(${progress})` }} />
          </div>
        </div>

        {/* Privacy consent screen */}
        {!consented && !error && !done && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-5 bg-[#1C1830] p-6 text-white lg:flex-row lg:gap-10 lg:px-10">
            <PushUpFigure className="w-full max-w-[17rem] lg:w-1/2 lg:max-w-none" />
            <div className="w-full max-w-sm">
              <h3 className="flex items-start gap-2.5 font-display text-[1.35rem] font-extrabold leading-tight">
                <VideoOff size={25} className="mt-0.5 flex-shrink-0 text-[#C8FF3D]" aria-hidden="true" /> Бичлэг хаашаа ч явахгүй
              </h3>
              <p className="mt-3 leading-relaxed text-[#CFCBE0]">
                Тохойн өнцгийг энэ төхөөрөмж өөрөө тооцоолно. Дүрс хаана ч хадгалагдахгүй, манай сервер рүү зөвхөн хийсэн тоо очно. Хуудсаа хаахад камер унтарна.
              </p>
              <button onClick={() => setConsented(true)} className="btn-game mt-5 w-full !py-4 text-base">Камераа асаах</button>
            </div>
          </div>
        )}

        {/* Loading overlay */}
        {loading && consented && !error && !done && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/75 text-center font-semibold text-white">{loading}</div>
        )}

        {/* Hint when not detected */}
        {!error && !loading && !detected && running && !done && (
          <p className="pointer-events-none absolute inset-x-8 top-20 rounded-xl bg-black/75 px-4 py-3 text-center font-semibold text-white">
            Мөр, тохой, бугуйгаа камерт харуул
          </p>
        )}

        {/* Rep flash effect */}
        {pulse > 0 && <div key={`flash-${pulse}`} className="rep-flash pointer-events-none absolute inset-0" />}

        {/* Success overlay */}
        {done && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#C8FF3D] p-6 text-center text-[#0B0A12] animate-in fade-in" role="status">
            <div>
              <div className="font-display text-9xl font-black leading-[0.85] tnum animate-in zoom-in-50 duration-300">{count}</div>
              <div className="mt-2 font-display text-2xl font-extrabold">суниалт хийлээ!</div>
              {submitting && <div className="mt-4 font-semibold">Coin орж байна...</div>}
              {coinsAwarded !== null && (
                <div className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#0B0A12] px-5 py-3 font-display text-xl font-bold text-[#FFC83D] tnum">
                  <Coins size={22} aria-hidden="true" /> {coinsAwarded}
                </div>
              )}
              {submitError && <p className="mt-4 rounded-xl bg-[#0B0A12] px-4 py-3 font-semibold text-white">{submitError}</p>}
              {!submitting && coinsAwarded !== null && <p className="mt-4 font-medium">{cooldownDays} хоног амраад дахин ирээрэй.</p>}
            </div>
          </div>
        )}
      </div>

      {error && <p className="rounded-xl bg-destructive/15 p-4 font-medium text-neon-red" role="alert">{error}</p>}
    </div>
  );
}
