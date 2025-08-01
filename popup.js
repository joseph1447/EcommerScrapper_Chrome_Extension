document.addEventListener('DOMContentLoaded', () => {
  const replaceButton = document.getElementById('replaceButton');
  const showJsonButton = document.getElementById('showJsonButton');
  const statusMessage = document.getElementById('statusMessage');
  const jsonOutput = document.getElementById('jsonOutput');

  let lastChanges = null;

  // Function to update the status message on the popup
  function updatePopupStatus(message, isError = false) {
    statusMessage.textContent = message;
    statusMessage.classList.remove('hidden');
    statusMessage.classList.remove('success', 'error', 'partial-success');
    if (isError) {
      statusMessage.classList.add('error');
    } else {
      statusMessage.classList.add('success');
    }
  }

  // Function to display the changes in a JSON format
  function displayChangesJson(oldData, newData, failedSelectors = []) {
    const changes = {
      original_content: {
        title: oldData.title,
        description: oldData.description,
        shipping: oldData.shipping,
        returns: oldData.returns
      },
      new_content: newData,
      unsuccessful_updates: failedSelectors.length > 0 ? failedSelectors.map(item => `Could not find element for "${item.key}" with selector "${item.selector}"`) : "All updates were successful."
    };
    jsonOutput.querySelector('pre').textContent = JSON.stringify(changes, null, 2);
    showJsonButton.classList.remove('hidden');
  }

  replaceButton.addEventListener('click', async () => {
    replaceButton.disabled = true;
    showJsonButton.classList.add('hidden');
    jsonOutput.classList.add('hidden');
    updatePopupStatus('Generating new content...');

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

      chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js']
      }, () => {
        if (chrome.runtime.lastError) {
          console.error(chrome.runtime.lastError.message);
          updatePopupStatus('Error: Failed to inject script.', true);
          replaceButton.disabled = false;
        }
      });
    } catch (error) {
      console.error(error);
      updatePopupStatus('Error: Failed to get active tab.', true);
      replaceButton.disabled = false;
    }
  });
  
  showJsonButton.addEventListener('click', () => {
    jsonOutput.classList.toggle('hidden');
  });

  // Listen for status messages from content.js
  chrome.runtime.onMessage.addListener((request) => {
    if (request.action === "update_status") {
      updatePopupStatus(request.message, request.isError);
      replaceButton.disabled = false;
    } else if (request.action === "display_changes") {
      displayChangesJson(request.oldContent, request.newContent, request.failedSelectors);
      
      if (request.failedSelectors.length > 0) {
        statusMessage.textContent = 'Content partially replaced.';
        statusMessage.classList.remove('hidden');
        statusMessage.classList.remove('success', 'error');
        statusMessage.classList.add('partial-success');
      } else {
        updatePopupStatus('Content replaced successfully!');
      }
      
      replaceButton.disabled = false;
    }
  });
});
