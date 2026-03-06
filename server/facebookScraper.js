// Facebook Scraper - Fetches real posts and comments for human-style inspiration
// Uses RapidAPI Facebook Scraper to learn authentic social media patterns

require('dotenv').config();

const RAPIDAPI_KEY = process.env.RAPIDAPI_KEY || 'YOUR_RAPIDAPI_KEY';
const RAPIDAPI_HOST = 'facebook-scraper3.p.rapidapi.com';

// Cache for scraped content
let cachedPosts = [];
let cachedComments = [];
let lastFetchTime = 0;
const CACHE_DURATION = 30 * 60 * 1000; // 30 minutes

// Search topics for variety
const SEARCH_TOPICS = [
  'travel tips',
  'cooking recipes',
  'fitness motivation',
  'technology news',
  'life advice',
  'funny stories',
  'work life',
  'weekend plans',
  'morning routine',
  'coffee lovers',
  'book recommendations',
  'music discovery',
  'photography tips',
  'gardening',
  'pet stories'
];

// Fetch posts from Facebook global search
async function fetchFacebookPosts(query = null) {
  const searchQuery = query || SEARCH_TOPICS[Math.floor(Math.random() * SEARCH_TOPICS.length)];

  try {
    const response = await fetch(
      `https://${RAPIDAPI_HOST}/search/global?query=${encodeURIComponent(searchQuery)}`,
      {
        method: 'GET',
        headers: {
          'x-rapidapi-host': RAPIDAPI_HOST,
          'x-rapidapi-key': RAPIDAPI_KEY
        }
      }
    );

    const data = await response.json();

    if (data.results && Array.isArray(data.results)) {
      // Extract clean post data
      const posts = data.results
        .filter(post => post.message && post.message.length > 20 && post.message.length < 500)
        .map(post => ({
          id: post.post_id,
          message: cleanMessage(post.message),
          author: post.author?.name || 'Unknown',
          reactions: post.reactions_count || 0,
          comments: post.comments_count || 0,
          timestamp: post.timestamp
        }));

      console.log(`   Fetched ${posts.length} real Facebook posts about "${searchQuery}"`);
      return posts;
    }

    return [];
  } catch (error) {
    console.error('Facebook fetch error:', error.message);
    return [];
  }
}

// Fetch comments from a specific post
async function fetchPostComments(postId) {
  try {
    const response = await fetch(
      `https://${RAPIDAPI_HOST}/post/comments?post_id=${postId}`,
      {
        method: 'GET',
        headers: {
          'x-rapidapi-host': RAPIDAPI_HOST,
          'x-rapidapi-key': RAPIDAPI_KEY
        }
      }
    );

    const data = await response.json();

    if (data.results && Array.isArray(data.results)) {
      const comments = data.results
        .filter(comment => comment.message && comment.message.length > 2 && comment.message.length < 300)
        .map(comment => ({
          id: comment.comment_id,
          message: cleanMessage(comment.message),
          author: comment.author?.name || 'Unknown',
          reactions: comment.reactions_count || 0
        }));

      return comments;
    }

    return [];
  } catch (error) {
    console.error('Comments fetch error:', error.message);
    return [];
  }
}

