const MIN_SECONDS = 60;
const MAX_SECONDS = 400;

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'start') {
    startRefreshing();
  } else if (message.action === 'stop') {
    stopRefreshing();
  }
});

function getRandomSeconds() {
  return Math.floor(Math.random() * (MAX_SECONDS - MIN_SECONDS + 1)) + MIN_SECONDS;
}

async function startRefreshing() {
  const data = await chrome.storage.local.get(['targetUrl']);
  if (data.targetUrl) {
    chrome.action.setBadgeText({ text: 'ON' });
    chrome.action.setBadgeBackgroundColor({ color: '#4CAF50' });
    scheduleNextRefresh();
  }
}

function stopRefreshing() {
  chrome.alarms.clear('refreshAlarm');
  chrome.action.setBadgeText({ text: '' });
  console.log('Refreshing stopped.');
}

function scheduleNextRefresh() {
  const seconds = getRandomSeconds();
  const delayInMinutes = seconds / 60;
  const nextRefreshTime = Date.now() + (seconds * 1000);
  
  chrome.storage.local.set({ nextRefreshTime });
  chrome.alarms.create('refreshAlarm', { delayInMinutes });
  console.log(`Scheduled next refresh in ${seconds} seconds (${delayInMinutes.toFixed(2)} minutes).`);
}

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'refreshAlarm') {
    const data = await chrome.storage.local.get(['targetUrl', 'isActive']);
    
    if (data.isActive && data.targetUrl) {
      // Find the tab with the target URL
      // We use a more flexible matching that ignores trailing slashes
      const targetUrl = data.targetUrl.replace(/\/$/, '');
      const tabs = await chrome.tabs.query({});
      
      const matchingTab = tabs.find(tab => {
        const tabUrl = tab.url.replace(/\/$/, '');
        return tabUrl.startsWith(targetUrl);
      });
      
      if (matchingTab) {
        // Refresh the matching tab
        chrome.tabs.reload(matchingTab.id);
        console.log(`Refreshed tab: ${matchingTab.url}`);
      } else {
        // If no tab found, open it
        chrome.tabs.create({ url: data.targetUrl });
        console.log(`Opened and refreshed: ${data.targetUrl}`);
      }
      
      // Schedule the next one
      scheduleNextRefresh();
    }
  }
});

// Resume on startup if active
chrome.runtime.onStartup.addListener(async () => {
  const data = await chrome.storage.local.get(['isActive']);
  if (data.isActive) {
    startRefreshing();
  }
});
