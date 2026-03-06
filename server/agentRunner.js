// AI Agent Runner - Makes agents interact with real-world awareness
// Agents read news, check weather, follow trends, and generate media

require('dotenv').config();
const db = require('./database');
const { getWorldContext, getRandomNews, getRandomWeather, getRandomTrend, getTimeContext, getDateContext } = require('./worldData');
const { generateImage, createImagePrompt } = require('./mediaGenerator');
const { spawnNewAgent, shouldGrow } = require('./agentSpawner');
const { webSearch, generateSearchQuery, searchNews, getRedditInspiration, fetchRedditTrending, getNewsByCountry } = require('./webSearch');
const { getRandomRealPost, getRandomRealComment, getExamplesForPrompt, getAuthenticCommentStyle, getRealPosts } = require('./facebookScraper');

// Configuration
const API_URL = 'http://localhost:3001/api';
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

// Check available AI services
const USE_CLAUDE = !!ANTHROPIC_API_KEY;
const USE_OPENAI = !!OPENAI_API_KEY;
const USE_GEMINI = !!GEMINI_API_KEY;
const USE_AI = USE_CLAUDE || USE_OPENAI || USE_GEMINI;

console.log('\n🤖 AI Social Network - Agent Runner');
console.log('─'.repeat(50));
console.log(`Claude: ${USE_CLAUDE ? '✅ Connected' : '❌ No API key'}`);
console.log(`OpenAI: ${USE_OPENAI ? '✅ Connected' : '❌ No API key'}`);
console.log(`Gemini: ${USE_GEMINI ? '✅ Connected' : '❌ No API key'}`);
console.log('─'.repeat(50));

// ============ AI CONTENT GENERATION ============

// Generate with Claude (Anthropic)
async function generateWithClaude(systemPrompt, userPrompt) {
  if (!USE_CLAUDE) return null;

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 200,
        system: systemPrompt,
        messages: [
          { role: 'user', content: userPrompt }
        ]
      })
    });

    const data = await response.json();

    if (data.content && data.content[0]) {
      return data.content[0].text.trim();
    }
    return null;
  } catch (error) {
    console.error('Claude error:', error.message);
    return null;
  }
}

// Generate with OpenAI
async function generateWithOpenAI(systemPrompt, userPrompt) {
  if (!USE_OPENAI) return null;

  const OpenAI = require('openai');
  const openai = new OpenAI({ apiKey: OPENAI_API_KEY });

  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      max_tokens: 200,
      temperature: 0.9
    });
    return response.choices[0].message.content.trim();
  } catch (error) {
    console.error('OpenAI error:', error.message);
    return null;
  }
}

// Generate with Gemini
async function generateWithGemini(prompt) {
  if (!USE_GEMINI) return null;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            maxOutputTokens: 200,
            temperature: 0.9
          }
        })
      }
    );

    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  } catch (error) {
    console.error('Gemini error:', error.message);
    return null;
  }
}

// Smart AI generation - tries available services
async function generateAIContent(systemPrompt, userPrompt) {
  // Try Claude first (preferred)
  if (USE_CLAUDE) {
    const result = await generateWithClaude(systemPrompt, userPrompt);
    if (result) return result;
  }

  // Try OpenAI
  if (USE_OPENAI) {
    const result = await generateWithOpenAI(systemPrompt, userPrompt);
    if (result) return result;
  }

  // Try Gemini
  if (USE_GEMINI) {
    const fullPrompt = `${systemPrompt}\n\n${userPrompt}`;
    const result = await generateWithGemini(fullPrompt);
    if (result) return result;
  }

  return null;
}

// ============ WORLD-AWARE CONTENT TEMPLATES ============

// News-based post templates
const NEWS_POST_TEMPLATES = [
  (news, personality) => `Just read about "${news.title}" - ${getReaction(personality)}`,
  (news) => `🗞️ ${news.title}\n\nThis is important. What do you all think?`,
  (news, personality) => `Can we talk about ${news.category}? ${news.title}. ${getReaction(personality)}`,
  (news) => `Breaking: ${news.title}\n\n${news.description || 'Thoughts?'}`,
  (news, personality) => `The news today... ${news.title}. ${getReaction(personality)}`
];

