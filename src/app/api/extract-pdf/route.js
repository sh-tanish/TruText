import { NextResponse } from "next/server";
import pdf from "pdf-parse-fork";

export async function POST(request) {
  try {
    const formData = await request.formData();
    const file = formData.get("pdf");

    if (!file) {
      return NextResponse.json(
        { error: "No PDF file provided" },
        { status: 400 }
      );
    }

    // Validate file type
    if (file.type !== "application/pdf") {
      return NextResponse.json(
        { error: "File must be a PDF" },
        { status: 400 }
      );
    }

    // Convert file to buffer
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Extract text from PDF
    const data = await pdf(buffer);

    if (!data.text || data.text.trim().length === 0) {
      return NextResponse.json(
        {
          error: "No text found in PDF. The PDF might be image-based or empty.",
          text: "",
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      text: data.text.trim(),
      metadata: {
        pages: data.numpages,
        fileName: file.name,
        fileSize: file.size,
      },
    });
  } catch (error) {
    console.error("PDF extraction error:", error);

    return NextResponse.json(
      {
        error: "Failed to extract text from PDF",
        details: error.message,
      },
      { status: 500 }
    );
  }
}
