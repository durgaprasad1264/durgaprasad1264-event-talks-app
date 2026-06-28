/* ==========================================
   BigQuery Release Radar Frontend Script
   ========================================== */

document.addEventListener('DOMContentLoaded', () => {
  // Application State
  let releaseNotes = [];
  let activeTypeFilter = 'all';
  let searchQuery = '';

  // DOM Elements
  const feedContainer = document.getElementById('feed-container');
  const skeletonLoader = document.getElementById('skeleton-loader');
  const emptyState = document.getElementById('empty-state');
  const errorState = document.getElementById('error-state');
  const errorMessageText = document.getElementById('error-message-text');
  const feedItems = document.getElementById('feed-items');
  const refreshBtn = document.getElementById('refresh-btn');
  const lastUpdatedText = document.getElementById('last-updated-text');
  const searchInput = document.getElementById('search-input');
  const searchClearBtn = document.getElementById('search-clear-btn');
  const typeFilterContainer = document.getElementById('type-filter-container');
  const resetFiltersBtn = document.getElementById('reset-filters-btn');
  const retryFetchBtn = document.getElementById('retry-fetch-btn');

  // Modal DOM Elements
  const tweetModal = document.getElementById('tweet-modal');
  const tweetTextarea = document.getElementById('tweet-text');
  const charCounter = document.getElementById('char-count');
  const charLimitWarning = document.getElementById('char-limit-warning');
  const closeModalBtn = document.getElementById('close-modal-btn');
  const copyTweetBtn = document.getElementById('copy-tweet-btn');
  const publishTweetBtn = document.getElementById('publish-tweet-btn');

  // Toast DOM Elements
  const toastNotif = document.getElementById('toast-notif');
  const toastMessage = document.getElementById('toast-message');

  // Helper: Strip HTML tags and normalize spaces
  function stripHtml(html) {
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = html;
    // Replace list items with clean bullet characters
    const lis = tempDiv.getElementsByTagName('li');
    for (let li of lis) {
      li.innerHTML = `• ${li.innerHTML}\n`;
    }
    return tempDiv.textContent || tempDiv.innerText || '';
  }

  // Helper: Show toast notification
  function showToast(message, isSuccess = true) {
    toastMessage.textContent = message;
    toastNotif.style.display = 'flex';
    toastNotif.style.background = isSuccess 
      ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)' 
      : 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)';
    toastNotif.style.color = isSuccess ? '#041d13' : '#ffffff';
    
    // Auto hide after 2.5 seconds
    setTimeout(() => {
      toastNotif.style.animation = 'fadeOut 0.3s forwards';
      setTimeout(() => {
        toastNotif.style.display = 'none';
        toastNotif.style.animation = ''; // Reset animation
      }, 300);
    }, 2500);
  }

  // Fetch Release Notes from API
  async function fetchNotes() {
    // Show loading state
    skeletonLoader.style.display = 'block';
    feedItems.style.display = 'none';
    emptyState.style.display = 'none';
    errorState.style.display = 'none';
    
    // Animate refresh button
    const refreshIcon = refreshBtn.querySelector('svg');
    refreshIcon.classList.add('spinning');
    refreshBtn.disabled = true;

    // Update status dot
    const statusDot = document.querySelector('.status-dot');
    statusDot.className = 'status-dot loading';
    lastUpdatedText.textContent = 'Fetching latest updates...';

    try {
      const response = await fetch('/api/release-notes');
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const result = await response.json();
      
      if (result.status === 'success') {
        releaseNotes = result.data;
        renderFeed();
        
        // Update sync time
        const now = new Date();
        const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        lastUpdatedText.textContent = `Synced at ${timeStr}`;
        statusDot.className = 'status-dot green';
      } else {
        throw new Error(result.message || 'API responded with success: false');
      }
    } catch (error) {
      console.error('Fetch error:', error);
      errorMessageText.textContent = `Could not fetch BigQuery release notes: ${error.message}`;
      errorState.style.display = 'flex';
      skeletonLoader.style.display = 'none';
      statusDot.className = 'status-dot error';
      lastUpdatedText.textContent = 'Sync failed';
    } finally {
      refreshIcon.classList.remove('spinning');
      refreshBtn.disabled = false;
    }
  }

  // Render the feed based on current filters
  function renderFeed() {
    feedItems.innerHTML = '';
    
    let totalRendered = 0;

    releaseNotes.forEach(entry => {
      // Filter updates inside the entry
      const filteredUpdates = entry.updates.filter(update => {
        // Type Filter
        if (activeTypeFilter !== 'all') {
          // Case insensitive comparison
          if (update.type.toLowerCase() !== activeTypeFilter.toLowerCase()) {
            return false;
          }
        }

        // Search Filter
        if (searchQuery) {
          const cleanSearch = searchQuery.toLowerCase();
          const matchesType = update.type.toLowerCase().includes(cleanSearch);
          const matchesDesc = stripHtml(update.description).toLowerCase().includes(cleanSearch);
          const matchesDate = entry.date.toLowerCase().includes(cleanSearch);
          return matchesType || matchesDesc || matchesDate;
        }

        return true;
      });

      // Only render this date group if it has updates matching the filters
      if (filteredUpdates.length > 0) {
        totalRendered += filteredUpdates.length;

        // Create Date Group Element
        const dateGroup = document.createElement('div');
        dateGroup.className = 'date-group';

        const dateHeader = document.createElement('h2');
        dateHeader.className = 'date-header';
        dateHeader.textContent = entry.date;
        dateGroup.appendChild(dateHeader);

        const cardsContainer = document.createElement('div');
        cardsContainer.className = 'cards-container';

        filteredUpdates.forEach(update => {
          const card = document.createElement('article');
          card.className = 'update-card';

          // Get badge class name based on type
          let badgeClass = 'general';
          const typeLower = update.type.toLowerCase();
          if (typeLower.includes('feature')) badgeClass = 'feature';
          else if (typeLower.includes('issue') || typeLower.includes('bug')) badgeClass = 'issue';
          else if (typeLower.includes('announce')) badgeClass = 'announcement';
          else if (typeLower.includes('deprecat')) badgeClass = 'deprecation';

          // Build Card HTML
          card.innerHTML = `
            <div class="card-header">
              <div class="card-badges">
                <span class="badge ${badgeClass}">${update.type}</span>
              </div>
              <a href="${entry.url}" target="_blank" rel="noopener noreferrer" class="card-link" title="Open official release notes">
                <span>View Details</span>
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                  <polyline points="15 3 21 3 21 9"></polyline>
                  <line x1="10" y1="14" x2="21" y2="3"></line>
                </svg>
              </a>
            </div>
            <div class="card-body">
              ${update.description}
            </div>
            <div class="card-actions">
              <button class="btn-card-tweet" title="Share this update on X">
                <svg viewBox="0 0 24 24" width="14" height="14">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                </svg>
                <span>Share Update</span>
              </button>
            </div>
          `;

          // Add Tweet Event listener
          const tweetBtn = card.querySelector('.btn-card-tweet');
          tweetBtn.addEventListener('click', () => {
            openTweetComposer(entry.date, update.type, update.description, entry.url);
          });

          cardsContainer.appendChild(card);
        });

        dateGroup.appendChild(cardsContainer);
        feedItems.appendChild(dateGroup);
      }
    });

    // Hide loader
    skeletonLoader.style.display = 'none';

    // Show empty state if nothing matches, otherwise show feed
    if (totalRendered === 0) {
      emptyState.style.display = 'flex';
      feedItems.style.display = 'none';
    } else {
      emptyState.style.display = 'none';
      feedItems.style.display = 'block';
    }
  }

  // Draft a Tweet and Open Modal
  function openTweetComposer(date, type, htmlDescription, url) {
    const rawText = stripHtml(htmlDescription);
    // Normalize newlines and spaces
    const cleanText = rawText.replace(/\s+/g, ' ').trim();
    
    const header = `BigQuery [${type}] (${date}): `;
    const linkUrl = url || "https://docs.cloud.google.com/bigquery/docs/release-notes";
    const footer = `\n\nLearn more: ${linkUrl} #BigQuery #GCP`;

    // Maximum space for the body text in the tweet
    const maxBodyLen = 280 - header.length - footer.length;
    let body = cleanText;

    if (body.length > maxBodyLen) {
      body = body.substring(0, maxBodyLen - 3) + '...';
    }

    const tweetDraft = `${header}${body}${footer}`;
    
    // Set text and update UI
    tweetTextarea.value = tweetDraft;
    updateCharCount();
    
    // Open Modal
    tweetModal.style.display = 'flex';
    document.body.style.overflow = 'hidden'; // Stop page scrolling
  }

  // Update real-time character counter in modal
  function updateCharCount() {
    const textLength = tweetTextarea.value.length;
    charCounter.textContent = textLength;

    if (textLength > 280) {
      charCounter.classList.add('error');
      charCounter.classList.remove('warning');
      charLimitWarning.style.display = 'block';
    } else if (textLength > 250) {
      charCounter.classList.add('warning');
      charCounter.classList.remove('error');
      charLimitWarning.style.display = 'none';
    } else {
      charCounter.classList.remove('warning', 'error');
      charLimitWarning.style.display = 'none';
    }
  }

  // Close Tweet Modal
  function closeTweetComposer() {
    tweetModal.style.display = 'none';
    document.body.style.overflow = ''; // Restore scrolling
  }

  // Copy Tweet text to Clipboard
  async function copyTweetText() {
    try {
      await navigator.clipboard.writeText(tweetTextarea.value);
      showToast('Tweet copied to clipboard!');
    } catch (err) {
      console.error('Clipboard copy failed:', err);
      showToast('Failed to copy text', false);
    }
  }

  // Publish to Twitter/X
  function publishTweet() {
    const text = tweetTextarea.value;
    const shareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(shareUrl, '_blank', 'noopener,noreferrer');
    closeTweetComposer();
  }

  // Event Listeners for Filters
  searchInput.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    searchClearBtn.style.display = searchQuery ? 'block' : 'none';
    renderFeed();
  });

  searchClearBtn.addEventListener('click', () => {
    searchInput.value = '';
    searchQuery = '';
    searchClearBtn.style.display = 'none';
    renderFeed();
  });

  typeFilterContainer.addEventListener('click', (e) => {
    const targetChip = e.target.closest('.chip');
    if (!targetChip) return;

    // Toggle active state
    typeFilterContainer.querySelectorAll('.chip').forEach(chip => {
      chip.classList.remove('active');
    });
    targetChip.classList.add('active');

    activeTypeFilter = targetChip.dataset.type;
    renderFeed();
  });

  // Modal Events
  closeModalBtn.addEventListener('click', closeTweetComposer);
  tweetModal.addEventListener('click', (e) => {
    if (e.target === tweetModal) closeTweetComposer();
  });
  
  tweetTextarea.addEventListener('input', updateCharCount);
  copyTweetBtn.addEventListener('click', copyTweetText);
  publishTweetBtn.addEventListener('click', publishTweet);

  // Global Actions
  refreshBtn.addEventListener('click', fetchNotes);
  resetFiltersBtn.addEventListener('click', () => {
    searchInput.value = '';
    searchQuery = '';
    searchClearBtn.style.display = 'none';
    
    typeFilterContainer.querySelectorAll('.chip').forEach(chip => {
      chip.classList.remove('active');
      if (chip.dataset.type === 'all') chip.classList.add('active');
    });
    activeTypeFilter = 'all';
    
    renderFeed();
  });

  retryFetchBtn.addEventListener('click', fetchNotes);

  // Initial load
  fetchNotes();
});
