
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "generate_content") {
    // SECURITY WARNING: For a public extension, this key should be in a backend.
    const apiKey = ""; 

    const prompt = `You are a product content AI assistant. Your task is to rewrite the title, description, shipping, and returns information for a product based on the provided HTML and original content. The goal is to make the content more engaging and unique.

    The response must be in the language with code '${request.language}'.
    
    The response should be a JSON object containing a 'title', 'description', 'shipping', and 'returns' field. Each field MUST be an object with two properties: 'text' (the new content) and 'selector' (the most specific CSS selector for the original element found in the HTML).

    Cleaned HTML: ${request.html}

    Original Title: ${request.oldContent.title}
    Original Description: ${request.oldContent.description}
    Original Shipping: ${request.oldContent.shipping}
    Original Returns: ${request.oldContent.returns}
    
    Example response format:
    {
      "title": { "text": "New engaging title", "selector": "h1" },
      "description": { "text": "A new, compelling description...", "selector": ".product-description-container p" },
      "shipping": { "text": "Shipping info rewritten...", "selector": "#shipping-details" },
      "returns": { "text": "Updated returns policy...", "selector": ".returns-info" }
    }`;
    
    // Configuration for the Gemini API call
    const payload = {
      contents: [{
        role: "user",
        parts: [{ text: prompt }]
      }],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            "title": { 
              "type": "OBJECT",
              "properties": {
                "text": { "type": "STRING" },
                "selector": { "type": "STRING" }
              }
            },
            "description": {
              "type": "OBJECT",
              "properties": {
                "text": { "type": "STRING" },
                "selector": { "type": "STRING" }
              }
            },
            "shipping": {
              "type": "OBJECT",
              "properties": {
                "text": { "type": "STRING" },
                "selector": { "type": "STRING" }
              }
            },
            "returns": {
              "type": "OBJECT",
              "properties": {
                "text": { "type": "STRING" },
                "selector": { "type": "STRING" }
              }
            }
          }
        }
      }
    };
    
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey}`;

    // Performs the API call
    fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(response => response.json())
      .then(result => {
        if (result.candidates && result.candidates.length > 0) {
          const jsonString = result.candidates[0].content.parts[0].text;
          const parsedJson = JSON.parse(jsonString);
          sendResponse({ success: true, newContent: parsedJson });
        } else {
          sendResponse({ success: false, error: "No response from LLM." });
        }
      })
      .catch(error => {
        console.error("Error calling Gemini API:", error);
        sendResponse({ success: false, error: "API call failed." });
      });

    // Returns `true` to indicate that `sendResponse` will be called asynchronously.
    return true;
  }
});
