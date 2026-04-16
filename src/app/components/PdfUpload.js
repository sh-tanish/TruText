"use client";

import { useState, useRef } from "react";
import { CiCirclePlus } from "react-icons/ci";
import { AiOutlineFileText, AiOutlineClose } from "react-icons/ai";

export default function PdfUpload({
  onTextExtracted,
  disabled,
  onDragStateChange,
  uploadedFile: externalFile,
  onFileRemove,
  isDragging: externalDragging,
}) {
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [error, setError] = useState("");
  const fileInputRef = useRef(null);

  // Use external file if provided, otherwise use internal state
  const displayFile = externalFile || uploadedFile;
  // Use external dragging state if provided, otherwise use internal state
  const isCurrentlyDragging =
    externalDragging !== undefined ? externalDragging : isDragging;

  const updateDragState = (state) => {
    setIsDragging(state);
    if (onDragStateChange) {
      onDragStateChange(state);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) {
      updateDragState(true);
    }
  };

  const handleDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) {
      updateDragState(true);
    }
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    // Only set to false if leaving the entire drag zone
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX;
    const y = e.clientY;

    if (
      x <= rect.left ||
      x >= rect.right ||
      y <= rect.top ||
      y >= rect.bottom
    ) {
      updateDragState(false);
    }
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    updateDragState(false);

    if (disabled) return;

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      await processFile(files[0]);
    }
  };

  const handleFileSelect = async (e) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      await processFile(files[0]);
    }
  };

  const processFile = async (file) => {
    // Validate file type
    if (file.type !== "application/pdf") {
      setError("Please upload a PDF file");
      return;
    }

    // Validate file size (max 10MB)
    const maxSize = 10 * 1024 * 1024; // 10MB
    if (file.size > maxSize) {
      setError("File size must be less than 10MB");
      return;
    }

    setError("");
    setIsProcessing(true);
    setUploadedFile(file);

    try {
      const formData = new FormData();
      formData.append("pdf", file);

      const response = await fetch("/api/extract-pdf", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to extract text from PDF");
      }

      if (data.text && data.text.trim()) {
        onTextExtracted(data.text, file);
      } else {
        setError("No text found in the PDF. The PDF might be image-based.");
      }
    } catch (err) {
      setError(err.message || "Failed to process PDF");
      console.error("PDF processing error:", err);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleUploadClick = () => {
    if (!disabled) {
      fileInputRef.current?.click();
    }
  };

  const handleRemoveFile = () => {
    setUploadedFile(null);
    setError("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    // Notify parent if using external file
    if (onFileRemove) {
      onFileRemove();
    }
  };

  // Expose drag handlers for parent component
  if (typeof window !== "undefined") {
    // Make handlers available on the component instance
    PdfUpload.dragHandlers = {
      onDragOver: handleDragOver,
      onDragEnter: handleDragEnter,
      onDragLeave: handleDragLeave,
      onDrop: handleDrop,
    };
  }

  return (
    <div className="relative flex-1 min-h-[2rem]">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        onChange={handleFileSelect}
        className="hidden"
        disabled={disabled}
      />

      <div className="flex flex-col gap-2">
        {displayFile && !isProcessing && (
          <div className="w-fit flex items-center justify-between px-2 py-1 bg-blue-50 border border-blue-200 rounded-lg text-xs sm:text-sm">
            <div className="flex items-center gap-1 sm:gap-2 overflow-hidden">
              <AiOutlineFileText className="text-blue-600 flex-shrink-0" />
              <span className="text-gray-700 truncate max-w-[120px] sm:max-w-[200px]">
                {displayFile.name}
              </span>
              <span className="text-gray-500 text-xs flex-shrink-0">
                ({(displayFile.size / 1024).toFixed(1)} KB)
              </span>
            </div>
            <button
              onClick={handleRemoveFile}
              className="text-gray-500 hover:text-red-600 transition-colors ml-2 flex-shrink-0 cursor-pointer"
              disabled={disabled}
            >
              <AiOutlineClose />
            </button>
          </div>
        )}

        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={handleUploadClick}
          className={`flex items-center justify-center sm:justify-start gap-2 cursor-pointer transition-all py-2 sm:py-0 ${
            disabled
              ? "text-gray-400 cursor-not-allowed"
              : isCurrentlyDragging
              ? "text-blue-600 scale-105"
              : "text-gray-500 hover:text-gray-800"
          }`}
        >
          <CiCirclePlus className="text-lg sm:text-base" />
          <span className="text-sm sm:text-xs md:text-sm">
            {isProcessing
              ? "Processing PDF..."
              : isCurrentlyDragging
              ? "Drop PDF here"
              : "Upload or drag & drop PDF"}
          </span>
        </div>

        {error && (
          <div className="mt-2 text-xs text-red-600 bg-red-50 px-2 py-1 rounded">
            {error}
          </div>
        )}
      </div>
    </div>
  );
}
