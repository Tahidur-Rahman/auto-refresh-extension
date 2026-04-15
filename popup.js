document.addEventListener('DOMContentLoaded', () => {
  const urlInput = document.getElementById('urlInput');
  const startBtn = document.getElementById('startBtn');
  const stopBtn = document.getElementById('stopBtn');
  const statusDiv = document.getElementById('status');
  const timerDiv = document.getElementById('timer');
  const timeLeftSpan = document.getElementById('timeLeft');

  let countdownInterval;

  // Load existing state
  chrome.storage.local.get(['targetUrl', 'isActive', 'nextRefreshTime'], (data) => {
    if (data.targetUrl) {
      urlInput.value = data.targetUrl;
    }
    updateStatus(data.isActive);
    if (data.isActive && data.nextRefreshTime) {
      startCountdown(data.nextRefreshTime);
    }
  });

  startBtn.addEventListener('click', () => {
    let url = urlInput.value.trim();
    if (!url) {
      alert('Please enter a website URL');
      return;
    }

    // Basic URL validation/fixing
    try {
      if (!url.startsWith('http://') && !url.startsWith('https://')) {
        url = 'https://' + url;
      }
      const parsedUrl = new URL(url);
      url = parsedUrl.origin + parsedUrl.pathname + parsedUrl.search;
      urlInput.value = url;
    } catch (e) {
      alert('Please enter a valid URL (e.g., https://google.com)');
      return;
    }

    chrome.storage.local.set({ targetUrl: url, isActive: true }, () => {
      chrome.runtime.sendMessage({ action: 'start' });
      updateStatus(true);
      // Wait a moment for the alarm to be set and storage updated
      setTimeout(() => {
        chrome.storage.local.get(['nextRefreshTime'], (data) => {
          if (data.nextRefreshTime) {
            startCountdown(data.nextRefreshTime);
          }
        });
      }, 100);
    });
  });

  stopBtn.addEventListener('click', () => {
    chrome.storage.local.set({ isActive: false }, () => {
      chrome.runtime.sendMessage({ action: 'stop' });
      updateStatus(false);
      stopCountdown();
    });
  });

  function updateStatus(isActive) {
    if (isActive) {
      statusDiv.textContent = 'Active - Refreshing randomly';
      statusDiv.classList.add('active-status');
      urlInput.disabled = true;
      startBtn.disabled = true;
      stopBtn.disabled = false;
      timerDiv.style.display = 'block';
    } else {
      statusDiv.textContent = 'Inactive';
      statusDiv.classList.remove('active-status');
      urlInput.disabled = false;
      startBtn.disabled = false;
      stopBtn.disabled = true;
      timerDiv.style.display = 'none';
    }
  }

  function startCountdown(nextRefreshTime) {
    stopCountdown();
    updateCountdown();
    countdownInterval = setInterval(updateCountdown, 1000);

    function updateCountdown() {
      const now = Date.now();
      const diff = Math.max(0, Math.floor((nextRefreshTime - now) / 1000));
      timeLeftSpan.textContent = diff;
      
      if (diff <= 0) {
        // Refresh might have happened, check for new time
        setTimeout(() => {
          chrome.storage.local.get(['nextRefreshTime', 'isActive'], (data) => {
            if (data.isActive && data.nextRefreshTime && data.nextRefreshTime !== nextRefreshTime) {
              startCountdown(data.nextRefreshTime);
            }
          });
        }, 2000);
      }
    }
  }

  function stopCountdown() {
    if (countdownInterval) {
      clearInterval(countdownInterval);
    }
  }
});
