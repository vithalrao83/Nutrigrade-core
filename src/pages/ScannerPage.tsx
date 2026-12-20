import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Barcode,
  Camera,
  CheckCircle2,
  Eye,
  FileImage,
  Info,
  Package,
  Plus,
  RefreshCw,
  ScanLine,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { AnalysisLoader } from '../components/AnalysisLoader';
import { ImageReviewModal, type CapturedImageItem } from '../components/ImageReviewModal';
import { analyzeLabelImages, AnalysisApiError, lookupBarcode } from '../lib/analysisApi';
import { useAuth } from '../lib/auth';
import { saveScanEntry } from '../lib/historyStore';
import { processAndInspectImage } from '../lib/imageQuality';

type ScanMode = 'label' | 'barcode';

export function ScannerPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [mode, setMode] = useState<ScanMode>('label');
  const [images, setImages] = useState<CapturedImageItem[]>([]);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [replacingItem, setReplacingItem] = useState<CapturedImageItem | null>(null);
  const [hintBarcode, setHintBarcode] = useState('');

  // Barcode mode state
  const [manualBarcode, setManualBarcode] = useState('');
  const [barcodeCameraActive, setBarcodeCameraActive] = useState(false);
  const [barcodeNotFound, setBarcodeNotFound] = useState<string | null>(null);
  const html5QrRef = useRef<Html5Qrcode | null>(null);

  // Live desktop camera capture modal
  const [cameraTarget, setCameraTarget] = useState<'product' | 'label' | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // File input refs
  const productCameraInputRef = useRef<HTMLInputElement | null>(null);
  const productGalleryInputRef = useRef<HTMLInputElement | null>(null);
  const labelCameraInputRef = useRef<HTMLInputElement | null>(null);
  const labelGalleryInputRef = useRef<HTMLInputElement | null>(null);
  const replaceFileInputRef = useRef<HTMLInputElement | null>(null);

  // Analysis lifecycle state
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisStage, setAnalysisStage] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [error, setError] = useState<{ message: string; code?: string } | null>(null);

  const productImages = images.filter((i) => i.category === 'product');
  const labelImages = images.filter((i) => i.category === 'label');
  const reviewingItem = images.find((i) => i.id === reviewingId) ?? null;
  const hasPoorImage = images.some((i) => i.quality.status === 'poor');

  // Elapsed timer while analyzing
  useEffect(() => {
    if (!analyzing) {
      setElapsedSeconds(0);
      return;
    }
    const timer = window.setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [analyzing]);

  // Clean up camera/barcode streams on unmount
  useEffect(() => {
    return () => {
      stopWebcam();
      stopBarcodeScanner();
    };
  }, []);

  // Stop barcode scanner if switching back to label mode
  useEffect(() => {
    if (mode === 'label') {
      stopBarcodeScanner();
    }
  }, [mode]);

  const stopWebcam = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraTarget(null);
    setCameraError(null);
  };

  const openCamera = async (category: 'product' | 'label', replaceTarget?: CapturedImageItem) => {
    setError(null);
    if (replaceTarget) setReplacingItem(replaceTarget);
    else setReplacingItem(null);

    // On touch/mobile devices, native capture gives best autofocus for tiny nutrition text
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (isMobile) {
      if (category === 'product') productCameraInputRef.current?.click();
      else labelCameraInputRef.current?.click();
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      if (category === 'product') productCameraInputRef.current?.click();
      else labelCameraInputRef.current?.click();
      return;
    }

    setCameraTarget(category);
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1600 }, height: { ideal: 1200 } },
        audio: false,
      });
      streamRef.current = stream;
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      setCameraError('Could not access camera. You can upload an image from your device instead.');
    }
  };

  const captureFromWebcam = async () => {
    if (!videoRef.current || !cameraTarget) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    const category = cameraTarget;
    const targetReplace = replacingItem;
    stopWebcam();

    if (!blob) return;
    const file = new File([blob], `${category}-${Date.now()}.jpg`, { type: 'image/jpeg' });
    await ingestFiles([file], category, targetReplace?.id);
    setReplacingItem(null);
  };

  const ingestFiles = async (fileList: FileList | File[], category: 'product' | 'label', replaceId?: string) => {
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) {
      setError({ message: 'Please select valid image files (JPEG, PNG, or WebP).' });
      return;
    }
    setError(null);

    const newItems: CapturedImageItem[] = [];
    for (const file of files) {
      try {
        const { dataUrl, check } = await processAndInspectImage(file);
        newItems.push({
          id: `${category}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          category,
          dataUrl,
          fileName: file.name || `${category}-photo.jpg`,
          confirmed: false,
          quality: check,
        });
      } catch (err) {
        setError({
          message: err instanceof Error ? err.message : 'Could not read one of the selected images.',
        });
      }
    }

    if (newItems.length === 0) return;

    setImages((prev) => {
      if (replaceId) {
        return prev.map((existing) =>
          existing.id === replaceId ? { ...newItems[0], category: existing.category, id: existing.id } : existing
        );
      }
      // Keep max 3 Product View and max 6 Label Info images
      const others = prev.filter((i) => i.category !== category);
      const same = prev.filter((i) => i.category === category);
      const cap = category === 'product' ? 3 : 6;
      return [...others, ...same, ...newItems].filter((_, idx, arr) => {
        const catCount = arr.slice(0, idx + 1).filter((x) => x.category === category).length;
        return arr[idx].category !== category || catCount <= cap;
      });
    });

    // Automatically open enlarged preview for the newly captured/replaced image
    setReviewingId(replaceId || newItems[0].id);
  };

  const handleConfirmImage = (id: string) => {
    setImages((prev) => prev.map((item) => (item.id === id ? { ...item, confirmed: true } : item)));
    setReviewingId(null);
  };

  const handleDeleteImage = (id: string) => {
    setImages((prev) => prev.filter((item) => item.id !== id));
    if (reviewingId === id) setReviewingId(null);
  };

  const handleAnalyzeLabel = async () => {
    if (images.length === 0) {
      setError({ message: 'Please upload or photograph at least one product or label image.' });
      return;
    }

    // Mark all reviewed images confirmed on explicit Analyze click
    setError(null);
    setBarcodeNotFound(null);
    setAnalyzing(true);
    setAnalysisStage(0);

    try {
      const { extracted, analysis } = await analyzeLabelImages(
        {
          productViewImages: productImages.map((i) => i.dataUrl),
          labelImages: labelImages.map((i) => i.dataUrl),
          hintBarcode: hintBarcode.trim() || undefined,
        },
        (stage) => setAnalysisStage(stage)
      );

      const saved = await saveScanEntry(extracted, analysis, user?.id ?? null);
      navigate(`/results/${saved.id}`);
    } catch (err) {
      if (err instanceof AnalysisApiError) {
        setError({ message: err.message, code: err.code });
      } else {
        setError({ message: 'An unexpected error occurred while analyzing your label. Please try again.' });
      }
    } finally {
      setAnalyzing(false);
    }
  };

  // Barcode Scanning (Secondary Option)
  const startBarcodeScanner = async () => {
    setError(null);
    setBarcodeNotFound(null);
    try {
      setBarcodeCameraActive(true);
      await new Promise((r) => setTimeout(r, 80));
      const scanner = new Html5Qrcode('nutrigrade-barcode-reader');
      html5QrRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 260, height: 140 } },
        (decodedText) => {
          const digits = decodedText.replace(/\D/g, '');
          if (digits.length >= 8) {
            setManualBarcode(digits);
            stopBarcodeScanner();
            void runBarcodeLookup(digits);
          }
        },
        () => {}
      );
    } catch {
      setBarcodeCameraActive(false);
      setError({
        message: 'Could not start the barcode camera. You can enter the barcode digits manually below.',
      });
    }
  };

  const stopBarcodeScanner = async () => {
    if (html5QrRef.current) {
      try {
        if (html5QrRef.current.isScanning) {
          await html5QrRef.current.stop();
        }
        html5QrRef.current.clear();
      } catch {
        // ignore stop race
      }
      html5QrRef.current = null;
    }
    setBarcodeCameraActive(false);
  };

  const runBarcodeLookup = async (rawCode?: string) => {
    const code = (rawCode ?? manualBarcode).replace(/\D/g, '');
    if (!/^\d{8,14}$/.test(code)) {
      setError({ message: 'Please enter a valid 8 to 14 digit barcode number (EAN-8, UPC-A, or EAN-13).' });
      return;
    }

    setError(null);
    setBarcodeNotFound(null);
    setAnalyzing(true);
    setAnalysisStage(0);

    try {
      const result = await lookupBarcode(code, (s) => setAnalysisStage(s));
      if (!result.found) {
        setBarcodeNotFound(result.reason);
        setHintBarcode(result.barcode);
        return;
      }
      const saved = await saveScanEntry(result.extracted, result.analysis, user?.id ?? null);
      navigate(`/results/${saved.id}`);
    } catch (err) {
      setError({
        message: err instanceof Error ? err.message : 'Barcode lookup failed. Try scanning the label instead.',
      });
    } finally {
      setAnalyzing(false);
    }
  };

  if (analyzing) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 sm:py-24">
        <AnalysisLoader
          currentStage={analysisStage}
          mode={mode === 'label' ? 'label' : 'barcode'}
          elapsedSeconds={elapsedSeconds}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      {/* Header */}
      <div className="mx-auto max-w-2xl text-center">
        <span
          className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold"
          style={{
            backgroundColor: 'var(--brand-soft)',
            borderColor: 'var(--brand-soft-border)',
            color: 'var(--brand-text)',
          }}
        >
          <Sparkles className="h-3.5 w-3.5" />
          {mode === 'label' ? 'Primary · AI Label Scanning' : 'Secondary · Barcode Lookup'}
        </span>
        <h1 className="mt-4 font-display text-3xl font-extrabold text-[var(--text-primary)] sm:text-4xl">
          {mode === 'label' ? 'Scan Your Food Label' : 'Lookup by Barcode'}
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)] sm:text-base">
          {mode === 'label'
            ? 'Upload or photograph the product packaging and label details. Clear photos produce the most reliable results.'
            : 'Retrieve existing product records from Open Food Facts. If missing, switch right back to label scanning.'}
        </p>

        {/* Clean mode switcher */}
        <div
          className="mx-auto mt-6 inline-flex rounded-full border p-1"
          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
          role="tablist"
          aria-label="Scanning method"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'label'}
            onClick={() => {
              setMode('label');
              setError(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-all sm:text-sm ${
              mode === 'label'
                ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Camera className="h-4 w-4 text-[var(--brand)]" />
            AI Label Scan
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'barcode'}
            onClick={() => {
              setMode('barcode');
              setError(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-all sm:text-sm ${
              mode === 'barcode'
                ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Barcode className="h-4 w-4" />
            Barcode Lookup
          </button>
        </div>
      </div>

      {/* Error alert */}
      {error && (
        <div className="mx-auto mt-6 max-w-3xl rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200 animate-fade-up">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <div className="flex-1">
              <p className="font-semibold">
                {error.code === 'GEMINI_NOT_CONFIGURED'
                  ? 'AI Vision Key Needed on Backend'
                  : 'Could not complete request'}
              </p>
              <p className="mt-1 text-xs leading-relaxed opacity-90">{error.message}</p>
              {error.code === 'GEMINI_NOT_CONFIGURED' && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('barcode');
                      setError(null);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-red-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-800"
                  >
                    <Barcode className="h-3.5 w-3.5" />
                    Try Barcode Lookup Now
                  </button>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label="Dismiss error"
              className="rounded-full p-1 hover:bg-black/5"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Hidden native inputs */}
      <input
        ref={productCameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) void ingestFiles(e.target.files, 'product', replacingItem?.id);
          setReplacingItem(null);
          e.target.value = '';
        }}
      />
      <input
        ref={productGalleryInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files) void ingestFiles(e.target.files, 'product');
          e.target.value = '';
        }}
      />
      <input
        ref={labelCameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) void ingestFiles(e.target.files, 'label', replacingItem?.id);
          setReplacingItem(null);
          e.target.value = '';
        }}
      />
      <input
        ref={labelGalleryInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files) void ingestFiles(e.target.files, 'label');
          e.target.value = '';
        }}
      />
      <input
        ref={replaceFileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && replacingItem) {
            void ingestFiles(e.target.files, replacingItem.category, replacingItem.id);
          }
          setReplacingItem(null);
          e.target.value = '';
        }}
      />

      {/* -------------------- PRIMARY: AI LABEL SCANNING -------------------- */}
      {mode === 'label' && (
        <div className="mt-8 space-y-6 animate-fade-up">
          {/* Two clear flexible upload zones */}
          <div className="grid gap-5 md:grid-cols-2">
            {/* Category 1: Product View */}
            <UploadCategoryCard
              title="1. Product View"
              subtitle="Front of pack, brand name, product title & variant"
              tip="Helps identify the exact product and find a clean front-facing photograph."
              icon={<Package className="h-5 w-5" />}
              items={productImages}
              maxCount={3}
              onCamera={() => void openCamera('product')}
              onGallery={() => productGalleryInputRef.current?.click()}
              onInspect={(id) => setReviewingId(id)}
              onRetake={(item) => void openCamera('product', item)}
              onDelete={handleDeleteImage}
            />

            {/* Category 2: Label Information */}
            <UploadCategoryCard
              title="2. Label Information"
              subtitle="Ingredients list, nutrition table, allergens & claims"
              tip="Add multiple photos if info is split across sides or curves around the pack."
              icon={<FileImage className="h-5 w-5" />}
              items={labelImages}
              maxCount={6}
              requiredBadge
              onCamera={() => void openCamera('label')}
              onGallery={() => labelGalleryInputRef.current?.click()}
              onInspect={(id) => setReviewingId(id)}
              onRetake={(item) => void openCamera('label', item)}
              onDelete={handleDeleteImage}
            />
          </div>

          {/* Persistent combined thumbnail strip keeping BOTH categories visible */}
          {images.length > 0 && (
            <div className="surface-card rounded-2xl p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Captured Photos ({images.length}) — click any thumbnail to enlarge, confirm, or retake
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">
                  Retaking one photo never removes your other photos
                </span>
              </div>
              <div className="flex flex-wrap gap-3">
                {images.map((item) => (
                  <div key={item.id} className="group relative">
                    <button
                      type="button"
                      onClick={() => setReviewingId(item.id)}
                      className={`relative block h-20 w-20 overflow-hidden rounded-2xl border-2 transition-all hover:scale-[1.03] ${
                        item.quality.status === 'poor'
                          ? 'border-red-400'
                          : item.confirmed
                          ? 'border-[var(--brand)]'
                          : 'border-[var(--border-strong)]'
                      }`}
                    >
                      <img src={item.dataUrl} alt={item.fileName} className="h-full w-full object-cover" />
                      <span className="absolute bottom-0 inset-x-0 bg-black/65 py-0.5 text-[9px] font-semibold text-white">
                        {item.category === 'product' ? 'Product View' : 'Label Info'}
                      </span>
                      <span className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition-all group-hover:bg-black/35 group-hover:opacity-100">
                        <Eye className="h-4 w-4 text-white" />
                      </span>
                    </button>
                    {item.confirmed && (
                      <span
                        title="Confirmed"
                        className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--brand)] text-white shadow-sm"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      </span>
                    )}
                    {item.quality.status === 'poor' && (
                      <span
                        title="Low clarity — click to retake"
                        className="absolute -left-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-white shadow-sm"
                      >
                        <AlertTriangle className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Quality warning banner before analysis */}
          {hasPoorImage && (
            <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-semibold">One or more photos may be blurry or poorly lit</p>
                <p className="mt-0.5">
                  Make sure the ingredients and nutrition information are clearly visible. Tap the flagged thumbnail to
                  retake before analysing for best accuracy.
                </p>
              </div>
            </div>
          )}

          {/* Primary Action Bar */}
          <div className="flex flex-col items-center justify-between gap-4 sm:flex-row surface-card rounded-2xl px-5 py-4">
            <div className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)]">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand)]" />
              <span>
                {images.length === 0
                  ? 'Add at least one clear Label Information photo (Product View is recommended for product matching).'
                  : labelImages.length === 0
                  ? 'Tip: Add a Label Information photo containing ingredients & nutrition facts for a complete grade.'
                  : `${productImages.length} Product View & ${labelImages.length} Label Information photo(s) ready.`}
              </span>
            </div>

            <button
              type="button"
              onClick={handleAnalyzeLabel}
              disabled={images.length === 0}
              className="btn-brand inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-full px-7 py-3 text-sm font-semibold disabled:opacity-45 disabled:cursor-not-allowed sm:w-auto"
            >
              <ScanLine className="h-4 w-4" />
              Analyse Food Label
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          {/* Subtle barcode fallback note */}
          <div className="text-center text-xs text-[var(--text-muted)]">
            If label scanning isn&apos;t working, try{' '}
            <button
              type="button"
              onClick={() => setMode('barcode')}
              className="font-semibold text-[var(--brand-text)] underline underline-offset-2 hover:opacity-80"
            >
              scanning or entering the product barcode
            </button>
            .
          </div>
        </div>
      )}

      {/* -------------------- SECONDARY: BARCODE LOOKUP -------------------- */}
      {mode === 'barcode' && (
        <div className="mx-auto mt-8 max-w-2xl space-y-5 animate-fade-up">
          <div className="surface-card-elevated rounded-3xl p-6 sm:p-8">
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">Scan or Enter Barcode</h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Supports EAN-13, EAN-8, and UPC barcodes via Open Food Facts (works for many Indian and global products).
            </p>

            {/* Camera barcode scanner area */}
            <div className="mt-5">
              {barcodeCameraActive ? (
                <div className="relative overflow-hidden rounded-2xl border border-[var(--brand)] bg-black">
                  <div id="nutrigrade-barcode-reader" className="w-full min-h-[260px]" />
                  <button
                    type="button"
                    onClick={() => void stopBarcodeScanner()}
                    className="absolute right-3 top-3 rounded-full bg-black/70 px-3 py-1.5 text-xs font-semibold text-white hover:bg-black"
                  >
                    Stop Camera
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => void startBarcodeScanner()}
                  className="flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)] px-6 py-9 text-center transition-colors hover:border-[var(--brand)] hover:bg-[var(--brand-soft)]"
                >
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--bg-card)] text-[var(--brand)] shadow-xs">
                    <Barcode className="h-6 w-6" />
                  </span>
                  <span className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
                    Open Camera Barcode Scanner
                  </span>
                  <span className="mt-1 text-xs text-[var(--text-muted)]">
                    Point your camera at the barcode on the packaging
                  </span>
                </button>
              )}
            </div>

            <div className="my-5 flex items-center gap-3 text-[11px] font-medium text-[var(--text-muted)]">
              <span className="h-px flex-1 bg-[var(--border-subtle)]" />
              OR ENTER MANUALLY
              <span className="h-px flex-1 bg-[var(--border-subtle)]" />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runBarcodeLookup();
              }}
              className="flex flex-col gap-3 sm:flex-row"
            >
              <input
                type="text"
                inputMode="numeric"
                value={manualBarcode}
                onChange={(e) => setManualBarcode(e.target.value.replace(/[^\d\s]/g, ''))}
                placeholder="e.g. 8901058852424"
                aria-label="Barcode number"
                className="flex-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-page)] px-5 py-3 font-mono text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand)] focus:outline-none"
              />
              <button
                type="submit"
                className="btn-brand inline-flex shrink-0 items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold"
              >
                Lookup Product
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            {barcodeNotFound && (
              <div className="mt-5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                <p className="font-semibold">Product not found in barcode database</p>
                <p className="mt-1">{barcodeNotFound}</p>
                <button
                  type="button"
                  onClick={() => {
                    setMode('label');
                    setBarcodeNotFound(null);
                  }}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-amber-600 px-4 py-1.5 font-semibold text-white hover:bg-amber-700"
                >
                  <Camera className="h-3.5 w-3.5" />
                  Continue with AI Label Scanning
                </button>
              </div>
            )}
          </div>

          <p className="text-center text-xs text-[var(--text-muted)]">
            Have the physical pack handy?{' '}
            <button
              type="button"
              onClick={() => setMode('label')}
              className="font-semibold text-[var(--brand-text)] underline underline-offset-2"
            >
              Switch to AI Label Scanning
            </button>{' '}
            for up-to-date label extraction.
          </p>
        </div>
      )}

      {/* Desktop live webcam capture modal */}
      {cameraTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="surface-card-elevated w-full max-w-2xl overflow-hidden rounded-3xl animate-fade-up">
            <div className="flex items-center justify-between border-b px-5 py-3.5" style={{ borderColor: 'var(--border-subtle)' }}>
              <span className="font-display text-sm font-bold text-[var(--text-primary)]">
                Capture {cameraTarget === 'product' ? 'Product View' : 'Label Information'}
              </span>
              <button type="button" onClick={stopWebcam} className="rounded-full p-1.5 hover:bg-[var(--bg-subtle)]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="relative bg-black">
              {cameraError ? (
                <div className="flex h-64 flex-col items-center justify-center gap-3 p-6 text-center text-sm text-white/80">
                  <AlertCircle className="h-8 w-8 text-amber-400" />
                  <p>{cameraError}</p>
                  <button
                    type="button"
                    onClick={() => {
                      const target = cameraTarget;
                      stopWebcam();
                      if (target === 'product') productGalleryInputRef.current?.click();
                      else labelGalleryInputRef.current?.click();
                    }}
                    className="btn-brand rounded-full px-5 py-2 text-xs font-semibold"
                  >
                    Upload from Device Instead
                  </button>
                </div>
              ) : (
                <>
                  <video ref={videoRef} playsInline muted className="max-h-[60vh] w-full object-cover" />
                  <div className="pointer-events-none absolute inset-6 rounded-2xl border-2 border-dashed border-white/60" />
                  <div className="pointer-events-none absolute inset-x-10 h-0.5 bg-emerald-400/80 shadow-[0_0_12px_#34d399] animate-scan-line" />
                </>
              )}
            </div>
            {!cameraError && (
              <div className="flex items-center justify-between gap-3 px-5 py-4">
                <span className="text-xs text-[var(--text-secondary)]">
                  Hold steady with bright lighting so small text stays crisp.
                </span>
                <button
                  type="button"
                  onClick={() => void captureFromWebcam()}
                  className="btn-brand inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold"
                >
                  <Camera className="h-4 w-4" />
                  Take Photo
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Enlarged Image Review & Retake Modal */}
      <ImageReviewModal
        item={reviewingItem}
        allItems={images}
        onSelectItem={(item) => setReviewingId(item.id)}
        onConfirm={handleConfirmImage}
        onRetake={(item) => {
          setReviewingId(null);
          void openCamera(item.category, item);
        }}
        onReplaceFile={(item) => {
          setReplacingItem(item);
          setReviewingId(null);
          replaceFileInputRef.current?.click();
        }}
        onDelete={handleDeleteImage}
        onClose={() => setReviewingId(null)}
      />
    </div>
  );
}

interface UploadCategoryCardProps {
  title: string;
  subtitle: string;
  tip: string;
  icon: React.ReactNode;
  items: CapturedImageItem[];
  maxCount: number;
  requiredBadge?: boolean;
  onCamera: () => void;
  onGallery: () => void;
  onInspect: (id: string) => void;
  onRetake: (item: CapturedImageItem) => void;
  onDelete: (id: string) => void;
}

function UploadCategoryCard({
  title,
  subtitle,
  tip,
  icon,
  items,
  maxCount,
  requiredBadge,
  onCamera,
  onGallery,
  onInspect,
  onRetake,
  onDelete,
}: UploadCategoryCardProps) {
  const canAddMore = items.length < maxCount;

  return (
    <div className="surface-card flex flex-col rounded-3xl p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand)]">
            {icon}
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base font-bold text-[var(--text-primary)]">{title}</h2>
              {requiredBadge && (
                <span className="rounded-full bg-[var(--brand-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--brand-text)]">
                  Recommended
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{subtitle}</p>
          </div>
        </div>
        <span className="font-mono text-[11px] text-[var(--text-muted)]">
          {items.length}/{maxCount}
        </span>
      </div>

      {/* Captured thumbnails inside this category */}
      {items.length > 0 && (
        <div className="mt-4 grid grid-cols-3 gap-2.5">
          {items.map((item) => (
            <div key={item.id} className="group relative overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]">
              <button
                type="button"
                onClick={() => onInspect(item.id)}
                className="block aspect-square w-full overflow-hidden"
                title="Inspect full image"
              >
                <img src={item.dataUrl} alt={item.fileName} className="h-full w-full object-cover" />
              </button>
              <div className="flex items-center justify-between gap-1 bg-[var(--bg-card)] px-2 py-1 text-[10px]">
                <button
                  type="button"
                  onClick={() => onRetake(item)}
                  className="inline-flex items-center gap-0.5 font-medium text-[var(--brand-text)] hover:underline"
                >
                  <RefreshCw className="h-2.5 w-2.5" />
                  Retake
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(item.id)}
                  aria-label="Remove photo"
                  className="text-[var(--text-muted)] hover:text-red-600"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Action buttons */}
      {canAddMore && (
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onCamera}
            className="btn-secondary inline-flex items-center justify-center gap-1.5 rounded-2xl px-3 py-3 text-xs font-semibold"
          >
            <Camera className="h-4 w-4 text-[var(--brand)]" />
            Take Photo
          </button>
          <button
            type="button"
            onClick={onGallery}
            className="btn-secondary inline-flex items-center justify-center gap-1.5 rounded-2xl px-3 py-3 text-xs font-semibold"
          >
            {items.length > 0 ? <Plus className="h-4 w-4 text-[var(--brand)]" /> : <Upload className="h-4 w-4 text-[var(--brand)]" />}
            {items.length > 0 ? 'Add More' : 'Choose Image'}
          </button>
        </div>
      )}

      <p className="mt-3 text-[11px] leading-relaxed text-[var(--text-muted)]">{tip}</p>
    </div>
  );
}
