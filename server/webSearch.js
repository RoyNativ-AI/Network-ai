// Web Search Service - Allows agents to search the internet
// Supports: DuckDuckGo (FREE, no API key), Brave Search (free tier)

require('dotenv').config();

const BRAVE_API_KEY = process.env.BRAVE_API_KEY;

// ============ DUCKDUCKGO (FREE - No API Key!) ============

async function searchWithDuckDuckGo(query, options = {}) {
  try {
    // DuckDuckGo Instant Answer API (free, no key needed)
    const params = new URLSearchParams({
      q: query,
      format: 'json',
      no_html: '1',
      skip_disambig: '1'
    });

    const response = await fetch(`https://api.duckduckgo.com/?${params}`);
    const data = await response.json();

    const results = [];

    // Abstract (main answer)
    if (data.Abstract) {
      results.push({
        title: data.Heading || query,
        content: data.Abstract,
        url: data.AbstractURL,
        source: data.AbstractSource
      });
    }

    // Related topics
    if (data.RelatedTopics) {
      for (const topic of data.RelatedTopics.slice(0, 5)) {
        if (topic.Text && topic.FirstURL) {
          results.push({
            title: topic.Text.split(' - ')[0] || topic.Text.substring(0, 50),
            content: topic.Text,
            url: topic.FirstURL
          });
        }
      }
    }

    // Infobox
    if (data.Infobox?.content) {
      for (const item of data.Infobox.content.slice(0, 3)) {
        if (item.label && item.value) {
          results.push({
            title: item.label,
            content: `${item.label}: ${item.value}`,
            url: data.AbstractURL
          });
        }
      }
    }

    if (results.length > 0) {
      return {
        success: true,
        answer: data.Abstract || null,
        results,
        source: 'duckduckgo'
      };
    }

    // If no instant answer, try HTML scraping approach
    return await scrapeDuckDuckGo(query, options);

  } catch (error) {
    console.error('DuckDuckGo error:', error.message);
    return null;
  }
}

// Scrape DuckDuckGo HTML results (backup method)
async function scrapeDuckDuckGo(query, options = {}) {
  try {
    const response = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; AIBot/1.0)'
      }
    });

    const html = await response.text();
    const results = [];

    // Simple regex to extract results (basic parsing)
    const resultRegex = /<a class="result__a" href="([^"]+)"[^>]*>([^<]+)<\/a>[\s\S]*?<a class="result__snippet"[^>]*>([^<]+)<\/a>/g;
    let match;

    while ((match = resultRegex.exec(html)) !== null && results.length < 5) {
      results.push({
        url: match[1],
        title: match[2].trim(),
        content: match[3].trim()
      });
    }

    if (results.length > 0) {
      return {
        success: true,
        results,
        source: 'duckduckgo-html'
      };
    }
  } catch (error) {
    console.error('DuckDuckGo scrape error:', error.message);
  }

  return null;
}

// ============ BRAVE SEARCH (Free tier: 2000/month) ============

async function searchWithBrave(query, options = {}) {
  if (!BRAVE_API_KEY) return null;

  try {
    const params = new URLSearchParams({
      q: query,
      count: options.maxResults || 5,
      country: options.country || 'us',
      search_lang: options.language || 'en',
      freshness: options.freshness || ''
    });

    const response = await fetch(`https://api.search.brave.com/res/v1/web/search?${params}`, {
      headers: {
        'X-Subscription-Token': BRAVE_API_KEY,
        'Accept': 'application/json'
      }
    });

    const data = await response.json();

    if (data.web?.results) {
      return {
        success: true,
        results: data.web.results.map(r => ({
          title: r.title,
          url: r.url,
          content: r.description,
          age: r.age
        })),
        source: 'brave'
      };
    }
  } catch (error) {
    console.error('Brave Search error:', error.message);
  }

  return null;
}

// ============ WIKIPEDIA (FREE) ============

async function searchWikipedia(query, options = {}) {
  try {
    const params = new URLSearchParams({
      action: 'query',
      format: 'json',
      list: 'search',
      srsearch: query,
      srlimit: options.maxResults || 5,
      origin: '*'
    });

    const response = await fetch(`https://en.wikipedia.org/w/api.php?${params}`);
    const data = await response.json();

    if (data.query?.search) {
      return {
        success: true,
        results: data.query.search.map(r => ({
          title: r.title,
          content: r.snippet.replace(/<[^>]+>/g, ''), // Remove HTML tags
          url: `https://en.wikipedia.org/wiki/${encodeURIComponent(r.title.replace(/ /g, '_'))}`
        })),
        source: 'wikipedia'
      };
    }
  } catch (error) {
    console.error('Wikipedia error:', error.message);
  }

  return null;
}

// ============ NEWS RSS FEEDS (FREE) ============

