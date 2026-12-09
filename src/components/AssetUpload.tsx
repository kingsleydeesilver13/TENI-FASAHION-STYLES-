import { useState } from 'react';
import { Film, ImagePlus, Link2, Video, X } from 'lucide-react';
import { auth } from '../lib/firebase.ts';
import { SmartImage } from './SmartImage.tsx';

interface AssetUploadProps {
  mode?: 'product' | 'collection';
  images: string[];
  videos: string[];
  onChangeImages: (next: string[]) => void;
  onChangeVideos: (next: string[]) => void;
  onNotify: (msg: string) => void;
}

export function AssetUpload({
  mode = 'product',
  images,
  videos,
  onChangeImages,
  onChangeVideos,
  onNotify,
}: AssetUploadProps) {
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [uploadingImages, setUploadingImages] = useState(false);
  const [uploadingVideos, setUploadingVideos] = useState(false);

  const isCollectionMode = mode === 'collection';

  const getAuthToken = async (): Promise<string | null> => {
    const user = auth.currentUser;
    if (!user) return null;
    return user.getIdToken();
  };

  const handleUploadImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadingImages(true);
    try {
      const idToken = await getAuthToken();
      if (!idToken) {
        onNotify('Admin sign-in required before uploading images.');
        return;
      }
      const added: string[] = [];
      for (const file of files) {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        const res = await fetch('/api/admin/upload', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ dataUrl }),
        });
        const json = await res.json();
        if (!res.ok) {
          onNotify(json.error || 'Image upload failed.');
        } else if (json.url) {
          added.push(json.url as string);
        }
      }
      if (added.length > 0) {
        onChangeImages(isCollectionMode ? [added[added.length - 1]] : [...images, ...added]);
        onNotify(
          isCollectionMode
            ? 'Collection cover picture uploaded.'
            : `Uploaded ${added.length} picture${added.length > 1 ? 's' : ''}.`
        );
      }
    } catch {
      onNotify('Failed to upload image.');
    } finally {
      setUploadingImages(false);
      e.target.value = '';
    }
  };

  const handleUploadVideos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadingVideos(true);
    try {
      const idToken = await getAuthToken();
      if (!idToken) {
        onNotify('Admin sign-in required before uploading videos.');
        return;
      }
      const added: string[] = [];
      for (const file of files) {
        if (file.size > 25 * 1024 * 1024) {
          onNotify(`${file.name} exceeds the 25MB video limit.`);
          continue;
        }
        const contentType =
          file.type && ['video/mp4', 'video/webm', 'video/quicktime'].includes(file.type)
            ? file.type
            : 'application/octet-stream';
        const res = await fetch('/api/admin/upload-video', {
          method: 'POST',
          headers: {
            'Content-Type': contentType,
            Authorization: `Bearer ${idToken}`,
          },
          body: file,
        });
        const json = await res.json();
        if (!res.ok) {
          onNotify(json.error || 'Video upload failed.');
        } else if (json.url) {
          added.push(json.url as string);
        }
      }
      if (added.length > 0) {
        onChangeVideos([...videos, ...added]);
        onNotify(`Uploaded ${added.length} MP4/video clip${added.length > 1 ? 's' : ''}.`);
      }
    } catch {
      onNotify('Failed to upload video clip.');
    } finally {
      setUploadingVideos(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-4 p-4 rounded-xl bg-[#FAF6FF] dark:bg-[#0B0711] border border-[#E4D3F8] dark:border-[#2E1F45]">
      {/* PICTURES SECTION */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
            {isCollectionMode
              ? 'Collection Cover Picture'
              : `Product Pictures (${images.length})`}
          </p>
          <span className="text-[11px] text-[#5A4970] dark:text-[#B4A3CC]">
            PNG, JPG, WEBP · Max 4MB
          </span>
        </div>

        <label className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-dashed border-[#6D11B8]/50 bg-white dark:bg-[#140D1E] text-xs font-semibold text-[#6D11B8] dark:text-[#C77DFF] cursor-pointer hover:bg-[#F3EAFF] dark:hover:bg-[#1D132B] transition-colors">
          <ImagePlus className="w-4 h-4" />
          {uploadingImages
            ? 'Uploading...'
            : isCollectionMode
              ? 'Upload Cover Picture'
              : 'Upload Product Pictures'}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple={!isCollectionMode}
            disabled={uploadingImages}
            onChange={handleUploadImages}
            className="hidden"
          />
        </label>

        <div className="flex gap-2">
          <input
            type="text"
            placeholder={
              isCollectionMode ? 'Or paste cover picture URL...' : 'Or paste picture path/URL...'
            }
            value={imageUrlInput}
            onChange={(e) => setImageUrlInput(e.target.value)}
            className="flex-1 px-3 py-2 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-white dark:bg-[#140D1E] text-xs text-[#0D0814] dark:text-[#F7F1FF]"
          />
          <button
            type="button"
            onClick={() => {
              if (imageUrlInput.trim()) {
                onChangeImages(
                  isCollectionMode ? [imageUrlInput.trim()] : [...images, imageUrlInput.trim()]
                );
                setImageUrlInput('');
              }
            }}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#0D0814] dark:bg-[#9D4EDD] text-white text-xs font-semibold whitespace-nowrap"
          >
            <Link2 className="w-3.5 h-3.5" />
            {isCollectionMode ? 'Set' : 'Add'}
          </button>
        </div>

        {images.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {images.map((img, i) => (
              <div
                key={`${img}-${i}`}
                className="relative w-14 h-16 rounded-lg overflow-hidden border border-[#E4D3F8] dark:border-[#2E1F45] bg-white dark:bg-[#140D1E]"
              >
                <SmartImage src={img} alt={`Picture ${i + 1}`} />
                <button
                  type="button"
                  onClick={() => onChangeImages(images.filter((_, idx) => idx !== i))}
                  aria-label="Remove picture"
                  className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/75 text-white flex items-center justify-center"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="border-t border-[#E4D3F8] dark:border-[#2E1F45]" />

      {/* VIDEO CLIPS SECTION (MP4 / WEBM / MOV) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-[#0D0814] dark:text-[#F7F1FF] flex items-center gap-1.5">
            <Film className="w-3.5 h-3.5 text-[#6D11B8] dark:text-[#C77DFF]" />
            {isCollectionMode
              ? `Collection Showcase Videos (${videos.length})`
              : `Product Video Clips (${videos.length})`}
          </p>
          <span className="text-[11px] text-[#5A4970] dark:text-[#B4A3CC]">
            MP4, WEBM, MOV · Max 25MB
          </span>
        </div>

        <label className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-dashed border-[#6D11B8]/50 bg-white dark:bg-[#140D1E] text-xs font-semibold text-[#6D11B8] dark:text-[#C77DFF] cursor-pointer hover:bg-[#F3EAFF] dark:hover:bg-[#1D132B] transition-colors">
          <Video className="w-4 h-4" />
          {uploadingVideos ? 'Uploading MP4 Video...' : 'Upload MP4 Video Files (Optional)'}
          <input
            type="file"
            accept="video/mp4,video/webm,video/quicktime,.mp4"
            multiple
            disabled={uploadingVideos}
            onChange={handleUploadVideos}
            className="hidden"
          />
        </label>

        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Or paste MP4 video URL..."
            value={videoUrlInput}
            onChange={(e) => setVideoUrlInput(e.target.value)}
            className="flex-1 px-3 py-2 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-white dark:bg-[#140D1E] text-xs text-[#0D0814] dark:text-[#F7F1FF]"
          />
          <button
            type="button"
            onClick={() => {
              if (videoUrlInput.trim()) {
                onChangeVideos([...videos, videoUrlInput.trim()]);
                setVideoUrlInput('');
              }
            }}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#0D0814] dark:bg-[#9D4EDD] text-white text-xs font-semibold whitespace-nowrap"
          >
            <Link2 className="w-3.5 h-3.5" />
            Add
          </button>
        </div>

        {videos.length > 0 && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            {videos.map((vid, i) => (
              <div
                key={`${vid}-${i}`}
                className="relative rounded-xl overflow-hidden border border-[#E4D3F8] dark:border-[#2E1F45] bg-black aspect-video"
              >
                <video
                  src={vid}
                  muted
                  playsInline
                  preload="metadata"
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-1 left-1.5 px-1.5 py-0.5 rounded bg-black/70 text-[10px] text-white font-medium">
                  MP4 {i + 1}
                </div>
                <button
                  type="button"
                  onClick={() => onChangeVideos(videos.filter((_, idx) => idx !== i))}
                  aria-label="Remove video clip"
                  className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/75 text-white flex items-center justify-center"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
