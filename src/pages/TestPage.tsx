import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useTestStore } from '../store/useTestStore';
import { Button } from '../components/ui/Button';
import { MindGradeLogo } from '../components/ui/MindGradeLogo';
import {
  Sparkles,
  LayoutGrid,
  Clock,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  X,
  ZoomIn,
  Loader2,
  Camera,
  FileImage,
} from 'lucide-react';
import { cn } from '../utils/cn';
import { processSolutionImage, formatFileSize } from '../utils/imageUpload';
import { Answer, SolutionImage } from '../types';

const MAX_IMAGES_PER_QUESTION = 3;

export const TestPage: React.FC = () => {
  const {
    questions,
    currentQuestionIndex,
    answers,
    timeLeft,
    markedForReview,
    setAnswer,
    toggleMarkForReview,
    nextQuestion,
    prevQuestion,
    goToQuestion,
    setTimeLeft,
    setState,
  } = useTestStore();

  const [showConfirmModal, setShowConfirmModal] = React.useState(false);
  const [isDragging, setIsDragging] = React.useState(false);
  const [isUploading, setIsUploading] = React.useState(false);
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const [previewImage, setPreviewImage] = React.useState<SolutionImage | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const currentQuestion = questions[currentQuestionIndex];
  const currentAnswer: Answer = answers[currentQuestion?.id] || {
    questionId: currentQuestion?.id,
    finalAnswer: '',
    reasoning: '',
    solutionImages: [],
  };
  const currentImages = currentAnswer.solutionImages || [];

  React.useEffect(() => {
    setUploadError(null);
    setIsDragging(false);
  }, [currentQuestionIndex]);

  React.useEffect(() => {
    const timer = setInterval(() => {
      if (timeLeft > 0) {
        setTimeLeft(timeLeft - 1);
      } else {
        handleSubmit();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [timeLeft]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleSubmit = () => {
    setState('evaluating');
  };

  const hasAnswerContent = (ans?: Answer) =>
    Boolean(
      ans?.finalAnswer?.trim() ||
      ans?.reasoning?.trim() ||
      (ans?.solutionImages && ans.solutionImages.length > 0)
    );

  const handleFilesSelected = async (fileList: FileList | File[] | null) => {
    if (!fileList || !currentQuestion) return;
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const remainingSlots = MAX_IMAGES_PER_QUESTION - currentImages.length;
    if (remainingSlots <= 0) {
      setUploadError(`You can attach up to ${MAX_IMAGES_PER_QUESTION} images per question.`);
      return;
    }

    setUploadError(null);
    setIsUploading(true);

    try {
      const filesToProcess = files.slice(0, remainingSlots);
      const processed: SolutionImage[] = [];

      for (const file of filesToProcess) {
        const img = await processSolutionImage(file);
        processed.push(img);
      }

      if (files.length > remainingSlots) {
        setUploadError(`Only ${remainingSlots} image(s) added (max ${MAX_IMAGES_PER_QUESTION} per question).`);
      }

      setAnswer(currentQuestion.id, {
        ...currentAnswer,
        questionId: currentQuestion.id,
        solutionImages: [...currentImages, ...processed],
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to process uploaded image.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRemoveImage = (imageId: string) => {
    if (!currentQuestion) return;
    setAnswer(currentQuestion.id, {
      ...currentAnswer,
      questionId: currentQuestion.id,
      solutionImages: currentImages.filter((img) => img.id !== imageId),
    });
    setUploadError(null);
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const imageFiles: File[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) imageFiles.push(file);
      }
    }
    if (imageFiles.length > 0) {
      e.preventDefault();
      void handleFilesSelected(imageFiles);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer?.files?.length) {
      void handleFilesSelected(e.dataTransfer.files);
    }
  };

  if (!currentQuestion) return null;

  const answeredCount = questions.filter((q) => hasAnswerContent(answers[q.id])).length;
  const isLastQuestion = currentQuestionIndex === questions.length - 1;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col" onPaste={handlePaste}>
      {/* Header */}
      <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-2.5">
          <MindGradeLogo iconSize={30} showWordmark={false} />
          <span className="text-lg font-black bg-gradient-to-r from-[#4F46E5] via-[#6D28D9] to-[#9333EA] bg-clip-text text-transparent tracking-tight">
            MindGrade
          </span>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 bg-slate-100 px-3.5 py-1.5 rounded-xl border border-slate-200">
            <Clock className="w-3.5 h-3.5 text-slate-500" />
            <span
              className={cn(
                'font-black text-base tabular-nums',
                timeLeft < 60 ? 'text-rose-600 animate-pulse' : 'text-slate-700'
              )}
            >
              {formatTime(timeLeft)}
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Question Area */}
        <div className="flex-1 overflow-y-auto p-5 md:p-7 space-y-6">
          <div className="max-w-4xl mx-auto space-y-5">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h2 className="text-lg md:text-xl font-black text-slate-900">
                  Question {currentQuestionIndex + 1}{' '}
                  <span className="text-slate-300 font-medium text-base ml-1.5">/ {questions.length}</span>
                </h2>
                {currentQuestion.topic && (
                  <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-500">
                    {currentQuestion.topic}
                  </p>
                )}
              </div>
              <Button
                variant="outline"
                onClick={() => toggleMarkForReview(currentQuestion.id)}
                className={cn(
                  'rounded-xl px-3.5 h-9 text-xs font-bold border-2 transition-all w-full md:w-auto',
                  markedForReview[currentQuestion.id]
                    ? 'bg-amber-50 border-amber-200 text-amber-600'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                )}
              >
                <AlertCircle className="w-3.5 h-3.5 mr-1.5" />
                {markedForReview[currentQuestion.id] ? 'Marked for Review' : 'Mark for Review'}
              </Button>
            </div>

            <div className="bg-white rounded-2xl p-5 md:p-8 shadow-sm border border-slate-100 space-y-6">
              <div className="prose prose-slate max-w-none">
                <p className="text-base md:text-lg font-bold text-slate-800 leading-relaxed">
                  {currentQuestion.text}
                </p>
              </div>

              {/* Final Answer (Above Reasoning) */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">Final Answer</h3>
                <input
                  type="text"
                  value={currentAnswer.finalAnswer}
                  onChange={(e) =>
                    setAnswer(currentQuestion.id, {
                      ...currentAnswer,
                      questionId: currentQuestion.id,
                      finalAnswer: e.target.value,
                    })
                  }
                  placeholder="Enter your final result..."
                  className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl px-4 py-3 text-base font-black text-slate-800 focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all"
                />
              </div>

              {/* Reasoning Logic (Below Final Answer) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-indigo-600">
                    <Sparkles className="w-4 h-4" />
                    <h3 className="text-xs font-black uppercase tracking-widest">Reasoning Logic</h3>
                  </div>
                  <span className="text-[10px] font-semibold text-slate-400">Text + Image both evaluated</span>
                </div>
                <p className="text-slate-500 font-medium text-xs">
                  Explain your steps below, upload a photo of your written work, or combine both.
                </p>

                <textarea
                  value={currentAnswer.reasoning}
                  onChange={(e) =>
                    setAnswer(currentQuestion.id, {
                      ...currentAnswer,
                      questionId: currentQuestion.id,
                      reasoning: e.target.value,
                    })
                  }
                  placeholder="Type your reasoning here... (LaTeX $...$ supported, or paste an image with Ctrl+V)"
                  className="w-full h-36 bg-slate-50 border-2 border-slate-100 rounded-xl p-4 text-sm font-medium text-slate-700 focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all resize-none"
                />
              </div>

              {/* Solution Image Upload */}
              <div className="space-y-3 pt-1 border-t border-slate-100">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-slate-800">
                    <Camera className="w-4 h-4 text-indigo-600" />
                    <h3 className="text-xs font-black uppercase tracking-widest">
                      Solution Image Upload
                    </h3>
                    <span className="text-[10px] font-bold text-slate-400">
                      ({currentImages.length}/{MAX_IMAGES_PER_QUESTION})
                    </span>
                  </div>
                  {currentImages.length > 0 && currentImages.length < MAX_IMAGES_PER_QUESTION && (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1 transition-colors"
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                      Add Image
                    </button>
                  )}
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => void handleFilesSelected(e.target.files)}
                />

                {currentImages.length === 0 ? (
                  <motion.div
                    whileHover={{ scale: 1.005 }}
                    onClick={() => !isUploading && fileInputRef.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                    className={cn(
                      'w-full rounded-xl border-2 border-dashed p-5 text-center cursor-pointer transition-all flex flex-col sm:flex-row items-center justify-center gap-3',
                      isDragging
                        ? 'border-indigo-500 bg-indigo-50/70'
                        : 'border-slate-200 bg-slate-50/70 hover:border-indigo-300 hover:bg-indigo-50/30'
                    )}
                  >
                    <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-indigo-600 shadow-xs shrink-0">
                      {isUploading ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <ImagePlus className="w-5 h-5" />
                      )}
                    </div>
                    <div className="text-center sm:text-left space-y-0.5">
                      <p className="text-xs font-bold text-slate-700">
                        {isUploading
                          ? 'Optimizing solution image...'
                          : 'Upload photo of handwritten solution or diagram'}
                      </p>
                      <p className="text-[11px] font-medium text-slate-400">
                        Click to browse, drag &amp; drop, or paste (Ctrl+V) · JPG, PNG, WebP · Up to {MAX_IMAGES_PER_QUESTION} images
                      </p>
                    </div>
                  </motion.div>
                ) : (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                    className={cn(
                      'grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 rounded-xl border-2 transition-all',
                      isDragging ? 'border-indigo-400 bg-indigo-50/40' : 'border-slate-100 bg-slate-50/60'
                    )}
                  >
                    {currentImages.map((img, idx) => (
                      <motion.div
                        key={img.id}
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="group relative bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition-all"
                      >
                        <button
                          type="button"
                          onClick={() => setPreviewImage(img)}
                          className="block w-full aspect-[4/3] bg-slate-100 overflow-hidden relative"
                        >
                          <img
                            src={img.dataUrl}
                            alt={`Solution image ${idx + 1}`}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <div className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/25 transition-colors flex items-center justify-center">
                            <span className="opacity-0 group-hover:opacity-100 transition-opacity bg-white/95 text-slate-800 rounded-lg px-2 py-1 text-[10px] font-bold flex items-center gap-1 shadow-sm">
                              <ZoomIn className="w-3 h-3" />
                              Preview
                            </span>
                          </div>
                        </button>
                        <div className="px-2.5 py-1.5 flex items-center justify-between gap-2 bg-white border-t border-slate-100">
                          <div className="min-w-0">
                            <p className="text-[10px] font-bold text-slate-700 truncate">{img.name}</p>
                            {img.size ? (
                              <p className="text-[9px] font-medium text-slate-400">{formatFileSize(img.size)}</p>
                            ) : null}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveImage(img.id)}
                            aria-label="Remove solution image"
                            className="w-6 h-6 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center shrink-0 transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </motion.div>
                    ))}

                    {currentImages.length < MAX_IMAGES_PER_QUESTION && (
                      <button
                        type="button"
                        disabled={isUploading}
                        onClick={() => fileInputRef.current?.click()}
                        className="aspect-[4/3] rounded-xl border-2 border-dashed border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/40 bg-white/80 flex flex-col items-center justify-center gap-1.5 text-slate-500 hover:text-indigo-600 transition-all"
                      >
                        {isUploading ? (
                          <Loader2 className="w-5 h-5 animate-spin text-indigo-500" />
                        ) : (
                          <ImagePlus className="w-5 h-5" />
                        )}
                        <span className="text-[11px] font-bold">
                          {isUploading ? 'Processing...' : 'Add Page'}
                        </span>
                      </button>
                    )}
                  </div>
                )}

                {uploadError && (
                  <p className="text-xs font-bold text-rose-600 bg-rose-50 border border-rose-100 rounded-lg px-3 py-2">
                    {uploadError}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Sidebar / Palette */}
        <aside className="w-full lg:w-76 bg-white border-t lg:border-t-0 lg:border-l border-slate-200 flex flex-col overflow-y-auto lg:overflow-visible">
          <div className="p-5 flex-1 space-y-6">
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-slate-800">
                <LayoutGrid className="w-4 h-4 text-indigo-600" />
                <h3 className="text-xs font-black uppercase tracking-widest">Question Palette</h3>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <LegendItem color="bg-emerald-500" label="Answered" count={answeredCount} />
                <LegendItem color="bg-rose-500" label="Unanswered" count={questions.length - answeredCount} />
                <LegendItem color="bg-amber-500" label="Review" count={Object.values(markedForReview).filter(Boolean).length} />
                <LegendItem
                  color="bg-indigo-500"
                  label="With Image"
                  count={questions.filter((q) => (answers[q.id]?.solutionImages?.length || 0) > 0).length}
                />
              </div>

              <div className="grid grid-cols-5 sm:grid-cols-6 lg:grid-cols-4 gap-2 pt-2">
                {questions.map((q, idx) => {
                  const ans = answers[q.id];
                  const isAnswered = hasAnswerContent(ans);
                  const hasImg = (ans?.solutionImages?.length || 0) > 0;
                  const isMarked = markedForReview[q.id];
                  const isCurrent = currentQuestionIndex === idx;

                  return (
                    <motion.button
                      key={q.id}
                      whileHover={{ scale: 1.08 }}
                      whileTap={{ scale: 0.92 }}
                      onClick={() => goToQuestion(idx)}
                      title={hasImg ? `Question ${idx + 1} (${ans?.solutionImages?.length} image attached)` : `Question ${idx + 1}`}
                      className={cn(
                        'relative h-9 rounded-lg font-black text-xs transition-all border-2 flex items-center justify-center',
                        isCurrent
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-600 scale-105 z-10 shadow-md shadow-indigo-100'
                          : isMarked
                            ? 'bg-amber-500 border-amber-500 text-white'
                            : isAnswered
                              ? 'bg-emerald-500 border-emerald-500 text-white'
                              : 'bg-slate-100 border-slate-100 text-slate-500 hover:border-slate-300'
                      )}
                    >
                      {idx + 1}
                      {hasImg && (
                        <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-indigo-600 text-white flex items-center justify-center shadow-xs ring-2 ring-white">
                          <FileImage className="w-2 h-2" />
                        </span>
                      )}
                    </motion.button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="p-5 border-t border-slate-100">
            <Button
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl h-11 text-sm font-black shadow-lg shadow-indigo-100 transition-all hover:scale-[1.02] active:scale-[0.98]"
              onClick={() => setShowConfirmModal(true)}
            >
              Submit Test
            </Button>
          </div>
        </aside>
      </main>

      {/* Footer Controls */}
      <footer className="h-16 bg-white border-t border-slate-200 px-6 flex items-center justify-between">
        <Button
          variant="ghost"
          onClick={prevQuestion}
          disabled={currentQuestionIndex === 0}
          className="rounded-xl px-4 h-10 text-xs font-black text-slate-400 hover:text-slate-600 hover:bg-slate-50"
        >
          <ChevronLeft className="w-4 h-4 mr-1.5" />
          PREVIOUS
        </Button>

        <div className="flex gap-3">
          <Button
            onClick={() => (isLastQuestion ? setShowConfirmModal(true) : nextQuestion())}
            className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl px-6 h-10 text-xs font-black shadow-md shadow-indigo-100 transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            {isLastQuestion ? 'FINISH & SUBMIT' : 'SAVE & NEXT'}
            <ChevronRight className="w-4 h-4 ml-1.5" />
          </Button>
        </div>
      </footer>

      {/* Image Preview Lightbox */}
      <AnimatePresence>
        {previewImage && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-900/80 backdrop-blur-xs"
              onClick={() => setPreviewImage(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              className="relative max-w-4xl max-h-[88vh] bg-white rounded-2xl overflow-hidden shadow-2xl border border-slate-200 flex flex-col"
            >
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-4">
                <span className="text-xs font-bold text-slate-700 truncate">{previewImage.name}</span>
                <button
                  type="button"
                  onClick={() => setPreviewImage(null)}
                  className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-3 overflow-auto bg-slate-50 flex items-center justify-center">
                <img
                  src={previewImage.dataUrl}
                  alt={previewImage.name}
                  className="max-w-full max-h-[75vh] object-contain rounded-lg"
                />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Custom Confirmation Modal */}
      <AnimatePresence>
        {showConfirmModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
              onClick={() => setShowConfirmModal(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-sm bg-white rounded-3xl p-7 shadow-2xl border border-slate-100 space-y-6"
            >
              <div className="w-12 h-12 bg-amber-100 rounded-2xl flex items-center justify-center text-amber-600 mx-auto">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div className="text-center space-y-1.5">
                <h3 className="text-xl font-black text-slate-900">Submit Test?</h3>
                <p className="text-slate-500 font-medium text-xs leading-relaxed">
                  You have answered {answeredCount} of {questions.length} questions. Both your typed responses and uploaded solution images will be evaluated.
                </p>
              </div>
              <div className="flex flex-col gap-2.5">
                <Button
                  className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl h-11 text-sm font-black shadow-lg shadow-indigo-100"
                  onClick={handleSubmit}
                >
                  Yes, Submit Now
                </Button>
                <Button
                  variant="ghost"
                  className="w-full rounded-xl h-10 text-xs font-bold text-slate-400 hover:text-slate-600"
                  onClick={() => setShowConfirmModal(false)}
                >
                  Cancel
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const LegendItem = ({ color, label, count }: { color: string; label: string; count: number }) => (
  <div className="flex items-center gap-2">
    <div className={cn('w-2.5 h-2.5 rounded-xs shrink-0', color)} />
    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider truncate">
      {label} ({count})
    </span>
  </div>
);