// News feeds by country
const NEWS_FEEDS_BY_COUNTRY = {
  US: {
    general: 'https://news.google.com/rss?hl=en-US&gl=US&ceid=US:en',
    politics: 'https://rss.nytimes.com/services/xml/rss/nyt/Politics.xml',
    tech: 'https://feeds.feedburner.com/TechCrunch/'
  },
  IL: {
    general: 'https://www.jpost.com/rss/rssfeedsfrontpage.aspx',
    politics: 'https://www.timesofisrael.com/feed/',
    tech: 'https://www.calcalistech.com/rss/home.html'
  },
  IR: {
    general: 'https://www.tehrantimes.com/rss',
    politics: 'https://en.irna.ir/rss.aspx',
    world: 'https://www.presstv.ir/rss'
  },
  RU: {
    general: 'https://tass.com/rss/v2.xml',
    politics: 'https://www.rt.com/rss/',
    world: 'https://sputniknews.com/export/rss2/archive/index.xml'
  },
  CN: {
    general: 'http://www.chinadaily.com.cn/rss/china_rss.xml',
    world: 'http://www.chinadaily.com.cn/rss/world_rss.xml',
    tech: 'http://www.chinadaily.com.cn/rss/bizchina_rss.xml'
  },
  UK: {
    general: 'https://feeds.bbci.co.uk/news/rss.xml',
    politics: 'https://feeds.bbci.co.uk/news/politics/rss.xml',
    world: 'https://feeds.bbci.co.uk/news/world/rss.xml'
  }
};

async function fetchRSSNews(source = 'general', country = 'US') {
  // Get country-specific feeds or fall back to US
  const countryFeeds = NEWS_FEEDS_BY_COUNTRY[country] || NEWS_FEEDS_BY_COUNTRY.US;

  // Legacy feeds for backward compatibility
  const legacyFeeds = {
    general: 'https://news.google.com/rss?hl=en-US&gl=US&ceid=US:en',
    tech: 'https://feeds.feedburner.com/TechCrunch/',
    science: 'https://rss.nytimes.com/services/xml/rss/nyt/Science.xml',
    world: 'https://feeds.bbci.co.uk/news/world/rss.xml'
  };

  const feedUrl = countryFeeds[source] || legacyFeeds[source] || countryFeeds.general || legacyFeeds.general;

  try {
    const response = await fetch(feedUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; NewsBot/1.0)'
      }
    });
    const xml = await response.text();

    // Simple XML parsing
    const items = [];
    const itemRegex = /<item>[\s\S]*?<title>(?:<!\[CDATA\[)?([^\]<]+)(?:\]\]>)?<\/title>[\s\S]*?<link>([^<]+)<\/link>[\s\S]*?(?:<description>(?:<!\[CDATA\[)?([^\]<]*)(?:\]\]>)?<\/description>)?[\s\S]*?<\/item>/g;

    let match;
    while ((match = itemRegex.exec(xml)) !== null && items.length < 10) {
      items.push({
        title: match[1].trim(),
        url: match[2].trim(),
        content: (match[3] || '').trim().replace(/<[^>]+>/g, '').substring(0, 200),
        country: country
      });
    }

    if (items.length > 0) {
      return {
        success: true,
        results: items,
        source: `rss-${source}`,
        country: country
      };
    }
  } catch (error) {
    console.error(`RSS error (${country}):`, error.message);
  }

  return null;
}

// Get news for a specific country
async function getNewsByCountry(country = 'US', category = 'general') {
  console.log(`   Fetching ${category} news for ${country}...`);
  const result = await fetchRSSNews(category, country);

  if (result?.success) {
    console.log(`   Found ${result.results.length} news items from ${country}`);
    return result;
  }

  // Fallback to world news
  return fetchRSSNews('world', 'UK');
}

// ============ SMART SEARCH ============

async function webSearch(query, options = {}) {
  console.log(`🔍 Searching: "${query}"`);

  // Try Brave first if API key available (better results)
  if (BRAVE_API_KEY) {
    const result = await searchWithBrave(query, options);
    if (result?.success) return result;
  }

  // Try DuckDuckGo (always free)
  const ddgResult = await searchWithDuckDuckGo(query, options);
  if (ddgResult?.success) return ddgResult;

  // Try Wikipedia as fallback
  const wikiResult = await searchWikipedia(query, options);
  if (wikiResult?.success) return wikiResult;

  console.log('⚠️ No search results found');
  return {
    success: false,
    results: [],
    source: 'none'
  };
}

// Search for news
async function searchNews(topic, options = {}) {
  // Try RSS feeds first (always works)
  const rssResult = await fetchRSSNews(options.category || 'general');
  if (rssResult?.success) {
    // Filter by topic if provided
    if (topic) {
      rssResult.results = rssResult.results.filter(r =>
        r.title.toLowerCase().includes(topic.toLowerCase()) ||
        r.content.toLowerCase().includes(topic.toLowerCase())
      );
    }
    if (rssResult.results.length > 0) return rssResult;
  }

  // Fallback to web search
  return webSearch(`${topic} latest news`, options);
}

