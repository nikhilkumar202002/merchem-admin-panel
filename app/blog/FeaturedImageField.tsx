import { useEffect, useId, useState } from "react";
import Image from "next/image";
import { ImageIcon, Upload } from "lucide-react";

export type FeaturedImageSelection = {
  file: File;
  url: string;
};

type FeaturedImageFieldProps = {
  savedImage?: string | null;
  selection: FeaturedImageSelection | null;
  onSelect: (selection: FeaturedImageSelection) => void;
  onRemove: () => void;
  altText: string;
  onAltTextChange: (text: string) => void;
};

export default function FeaturedImageField({
  savedImage,
  selection,
  onSelect,
  onRemove,
  altText,
  onAltTextChange,
}: FeaturedImageFieldProps) {
  const altTextId = useId();
  const [fileError, setFileError] = useState("");
  const [failedPreview, setFailedPreview] = useState<string | null>(null);
  const localUrl = selection?.url;
  const preview = localUrl || savedImage;

  useEffect(() => {
    if (localUrl) return () => URL.revokeObjectURL(localUrl);
  }, [localUrl]);

  const selectFile = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/") && !(file.type === "" && /\.(jpe?g|png|webp)$/i.test(file.name))) {
      setFileError("Choose an image file such as JPG, PNG, or WebP.");
      return;
    }
    setFileError("");
    setFailedPreview(null);
    onSelect({ file, url: URL.createObjectURL(file) });
  };

  return (
    <div
      className="bg-white rounded-xl border border-[#E5E7EB] shadow-2xs p-5 space-y-4"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        selectFile(event.dataTransfer.files[0]);
      }}
    >
      <h2 className="text-sm font-bold text-[#172126] uppercase tracking-wider flex items-center gap-2">
        <ImageIcon className="w-4 h-4 text-[#980e27]" />
        Featured Image
      </h2>

      {preview && (
        <div className="relative w-full h-40 rounded-xl overflow-hidden border border-[#E5E7EB] bg-[#F8FAFA]">
          {failedPreview === preview ? (
            <p className="grid h-full place-items-center text-xs text-[#475569]">Image preview unavailable</p>
          ) : (
            <Image
              src={preview}
              alt={altText.trim() || "Featured image preview"}
              fill
              className="object-contain"
              onError={() => setFailedPreview(preview)}
            />
          )}
        </div>
      )}

      <div className={preview ? "flex items-center gap-2" : undefined}>
        <label className={preview
          ? "flex-1 text-center py-1.5 px-3 bg-[#F8FAFA] hover:bg-[#FFF5F7] border border-[#E5E7EB] rounded-lg text-xs font-semibold text-[#475569] cursor-pointer focus-within:ring-2"
          : "block p-6 rounded-xl border-2 border-dashed border-[#DDE3E0] hover:border-[#980e27] bg-[#F8FAFA] text-center cursor-pointer focus-within:ring-2"}>
          {preview ? "Replace Image" : (
            <>
              <Upload className="w-6 h-6 text-[#980e27] mx-auto mb-2" />
              <span className="text-xs font-semibold text-[#172126] block">Drag and drop an image here</span>
              <span className="text-[11px] text-[#718096] block mt-0.5">or browse files (JPG, PNG, WebP)</span>
            </>
          )}
          <input
            type="file"
            accept="image/*"
            aria-label={preview ? "Replace featured image" : "Choose featured image"}
            className="sr-only"
            onChange={(event) => {
              selectFile(event.currentTarget.files?.[0]);
              event.currentTarget.value = "";
            }}
          />
        </label>
        {preview && (
          <button
            type="button"
            onClick={() => {
              setFileError("");
              onRemove();
            }}
            className="py-1.5 px-3 bg-white hover:bg-[#FFF5F5] border border-[#FEB2B2] text-[#E53E3E] rounded-lg text-xs font-semibold cursor-pointer"
          >
            Remove
          </button>
        )}
      </div>
      {fileError && <p role="alert" className="text-xs text-[#E53E3E]">{fileError}</p>}

      <div className="space-y-1 pt-1">
        <label htmlFor={altTextId} className="block text-[11px] font-semibold text-[#718096] uppercase">
          Image Alt Text
        </label>
        <input
          id={altTextId}
          type="text"
          value={altText}
          onChange={(event) => onAltTextChange(event.target.value)}
          placeholder="Describe image for accessibility & SEO"
          className="w-full h-8 px-3 bg-white text-xs text-[#172126] rounded-md border border-[#DDE3E0] outline-hidden focus:border-[#980e27]"
        />
      </div>
    </div>
  );
}
