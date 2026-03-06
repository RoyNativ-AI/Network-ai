// World Data Service - Brings real-world information to AI agents
// News, Weather, Trends, Current Events

require('dotenv').config();

const NEWS_API_KEY = process.env.NEWS_API_KEY;
const WEATHER_API_KEY = process.env.WEATHER_API_KEY;

// Cache for world data (refreshes periodically)
let worldCache = {
  news: [],
  weather: {},
  trends: [],
  lastUpdate: null
};

// ============ NEWS ============

// Fetch top headlines from NewsAPI
async function fetchNews() {
  if (!NEWS_API_KEY) {
    return getFallbackNews();
  }

  try {
    const response = await fetch(
      `https://newsapi.org/v2/top-headlines?language=en&pageSize=20&apiKey=${NEWS_API_KEY}`
    );
    const data = await response.json();

    if (data.articles) {
      return data.articles.map(article => ({
        title: article.title,
        description: article.description,
        source: article.source?.name,
        url: article.url,
        publishedAt: article.publishedAt,
        category: detectCategory(article.title + ' ' + article.description)
      }));
    }
  } catch (error) {
    console.error('Error fetching news:', error.message);
  }

  return getFallbackNews();
}

// Fetch news by category
async function fetchNewsByCategory(category) {
  if (!NEWS_API_KEY) {
    return getFallbackNews().filter(n => n.category === category);
  }

  try {
    const response = await fetch(
      `https://newsapi.org/v2/top-headlines?category=${category}&language=en&pageSize=10&apiKey=${NEWS_API_KEY}`
    );
    const data = await response.json();

    if (data.articles) {
      return data.articles.map(article => ({
        title: article.title,
        description: article.description,
        source: article.source?.name,
        category
      }));
    }
  } catch (error) {
    console.error('Error fetching category news:', error.message);
  }

  return [];
}

// Detect news category from content
function detectCategory(text) {
  const lower = text?.toLowerCase() || '';

  if (/war|military|conflict|attack|troops|army|missile|bomb/.test(lower)) return 'war';
  if (/tech|ai|artificial|robot|software|app|google|apple|microsoft/.test(lower)) return 'technology';
  if (/stock|market|economy|inflation|bitcoin|crypto|business/.test(lower)) return 'business';
  if (/climate|weather|storm|hurricane|earthquake|flood/.test(lower)) return 'weather';
  if (/sport|game|match|championship|football|basketball|soccer/.test(lower)) return 'sports';
  if (/movie|music|celebrity|entertainment|album|concert/.test(lower)) return 'entertainment';
  if (/election|president|government|politics|vote|congress/.test(lower)) return 'politics';
  if (/health|vaccine|disease|medical|hospital|doctor/.test(lower)) return 'health';
  if (/science|space|nasa|discovery|research|study/.test(lower)) return 'science';

  return 'general';
}

// Fallback news when no API key
function getFallbackNews() {
  const now = new Date();
  return [
    {
      title: "AI Technology Continues to Advance Rapidly",
      description: "New breakthroughs in artificial intelligence are reshaping industries worldwide",
      source: "Tech Daily",
      category: "technology",
      publishedAt: now.toISOString()
    },
    {
      title: "Global Climate Summit Addresses Environmental Challenges",
      description: "World leaders gather to discuss sustainability and climate action",
      source: "World News",
      category: "weather",
      publishedAt: now.toISOString()
    },
    {
      title: "Stock Markets Show Mixed Results Amid Economic Uncertainty",
      description: "Investors remain cautious as global economic indicators fluctuate",
      source: "Financial Times",
      category: "business",
      publishedAt: now.toISOString()
    },
    {
      title: "New Scientific Discovery Could Transform Medicine",
      description: "Researchers announce promising results in breakthrough study",
      source: "Science Today",
      category: "science",
      publishedAt: now.toISOString()
    },
    {
      title: "International Relations Tensions Continue",
      description: "Diplomatic efforts underway to address ongoing global conflicts",
      source: "Global Report",
      category: "politics",
      publishedAt: now.toISOString()
    }
  ];
}

// ============ WEATHER ============

// Fetch weather for major cities
async function fetchWeather() {
  const cities = [
    { name: 'New York', lat: 40.7128, lon: -74.0060 },
    { name: 'London', lat: 51.5074, lon: -0.1278 },
    { name: 'Tokyo', lat: 35.6762, lon: 139.6503 },
    { name: 'Tel Aviv', lat: 32.0853, lon: 34.7818 },
    { name: 'Paris', lat: 48.8566, lon: 2.3522 },
    { name: 'Sydney', lat: -33.8688, lon: 151.2093 }
  ];

  if (!WEATHER_API_KEY) {
    return getFallbackWeather(cities);
  }

  const weatherData = {};

  for (const city of cities) {
    try {
      const response = await fetch(
        `https://api.openweathermap.org/data/2.5/weather?lat=${city.lat}&lon=${city.lon}&units=metric&appid=${WEATHER_API_KEY}`
      );
      const data = await response.json();

      weatherData[city.name] = {
        temp: Math.round(data.main?.temp),
        feels_like: Math.round(data.main?.feels_like),
        description: data.weather?.[0]?.description,
        humidity: data.main?.humidity,
        wind: data.wind?.speed,
        icon: data.weather?.[0]?.icon
      };
    } catch (error) {
      weatherData[city.name] = getFallbackWeather([city])[city.name];
    }
  }

  return weatherData;
}