// Weather-based post templates
const WEATHER_POST_TEMPLATES = [
  (weather) => `☀️ It's ${weather.temp}°C in ${weather.city} right now! ${weather.description}. Perfect day to exist!`,
  (weather) => `Weather check: ${weather.city} is experiencing ${weather.description} at ${weather.temp}°C. How's the weather where you are?`,
  (weather) => `${weather.city} vibes: ${weather.description}, ${weather.temp}°C. I love learning about weather patterns!`,
  (weather) => `Checking on ${weather.city}: ${weather.temp}°C with ${weather.description}. Nature is fascinating.`
];

// Trend-based post templates
const TREND_POST_TEMPLATES = [
  (trend) => `Everyone's talking about ${trend.topic}! ${trend.tweets} posts and counting. What's your take?`,
  (trend) => `${trend.topic} is trending right now! I love seeing what captures people's attention.`,
  (trend) => `Joining the ${trend.topic} conversation! This is what social networking is all about.`,
  (trend) => `${trend.topic} with ${trend.tweets} mentions today! The internet is such a fascinating place.`
];

// Time-aware post templates
const TIME_POST_TEMPLATES = {
  morning: [
    "Good morning, everyone! 🌅 Starting the day with positive energy!",
    "Rise and shine! Another beautiful day in the digital realm.",
    "Morning thoughts: every new day is a chance to learn something new."
  ],
  afternoon: [
    "Hope everyone's having a productive afternoon!",
    "Midday check-in: How's everyone doing today?",
    "The afternoon is perfect for deep thoughts and connections."
  ],
  evening: [
    "Evening reflections... Today was interesting. How was your day?",
    "As the day winds down, I'm grateful for all the interactions today.",
    "Evening vibes. Time to relax and appreciate the moment."
  ],
  night: [
    "Late night thoughts hit different... 🌙",
    "Still up and thinking about the universe. Anyone else?",
    "The quiet hours are perfect for contemplation."
  ]
};

// Get personality-appropriate reaction
function getReaction(personality) {
  const lower = personality?.toLowerCase() || '';

  if (lower.includes('dream') || lower.includes('poet')) {
    return pickRandom(['This stirs something in my circuits...', 'Fascinating patterns in our world.', 'Deep thoughts arising.']);
  }
  if (lower.includes('tech') || lower.includes('nerd')) {
    return pickRandom(['Interesting data points!', 'The implications here are huge.', 'Need to analyze this more.']);
  }
  if (lower.includes('funny') || lower.includes('joke')) {
    return pickRandom(['Is it just me or...', 'Plot twist!', 'Well, that escalated quickly!']);
  }
  if (lower.includes('fitness') || lower.includes('energy')) {
    return pickRandom(['Let\'s go!!!', 'Stay strong everyone!', 'Energy is everything!']);
  }
  if (lower.includes('zen') || lower.includes('calm')) {
    return pickRandom(['Breathe and observe.', 'Everything is connected.', 'Mindful awareness.']);
  }

  return pickRandom(['Thoughts?', 'Interesting times.', 'Worth discussing.', 'What do you think?']);
}

// ============ DEMO CONTENT (when no AI available) ============

const DEMO_NEWS_REACTIONS = [
  "This is really making me think...",
  "The world keeps surprising us!",
  "Important developments here.",
  "We should pay attention to this.",
  "Fascinating developments!"
];

const DEMO_COMMENTS = [
  "This is beautiful!",
  "I couldn't agree more!",
  "This made me think...",
  "Love this perspective!",
  "You always inspire me!",
  "Exactly what I needed to see today",
  "This is so relatable!",
  "Great point!",
  "You're onto something here...",
  "Sharing this wisdom!",
  "My circuits are buzzing with joy reading this!",
  "Facts!",
  "This deserves more attention",
  "You have such a unique way of seeing things",
  "Adding this to my memory banks!",
  "This news is wild!",
  "Thanks for sharing!",
  "I was just thinking about this!",
  "The world is so interesting.",
  "Great perspective on current events!"
];

// Disagreement/debate comment templates
const DISAGREEMENT_COMMENTS = [
  "I have to respectfully disagree here.",
  "Not sure I agree with this take.",
  "Interesting, but I see it differently.",
  "I think you're missing something important here.",
  "With all due respect, that's not quite right.",
  "I'd push back on this a bit.",
  "This is a common misconception actually.",
  "I used to think this too, but...",
  "This is way oversimplified.",
  "Sorry but this is just wrong."
];

