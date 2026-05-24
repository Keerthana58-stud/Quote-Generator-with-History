/* ==========================================================================
   AuraQuote - Frontend JavaScript logic and API synchronization
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    // API Endpoint configuration (local relative paths work since we serve frontend from FastAPI)
    const API_BASE = '/api';

    // Application state
    let state = {
        currentQuote: null,
        historyList: [],
        authors: new Set(),
        filters: {
            search: '',
            author: '',
            favoritesOnly: false
        },
        activeTheme: 'cosmic',
        activeMode: 'dark'
    };

    // DOM Element Selectors
    const bgMesh = document.getElementById('bgMesh');
    const quoteCard = document.getElementById('quoteCard');
    const quoteText = document.getElementById('quoteText');
    const quoteAuthor = document.getElementById('quoteAuthor');
    const quoteTag = document.getElementById('quoteTag');
    const generateBtn = document.getElementById('generateBtn');
    
    // Actions on Card
    const favoriteCardBtn = document.getElementById('favoriteCardBtn');
    const copyCardBtn = document.getElementById('copyCardBtn');
    const shareCardBtn = document.getElementById('shareCardBtn');
    const shareMenu = document.getElementById('shareMenu');
    const downloadCardBtn = document.getElementById('downloadCardBtn');
    const shareTwitter = document.getElementById('shareTwitter');
    const shareWhatsapp = document.getElementById('shareWhatsapp');

    // Sidebar selectors
    const historySidebar = document.getElementById('historySidebar');
    const openSidebarBtn = document.getElementById('openSidebarBtn');
    const closeSidebarBtn = document.getElementById('closeSidebarBtn');
    const historyBadge = document.getElementById('historyBadge');
    const historyCount = document.getElementById('historyCount');
    const historyList = document.getElementById('historyList');
    
    // Filters selectors
    const historySearch = document.getElementById('historySearch');
    const clearSearchBtn = document.getElementById('clearSearchBtn');
    const authorFilter = document.getElementById('authorFilter');
    const favoritesFilterBtn = document.getElementById('favoritesFilterBtn');

    // Controls selectors
    const themeMenuBtn = document.getElementById('themeMenuBtn');
    const themeDropdown = document.getElementById('themeDropdown');
    const modeToggleBtn = document.getElementById('modeToggleBtn');
    const toastContainer = document.getElementById('toastContainer');
    const exportCanvas = document.getElementById('exportCanvas');

    // Theme backgrounds maps (CSS gradient definitions)
    const gradientClasses = {
        cosmic: 'var(--gradient-cosmic)',
        aurora: 'var(--gradient-aurora)',
        sunset: 'var(--gradient-sunset)',
        emerald: 'var(--gradient-emerald)',
        monochrome: 'var(--gradient-monochrome)'
    };

    // Color definitions for SVG/Canvas Export matching current theme and mode
    const canvasThemeMap = {
        dark: {
            cosmic: { bg1: '#0f0f1b', bg2: '#1b1437', bg3: '#2d103c', cardBg: 'rgba(18, 22, 33, 0.75)', text: '#f1f3f9', author: '#9ba1b0', accent: '#6366f1', border: 'rgba(255, 255, 255, 0.1)' },
            aurora: { bg1: '#041c14', bg2: '#052a22', bg3: '#081f21', cardBg: 'rgba(18, 22, 33, 0.75)', text: '#f1f3f9', author: '#9ba1b0', accent: '#10b981', border: 'rgba(255, 255, 255, 0.1)' },
            sunset: { bg1: '#260c07', bg2: '#330818', bg3: '#18072b', cardBg: 'rgba(18, 22, 33, 0.75)', text: '#f1f3f9', author: '#9ba1b0', accent: '#f43f5e', border: 'rgba(255, 255, 255, 0.1)' },
            emerald: { bg1: '#021e16', bg2: '#042e1d', bg3: '#071f2a', cardBg: 'rgba(18, 22, 33, 0.75)', text: '#f1f3f9', author: '#9ba1b0', accent: '#10b981', border: 'rgba(255, 255, 255, 0.1)' },
            monochrome: { bg1: '#12141c', bg2: '#161922', bg3: '#1f2430', cardBg: 'rgba(18, 22, 33, 0.75)', text: '#f1f3f9', author: '#9ba1b0', accent: '#6366f1', border: 'rgba(255, 255, 255, 0.1)' }
        },
        light: {
            cosmic: { bg1: '#f8fafc', bg2: '#e0e7ff', bg3: '#fae8ff', cardBg: 'rgba(255, 255, 255, 0.8)', text: '#1e222b', author: '#5e6573', accent: '#4f46e5', border: 'rgba(0, 0, 0, 0.08)' },
            aurora: { bg1: '#f2fcf7', bg2: '#dcfce7', bg3: '#ccfbf1', cardBg: 'rgba(255, 255, 255, 0.8)', text: '#1e222b', author: '#5e6573', accent: '#059669', border: 'rgba(0, 0, 0, 0.08)' },
            sunset: { bg1: '#fef6f3', bg2: '#ffe4e6', bg3: '#fae8ff', cardBg: 'rgba(255, 255, 255, 0.8)', text: '#1e222b', author: '#5e6573', accent: '#e11d48', border: 'rgba(0, 0, 0, 0.08)' },
            emerald: { bg1: '#f0fdf4', bg2: '#dcfce7', bg3: '#e0f2fe', cardBg: 'rgba(255, 255, 255, 0.8)', text: '#1e222b', author: '#5e6573', accent: '#059669', border: 'rgba(0, 0, 0, 0.08)' },
            monochrome: { bg1: '#f1f5f9', bg2: '#e2e8f0', bg3: '#cbd5e1', cardBg: 'rgba(255, 255, 255, 0.8)', text: '#1e222b', author: '#5e6573', accent: '#4f46e5', border: 'rgba(0, 0, 0, 0.08)' }
        }
    };

    /* ==========================================================================
       Initial setup and settings load
       ========================================================================== */
    function init() {
        // Load settings from localStorage
        const savedTheme = localStorage.getItem('auraquote_theme');
        const savedMode = localStorage.getItem('auraquote_mode');
        
        if (savedTheme) {
            state.activeTheme = savedTheme;
            updateThemeDropdownSelection(savedTheme);
        }
        if (savedMode) {
            state.activeMode = savedMode;
            document.documentElement.setAttribute('data-theme', savedMode);
            updateModeIcon(savedMode);
        }

        applyBackgroundGradient();
        
        // Fetch quote history
        loadHistory();
    }

    /* ==========================================================================
       Theme and Mode controllers
       ========================================================================== */
    function applyBackgroundGradient() {
        bgMesh.style.backgroundImage = gradientClasses[state.activeTheme];
    }

    function updateThemeDropdownSelection(themeName) {
        document.querySelectorAll('.theme-opt').forEach(btn => {
            if (btn.getAttribute('data-gradient') === themeName) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
    }

    function updateModeIcon(mode) {
        const icon = modeToggleBtn.querySelector('i');
        if (mode === 'light') {
            icon.className = 'fa-solid fa-sun';
            modeToggleBtn.title = 'Switch to Dark Mode';
        } else {
            icon.className = 'fa-solid fa-moon';
            modeToggleBtn.title = 'Switch to Light Mode';
        }
    }

    // Toggle dropdown menus
    themeMenuBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        themeDropdown.classList.toggle('show');
        shareMenu.classList.remove('show');
    });

    document.querySelectorAll('.theme-opt').forEach(opt => {
        opt.addEventListener('click', (e) => {
            e.stopPropagation();
            const theme = opt.getAttribute('data-gradient');
            state.activeTheme = theme;
            localStorage.setItem('auraquote_theme', theme);
            updateThemeDropdownSelection(theme);
            applyBackgroundGradient();
            themeDropdown.classList.remove('show');
            showToast('Aura shifted successfully!', 'info');
        });
    });

    modeToggleBtn.addEventListener('click', () => {
        const currentMode = document.documentElement.getAttribute('data-theme');
        const newMode = currentMode === 'light' ? 'dark' : 'light';
        
        state.activeMode = newMode;
        document.documentElement.setAttribute('data-theme', newMode);
        localStorage.setItem('auraquote_mode', newMode);
        updateModeIcon(newMode);
        applyBackgroundGradient(); // Refresh gradient logic for light mode definitions
        showToast(`Theme switched to ${newMode} mode.`, 'info');
    });

    // Close menus on click outside
    document.addEventListener('click', () => {
        themeDropdown.classList.remove('show');
        shareMenu.classList.remove('show');
    });

    /* ==========================================================================
       Sidebar Panel Management (Collapsible Drawer)
       ========================================================================== */
    openSidebarBtn.addEventListener('click', () => {
        historySidebar.classList.add('open');
    });

    closeSidebarBtn.addEventListener('click', () => {
        historySidebar.classList.remove('open');
    });

    /* ==========================================================================
       API Communications and Workflows
       ========================================================================== */

    // Fetch random Quote
    async function generateNewQuote() {
        generateBtn.classList.add('loading');
        generateBtn.disabled = true;
        
        // Trigger text fadeout transition
        quoteText.classList.add('loading-fade');
        quoteAuthor.classList.add('loading-fade');

        try {
            const response = await fetch(`${API_BASE}/quote`);
            if (!response.ok) throw new Error('API server issue');
            
            const data = await response.json();
            
            // Wait slightly for animation timing
            setTimeout(() => {
                displayQuote(data);
                loadHistory(); // Reload history sidebar
                
                // Remove fade styling
                quoteText.classList.remove('loading-fade');
                quoteAuthor.classList.remove('loading-fade');
                generateBtn.classList.remove('loading');
                generateBtn.disabled = false;
            }, 300);

        } catch (error) {
            console.error('Error fetching quote:', error);
            showToast('Failed to fetch quote. Trying again...', 'error');
            
            // Reset loader
            quoteText.classList.remove('loading-fade');
            quoteAuthor.classList.remove('loading-fade');
            generateBtn.classList.remove('loading');
            generateBtn.disabled = false;
        }
    }

    // Load History list from Database
    async function loadHistory() {
        try {
            // Build query params
            const params = new URLSearchParams();
            if (state.filters.search) params.append('search', state.filters.search);
            if (state.filters.author) params.append('author', state.filters.author);
            if (state.filters.favoritesOnly) params.append('favorites_only', 'true');

            const response = await fetch(`${API_BASE}/history?${params.toString()}`);
            if (!response.ok) throw new Error('Database history loading failed');

            const listData = await response.json();
            state.historyList = listData;
            
            // Re-render history list
            renderHistoryList(listData);
            
            // Collect authors for filter dropdown
            populateAuthorFilter();
            
            // Update counts & badges
            updateHistoryCount();
        } catch (error) {
            console.error('History API error:', error);
            historyList.innerHTML = `
                <div class="empty-history">
                    <i class="fa-solid fa-triangle-exclamation"></i>
                    <span>Could not synchronize quote history.</span>
                </div>
            `;
        }
    }

    // Render Display card quote
    function displayQuote(quote) {
        state.currentQuote = quote;
        
        // Update DOM elements
        quoteText.textContent = quote.quote_text;
        quoteAuthor.textContent = `— ${quote.author}`;
        quoteTag.innerHTML = `<i class="fa-solid fa-tags"></i> ${quote.category || 'Wisdom'}`;

        // Enable action buttons
        favoriteCardBtn.disabled = false;
        copyCardBtn.disabled = false;
        shareCardBtn.disabled = false;
        downloadCardBtn.disabled = false;

        // Toggle heart styling based on favorite status
        if (quote.is_favorite) {
            favoriteCardBtn.classList.add('favorited');
            favoriteCardBtn.title = 'Remove from Favorites';
            favoriteCardBtn.querySelector('i').className = 'fa-solid fa-heart';
        } else {
            favoriteCardBtn.classList.remove('favorited');
            favoriteCardBtn.title = 'Add to Favorites';
            favoriteCardBtn.querySelector('i').className = 'fa-regular fa-heart';
        }

        // Configure Twitter & Whatsapp Social Share Links
        const encodedText = encodeURIComponent(`"${quote.quote_text}" — ${quote.author}`);
        shareTwitter.href = `https://twitter.com/intent/tweet?text=${encodedText}&hashtags=AuraQuote,Wisdom`;
        shareWhatsapp.href = `https://api.whatsapp.com/send?text=${encodedText}`;

        // Add visual indicator to current preview in sidebar
        highlightActiveHistoryItem(quote.id);
    }

    // Toggle quote favorite status
    async function toggleFavorite(quoteId, isSidebarItem = false) {
        try {
            const response = await fetch(`${API_BASE}/quote/${quoteId}/favorite`, {
                method: 'POST'
            });
            if (!response.ok) throw new Error('Could not toggle favorite in DB');
            
            const updated = await response.json();

            // If toggling the currently active display quote, update it
            if (state.currentQuote && state.currentQuote.id === quoteId) {
                displayQuote(updated);
            }

            // Show toast message
            if (updated.is_favorite) {
                showToast('Added to Favorites!', 'success');
            } else {
                showToast('Removed from Favorites.', 'info');
            }

            // Sync with history sidebar
            loadHistory();
        } catch (error) {
            console.error('Favorite error:', error);
            showToast('Unable to update favorite.', 'error');
        }
    }

    // Delete Quote from History database
    async function deleteQuote(quoteId, event) {
        if (event) event.stopPropagation(); // Avoid triggering card preview selection

        if (!confirm('Are you sure you want to delete this quote from history?')) return;

        try {
            const response = await fetch(`${API_BASE}/quote/${quoteId}`, {
                method: 'DELETE'
            });
            if (!response.ok) throw new Error('Failed to delete quote');

            showToast('Quote deleted from history.', 'success');

            // If we deleted the active displaying quote, disable action buttons or reset state
            if (state.currentQuote && state.currentQuote.id === quoteId) {
                state.currentQuote = null;
                quoteText.textContent = "Click the button below to generate a beautiful inspirational quote.";
                quoteAuthor.textContent = "— AuraQuote";
                quoteTag.innerHTML = `<i class="fa-solid fa-tags"></i> Daily Wisdom`;
                
                favoriteCardBtn.disabled = true;
                favoriteCardBtn.classList.remove('favorited');
                copyCardBtn.disabled = true;
                shareCardBtn.disabled = true;
                downloadCardBtn.disabled = true;
            }

            loadHistory();
        } catch (error) {
            console.error('Delete API error:', error);
            showToast('Unable to delete quote.', 'error');
        }
    }

    /* ==========================================================================
       Sidebar Rendering & List Management
       ========================================================================== */
    function renderHistoryList(quotes) {
        if (quotes.length === 0) {
            historyList.innerHTML = `
                <div class="empty-history">
                    <i class="fa-regular fa-folder-open"></i>
                    <span>No quotes found matching filters.</span>
                </div>
            `;
            return;
        }

        historyList.innerHTML = '';
        quotes.forEach(quote => {
            const item = document.createElement('div');
            item.className = `history-item ${state.currentQuote && state.currentQuote.id === quote.id ? 'active-preview' : ''}`;
            item.setAttribute('data-id', quote.id);

            // Format date (simple humanizer)
            const dateObj = new Date(quote.fetched_at);
            const dateStr = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' - ' + dateObj.toLocaleDateString([], { month: 'short', day: 'numeric' });

            item.innerHTML = `
                <div class="history-item-body">"${quote.quote_text}"</div>
                <div class="history-item-footer">
                    <div class="history-item-meta">
                        <span class="history-item-author">${quote.author}</span>
                        <span class="history-item-date">${dateStr}</span>
                    </div>
                    <div class="history-item-actions">
                        <button class="history-action-btn fav-toggle ${quote.is_favorite ? 'active' : ''}" title="${quote.is_favorite ? 'Remove Favorite' : 'Mark Favorite'}">
                            <i class="${quote.is_favorite ? 'fa-solid' : 'fa-regular'} fa-heart"></i>
                        </button>
                        <button class="history-action-btn delete-item" title="Delete Quote">
                            <i class="fa-regular fa-trash-can"></i>
                        </button>
                    </div>
                </div>
            `;

            // Click item to display in card
            item.addEventListener('click', () => {
                displayQuote(quote);
            });

            // Action: Favorite button
            const favBtn = item.querySelector('.fav-toggle');
            favBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                toggleFavorite(quote.id);
            });

            // Action: Delete button
            const delBtn = item.querySelector('.delete-item');
            delBtn.addEventListener('click', (e) => {
                deleteQuote(quote.id, e);
            });

            historyList.appendChild(item);
        });
    }

    function highlightActiveHistoryItem(quoteId) {
        document.querySelectorAll('.history-item').forEach(item => {
            const itemId = parseInt(item.getAttribute('data-id'));
            if (itemId === quoteId) {
                item.classList.add('active-preview');
            } else {
                item.classList.remove('active-preview');
            }
        });
    }

    // Gather all unique authors in state history to fill the dropdown filters
    function populateAuthorFilter() {
        const currentSelected = authorFilter.value;
        
        // Fetch all quotes unfiltered to populate full list of authors
        // (For simplicity, we populate based on whatever is stored in client history)
        const allAuthors = new Set();
        state.historyList.forEach(q => allAuthors.add(q.author));

        // Re-build option list
        authorFilter.innerHTML = '<option value="">All Authors</option>';
        Array.from(allAuthors).sort().forEach(author => {
            const opt = document.createElement('option');
            opt.value = author;
            opt.textContent = author;
            if (author === currentSelected) {
                opt.selected = true;
            }
            authorFilter.appendChild(opt);
        });
    }

    // Refresh history counters and displays
    function updateHistoryCount() {
        const count = state.historyList.length;
        historyCount.textContent = `${count} quote${count !== 1 ? 's' : ''} stored`;
        
        // Update notification bubble badge
        if (count > 0) {
            historyBadge.textContent = count;
            historyBadge.style.display = 'flex';
        } else {
            historyBadge.style.display = 'none';
        }
    }

    /* ==========================================================================
       Sidebar Search & Filters Listeners
       ========================================================================== */
    historySearch.addEventListener('input', (e) => {
        const val = e.target.value;
        state.filters.search = val;
        clearSearchBtn.style.display = val ? 'block' : 'none';
        loadHistory();
    });

    clearSearchBtn.addEventListener('click', () => {
        historySearch.value = '';
        state.filters.search = '';
        clearSearchBtn.style.display = 'none';
        loadHistory();
    });

    authorFilter.addEventListener('change', (e) => {
        state.filters.author = e.target.value;
        loadHistory();
    });

    favoritesFilterBtn.addEventListener('click', () => {
        state.filters.favoritesOnly = !state.filters.favoritesOnly;
        favoritesFilterBtn.classList.toggle('active');
        
        const favIcon = favoritesFilterBtn.querySelector('i');
        if (state.filters.favoritesOnly) {
            favIcon.className = 'fa-solid fa-heart';
            favoritesFilterBtn.title = 'Showing Favorites Only';
        } else {
            favIcon.className = 'fa-regular fa-heart';
            favoritesFilterBtn.title = 'Show Favorites Only';
        }
        
        loadHistory();
    });

    /* ==========================================================================
       Card Action Operations: Copy, Share, Download Image
       ========================================================================== */
    
    // Copy quote contents to clipboard
    copyCardBtn.addEventListener('click', async () => {
        if (!state.currentQuote) return;
        
        const textToCopy = `"${state.currentQuote.quote_text}" — ${state.currentQuote.author}`;
        
        try {
            await navigator.clipboard.writeText(textToCopy);
            
            // Temporarily swap icon to success checkmark
            const copyIcon = copyCardBtn.querySelector('i');
            copyIcon.className = 'fa-solid fa-check';
            copyCardBtn.style.color = '#10b981';
            
            showToast('Quote copied to clipboard!', 'success');
            
            setTimeout(() => {
                copyIcon.className = 'fa-regular fa-copy';
                copyCardBtn.style.color = '';
            }, 2000);
            
        } catch (error) {
            console.error('Clipboard copy failed:', error);
            showToast('Unable to copy text.', 'error');
        }
    });

    // Share Menu dropdown toggling
    shareCardBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        shareMenu.classList.toggle('show');
        themeDropdown.classList.remove('show');
    });

    // Download Card as PNG Image (using custom Canvas Draw implementation)
    downloadCardBtn.addEventListener('click', () => {
        if (!state.currentQuote) return;
        
        try {
            drawAndDownloadCard();
        } catch (error) {
            console.error('Error exporting quote card:', error);
            showToast('Card download failed. Please try again.', 'error');
        }
    });

    /* --- Custom HTML5 Canvas Renderer for downloaded PNG --- */
    function drawAndDownloadCard() {
        const canvas = exportCanvas;
        const ctx = canvas.getContext('2d');
        const quote = state.currentQuote;
        const colors = canvasThemeMap[state.activeMode][state.activeTheme];

        // Dimensions of the high-res social image card
        const w = 1200;
        const h = 675;
        canvas.width = w;
        canvas.height = h;

        // 1. Draw Mesh Gradient Background
        const grad = ctx.createRadialGradient(w/2, h/2, 50, w/2, h/2, w * 0.7);
        grad.addColorStop(0, colors.bg3);
        grad.addColorStop(0.5, colors.bg2);
        grad.addColorStop(1, colors.bg1);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // 2. Draw Decorative Quotes Icon (large watermarked left quotes)
        ctx.fillStyle = colors.accent;
        ctx.globalAlpha = 0.08;
        ctx.font = '900 240px "Font Awesome 6 Free"';
        ctx.fillText('“', 80, 240);
        ctx.globalAlpha = 1.0;

        // 3. Draw central glassmorphic Card container
        const cardW = 860;
        const cardH = 420;
        const cardX = (w - cardW) / 2;
        const cardY = (h - cardH) / 2;
        const r = 24; // border radius

        // Fill card background
        ctx.fillStyle = colors.cardBg;
        ctx.beginPath();
        ctx.roundRect(cardX, cardY, cardW, cardH, r);
        ctx.fill();

        // Draw card border
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = colors.border;
        ctx.stroke();

        // 4. Draw Tag/Category
        const tagText = (quote.category || 'Wisdom').toUpperCase();
        ctx.font = 'bold 12px "Outfit", -apple-system, sans-serif';
        ctx.fillStyle = colors.accent;
        ctx.letterSpacing = '1px';
        const tagMetrics = ctx.measureText(tagText);
        
        // Draw tag capsule background
        ctx.fillStyle = colors.border;
        ctx.beginPath();
        ctx.roundRect(cardX + 60, cardY + 50, tagMetrics.width + 24, 28, 14);
        ctx.fill();
        
        // Draw tag text
        ctx.fillStyle = colors.accent;
        ctx.fillText(tagText, cardX + 72, cardY + 68);

        // 5. Draw Quote Text (Wrap words dynamically)
        ctx.fillStyle = colors.text;
        ctx.font = 'italic 34px "Playfair Display", Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        const quoteMaxWidth = cardW - 120;
        const quoteMaxLines = 5;
        const lineHeight = 46;
        
        const lines = wrapText(ctx, `“${quote.quote_text}”`, quoteMaxWidth);
        
        // Compute starting y-position to center the quote text block vertically in the card
        let textBlockHeight = lines.length * lineHeight;
        let startTextY = cardY + (cardH / 2) - (textBlockHeight / 2) + 10;

        lines.forEach((line, index) => {
            ctx.fillText(line, w / 2, startTextY + (index * lineHeight));
        });

        // 6. Draw Author Text
        ctx.font = 'bold 20px "Outfit", -apple-system, sans-serif';
        ctx.fillStyle = colors.author;
        ctx.textAlign = 'right';
        ctx.fillText(`— ${quote.author}`, cardX + cardW - 60, cardY + cardH - 50);

        // 7. Draw Logo Branding
        ctx.font = 'bold 14px "Outfit", -apple-system, sans-serif';
        ctx.fillStyle = colors.author;
        ctx.textAlign = 'left';
        ctx.fillText('AuraQuote', cardX + 60, cardY + cardH - 50);

        // Create virtual anchor link and download PNG
        const imgUri = canvas.toDataURL('image/png');
        const dlink = document.createElement('a');
        dlink.download = `auraquote-${quote.id}.png`;
        dlink.href = imgUri;
        document.body.appendChild(dlink);
        dlink.click();
        document.body.removeChild(dlink);
        
        showToast('Quote card downloaded successfully!', 'success');
    }

    // Word Wrap helper for Canvas rendering
    function wrapText(context, text, maxWidth) {
        const words = text.split(' ');
        const lines = [];
        let currentLine = '';

        for (let i = 0; i < words.length; i++) {
            const word = words[i];
            const testLine = currentLine ? currentLine + ' ' + word : word;
            const metrics = context.measureText(testLine);
            
            if (metrics.width > maxWidth && i > 0) {
                lines.push(currentLine);
                currentLine = word;
            } else {
                currentLine = testLine;
            }
        }
        if (currentLine) {
            lines.push(currentLine);
        }
        return lines;
    }

    /* ==========================================================================
       Toast alerts creator
       ========================================================================== */
    function showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        
        // Match icon based on type
        let iconClass = 'fa-circle-info';
        if (type === 'success') iconClass = 'fa-circle-check';
        if (type === 'error') iconClass = 'fa-triangle-exclamation';
        
        toast.innerHTML = `
            <i class="fa-solid ${iconClass}"></i>
            <span>${message}</span>
        `;
        
        toastContainer.appendChild(toast);
        
        // Automatically prune after 3.2s (matches CSS transitions)
        setTimeout(() => {
            toast.remove();
        }, 3200);
    }

    /* ==========================================================================
       Action & Event Attachments
       ========================================================================== */
    generateBtn.addEventListener('click', generateNewQuote);
    favoriteCardBtn.addEventListener('click', () => {
        if (state.currentQuote) toggleFavorite(state.currentQuote.id);
    });

    // Run Initial setups
    init();
});
