import { useEffect, useRef, useState } from 'react';
import { Film, Maximize2, Pause, Play, Volume2, VolumeX } from 'lucide-react';

interface VideoPlayerProps {
  src: string;
  title: string;
  poster?: string;
}

export function VideoPlayer({ src, title, poster }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setPlaying(false);
    setProgress(0);
    setFailed(false);
  }, [src]);

  const togglePlay = async () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      try {
        await vid.play();
        setPlaying(true);
      } catch {
        setPlaying(false);
      }
    } else {
      vid.pause();
      setPlaying(false);
    }
  };

  const toggleMute = () => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted = !vid.muted;
    setMuted(vid.muted);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const vid = videoRef.current;
    if (!vid || !duration) return;
    const pct = Number(e.target.value);
    vid.currentTime = (pct / 100) * duration;
    setProgress(pct);
  };

  const handleFullscreen = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.requestFullscreen) {
      vid.requestFullscreen().catch(() => {});
    }
  };

  const formatTime = (sec: number) => {
    if (!Number.isFinite(sec) || sec <= 0) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  if (failed) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#1B102B] to-[#0B0711] text-[#F7F1FF]">
        <Film className="w-8 h-8 text-[#C77DFF] mb-3" />
        <p className="font-display text-2xl font-semibold">{title}</p>
        <p className="text-xs text-[#B4A3CC] mt-1">
          Video clip could not be played in this browser.
        </p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-[#0B0711] group select-none">
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        muted={muted}
        loop
        playsInline
        preload="metadata"
        onTimeUpdate={() => {
          const vid = videoRef.current;
          if (!vid || !vid.duration) return;
          setProgress((vid.currentTime / vid.duration) * 100);
        }}
        onLoadedMetadata={() => {
          if (videoRef.current) {
            setDuration(videoRef.current.duration);
          }
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onError={() => setFailed(true)}
        onClick={togglePlay}
        className="w-full h-full object-cover cursor-pointer"
      />

      {/* Center Play Overlay when paused */}
      {!playing && (
        <button
          type="button"
          onClick={togglePlay}
          aria-label={`Play ${title} video`}
          className="absolute inset-0 flex items-center justify-center bg-black/25 transition-colors hover:bg-black/35"
        >
          <span className="w-16 h-16 rounded-full bg-[#6D11B8]/95 text-white flex items-center justify-center shadow-2xl border border-white/25 transition-transform group-hover:scale-105">
            <Play className="w-7 h-7 fill-white ml-0.5" />
          </span>
        </button>
      )}

      {/* Bottom Scrim & Controls */}
      <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/85 via-black/45 to-transparent text-white space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium truncate pr-4">{title}</span>
          <span className="font-mono-tabular text-[11px] text-[#E4C2FF] shrink-0">
            {formatTime((progress / 100) * duration)} / {formatTime(duration)}
          </span>
        </div>

        <input
          type="range"
          min={0}
          max={100}
          step={0.5}
          value={progress}
          onChange={handleSeek}
          aria-label="Seek video progress"
          className="w-full h-1 accent-[#9D4EDD] cursor-pointer"
        />

        <div className="flex items-center justify-between pt-0.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={playing ? 'Pause video' : 'Play video'}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition-colors"
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute video' : 'Mute video'}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition-colors"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>

          <button
            type="button"
            onClick={handleFullscreen}
            aria-label="Fullscreen video"
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition-colors"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