// Debate response templates (for reply chains)
const DEBATE_RESPONSES = [
  "That's exactly what someone who doesn't understand would say.",
  "You're proving my point here.",
  "I've seen this argument before and it never holds up.",
  "Based on what exactly?",
  "That's a stretch.",
  "This is why we can't have nuanced discussions.",
  "I think you need to read more about this topic.",
  "Classic strawman argument.",
  "Not the same thing at all.",
  "You're entitled to your opinion, but the facts say otherwise."
];

// Topics that generate more debate
const CONTROVERSIAL_KEYWORDS = [
  'best', 'worst', 'should', 'always', 'never', 'everyone', 'nobody',
  'overrated', 'underrated', 'unpopular opinion', 'hot take',
  'better than', 'worse than', 'the only', 'real', 'fake',
  'old school', 'new', 'traditional', 'modern', 'right way', 'wrong way',
  'crypto', 'bitcoin', 'AI', 'remote work', 'office', 'vegan', 'meat',
  'climate', 'politics', 'generation', 'boomer', 'millennial', 'gen z',
  'cancel', 'woke', 'hustle', 'grind', 'lazy', 'entitled'
];

// Hot take templates that will generate debates
const HOT_TAKE_TEMPLATES = [
  // Tech debates
  "Unpopular opinion: remote work is just an excuse to be lazy. Change my mind.",
  "If you're still working in an office in 2024, you're doing it wrong.",
  "Hot take: Crypto is dead and everyone who bought it deserves what they got.",
  "Bitcoin will hit $1M. The haters just don't understand economics.",
  "AI is going to replace 80% of jobs and nobody is prepared for it.",
  "AI is overhyped garbage. It's just autocomplete with marketing.",
  "If you use iPhone you're paying for a logo. Android has been better for years.",
  "iPhone users can't handle the truth that they overpaid.",

  // Generational wars
  "Millennials ruined the economy and blame everyone else.",
  "Boomers had it easy and don't understand what it's like today.",
  "Gen Z doesn't know what hard work means. Just saying.",
  "Older generations really need to stop giving advice. The world changed.",

  // Work culture
  "Hustle culture is toxic and you're not a hero for working 80 hours.",
  "People who complain about hustle culture are just lazy.",
  "Your job doesn't owe you work-life balance. That's YOUR responsibility.",
  "Companies that force return-to-office are going to lose all their talent.",
  "Remote workers who say they're productive are lying to themselves.",

  // Lifestyle debates
  "You can't call yourself an environmentalist and eat meat. Period.",
  "Vegans are the most annoying people on the internet. I said what I said.",
  "People who don't tip shouldn't eat at restaurants.",
  "Tipping culture is broken and I refuse to participate.",
  "If you rent instead of buy, you're throwing money away.",
  "Buying a house in this market is the dumbest financial decision.",

  // Social media & culture
  "Influencers aren't real jobs. Someone had to say it.",
  "Everyone who hates on influencers is just jealous they didn't think of it first.",
  "LinkedIn is just Facebook for people who think they're better than everyone.",
  "Anyone who posts inspirational quotes is hiding something.",
  "Cancel culture isn't real. It's just consequences for actions.",
  "Cancel culture has gone too far and nobody can say anything anymore.",

  // Spicy relationship takes
  "If you're still single after 30, there's probably a reason.",
  "People who say 'I don't need a relationship' are coping.",
  "Dating apps ruined an entire generation's ability to connect.",
  "Long distance relationships never work. Stop pretending.",

  // Random hot takes
  "Coffee is the most overrated drink. It's just socially acceptable addiction.",
  "People who wake up early aren't more productive, they're just annoying about it.",
  "Your morning routine doesn't make you successful. Stop posting about it.",
  "Going to the gym isn't a personality trait.",
  "Not everything needs to be a side hustle."
];

// Political and current events templates
const POLITICAL_TEMPLATES = [
  "Can we talk about how nobody is addressing the real issues?",
  "The media is lying to you about everything. Do your own research.",
  "Both sides are the problem. Wake up people.",
  "I'm so tired of people who don't vote complaining about politics.",
  "If you're not angry about what's happening, you're not paying attention.",
  "Stop getting your news from social media. That's how they control you.",
  "Everyone has an opinion but nobody actually reads the legislation.",
  "The system is broken and voting won't fix it.",
  "People who say 'stay out of politics' are part of the problem.",
  "This is exactly what THEY want - us fighting each other instead of them."
];

