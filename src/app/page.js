"use client";

import { useState } from "react";
import PdfUpload from "./components/PdfUpload";

export default function Home() {
  const [inputText, setInputText] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState("");
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [uploadedPdfFile, setUploadedPdfFile] = useState(null);

  const handleDetectAI = async () => {
    if (!inputText.trim()) {
      setError("Please enter some text to analyze");
      return;
    }

    if (inputText.trim().length < 10) {
      setError("Text is too short. Please enter at least 10 characters.");
      return;
    }

    setError("");
    setIsAnalyzing(true);
    setResults(null);

    try {
      const response = await fetch("/api/detect-text", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ text: inputText }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to analyze text");
      }

      setResults(data);
    } catch (err) {
      if (err.message.includes("fetch") || err.name === "TypeError") {
        setError("Network error. Please check your connection and try again.");
      } else if (err.message.includes("unavailable")) {
        setError(
          "AI detection service is currently unavailable. Please make sure the Flask API is running."
        );
      } else {
        setError(
          err.message || "An error occurred during analysis. Please try again."
        );
      }
      console.error("Detection error:", err);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleTextChange = (e) => {
    setInputText(e.target.value);
    if (error) setError("");
    if (results) setResults(null);
  };

  const handlePdfTextExtracted = (text, file = null) => {
    setInputText(text);
    if (file) {
      setUploadedPdfFile(file);
    }
    if (error) setError("");
    if (results) setResults(null);
  };

  const handleFileRemove = () => {
    setUploadedPdfFile(null);
    setInputText("");
    setError("");
    setResults(null);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAnalyzing) {
      setIsDraggingFile(true);
    }
  };

  const handleDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAnalyzing) {
      setIsDraggingFile(true);
    }
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFile(false);
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFile(false);

    if (isAnalyzing) return;

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      const file = files[0];
      
      // Validate file type
      if (file.type !== "application/pdf") {
        setError("Please drop a PDF file");
        return;
      }

      // Validate file size (max 10MB)
      const maxSize = 10 * 1024 * 1024;
      if (file.size > maxSize) {
        setError("File size must be less than 10MB");
        return;
      }

      setError("");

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
          handlePdfTextExtracted(data.text, file);
        } else {
          setError("No text found in the PDF. The PDF might be image-based.");
        }
      } catch (err) {
        setError(err.message || "Failed to process PDF");
        console.error("PDF processing error:", err);
      }
    }
  };

  return (
    <>
      <nav className="w-full px-4 py-2">
        <h1 className="text-2xl font-bold font-bruno">TruText</h1>
      </nav>
      <main className="w-[90%] max-w-2xl mx-auto mt-24 lg:mt-32">
        <h1 className="text-xl text-center text-gray-800 font-bold mb-4">
          Detect AI-Generated Text
          <br />
          Instantly and Accurately
        </h1>

        <p className="text-gray-700 text-center">
          Paste, type, or upload a PDF to find out if the content was written by
          AI or a human
        </p>

        {/* Text Input Area */}
        <div 
          className={`mt-4 py-4 w-full border-2 bg-neutral-100 rounded-2xl focus-within:outline-2 focus-within:outline-blue-500 transition-all relative ${
            isDraggingFile 
              ? "border-dashed border-blue-500 bg-blue-50" 
              : "border-solid border-gray-300"
          }`}
          onDragOver={handleDragOver}
          onDragEnter={handleDragEnter}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <form onSubmit={(e) => e.preventDefault()}>
            <textarea
              id="inputText"
              value={inputText}
              onChange={handleTextChange}
              className="px-4 h-24 w-full resize-none focus-visible:outline-none bg-transparent"
              placeholder="Paste or type your text here..."
              disabled={isAnalyzing}
            />
          </form>
          <div className="px-4 flex flex-col sm:flex-row gap-2 sm:gap-4 sm:items-end">
            <div className="flex-1">
              <PdfUpload 
                onTextExtracted={handlePdfTextExtracted} 
                disabled={isAnalyzing}
                onDragStateChange={setIsDraggingFile}
                uploadedFile={uploadedPdfFile}
                onFileRemove={handleFileRemove}
                isDragging={isDraggingFile}
              />
            </div>
            <button
              onClick={handleDetectAI}
              disabled={isAnalyzing || !inputText.trim()}
              className={`w-full sm:w-auto px-6 py-2 text-base sm:text-sm rounded-full cursor-pointer transition-colors flex-shrink-0 ${
                isAnalyzing || !inputText.trim()
                  ? "bg-gray-400 text-gray-200 cursor-not-allowed"
                  : "bg-blue-500 text-white hover:bg-blue-600"
              }`}
            >
              {isAnalyzing ? "Analyzing..." : "Detect AI"}
            </button>
          </div>
        </div>

        {/* Character Count */}
        {inputText && (
          <div className="mt-2 text-right text-sm text-gray-500">
            {inputText.length} characters
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="mt-4 p-3 bg-red-100 border border-red-300 text-red-700 rounded-lg">
            {error}
          </div>
        )}

        {/* Results Display */}
        {results && (
          <div className="mt-6 p-6 border-2 border-gray-300 rounded-2xl bg-neutral-100">
            <div className="mb-4">
              <h3 className="text-xl font-bold text-gray-800 mb-1">
                Analysis Results
              </h3>
              <div className="text-sm text-gray-600">
                {results.details.textLength} words analyzed by{" "}
                <span className="font-semibold text-gray-800">
                  {results.models?.length || 0} {results.models?.length === 1 ? 'model' : 'models'}
                </span>
              </div>
            </div>

            {/* Overall Prediction Summary */}
            {results.models && results.models.length > 1 && (
              <div className="mb-4 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl border-2 border-blue-200">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-medium text-blue-600 mb-1">
                      CONSENSUS ({results.models.filter(m => m.isAI).length}/{results.models.length} models agree)
                    </div>
                    <div className="text-lg font-bold text-gray-800">
                      Overall: {results.isAI ? "AI-Generated" : "Human-Written"}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-blue-600">
                      {results.confidence}%
                    </div>
                    <div className="text-xs text-gray-600">
                      Average Confidence
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Model Predictions */}
            <div className="space-y-3">
              {results.models && results.models.map((model, index) => (
                <div key={index} className="p-4 bg-white rounded-xl border-2 border-gray-200 hover:border-gray-300 transition-colors">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="text-xs text-gray-500 mb-1">
                        Model {index + 1} of {results.models.length}
                      </div>
                      <h4 className="font-semibold text-gray-800 text-base">
                        {model.name}
                      </h4>
                      <div className="mt-1 flex gap-3 text-xs text-gray-600">
                        <span>AI: {model.probabilities.ai}%</span>
                        <span>Human: {model.probabilities.human}%</span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span
                        className={`px-4 py-2 rounded-lg text-sm font-bold whitespace-nowrap ${
                          model.isAI
                            ? "bg-red-500 text-white"
                            : "bg-green-500 text-white"
                        }`}
                      >
                        {model.isAI ? "AI" : "Human"}
                      </span>
                      <span className="text-xs text-gray-500">
                        {model.confidence}% confident
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </>
  );
}
