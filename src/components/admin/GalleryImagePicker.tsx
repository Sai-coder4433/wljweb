import React, { useState, useRef } from 'react';
import {
  UploadCloud,
  Image as ImageIcon,
  X,
  Check,
  Link as LinkIcon,
  Loader2,
  Camera,
  AlertCircle,
  Eye,
  Stamp,
} from 'lucide-react';
import { uploadImageToStorage } from '../../services/storageService';
import { WatermarkSettings } from '../../types';
import { WatermarkReviewModal } from './WatermarkReviewModal';

interface GalleryImagePickerProps {
  label: string;
  images: string[];
  onChange: (images: string[]) => void;
  multiple?: boolean;
  maxImages?: number;
  hint?: string;
  recommendedAspect?: string;
  folder?: string;
  showCirclePreview?: boolean;
  watermarkSettings?: WatermarkSettings;
  enableWatermarkProcessing?: boolean;
  onWatermarkSettingsSaved?: (updated: WatermarkSettings) => void;
}

export const GalleryImagePicker: React.FC<GalleryImagePickerProps> = ({
  label,
  images,
  onChange,
  multiple = true,
  maxImages = 5,
  hint = 'Select photos from gallery or drag & drop (PNG, JPG, WebP)',
  recommendedAspect = '9:16 portrait or 1:1 square',
  folder = 'jewellery',
  showCirclePreview = false,
  watermarkSettings,
  enableWatermarkProcessing = false,
  onWatermarkSettingsSaved,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [showUrlField, setShowUrlField] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [pendingWatermarkFiles, setPendingWatermarkFiles] = useState<File[]>([]);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleTriggerPicker = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    await processFiles(Array.from(e.target.files));
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const shouldUseWatermarkPipeline =
    Boolean(enableWatermarkProcessing) &&
    Boolean(watermarkSettings) &&
    Boolean(watermarkSettings?.enabled) &&
    Boolean(watermarkSettings?.logoUrl || watermarkSettings?.logoDataUrl);

  const processFiles = async (files: File[]) => {
    setErrorMsg('');
    const validFiles = files.filter((f) => f.type.startsWith('image/'));

    if (validFiles.length === 0) {
      setErrorMsg('Please select valid image files (JPG, PNG, WebP).');
      return;
    }

    if (shouldUseWatermarkPipeline && watermarkSettings) {
      const remainingSlots = multiple ? Math.max(1, maxImages - images.length) : 1;
      const queuedFiles = validFiles.slice(0, remainingSlots);
      setPendingWatermarkFiles(queuedFiles);
      setIsReviewModalOpen(true);
      return;
    }

    setIsProcessing(true);
    const newImages: string[] = [];

    for (const file of validFiles) {
      try {
        const uploadResult = await uploadImageToStorage(file, folder);
        if (uploadResult && uploadResult.url) {
          newImages.push(uploadResult.url);
        }
      } catch (err: any) {
        console.error('Error uploading gallery image:', err);
        setErrorMsg('Image upload failed: ' + (err?.message || 'Unknown error'));
      }
    }

    if (newImages.length > 0) {
      if (multiple) {
        const combined = [...images, ...newImages].slice(0, maxImages);
        onChange(combined);
      } else {
        onChange([newImages[0]]);
      }
    }
    setIsProcessing(false);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await processFiles(Array.from(e.dataTransfer.files));
    }
  };

  const handleRemoveImage = (indexToRemove: number) => {
    const updated = images.filter((_, idx) => idx !== indexToRemove);
    onChange(updated);
  };

  const handleSetPrimary = (indexToPrimary: number) => {
    if (indexToPrimary === 0) return;
    const target = images[indexToPrimary];
    const filtered = images.filter((_, idx) => idx !== indexToPrimary);
    onChange([target, ...filtered]);
  };

  const handleAddUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (multiple) {
      onChange([...images, trimmed].slice(0, maxImages));
    } else {
      onChange([trimmed]);
    }
    setUrlInput('');
    setShowUrlField(false);
  };

  const isSingle = !multiple;
  const hasImage = images.length > 0 && !!images[0];
  const isCategoryFolder = folder === 'categories' || showCirclePreview;

  return (
    <div className="space-y-3">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple={multiple}
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Header Bar */}
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
          <ImageIcon className="w-3.5 h-3.5 text-slate-600" />
          <span>{label}</span>
          <span className="text-[11px] text-slate-500 font-normal">
            ({images.length}/{multiple ? maxImages : 1})
          </span>
        </label>
        <button
          type="button"
          onClick={() => setShowUrlField(!showUrlField)}
          className="text-xs text-slate-600 hover:text-slate-900 flex items-center gap-1 underline underline-offset-2 cursor-pointer"
        >
          <LinkIcon className="w-3 h-3" />
          {showUrlField ? 'Use File Upload' : 'Paste Image URL'}
        </button>
      </div>

      {errorMsg && (
        <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {showUrlField && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
          <label className="block text-[11px] font-medium text-slate-700">
            Image URL:
          </label>
          <div className="flex gap-2">
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddUrl();
                }
              }}
              placeholder="https://example.com/jewellery.jpg"
              className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-500"
            />
            <button
              type="button"
              onClick={handleAddUrl}
              className="px-4 py-1.5 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              Add
            </button>
          </div>
        </div>
      )}

      {/* CASE 1: SINGLE IMAGE WITH EXISTING IMAGE */}
      {isSingle && hasImage && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4">
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <div className="relative w-28 h-28 rounded-lg overflow-hidden border border-slate-200 bg-white flex-shrink-0">
              <img src={images[0]} alt="Selected" className="w-full h-full object-cover" />
            </div>

            {isCategoryFolder && (
              <div className="flex flex-col items-center p-2.5 bg-white rounded-lg border border-slate-200 flex-shrink-0">
                <span className="text-[10px] text-slate-500 font-medium mb-1 flex items-center gap-1">
                  <Eye className="w-3 h-3" />
                  Circle Preview
                </span>
                <div className="w-16 h-16 rounded-full overflow-hidden border border-slate-300 bg-white">
                  <img src={images[0]} alt="Circle preview" className="w-full h-full object-cover" />
                </div>
              </div>
            )}

            <div className="flex-1 space-y-2 text-center sm:text-left">
              <p className="text-xs font-medium text-slate-800">Image Selected</p>
              <p className="text-[11px] text-slate-500">{hint}</p>

              {isProcessing ? (
                <div className="flex items-center gap-2 text-xs text-slate-700 bg-white p-2 rounded-lg border border-slate-200">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Uploading image...</span>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleTriggerPicker}
                    className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-lg flex items-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    Change Photo
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveImage(0)}
                    className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-medium rounded-lg flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    Remove
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CASE 2: DROPZONE */}
      {(!isSingle && images.length < maxImages) || (isSingle && !hasImage) ? (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`border-2 border-dashed rounded-xl p-6 text-center transition-colors ${
            isDragging
              ? 'border-slate-900 bg-slate-100'
              : 'border-slate-300 hover:border-slate-400 bg-slate-50'
          }`}
        >
          {isProcessing ? (
            <div className="flex flex-col items-center justify-center py-3 space-y-2">
              <Loader2 className="w-7 h-7 text-slate-700 animate-spin" />
              <p className="text-xs font-medium text-slate-800">Uploading to Firebase Storage...</p>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center space-y-2.5">
              <UploadCloud className="w-8 h-8 text-slate-500" />
              <div>
                <p className="text-xs sm:text-sm font-medium text-slate-800">
                  Choose photos or drag &amp; drop here
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {hint} • {recommendedAspect}
                </p>
              </div>

              <button
                type="button"
                onClick={handleTriggerPicker}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                Choose from Gallery
              </button>

              {shouldUseWatermarkPipeline && watermarkSettings?.logoUrl && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[10.5px] font-medium border border-emerald-200">
                  <Stamp className="w-3 h-3" />
                  Auto-watermark &amp; preview review active
                </div>
              )}

              {enableWatermarkProcessing && !watermarkSettings?.logoUrl && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 text-[10.5px] font-medium border border-amber-200">
                  <Stamp className="w-3 h-3" />
                  Upload a brand logo in Logo &amp; Watermark Settings to enable auto-watermarking
                </div>
              )}
            </div>
          )}
        </div>
      ) : null}

      {/* CASE 3: MULTIPLE IMAGES PREVIEW GRID */}
      {multiple && images.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 pt-1">
          {images.map((imgUrl, idx) => (
            <div
              key={idx}
              className="group relative rounded-lg overflow-hidden border border-slate-200 bg-white aspect-square flex items-center justify-center"
            >
              <img src={imgUrl} alt={`Product ${idx + 1}`} className="w-full h-full object-cover" loading="lazy" />

              {idx === 0 && (
                <span className="absolute top-1.5 left-1.5 bg-slate-900 text-white text-[9px] px-1.5 py-0.5 rounded font-medium">
                  Primary
                </span>
              )}

              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 p-2">
                {idx !== 0 && (
                  <button
                    type="button"
                    onClick={() => handleSetPrimary(idx)}
                    className="px-2 py-1 rounded bg-white text-slate-900 text-[10px] font-medium flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3 h-3 text-emerald-600" />
                    Primary
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleRemoveImage(idx)}
                  className="p-1.5 rounded-full bg-red-600 text-white hover:bg-red-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}

          {images.length < maxImages && (
            <button
              type="button"
              onClick={handleTriggerPicker}
              className="aspect-square rounded-lg border-2 border-dashed border-slate-300 hover:border-slate-400 bg-slate-50 flex flex-col items-center justify-center gap-1 text-slate-600 hover:text-slate-900 cursor-pointer p-2"
            >
              <Camera className="w-4 h-4" />
              <span className="text-[11px] font-medium">+ Add More</span>
            </button>
          )}
        </div>
      )}

      {watermarkSettings && (
        <WatermarkReviewModal
          isOpen={isReviewModalOpen}
          files={pendingWatermarkFiles}
          settings={watermarkSettings}
          folder={folder}
          onSettingsSaved={onWatermarkSettingsSaved}
          onCancel={() => {
            setIsReviewModalOpen(false);
            setPendingWatermarkFiles([]);
          }}
          onComplete={(approvedUrls) => {
            if (approvedUrls.length > 0) {
              if (multiple) {
                const combined = [...images, ...approvedUrls].slice(0, maxImages);
                onChange(combined);
              } else {
                onChange([approvedUrls[0]]);
              }
            }
            setIsReviewModalOpen(false);
            setPendingWatermarkFiles([]);
          }}
        />
      )}
    </div>
  );
};
