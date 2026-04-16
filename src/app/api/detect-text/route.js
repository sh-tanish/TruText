import { NextResponse } from "next/server";

const FLASK_API_URL = process.env.FLASK_API_URL || "http://localhost:8080";

export async function POST(request) {
  try {
    // Parse the request body
    const body = await request.json();
    const { text } = body;

    // Validate input
    if (!text || typeof text !== "string") {
      return NextResponse.json(
        { error: "Text is required and must be a string" },
        { status: 400 }
      );
    }

    if (text.trim().length < 10) {
      return NextResponse.json(
        { error: "Text is too short. Please enter at least 10 characters." },
        { status: 400 }
      );
    }

    // Make request to Flask /predict endpoint
    const response = await fetch(`${FLASK_API_URL}/predict`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text: text }),
    });

    // Check if Flask API is reachable
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `Flask API error: ${response.status}`);
    }

    const data = await response.json();

    // Flask returns predictions from multiple models:
    // { logistic_regression: {...}, multinomial_nb: {...}, sgd_classifier: {...}, etc. }
    
    // Model name mapping for better display names
    const modelNameMapping = {
      logistic_regression: "Logistic Regression",
      multinomial_nb: "Multinomial Naive Bayes",
      sgd_classifier: "SGD Classifier",
      complement_nb: "Complement Naive Bayes",
      bernoulli_nb: "Bernoulli Naive Bayes",
      random_forest: "Random Forest",
      svm: "Support Vector Machine",
      gradient_boosting: "Gradient Boosting",
      decision_tree: "Decision Tree",
      knn: "K-Nearest Neighbors",
    };
    
    const models = [];
    
    // Process all models dynamically
    for (const [modelKey, modelData] of Object.entries(data)) {
      // Skip non-model fields if any exist
      if (typeof modelData !== 'object' || !modelData.label) {
        continue;
      }
      
      const isAI = modelData.label === "Yes";
      const confidence = Math.round((isAI ? modelData.prob_ai : modelData.prob_human) * 100);
      
      // Get display name from mapping or format the key
      const displayName = modelNameMapping[modelKey] || 
        modelKey.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
      
      models.push({
        name: displayName,
        isAI: isAI,
        confidence: confidence,
        probabilities: {
          human: Math.round(modelData.prob_human * 100),
          ai: Math.round(modelData.prob_ai * 100),
        },
      });
    }

    // Calculate overall prediction (majority vote)
    const aiCount = models.filter(m => m.isAI).length;
    const overallIsAI = aiCount > models.length / 2;
    const avgConfidence = Math.round(
      models.reduce((sum, m) => sum + m.confidence, 0) / models.length
    );

    // Format response to match the frontend expectations
    const result = {
      isAI: overallIsAI,
      confidence: avgConfidence,
      prediction: overallIsAI ? 1 : 0,
      models: models,
      details: {
        textLength: text.trim().split(/\s+/).length,
      },
    };

    return NextResponse.json(result);
  } catch (error) {
    console.error("API Error:", error);

    // Check if it's a connection error to Flask
    if (error.message.includes("fetch") || error.code === "ECONNREFUSED") {
      return NextResponse.json(
        {
          error: `AI detection service is currently unavailable. Please make sure the Flask API is running at ${FLASK_API_URL}`,
          details: "Connection failed to Flask API",
        },
        { status: 503 }
      );
    }

    return NextResponse.json(
      {
        error: "An error occurred during text analysis. Please try again.",
        details: error.message,
      },
      { status: 500 }
    );
  }
}

// Health check endpoint
export async function GET() {
  try {
    // Check if Flask API is running
    const response = await fetch(`${FLASK_API_URL}/`, {
      method: "GET",
    });

    if (response.ok) {
      const data = await response.json();
      return NextResponse.json({
        status: "healthy",
        message: "AI detection API is running",
        flaskApi: "connected",
        flaskStatus: data,
      });
    } else {
      return NextResponse.json(
        {
          status: "degraded",
          message: "Flask API is not responding correctly",
          flaskApi: "error",
        },
        { status: 503 }
      );
    }
  } catch (error) {
    return NextResponse.json(
      {
        status: "unhealthy",
        message: "Flask API is not accessible",
        flaskApi: "disconnected",
        error: error.message,
      },
      { status: 503 }
    );
  }
}
