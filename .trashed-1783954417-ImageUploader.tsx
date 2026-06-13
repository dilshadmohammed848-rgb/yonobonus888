import React, { useState, useRef } from 'react';
import { Upload, X, Image as ImageIcon } from 'lucide-react';

interface ImageUploaderProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  aspectRatio?: 'square' | 'rect';
  description?: string;
  id?: string;
}

export function ImageUploader({ label, value, onChange, aspectRatio = 'square', description, id }: ImageUploaderProps) {
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const compressAndResizeImage = (file: File) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        // Max dimensions based on aspect ratio
        const maxWidth = aspectRatio === 'square' ? 300 : 1000;
        const maxHeight = aspectRatio === 'square' ? 300 : 400;

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        if (height > maxHeight) {
          width = Math.round((width * maxHeight) / height);
          height = maxHeight;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.85); // 85% quality Jpeg for small storage footprint
          onChange(dataUrl);
        }
      };
    };
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (file.type.startsWith('image/')) {
        compressAndResizeImage(file);
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.type.startsWith('image/')) {
        compressAndResizeImage(file);
      }
    }
  };

  const onButtonClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="space-y-2" id={id}>
      <label className="block text-xs font-bold text-green-100/50 uppercase tracking-wider">{label}</label>
      
      {value ? (
        <div className="relative group rounded-xl overflow-hidden border border-green-800 bg-[#05130b] flex items-center justify-center p-2">
          {aspectRatio === 'square' ? (
            <img src={value} alt="Preview" className="w-24 h-24 object-cover rounded-lg border border-green-900" referrerPolicy="no-referrer" />
          ) : (
            <img src={value} alt="Banner Preview" className="w-full max-h-40 object-cover rounded-lg border border-green-900" referrerPolicy="no-referrer" />
          )}
          
          <button
            type="button"
            onClick={() => onChange('')}
            className="absolute top-2 right-2 p-1.5 bg-red-600 hover:bg-red-500 text-white rounded-full transition-colors shadow-lg"
          >
            <X size={14} />
          </button>
        </div>
      ) : (
        <div
          onDragEnter={handleDrag}
          onDragOver={handleDrag}
          onDragLeave={handleDrag}
          onDrop={handleDrop}
          onClick={onButtonClick}
          className={`relative border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all flex flex-col items-center justify-center min-h-[120px] ${
            dragActive 
              ? 'border-amber-500 bg-amber-500/5' 
              : 'border-green-800 bg-[#05130b]/40 hover:border-amber-500/30'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          
          <Upload size={24} className="text-green-100/40 mb-2 group-hover:text-amber-500 transition-colors" />
          
          <p className="text-xs text-green-100/70 font-semibold">
            Drag & Drop or <span className="text-amber-400 font-bold underline">Choose File</span>
          </p>
          {description && (
            <p className="text-[10px] text-green-100/40 mt-1">{description}</p>
          )}
        </div>
      )}
    </div>
  );
}
