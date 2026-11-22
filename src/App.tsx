import { useCallback, useEffect, useRef, useState } from 'react';
import { BellRing, X } from 'lucide-react';
import { ControlsSidebar } from './components/ControlsSidebar';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExportModal } from './components/ExportModal';
import { Navbar } from './components/Navbar';
import { VideoStage } from './components/VideoStage';
import { WorkflowSection } from './components/WorkflowSection';
import {
  BorderSettings,
  clampSettings,
  DEFAULT_BORDER_SETTINGS,
  formatBytes,
} from './utils/borderConfig';
import { DEMO_CLIPS } from './utils/demoVideos';
import { BN_COPY } from './utils/i18n';
import { sendDownloadNotification } from './utils/notifications';
import { capturePngSnapshot, ExportResult } from './utils/videoExporter';

interface StudioNotification {
  id: number;
  title: string;
  body: string;
}

function StudioWorkspace() {
  const t = BN_COPY;

  const [settings, setSettings] = useState<BorderSettings>(DEFAULT_BORDER_SETTINGS);
  const [mode, setMode] = useState<'demo' | 'uploaded'>('demo');
  const [demoClipId, setDemoClipId] = useState<string>(DEMO_CLIPS[0].id);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);

  const [uploadedVideoUrl, setUploadedVideoUrl] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [videoSize, setVideoSize] = useState<{ width: number; height: number }>({
    width: 1280,
    height: 720,
  });
  const [uploadedDurationSec, setUploadedDurationSec] = useState<number>(8);

  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [notification, setNotification] = useState<StudioNotification | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const elapsedSecondsRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      if (uploadedVideoUrl) {
        URL.revokeObjectURL(uploadedVideoUrl);
      }
    };
  }, [uploadedVideoUrl]);

  const showNotification = useCallback((title: string, body: string) => {
    const id = Date.now();
    setNotification({ id, title, body });
    setTimeout(() => {
      setNotification((prev) => (prev?.id === id ? null : prev));
    }, 6000);
  }, []);

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((prev) => {
      const next = !prev;
      if (mode === 'uploaded' && videoRef.current) {
        if (next) {
          videoRef.current.play().catch(() => {});
        } else {
          videoRef.current.pause();
        }
      }
      return next;
    });
  }, [mode]);

  const handleUploadFile = (file: File) => {
    if (uploadedVideoUrl) {
      URL.revokeObjectURL(uploadedVideoUrl);
    }
    const url = URL.createObjectURL(file);
    setUploadedVideoUrl(url);
    setUploadedFileName(file.name);
    setMode('uploaded');
  };

  const handleClearUpload = () => {
    if (uploadedVideoUrl) {
      URL.revokeObjectURL(uploadedVideoUrl);
    }
    setUploadedVideoUrl(null);
    setUploadedFileName(null);
    setVideoSize({ width: 1280, height: 720 });
    setMode('demo');
  };

  const handleExportCompleted = (result: ExportResult) => {
    const message = `${result.fileName} (${formatBytes(result.fileSizeBytes)}) ডাউনলোড সম্পন্ন হয়েছে।`;
    showNotification('ভিডিও ডাউনলোড সম্পন্ন', message);
    sendDownloadNotification({
      title: 'Bashar Frame Studio — ডাউনলোড সম্পন্ন',
      body: message,
    });
  };

  const handleCaptureSnapshot = useCallback(
    (elapsedSeconds: number) => {
      const srcW =
        mode === 'uploaded' && videoRef.current
          ? videoRef.current.videoWidth || videoSize.width
          : videoSize.width;
      const srcH =
        mode === 'uploaded' && videoRef.current
          ? videoRef.current.videoHeight || videoSize.height
          : videoSize.height;
      const snap = capturePngSnapshot(
        settings,
        mode,
        demoClipId,
        videoRef.current,
        srcW,
        srcH,
        elapsedSeconds
      );
      const a = document.createElement('a');
      a.href = snap.url;
      a.download = snap.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showNotification('ফ্রেম সেভ সম্পন্ন', `${snap.fileName} ডাউনলোড হয়েছে।`);
    },
    [demoClipId, mode, settings, showNotification, videoSize.height, videoSize.width]
  );

  // Global keyboard shortcuts: Space (play/pause), S (snapshot), E (export modal)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === 'Escape' && exportModalOpen) {
        setExportModalOpen(false);
        return;
      }

      if (exportModalOpen) return;

      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        target?.isContentEditable
      ) {
        return;
      }

      if (e.code === 'Space' || e.key === ' ') {
        if (tag === 'button' || tag === 'a') return;
        e.preventDefault();
        handleTogglePlay();
        return;
      }

      const lowerKey = e.key.toLowerCase();
      if (lowerKey === 's') {
        e.preventDefault();
        handleCaptureSnapshot(elapsedSecondsRef.current);
      } else if (lowerKey === 'e') {
        e.preventDefault();
        setExportModalOpen(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [exportModalOpen, handleCaptureSnapshot, handleTogglePlay]);

  const ringCssVars = {
    ['--c1' as string]: settings.colors[0] || '#2563EB',
    ['--c2' as string]: settings.colors[1] || '#06B6D4',
    ['--c3' as string]: settings.colors[2] || settings.colors[0] || '#10B981',
    ['--c4' as string]: settings.colors[3] || settings.colors[1] || '#F59E0B',
    ['--c5' as string]: settings.colors[4] || settings.colors[2] || '#EA580C',
  };

  return (
    <div
      style={ringCssVars}
      className={`min-h-screen bg-[#0B0B0E] text-zinc-100 flex flex-col${exportModalOpen ? ' export-active' : ''}`}
    >
      <Navbar t={t} />

      <main id="studio" className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 space-y-8">
        {/* Intro Heading Row */}
        <div className="flex flex-col items-start gap-2">
          <h1
            className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-50"
            style={{ textWrap: 'balance' }}
          >
            {t.heroTitle}
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 max-w-2xl">
            {t.heroSubtitle}
          </p>
        </div>

        {/* Primary Two-Column Studio Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
          <VideoStage
            settings={settings}
            mode={mode}
            demoClipId={demoClipId}
            onDemoClipChange={(id) => {
              setDemoClipId(id);
              setMode('demo');
            }}
            uploadedVideoUrl={uploadedVideoUrl}
            uploadedFileName={uploadedFileName}
            onUploadFile={handleUploadFile}
            onClearUpload={handleClearUpload}
            onOpenExport={() => setExportModalOpen(true)}
            onCaptureSnapshot={handleCaptureSnapshot}
            videoRef={videoRef}
            videoSize={videoSize}
            onVideoMetadata={(w, h, d) => {
              setVideoSize({ width: w, height: h });
              setUploadedDurationSec(d);
            }}
            isPlaying={isPlaying}
            onTogglePlay={handleTogglePlay}
            onPlayingChange={setIsPlaying}
            elapsedSecondsRef={elapsedSecondsRef}
            suspended={exportModalOpen}
            t={t}
          />

          <ControlsSidebar
            settings={settings}
            onChange={(next) => setSettings(clampSettings(next))}
            t={t}
          />
        </div>

        {/* 3-Step Workflow Guide */}
        <WorkflowSection t={t} />
      </main>

      <footer className="border-t border-white/[0.08] py-5 px-4 sm:px-6 text-xs text-zinc-400">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <span
            className="chroma-text-ring-soft rounded-lg px-3 py-1 font-display font-medium text-zinc-100"
            style={{ ['--ring-bg' as string]: '#0E0E13' }}
          >
            Bashar Frame Studio
          </span>
          <span className="text-zinc-500">
            {t.footerTagline}
          </span>
        </div>
      </footer>

      <ExportModal
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        settings={settings}
        mode={mode}
        demoClipId={demoClipId}
        uploadedVideoElement={videoRef.current}
        sourceWidth={videoSize.width}
        sourceHeight={videoSize.height}
        uploadedDurationSec={uploadedDurationSec}
        onExportCompleted={handleExportCompleted}
        t={t}
      />

      {notification && (
        <div
          role="status"
          aria-live="polite"
          data-testid="download-notification"
          className="fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border border-emerald-500/35 bg-[#13171A] px-4 py-3 text-zinc-100 shadow-2xl flex items-start gap-3"
        >
          <BellRing className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="flex-1 min-w-0 space-y-0.5">
            <p className="text-xs font-semibold text-emerald-300">{notification.title}</p>
            <p className="text-xs text-zinc-300 break-words">{notification.body}</p>
          </div>
          <button
            type="button"
            onClick={() => setNotification(null)}
            aria-label="নোটিফিকেশন বন্ধ করুন"
            className="text-zinc-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StudioWorkspace />
    </ErrorBoundary>
  );
}