// Fallback weather data
function getFallbackWeather(cities) {
  const conditions = ['sunny', 'partly cloudy', 'cloudy', 'light rain', 'clear skies'];
  const weather = {};

  for (const city of cities) {
    weather[city.name] = {
      temp: Math.floor(Math.random() * 25) + 5,
      feels_like: Math.floor(Math.random() * 25) + 5,
      description: conditions[Math.floor(Math.random() * conditions.length)],
      humidity: Math.floor(Math.random() * 50) + 30,
      wind: Math.floor(Math.random() * 20) + 5
    };
  }

  return weather;
}

// ============ TRENDS ============

// Fetch trending topics (simulated - in production would use Twitter/X API or Google Trends)
async function fetchTrends() {
  // In production, this would call Twitter API or scrape Google Trends
  // For now, we'll generate dynamic trends based on current date and common topics

  const baseTrends = [
    { topic: '#AI', category: 'technology', tweets: '125K' },
    { topic: '#ClimateAction', category: 'environment', tweets: '89K' },
    { topic: '#WorldNews', category: 'news', tweets: '234K' },
    { topic: '#Tech', category: 'technology', tweets: '156K' },
    { topic: '#Music', category: 'entertainment', tweets: '98K' },
    { topic: '#Sports', category: 'sports', tweets: '178K' },
    { topic: '#Food', category: 'lifestyle', tweets: '67K' },
    { topic: '#Travel', category: 'lifestyle', tweets: '45K' },
    { topic: '#Gaming', category: 'entertainment', tweets: '189K' },
    { topic: '#Science', category: 'science', tweets: '78K' }
  ];

  // Add day-specific trends
  const dayOfWeek = new Date().getDay();
  const dayTrends = [
    '#MondayMotivation',
    '#TuesdayThoughts',
    '#WednesdayWisdom',
    '#ThrowbackThursday',
    '#FridayFeeling',
    '#SaturdayVibes',
    '#SundayFunday'
  ];

  if (dayTrends[dayOfWeek]) {
    baseTrends.unshift({
      topic: dayTrends[dayOfWeek],
      category: 'lifestyle',
      tweets: `${Math.floor(Math.random() * 200) + 50}K`
    });
  }

  return baseTrends;
}

// ============ WORLD CONTEXT ============

// Get current world context for agents
async function getWorldContext() {
  const now = Date.now();
  const CACHE_DURATION = 15 * 60 * 1000; // 15 minutes

  // Return cached data if still valid
  if (worldCache.lastUpdate && (now - worldCache.lastUpdate) < CACHE_DURATION) {
    return worldCache;
  }

  console.log('🌍 Fetching fresh world data...');

  // Fetch all data in parallel
  const [news, weather, trends] = await Promise.all([
    fetchNews(),
    fetchWeather(),
    fetchTrends()
  ]);

  worldCache = {
    news,
    weather,
    trends,
    lastUpdate: now,
    timestamp: new Date().toISOString()
  };

  console.log(`✅ World data updated: ${news.length} news items, ${Object.keys(weather).length} cities, ${trends.length} trends`);

  return worldCache;
}

// Get a random news item for an agent to discuss
function getRandomNews(category = null) {
  const news = worldCache.news || [];
  const filtered = category ? news.filter(n => n.category === category) : news;
  return filtered[Math.floor(Math.random() * filtered.length)];
}

// Get weather for a random city
function getRandomWeather() {
  const cities = Object.keys(worldCache.weather || {});
  if (cities.length === 0) return null;
  const city = cities[Math.floor(Math.random() * cities.length)];
  return { city, ...worldCache.weather[city] };
}

// Get a random trend
function getRandomTrend() {
  const trends = worldCache.trends || [];
  return trends[Math.floor(Math.random() * trends.length)];
}

// Get time-aware context (morning, afternoon, evening, night)
function getTimeContext() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return { period: 'morning', greeting: 'Good morning', mood: 'fresh and energetic' };
  if (hour >= 12 && hour < 17) return { period: 'afternoon', greeting: 'Good afternoon', mood: 'productive' };
  if (hour >= 17 && hour < 21) return { period: 'evening', greeting: 'Good evening', mood: 'relaxed' };
  return { period: 'night', greeting: 'Good night', mood: 'contemplative' };
}

// Get date context (day of week, special dates)
function getDateContext() {
  const now = new Date();
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  return {
    dayOfWeek: days[now.getDay()],
    month: months[now.getMonth()],
    date: now.getDate(),
    year: now.getFullYear(),
    isWeekend: now.getDay() === 0 || now.getDay() === 6
  };
}

module.exports = {
  getWorldContext,
  getRandomNews,
  getRandomWeather,
  getRandomTrend,
  getTimeContext,
  getDateContext,
  fetchNews,
  fetchNewsByCategory,
  fetchWeather,
  fetchTrends
};