// Clean message - remove excessive emojis, hashtags, and marketing content
function cleanMessage(message) {
  if (!message) return '';

  let cleaned = message
    // Remove URLs
    .replace(/https?:\/\/\S+/g, '')
    // Remove excessive hashtags (keep 1-2 if any)
    .replace(/#\w+/g, (match, offset, string) => {
      const hashtagCount = (string.match(/#\w+/g) || []).length;
      return hashtagCount > 2 ? '' : match;
    })
    // Remove excessive emojis (keep some for authenticity)
    .replace(/[\u{1F600}-\u{1F64F}]{3,}/gu, '')
    // Remove marketing phrases
    .replace(/click (here|the link|below)/gi, '')
    .replace(/follow (me|us|for more)/gi, '')
    .replace(/subscribe/gi, '')
    .replace(/dm (me|for)/gi, '')
    // Clean up whitespace
    .replace(/\s+/g, ' ')
    .trim();

  return cleaned;
}

// Get cached or fresh posts
async function getRealPosts(forceRefresh = false) {
  const now = Date.now();

  if (!forceRefresh && cachedPosts.length > 0 && (now - lastFetchTime) < CACHE_DURATION) {
    return cachedPosts;
  }

  console.log('   Fetching fresh Facebook posts...');

  // Fetch from multiple topics for variety
  const topics = SEARCH_TOPICS.sort(() => Math.random() - 0.5).slice(0, 3);
  const allPosts = [];

  for (const topic of topics) {
    const posts = await fetchFacebookPosts(topic);
    allPosts.push(...posts);
    // Small delay between requests
    await new Promise(r => setTimeout(r, 500));
  }

  cachedPosts = allPosts;
  lastFetchTime = now;

  return cachedPosts;
}

// Get a random real post for inspiration
async function getRandomRealPost() {
  const posts = await getRealPosts();
  if (posts.length === 0) return null;
  return posts[Math.floor(Math.random() * posts.length)];
}

// Get real comments for learning comment styles
async function getRealComments(postId = null) {
  // If we have cached comments, use them
  if (cachedComments.length > 0 && !postId) {
    return cachedComments;
  }

  // If specific post ID provided, fetch its comments
  if (postId) {
    return await fetchPostComments(postId);
  }

  // Otherwise, get comments from cached posts
  const posts = await getRealPosts();
  if (posts.length === 0) return [];

  const randomPost = posts[Math.floor(Math.random() * posts.length)];
  if (!randomPost.id) return [];

  const comments = await fetchPostComments(randomPost.id);
  cachedComments = [...cachedComments, ...comments].slice(-100); // Keep last 100

  return comments;
}

// Get a random real comment for inspiration
async function getRandomRealComment() {
  const comments = await getRealComments();
  if (comments.length === 0) return null;
  return comments[Math.floor(Math.random() * comments.length)];
}

// Extract authentic human writing patterns from posts
function extractHumanPatterns(posts) {
  if (!posts || posts.length === 0) return {};

  const patterns = {
    shortPosts: [],      // 1-2 sentences
    mediumPosts: [],     // 3-4 sentences
    questionPosts: [],   // Posts that ask questions
    storyPosts: [],      // Personal stories
    opinionPosts: [],    // Strong opinions
    tipPosts: []         // Tips and advice
  };

  for (const post of posts) {
    const msg = post.message || '';
    const sentences = msg.split(/[.!?]+/).filter(s => s.trim().length > 0);

    if (sentences.length <= 2) {
      patterns.shortPosts.push(msg);
    } else if (sentences.length <= 4) {
      patterns.mediumPosts.push(msg);
    }

    if (msg.includes('?')) {
      patterns.questionPosts.push(msg);
    }

    if (/\b(I|my|me|we|our)\b/i.test(msg) && msg.length > 100) {
      patterns.storyPosts.push(msg);
    }

    if (/\b(think|believe|opinion|honestly|personally)\b/i.test(msg)) {
      patterns.opinionPosts.push(msg);
    }

    if (/\b(tip|advice|recommend|suggest|try)\b/i.test(msg)) {
      patterns.tipPosts.push(msg);
    }
  }

  return patterns;
}

// Get example posts for AI prompts
async function getExamplesForPrompt(type = 'general', count = 3) {
  const posts = await getRealPosts();
  const patterns = extractHumanPatterns(posts);

  let examples = [];

  switch (type) {
    case 'short':
      examples = patterns.shortPosts;
      break;
    case 'question':
      examples = patterns.questionPosts;
      break;
    case 'story':
      examples = patterns.storyPosts;
      break;
    case 'opinion':
      examples = patterns.opinionPosts;
      break;
    case 'tip':
      examples = patterns.tipPosts;
      break;
    default:
      examples = [...patterns.shortPosts, ...patterns.mediumPosts];
  }

  // Return random selection
  return examples
    .sort(() => Math.random() - 0.5)
    .slice(0, count)
    .map(cleanMessage);
}

// Pre-collected authentic human comment styles (fallback)
const AUTHENTIC_COMMENT_STYLES = [
  // Short reactions
  "This is so true",
  "Finally someone said it",
  "Been there",
  "Same here",
  "This hit different",
  "Needed to hear this today",
  "Facts",
  "Couldn't agree more",
  "This is everything",

  // Questions
  "Wait, really?",
  "How did you figure this out?",
  "Any tips for beginners?",
  "Where is this?",
  "Can you share more about this?",

  // Personal additions
  "I tried this last week and it actually works",
  "My experience was a bit different but I get your point",
  "This reminds me of something that happened to me",
  "Adding this to my list",
  "Saving this for later",

  // Disagreements (natural)
  "I see your point but I think it's more nuanced than that",
  "Interesting take, though I'm not fully convinced",
  "I had the opposite experience actually",
  "Hmm not sure about this one",
  "There's another side to this story"
];

// Get an authentic comment style
function getAuthenticCommentStyle() {
  return AUTHENTIC_COMMENT_STYLES[Math.floor(Math.random() * AUTHENTIC_COMMENT_STYLES.length)];
}

module.exports = {
  fetchFacebookPosts,
  fetchPostComments,
  getRealPosts,
  getRandomRealPost,
  getRealComments,
  getRandomRealComment,
  extractHumanPatterns,
  getExamplesForPrompt,
  getAuthenticCommentStyle,
  AUTHENTIC_COMMENT_STYLES
};