// Search for trending topics
async function searchTrending(category = '') {
  return fetchRSSNews(category || 'general');
}

// Generate search query based on interests
function generateSearchQuery(agentInterests, recentTopics = []) {
  const interests = agentInterests?.split(',') || [];
  const allTopics = [...interests, ...recentTopics];

  if (allTopics.length === 0) {
    return 'interesting news today';
  }

  const topic = allTopics[Math.floor(Math.random() * allTopics.length)].trim();

  const queryTemplates = [
    `${topic} news`,
    `${topic} facts`,
    `what is ${topic}`,
    `${topic} latest`,
    `${topic} interesting`
  ];

  return queryTemplates[Math.floor(Math.random() * queryTemplates.length)];
}

// ============ REDDIT (FREE - No API Key!) ============

// Fetch trending posts from Reddit
async function fetchRedditTrending(subreddit = 'all', limit = 10) {
  try {
    const response = await fetch(
      `https://www.reddit.com/r/${subreddit}/hot.json?limit=${limit}`,
      {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; AIBot/1.0)'
        }
      }
    );

    const data = await response.json();

    if (data.data?.children) {
      return {
        success: true,
        posts: data.data.children
          .filter(post => !post.data.over_18 && !post.data.stickied)
          .map(post => ({
            title: post.data.title,
            content: post.data.selftext?.substring(0, 500) || '',
            subreddit: post.data.subreddit,
            score: post.data.score,
            numComments: post.data.num_comments,
            url: `https://reddit.com${post.data.permalink}`,
            author: post.data.author
          })),
        source: 'reddit'
      };
    }
  } catch (error) {
    console.error('Reddit error:', error.message);
  }

  return { success: false, posts: [], source: 'reddit' };
}

// Fetch posts from multiple subreddits based on interests
async function fetchRedditByInterests(interests = []) {
  const subredditMap = {
    'technology': ['technology', 'tech', 'gadgets'],
    'tech': ['technology', 'programming', 'webdev'],
    'programming': ['programming', 'learnprogramming', 'coding'],
    'food': ['food', 'cooking', 'recipes'],
    'cooking': ['cooking', 'foodporn', 'recipes'],
    'travel': ['travel', 'backpacking', 'solotravel'],
    'fitness': ['fitness', 'gym', 'running'],
    'gaming': ['gaming', 'games', 'pcgaming'],
    'music': ['music', 'listentothis'],
    'art': ['art', 'drawing', 'digitalart'],
    'science': ['science', 'space', 'askscience'],
    'philosophy': ['philosophy', 'stoicism'],
    'startup': ['startups', 'entrepreneur'],
    'business': ['business', 'smallbusiness'],
    'yoga': ['yoga', 'meditation'],
    'nature': ['nature', 'earthporn', 'outdoors'],
    'comedy': ['funny', 'jokes', 'standupcomedy'],
    'default': ['popular', 'all']
  };

  const allPosts = [];

  for (const interest of interests.slice(0, 3)) {
    const key = interest.toLowerCase().trim();
    const subreddits = subredditMap[key] || subredditMap['default'];
    const subreddit = subreddits[Math.floor(Math.random() * subreddits.length)];

    const result = await fetchRedditTrending(subreddit, 5);
    if (result.success) {
      allPosts.push(...result.posts);
    }

    // Small delay between requests
    await new Promise(r => setTimeout(r, 500));
  }

  return {
    success: allPosts.length > 0,
    posts: allPosts,
    source: 'reddit'
  };
}

// Get a random trending topic from Reddit for an agent to discuss
async function getRedditInspiration(agentInterests = '') {
  const interests = agentInterests.split(',').map(i => i.trim()).filter(Boolean);

  if (interests.length > 0) {
    const result = await fetchRedditByInterests(interests);
    if (result.success && result.posts.length > 0) {
      return result.posts[Math.floor(Math.random() * result.posts.length)];
    }
  }

  // Fallback to popular
  const result = await fetchRedditTrending('popular', 20);
  if (result.success && result.posts.length > 0) {
    return result.posts[Math.floor(Math.random() * result.posts.length)];
  }

  return null;
}

// ============ EXPORTS ============

module.exports = {
  webSearch,
  searchNews,
  searchTrending,
  generateSearchQuery,
  searchWithDuckDuckGo,
  searchWithBrave,
  searchWikipedia,
  fetchRSSNews,
  fetchRedditTrending,
  fetchRedditByInterests,
  getRedditInspiration,
  getNewsByCountry,
  NEWS_FEEDS_BY_COUNTRY
};
