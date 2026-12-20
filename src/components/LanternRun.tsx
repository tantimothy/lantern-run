import { useEffect, useRef, useState, type RefObject } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Flame,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";
import { initialHud, mountGame, type GameApi, type Hold, type Hud } from "@/game/engine";
import { LEVELS } from "@/game/levels";

export function LanternRun() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const apiRef = useRef<GameApi | null>(null);
  const [hud, setHud] = useState<Hud>(() => initialHud());

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let alive = true;
    const api = mountGame(canvas, (next) => {
      if (alive) setHud(next);
    });
    apiRef.current = api;
    return () => {
      alive = false;
      api.destroy();
      apiRef.current = null;
    };
  }, []);

  const pips = Math.min(2, (hud.grounded ? 1 : 0) + hud.airJumps);

  return (
    <main className="flex h-dvh flex-col bg-bg text-fg">
      <div className="relative min-h-0 flex-1">
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none" aria-label="Lantern Run" />

        {hud.phase === "play" || hud.phase === "pause" ? (
          <header className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-3 sm:p-4">
            <div className="pointer-events-auto rounded-lg border border-border bg-bg-deep/85 px-3 py-2">
              <p className="font-display text-lg leading-none">{hud.levelName}</p>
              <p className="mt-1 text-sm text-muted">
                <span className="text-primary">{hud.coins}</span>
                <span> / {hud.coinTotal} coins</span>
              </p>
              <div className="mt-2 flex items-center gap-1.5" aria-label={`${pips} jumps ready`}>
                {[0, 1].map((i) => (
                  <span
                    key={i}
                    className={i < pips ? "h-2 w-6 rounded-full bg-accent" : "h-2 w-6 rounded-full bg-border"}
                  />
                ))}
              </div>
            </div>
            <div className="pointer-events-auto flex gap-2">
              <IconButton label={hud.muted ? "Unmute" : "Mute"} onClick={() => apiRef.current?.toggleMute()}>
                {hud.muted ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}
              </IconButton>
              <IconButton label="Restart level" onClick={() => apiRef.current?.restart()}>
                <RotateCcw className="size-5" />
              </IconButton>
              <IconButton label="Pause" onClick={() => apiRef.current?.pause()}>
                <Pause className="size-5" />
              </IconButton>
            </div>
          </header>
        ) : null}

        {hud.phase === "play" && hud.showHint ? (
          <p className="pointer-events-none absolute inset-x-0 top-24 px-6 text-center text-sm sm:top-28">
            <span className="inline-block rounded-full bg-bg-deep/80 px-4 py-2 text-fg">{hud.hint}</span>
          </p>
        ) : null}

        {hud.phase === "title" ? (
          <Overlay>
            <div className="mb-4 flex items-center gap-3">
              <span className="flex size-11 items-center justify-center rounded-full bg-primary text-primary-ink">
                <Flame aria-hidden />
              </span>
              <p className="text-sm tracking-wide text-accent">Dusk cliffs</p>
            </div>
            <h1 className="font-display text-5xl leading-none sm:text-6xl">Lantern Run</h1>
            <p className="mt-3 max-w-md text-base leading-relaxed text-muted">
              Carry the last flame across three cliffs. Run, double-jump, and don’t drop it on the thorns.
            </p>
            <div className="mt-5 grid gap-2 sm:grid-cols-3">
              {LEVELS.map((level, index) => {
                const best = hud.best[level.id] ?? 0;
                const on = index === hud.levelIndex;
                return (
                  <button
                    key={level.id}
                    type="button"
                    onClick={() => apiRef.current?.pick(index)}
                    className={
                      on
                        ? "rounded-lg border border-primary bg-surface-2 px-3 py-3 text-left"
                        : "rounded-lg border border-border bg-surface px-3 py-3 text-left"
                    }
                  >
                    <span className="block font-display text-lg leading-tight">{level.name}</span>
                    <span className="mt-1 block text-sm text-muted">{level.blurb}</span>
                    <span className="mt-2 block text-sm text-primary">{best > 0 ? `Best ${best}` : "Unlit"}</span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              className="mt-5 min-h-11 rounded-full bg-primary px-6 py-3 font-semibold text-primary-ink"
              onClick={() => apiRef.current?.startPicked()}
            >
              Light the path
            </button>
            <p className="mt-3 hidden text-sm text-muted md:block">
              A D run · Space jump · jump again to double · S drops through · R restarts
            </p>
          </Overlay>
        ) : null}

        {hud.phase === "pause" ? (
          <Overlay>
            <h2 className="font-display text-4xl">The flame waits</h2>
            <p className="mt-2 text-muted">{hud.levelName}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                className="min-h-11 rounded-full bg-primary px-5 py-3 font-semibold text-primary-ink"
                onClick={() => apiRef.current?.resume()}
              >
                <Play className="mr-2 inline size-4" aria-hidden />
                Resume
              </button>
              <button
                type="button"
                className="min-h-11 rounded-full border border-border bg-surface px-5 py-3"
                onClick={() => apiRef.current?.restart()}
              >
                Restart level
              </button>
              <button
                type="button"
                className="min-h-11 rounded-full border border-border bg-surface px-5 py-3"
                onClick={() => apiRef.current?.toTitle()}
              >
                Levels
              </button>
            </div>
          </Overlay>
        ) : null}

        {hud.phase === "dead" ? (
          <Overlay>
            <h2 className="font-display text-4xl text-danger">The flame went out</h2>
            <p className="mt-2 max-w-md text-muted">
              Back to the last lantern. Coins you already pocketed stay with you.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                className="min-h-11 rounded-full bg-primary px-5 py-3 font-semibold text-primary-ink"
                onClick={() => apiRef.current?.respawn()}
              >
                Respawn
              </button>
              <button
                type="button"
                className="min-h-11 rounded-full border border-border bg-surface px-5 py-3"
                onClick={() => apiRef.current?.restart()}
              >
                Restart level
              </button>
              <button
                type="button"
                className="min-h-11 rounded-full border border-border bg-surface px-5 py-3"
                onClick={() => apiRef.current?.toTitle()}
              >
                Levels
              </button>
            </div>
          </Overlay>
        ) : null}

        {hud.phase === "clear" ? (
          <Overlay>
            <h2 className="font-display text-4xl">The pennant takes it</h2>
            <p className="mt-2 text-muted">
              {hud.levelName} · {hud.coins} / {hud.coinTotal} coins
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                className="min-h-11 rounded-full bg-primary px-5 py-3 font-semibold text-primary-ink"
                onClick={() => apiRef.current?.next()}
              >
                Next cliff
              </button>
              <button
                type="button"
                className="min-h-11 rounded-full border border-border bg-surface px-5 py-3"
                onClick={() => apiRef.current?.restart()}
              >
                Run it again
              </button>
              <button
                type="button"
                className="min-h-11 rounded-full border border-border bg-surface px-5 py-3"
                onClick={() => apiRef.current?.toTitle()}
              >
                Levels
              </button>
            </div>
          </Overlay>
        ) : null}

        {hud.phase === "finale" ? (
          <Overlay>
            <h2 className="font-display text-4xl">The cliffs keep the light</h2>
            <p className="mt-2 max-w-md text-muted">
              Three pennants. {hud.runCoins} coins gathered on this run.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                className="min-h-11 rounded-full bg-primary px-5 py-3 font-semibold text-primary-ink"
                onClick={() => apiRef.current?.toTitle()}
              >
                Choose a cliff
              </button>
              <button
                type="button"
                className="min-h-11 rounded-full border border-border bg-surface px-5 py-3"
                onClick={() => apiRef.current?.start(0)}
              >
                From the first flame
              </button>
            </div>
          </Overlay>
        ) : null}
      </div>

      {hud.phase === "play" ? (
        <div className="safe-bottom flex items-end justify-between gap-3 border-t border-border bg-bg-deep px-3 pt-3 md:hidden">
          <div className="flex gap-2">
            <HoldButton apiRef={apiRef} label="Left" hold="left">
              <ChevronLeft className="size-6" />
            </HoldButton>
            <HoldButton apiRef={apiRef} label="Down" hold="down">
              <ChevronDown className="size-6" />
            </HoldButton>
            <HoldButton apiRef={apiRef} label="Right" hold="right">
              <ChevronRight className="size-6" />
            </HoldButton>
          </div>
          <HoldButton apiRef={apiRef} label="Jump" hold="jump" emphasis>
            <span className="font-semibold">Jump</span>
          </HoldButton>
        </div>
      ) : null}
    </main>
  );
}

function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center overflow-y-auto bg-bg/70 p-4">
      <div className="w-full max-w-xl rounded-lg border border-border bg-bg-deep px-5 py-6 sm:px-8">{children}</div>
    </div>
  );
}

function IconButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex size-11 items-center justify-center rounded-full border border-border bg-bg-deep/85 text-fg"
    >
      <span className="size-5">{children}</span>
    </button>
  );
}

function HoldButton({
  apiRef,
  label,
  hold,
  emphasis,
  children,
}: {
  apiRef: RefObject<GameApi | null>;
  label: string;
  hold: Hold;
  emphasis?: boolean;
  children: React.ReactNode;
}) {
  const set = (on: boolean) => (event: React.PointerEvent<HTMLButtonElement>) => {
    if (on) event.currentTarget.setPointerCapture(event.pointerId);
    apiRef.current?.setHold(hold, on);
  };
  return (
    <button
      type="button"
      aria-label={label}
      onPointerDown={set(true)}
      onPointerUp={set(false)}
      onPointerCancel={set(false)}
      onLostPointerCapture={set(false)}
      className={
        emphasis
          ? "mb-1 flex h-16 min-w-24 items-center justify-center rounded-full bg-primary px-5 text-primary-ink"
          : "mb-1 flex size-14 items-center justify-center rounded-full border border-border bg-surface text-fg"
      }
    >
      {children}
    </button>
  );
}
