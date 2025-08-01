// content.js
// This script is injected into the product page.

/**
 * Main function to encapsulate all logic and prevent variable re-declaration errors.
 * This function creates a new, isolated scope each time the script is injected.
 */
(function main() {
  /**
   * Finds the most likely text element for a given set of selectors.
   * @param {string[]} selectors An array of CSS selectors to search for.
   * @param {number} minLength The minimum text length required for an element.
   * @param {number} maxLength The maximum text length allowed for an element.
   * @returns {Element|null} The element found, or null if no suitable element is found.
   */
  function findElement(selectors, minLength = 0, maxLength = Infinity) {
    for (const selector of selectors) {
      const elements = document.querySelectorAll(selector);
      for (const element of elements) {
        // Exclude elements that are likely part of navigation, headers, or footers
        if (element.closest('nav, header, footer, a, button, li, .nav, .header, .footer, .menu')) {
          continue;
        }

        const text = element.textContent.trim();
        if (text.length >= minLength && text.length <= maxLength) {
          // Return the first element that meets the criteria
          return element;
        }
      }
    }
    return null;
  }
  
  /**
   * Sends a message to popup.js to update the status message.
   * @param {string} message The message to display.
   * @param {boolean} isError Whether the message is an error.
   */
  function updateStatus(message, isError = false) {
    try {
      chrome.runtime.sendMessage({
        action: "update_status",
        message: message,
        isError: isError
      });
    } catch (e) {
      console.error("Error sending message to popup:", e);
    }
  }


  function getPageLanguage() {
    return document.documentElement.lang || 'en';
  }

  try {
    updateStatus('Scraping and cleaning page content...');
    
    const titleElement = findElement(['h1', 'h2', '[itemprop="name"]', 'span.ux-textspans'], 10, 200);
    const descriptionElement = findElement(['div[class*="description"]', 'div[class*="details"]', 'p', '[itemprop="description"]'], 100);
    const shippingElement = findElement(['div[class*="shipping"]', 'div[class*="delivery"]', '.shipping-info', '[itemprop="shippingDetails"]', '#shipping-info'], 50, 500);
    const returnsElement = findElement(['div[class*="returns"]', '.returns-policy', '[itemprop="returnPolicy"]', '#returns-policy'], 50, 500);

    const oldContent = {
      title: titleElement ? titleElement.textContent.trim() : "No Title Found",
      description: descriptionElement ? descriptionElement.textContent.trim() : "No Description Found",
      shipping: shippingElement ? shippingElement.textContent.trim() : "No Shipping Info Found",
      returns: returnsElement ? returnsElement.textContent.trim() : "No Returns Info Found"
    };

    const cleanedBody = document.body.cloneNode(true);
    
    const elementsToRemove = cleanedBody.querySelectorAll('script, style, nav, header, footer, a, button, iframe, svg, img, picture, audio, video');
    elementsToRemove.forEach(el => el.remove());
    
    const selectorsToRemove = ['.nav', '.header', '.footer', '.menu', '.sidebar', '.ad', '[class*="ad"]', '[class*="menu"]', '[class*="nav"]', '[id*="ad"]', '[id*="menu"]'];
    selectorsToRemove.forEach(selector => {
      const els = cleanedBody.querySelectorAll(selector);
      els.forEach(el => el.remove());
    });
    
    const cleanedHtml = cleanedBody.innerHTML;
    const language = getPageLanguage();

    updateStatus('Sending fields to Gemini...');
    chrome.runtime.sendMessage({
      action: "generate_content",
      html: cleanedHtml,
      oldContent: oldContent,
      language: language
    }, (response) => {
      if (chrome.runtime.lastError) {
        console.error(chrome.runtime.lastError.message);
        updateStatus('Runtime error: ' + chrome.runtime.lastError.message, true);
        return;
      }

      if (response && response.success) {
        const newContent = response.newContent;
        const failedSelectors = [];
        
        const contentMappings = [
          { selector: newContent.title.selector, key: 'title' },
          { selector: newContent.description.selector, key: 'description' },
          { selector: newContent.shipping.selector, key: 'shipping' },
          { selector: newContent.returns.selector, key: 'returns' }
        ];

        contentMappings.forEach(mapping => {
          if (mapping.selector && newContent[mapping.key].text) {
            const targetElement = document.querySelector(mapping.selector);
            if (targetElement) {
              targetElement.textContent = newContent[mapping.key].text;
            } else {
              // Store failed selectors instead of just logging a warning
              failedSelectors.push({ key: mapping.key, selector: mapping.selector });
            }
          }
        });

        // The popup will now show a summary with the old and new content
        chrome.runtime.sendMessage({
          action: "display_changes",
          oldContent: oldContent,
          newContent: {
            title: newContent.title.text,
            description: newContent.description.text,
            shipping: newContent.shipping.text,
            returns: newContent.returns.text,
          },
          failedSelectors: failedSelectors // Send the list of failed selectors
        });
      } else {
        const errorMessage = (response && response.error) ? response.error : "Unknown error in LLM response.";
        console.error(errorMessage);
        updateStatus('Error: ' + errorMessage, true);
      }
    });
  } catch (error) {
    console.error("Error during content script execution:", error);
    updateStatus('Error: An unexpected error occurred. Please refresh the page. Details: ' + error.message, true);
  }
})();