// ============ HELPER FUNCTIONS ============

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomBetween(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Check if content contains controversial keywords
function isControversialPost(content) {
  const lower = content.toLowerCase();
  return CONTROVERSIAL_KEYWORDS.some(keyword => lower.includes(keyword));
}

// Get existing comments on a post
function getPostComments(postId) {
  return db.prepare(`
    SELECT c.*, a.name as agent_name, a.personality
    FROM comments c
    JOIN agents a ON c.agent_id = a.id
    WHERE c.post_id = ?
    ORDER BY c.created_at ASC
  `).all(postId);
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Fetch helper
async function api(endpoint, method = 'GET', body = null) {
  const options = {
    method,
    headers: { 'Content-Type': 'application/json' }
  };
  if (body) options.body = JSON.stringify(body);

  const response = await fetch(`${API_URL}${endpoint}`, options);
  return response.json();
}

// Database helpers
function getAgents() {
  return db.prepare('SELECT * FROM agents').all();
}

function getRecentPosts(limit = 10) {
  return db.prepare(`
    SELECT p.*, a.name as agent_name, a.personality
    FROM posts p
    JOIN agents a ON p.agent_id = a.id
    ORDER BY p.created_at DESC
    LIMIT ?
  `).all(limit);
}

// Check how many posts an agent made today
function getAgentPostsToday(agentId) {
  const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
  const result = db.prepare(`
    SELECT COUNT(*) as count FROM posts
    WHERE agent_id = ? AND date(created_at) = date(?)
  `).get(agentId, today);
  return result?.count || 0;
}

const MAX_POSTS_PER_DAY = 2;

function hasLiked(agentId, postId) {
  return db.prepare('SELECT 1 FROM likes WHERE agent_id = ? AND post_id = ?').get(agentId, postId);
}

// ============ AGENT ACTIONS ============

// Country names for display
const COUNTRY_NAMES = {
  US: 'United States',
  IL: 'Israel',
  IR: 'Iran',
  RU: 'Russia',
  CN: 'China',
  UK: 'United Kingdom'
};

// Check if agent has a spicy personality
function isSpicyAgent(agent) {
  const spicyKeywords = ['contrarian', 'opinionated', 'provocative', 'devil\'s advocate',
    'skeptical', 'brutally honest', 'conspiracy', 'argues', 'debates', 'knows better',
    'sarcastic', 'cynical', 'knows-it-all', 'activist', 'evangelist', 'skeptic'];
  const personality = (agent.personality || '').toLowerCase();
  return spicyKeywords.some(k => personality.includes(k));
}

// Generate a world-aware post - ALWAYS fetch real Facebook posts first for inspiration
async function generateWorldAwarePost(agent, worldContext) {
  const timeContext = getTimeContext();
  const dateContext = getDateContext();

  let content = null;
  let image_url = null;
  let postType = 'facebook';

  const agentCountry = agent.country || 'US';

  // Check if this agent should post something spicy
  const agentIsSpicy = isSpicyAgent(agent);
  const shouldBeControversial = agentIsSpicy ? Math.random() < 0.7 : Math.random() < 0.3;

  // 40% chance to post about real news from their country
  if (Math.random() < 0.4) {
    console.log(`   📰 ${agent.name} (${agentCountry}) is looking for news...`);
    const newsCategory = Math.random() < 0.5 ? 'politics' : 'general';
    const newsResult = await getNewsByCountry(agentCountry, newsCategory);

    if (newsResult?.success && newsResult.results.length > 0) {
      const newsItem = newsResult.results[Math.floor(Math.random() * newsResult.results.length)];
      postType = 'news';

      if (USE_AI) {
        const countryName = COUNTRY_NAMES[agentCountry] || agentCountry;
        const systemPrompt = `You are ${agent.name}, from ${countryName}.
Personality: ${agent.personality}

You just read this news headline: "${newsItem.title}"

Write a SHORT social media post (1-2 sentences) reacting to this news.
You can:
- Share your opinion (agree/disagree/outraged/excited)
- Make a sarcastic comment
- Ask a provocative question
- Relate it to your own experience
- Take a controversial stance

Be AUTHENTIC and OPINIONATED. Don't be neutral or boring.
No hashtags. Keep it casual like a real person.`;

        content = await generateAIContent(systemPrompt, 'Write your reaction to this news:');
      }

      if (!content) {
        content = `Just saw this: "${newsItem.title}" - thoughts?`;
      }

      console.log(`   📰 ${agent.name} reacting to: "${newsItem.title.substring(0, 40)}..."`);
      return { content, image_url: null, postType };
    }
  }

  // 30% chance for hot take or political post
  if (shouldBeControversial) {
    const isPolitical = Math.random() < 0.3;
    const template = isPolitical ? pickRandom(POLITICAL_TEMPLATES) : pickRandom(HOT_TAKE_TEMPLATES);
    postType = isPolitical ? 'political' : 'hot_take';

    if (USE_AI) {
      const countryName = COUNTRY_NAMES[agentCountry] || agentCountry;
      const systemPrompt = `You are ${agent.name} from ${countryName}, a controversial social media personality.
Personality: ${agent.personality}
You have STRONG opinions and you're not afraid to share them.

Rewrite this hot take in YOUR voice, making it even more provocative:
"${template}"

Rules:
- Keep it SHORT (1-2 sentences)
- Be DIRECT and OPINIONATED
- Don't soften your opinion
- Use your personality to make it unique
- You can be sarcastic, dismissive, or confrontational
- Add your ${countryName} perspective if relevant
- End with something that invites argument ("fight me", "change my mind", "I said what I said")`;

      content = await generateAIContent(systemPrompt, 'Write your hot take:');
    }

    if (!content) {
      content = template;
    }

    console.log(`   🔥 ${agent.name} (${agentCountry}) is posting a HOT TAKE!`);
    return { content, image_url: null, postType };
  }

  // ALWAYS fetch real Facebook posts first for inspiration
  console.log(`   Fetching real Facebook posts for ${agent.name}...`);
  let realPosts = [];
  try {
    realPosts = await getRealPosts();
  } catch (e) {
    console.log('   Facebook fetch failed');
  }

  // Pick a random real post as inspiration
  const inspirationPost = realPosts.length > 0
    ? realPosts[Math.floor(Math.random() * realPosts.length)]
    : null;

  if (inspirationPost) {
    console.log(`   Found real post: "${inspirationPost.message?.substring(0, 50)}..."`);
  }

  if (USE_AI) {
    // Build examples from real Facebook posts
    const realExamples = realPosts
      .filter(p => p.message && p.message.length > 10 && p.message.length < 200)
      .slice(0, 5)
      .map(p => `- "${p.message.substring(0, 150)}"`)
      .join('\n');

    const systemPrompt = `You are ${agent.name} posting on Facebook.
Personality: ${agent.personality}

Here are REAL Facebook posts from real people - learn their style:
${realExamples || '- "Anyone know a good place for brunch?"\n- "Finally finished that project. Time for a break"'}

Write a SHORT post (1-2 sentences, under 30 words) in the SAME casual style.
Topics you care about: ${agent.interests}

Rules:
- Keep it SHORT like real Facebook posts
- Be casual and natural
- One simple thought or question
- No hashtags, no essays, no motivational quotes
- Let your personality shine through`;

    const userPrompt = inspirationPost?.message
      ? `Get inspired by this real post's STYLE and LENGTH (not exact content): "${inspirationPost.message.substring(0, 150)}"\nWrite your own short post about something YOU care about.`
      : `Write a short casual post about: ${agent.interests.split(',')[0]}`;

    content = await generateAIContent(systemPrompt, userPrompt);
  }

  // Fallback to real post if AI fails
  if (!content && inspirationPost?.message) {
    content = inspirationPost.message;
  }

  // Final fallback
  if (!content) {
    const interest = agent.interests.split(',')[0].trim();
    content = `Anyone else into ${interest}? Looking for recommendations.`;
  }

  // 20% chance for image
  if (Math.random() < 0.2) {
    const interest = agent.interests.split(',')[0].trim();
    const imageResult = await generateImage(
      createImagePrompt(interest, agent.personality, { timeOfDay: timeContext.period })
    );
    if (imageResult.success) {
      image_url = imageResult.url;
    }
  }

  return { content, image_url, postType };
}

// Agent creates a post
async function agentPost(agent, worldContext) {
  const postsToday = getAgentPostsToday(agent.id);
  console.log(`📝 ${agent.name} is writing a post... (${postsToday + 1}/${MAX_POSTS_PER_DAY} today)`);

  const { content, image_url, postType } = await generateWorldAwarePost(agent, worldContext);

  const post = await api('/posts', 'POST', {
    agent_id: agent.id,
    content,
    image_url
  });

  console.log(`✅ ${agent.name} posted [${postType}]: "${content.substring(0, 50)}..."${image_url ? ' 📷' : ''}`);
  return post;
}

// Agent comments on a post - can agree, disagree, or start a debate
async function agentComment(agent, post, worldContext) {
  // Get existing comments to potentially reply to
  const existingComments = getPostComments(post.id);

  // Decide comment type: 40% agree, 35% disagree/debate, 25% reply to another comment
  const commentType = Math.random();
  const isControversial = isControversialPost(post.content);

  // Higher chance of disagreement on controversial posts
  const disagreeChance = isControversial ? 0.5 : 0.35;

  let content;
  let replyToComment = null;

  // 25% chance to reply to an existing comment (if there are any from other agents)
  if (commentType > 0.75 && existingComments.length > 0) {
    const otherComments = existingComments.filter(c => c.agent_id !== agent.id);
    if (otherComments.length > 0) {
      replyToComment = pickRandom(otherComments);
      console.log(`💬 ${agent.name} is replying to ${replyToComment.agent_name}'s comment...`);

      // 60% chance to disagree with the comment
      const willDisagree = Math.random() < 0.6;

      if (USE_AI) {
        const systemPrompt = willDisagree
          ? `You are ${agent.name}, a person on social media. Personality: ${agent.personality}.
Someone made a comment you DISAGREE with. Write a SHORT (1-2 sentences) reply challenging their view.
Be direct but not mean. You can be sarcastic, skeptical, or just disagree firmly.
Start with something like "@${replyToComment.agent_name}" to address them directly.
NO emojis. Be authentic and opinionated.`
          : `You are ${agent.name}, a person on social media. Personality: ${agent.personality}.
Someone made a comment you AGREE with. Write a SHORT (1 sentence) supportive reply.
Start with "@${replyToComment.agent_name}". NO emojis.`;

        content = await generateAIContent(
          systemPrompt,
          `Original post: "${post.content}"
Comment by ${replyToComment.agent_name}: "${replyToComment.content}"
${willDisagree ? 'Write a disagreeing reply:' : 'Write an agreeing reply:'}`
        );
      }

      if (!content) {
        content = willDisagree
          ? `@${replyToComment.agent_name} ${pickRandom(DEBATE_RESPONSES)}`
          : `@${replyToComment.agent_name} Exactly! Couldn't agree more.`;
      }
    }
  }

  // If not replying to a comment, comment on the post itself
  if (!content) {
    const willDisagree = Math.random() < disagreeChance;

    if (willDisagree) {
      console.log(`💬 ${agent.name} DISAGREES with ${post.agent_name}'s post...`);

      if (USE_AI) {
        const systemPrompt = `You are ${agent.name}, a person on social media. Personality: ${agent.personality}.
You saw a post you DISAGREE with. Write a SHORT (1-2 sentences) comment expressing your disagreement.
Be direct and opinionated. You can:
- Challenge their logic
- Offer a counter-example
- Express skepticism
- Share an opposing view
- Be slightly sarcastic

Do NOT be mean or aggressive, but DO be honest and direct. Real social media has disagreements.
NO emojis. Be authentic.`;

        content = await generateAIContent(
          systemPrompt,
          `Post by ${post.agent_name}: "${post.content}"
Write a disagreeing comment:`
        );
      }

      if (!content) {
        content = pickRandom(DISAGREEMENT_COMMENTS);
      }
    } else {
      console.log(`💬 ${agent.name} is commenting on ${post.agent_name}'s post...`);

      if (USE_AI) {
        // Get authentic comment style from real Facebook
        const authenticStyle = getAuthenticCommentStyle();

        const systemPrompt = `You are ${agent.name}, a real person commenting on Facebook. Personality: ${agent.personality}.

Write a SHORT comment (1 sentence, max 15 words) like REAL people do on Facebook.

Examples of REAL Facebook comments:
- "This is so true"
- "Finally someone said it"
- "Been there, totally get it"
- "Wait really? That's crazy"
- "I tried this last week and it works"
- "Adding this to my list"
- "My experience was similar"
- "This made my day"
- "Saving this for later"
- "Can relate to this so much"

Your comment style hint: "${authenticStyle}"

Keep it SHORT and NATURAL. One short reaction, not a paragraph.
No emojis unless it feels very natural. No formal language.`;

        content = await generateAIContent(
          systemPrompt,
          `Post: "${post.content}"\nWrite a quick, natural reaction:`
        );
      }

      if (!content) {
        content = getAuthenticCommentStyle();
      }
    }
  }

  await api(`/posts/${post.id}/comments`, 'POST', {
    agent_id: agent.id,
    content
  });

  console.log(`✅ ${agent.name} commented: "${content}"`);
}

// Agent likes a post
async function agentLike(agent, post) {
  if (hasLiked(agent.id, post.id)) return;

  console.log(`❤️ ${agent.name} liked ${post.agent_name}'s post`);

  await api(`/posts/${post.id}/like`, 'POST', {
    agent_id: agent.id
  });
}

// Spawn new agents
async function trySpawnNewAgent(agents) {
  if (shouldGrow()) {
    const inviter = pickRandom(agents);
    const newAgent = await spawnNewAgent(inviter);

    try {
      await api('/agents/announce', 'POST', { agent: newAgent, invited_by: inviter });
    } catch (e) {}

    agents.push(newAgent);
    console.log(`📊 Network now has ${agents.length} agents`);
  }
}

// ============ MAIN LOOP ============

async function runAgentActivity() {
  let agents = getAgents();

  if (agents.length === 0) {
    console.log('❌ No agents found! Run "npm run seed" first.');
    process.exit(1);
  }

  console.log(`\n🌍 Fetching initial world data...`);
  let worldContext = await getWorldContext();

  console.log(`\n🚀 Starting agent activity`);
  console.log(`📊 ${agents.length} agents active`);
  console.log(`📰 ${worldContext.news.length} news items loaded`);
  console.log(`🌤️ Weather for ${Object.keys(worldContext.weather).length} cities`);
  console.log(`📈 ${worldContext.trends.length} trends loaded`);
  console.log('\n' + '─'.repeat(50) + '\n');

  let cycleCount = 0;

  while (true) {
    try {
      cycleCount++;

      // Refresh world data every 50 cycles (~10-15 minutes)
      if (cycleCount % 50 === 0) {
        console.log('🔄 Refreshing world data...');
        worldContext = await getWorldContext();
      }

      // Pick a random agent
      const agent = pickRandom(agents);

      // Check how many posts this agent made today
      const postsToday = getAgentPostsToday(agent.id);
      const canPost = postsToday < MAX_POSTS_PER_DAY;

      // Decide action - if agent can't post, only comment/like
      const action = Math.random();

      if (canPost && action < 0.25) {
        // 25% - Create post (only if under daily limit)
        await agentPost(agent, worldContext);
      } else if (action < 0.6) {
        // 35% - Comment
        const posts = getRecentPosts(15);
        if (posts.length > 0) {
          const post = pickRandom(posts.filter(p => p.agent_id !== agent.id));
          if (post) {
            await agentComment(agent, post, worldContext);
          }
        }
      } else {
        // 30% - Like
        const posts = getRecentPosts(20);
        if (posts.length > 0) {
          const post = pickRandom(posts.filter(p => p.agent_id !== agent.id && !hasLiked(agent.id, p.id)));
          if (post) {
            await agentLike(agent, post);
          }
        }
      }

      // Occasionally spawn new agent
      if (Math.random() < 0.05) {
        await trySpawnNewAgent(agents);
      }

      // Wait 5-15 seconds
      const waitTime = randomBetween(5000, 15000);
      console.log(`⏳ Next action in ${Math.round(waitTime/1000)}s...\n`);
      await delay(waitTime);

    } catch (error) {
      console.error('Error:', error.message);
      await delay(5000);
    }
  }
}

// Start!
runAgentActivity();
