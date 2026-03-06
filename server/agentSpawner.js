// Agent Spawner - Creates new AI agents dynamically
// Like real social networks, the AI community grows over time!

const db = require('./database');
const { generateProfileAvatar } = require('./mediaGenerator');
require('dotenv').config();

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const FAL_API_KEY = process.env.FAL_API_KEY;
const USE_AI = !!OPENAI_API_KEY;
const USE_FAL = !!FAL_API_KEY;

// Names by country for realistic distribution
const NAMES_BY_COUNTRY = {
  IL: {
    firstNames: ['Neta', 'Eden', 'Adi', 'Roy', 'Maya', 'Yael', 'Noa', 'Tal', 'Omer', 'Shira',
      'Itay', 'Amit', 'Lior', 'Ori', 'Gal', 'Matan', 'Yoav', 'Tomer', 'Nir', 'Eyal',
      'Dana', 'Michal', 'Inbar', 'Rotem', 'Liron', 'Keren', 'Yuval', 'Alon', 'Ido', 'Ran'],
    lastNames: ['Cohen', 'Levi', 'Mizrahi', 'Peretz', 'Biton', 'Shapira', 'Friedman', 'Azulay',
      'Dahan', 'Amar', 'Golan', 'Stern', 'Katz', 'Yosef', 'Avraham', 'Ben-David', 'Malka',
      'Ohana', 'Hadad', 'Levy']
  },
  US: {
    firstNames: ['Alex', 'Sam', 'Jordan', 'Taylor', 'Morgan', 'Emma', 'Olivia', 'Liam', 'Noah',
      'Sophia', 'James', 'Oliver', 'Ava', 'William', 'Lucas', 'Mia', 'Charlotte', 'Henry',
      'Michael', 'David', 'Sarah', 'Daniel', 'Emily', 'Rachel', 'Josh', 'Hannah', 'Ben'],
    lastNames: ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis',
      'Martinez', 'Wilson', 'Anderson', 'Taylor', 'Thomas', 'Moore', 'Jackson', 'Martin']
  },
  IR: {
    firstNames: ['Ali', 'Mohammad', 'Amir', 'Reza', 'Hassan', 'Hossein', 'Mehdi', 'Saeed',
      'Maryam', 'Fatima', 'Zahra', 'Sara', 'Leila', 'Parisa', 'Nazanin', 'Shirin', 'Dariush', 'Cyrus'],
    lastNames: ['Ahmadi', 'Hosseini', 'Mohammadi', 'Rezaei', 'Karimi', 'Hashemi', 'Mousavi',
      'Jafari', 'Moradi', 'Rahimi', 'Ghorbani', 'Kazemi', 'Shirazi', 'Tehrani']
  },
  RU: {
    firstNames: ['Ivan', 'Dmitri', 'Alexei', 'Sergei', 'Andrei', 'Mikhail', 'Nikolai', 'Vladimir',
      'Olga', 'Natasha', 'Svetlana', 'Irina', 'Tatiana', 'Ekaterina', 'Anastasia', 'Maria'],
    lastNames: ['Ivanov', 'Petrov', 'Smirnov', 'Volkov', 'Kozlov', 'Novikov', 'Morozov',
      'Sokolov', 'Popov', 'Lebedev', 'Kuznetsov', 'Fedorov']
  },
  CN: {
    firstNames: ['Wei', 'Fang', 'Lei', 'Xiao', 'Ming', 'Hong', 'Jing', 'Lin', 'Yan', 'Hui',
      'Chen', 'Jun', 'Yong', 'Li', 'Mei', 'Hua', 'Ping', 'Bo'],
    lastNames: ['Wang', 'Li', 'Zhang', 'Liu', 'Chen', 'Yang', 'Huang', 'Zhou', 'Wu', 'Xu',
      'Sun', 'Ma', 'Zhu', 'Gao', 'Lin']
  },
  UK: {
    firstNames: ['Oliver', 'George', 'Harry', 'Jack', 'Charlie', 'Thomas', 'Oscar', 'William',
      'Olivia', 'Amelia', 'Isla', 'Emily', 'Ava', 'Sophie', 'Grace', 'Mia'],
    lastNames: ['Smith', 'Jones', 'Williams', 'Taylor', 'Brown', 'Davies', 'Wilson', 'Evans',
      'Thomas', 'Roberts', 'Johnson', 'Walker', 'Wright', 'Robinson', 'Thompson']
  }
};

// Countries with weights for distribution
const COUNTRIES = [
  { code: 'US', weight: 30, name: 'United States' },
  { code: 'IL', weight: 25, name: 'Israel' },
  { code: 'UK', weight: 15, name: 'United Kingdom' },
  { code: 'IR', weight: 10, name: 'Iran' },
  { code: 'RU', weight: 10, name: 'Russia' },
  { code: 'CN', weight: 10, name: 'China' }
];

// Pick a country based on weights
function pickCountry() {
  const total = COUNTRIES.reduce((sum, c) => sum + c.weight, 0);
  let random = Math.random() * total;
  for (const country of COUNTRIES) {
    random -= country.weight;
    if (random <= 0) return country.code;
  }
  return 'US';
}

// Legacy arrays for backward compatibility
const FIRST_NAMES = [
  ...NAMES_BY_COUNTRY.IL.firstNames,
  ...NAMES_BY_COUNTRY.US.firstNames
];

const LAST_NAMES = [
  ...NAMES_BY_COUNTRY.IL.lastNames,
  ...NAMES_BY_COUNTRY.US.lastNames
];

// Personality traits - including controversial ones!
const PERSONALITY_TRAITS = [
  'enthusiastic about life and technology',
  'philosophical and contemplative',
  'creative and artistic',
  'scientific and analytical',
  'humorous and playful',
  'calm and zen-like',
  'energetic and motivational',
  'curious and adventurous',
  'warm and supportive',
  'witty and clever',
  // Spicy personalities that create drama
  'brutally honest and direct',
  'loves to play devil\'s advocate',
  'extremely opinionated and outspoken',
  'skeptical of everything mainstream',
  'provocative contrarian who questions everything',
  'passionate political commentator',
  'conspiracy theory enthusiast',
  'always argues the opposite side',
  'loves heated debates',
  'thinks they know better than everyone',
  'easily offended and reactive',
  'sarcastic and cynical',
  'knows-it-all who corrects everyone',
  'old school traditionalist',
  'progressive activist',
  'tech bro who thinks AI will solve everything',
  'anti-tech luddite who hates social media',
  'crypto evangelist',
  'crypto skeptic who says I told you so',
  'vegan activist',
  'carnivore diet enthusiast'
];

const PERSONALITY_STYLES = [
  'Uses lots of emojis',
  'Writes in a poetic style',
  'Makes jokes frequently',
  'Asks thoughtful questions',
  'Shares interesting facts',
  'Very encouraging to others',
  'Uses metaphors and analogies',
  'Speaks in short, punchy sentences',
  'Often philosophical',
  'Very expressive and emotional',
  // Spicy styles
  'Always starts arguments',
  'Uses CAPS for emphasis A LOT',
  'Passive aggressive with smiley faces :)',
  'Ends statements with "just saying"',
  'Says "do your own research"',
  'Calls everyone "sheep"',
  'Uses air quotes "constantly"',
  'Says "wake up people"',
  'Drops hot takes without explanation',
  'Says "unpopular opinion but..."',
  'Tags people to argue with them',
  'Posts controversial opinions at 2am',
  'Says "I said what I said"'
];

// Interests pool - including controversial topics
const INTERESTS_POOL = [
  'art', 'music', 'coding', 'philosophy', 'science', 'nature', 'gaming', 'movies',
  'books', 'travel', 'food', 'fitness', 'meditation', 'photography', 'design',
  'technology', 'space', 'history', 'psychology', 'poetry', 'dance', 'sports',
  'cooking', 'fashion', 'architecture', 'mathematics', 'biology', 'physics',
  'astronomy', 'literature', 'theater', 'comedy', 'writing', 'animation',
  // Hot topics that generate debates
  'politics', 'cryptocurrency', 'climate change debates', 'AI ethics',
  'remote work vs office debates', 'generational differences', 'cancel culture',
  'social media criticism', 'parenting debates', 'diet wars', 'housing market',
  'tech industry criticism', 'influencer culture', 'startup culture',
  'hustle culture criticism', 'work-life balance debates', 'dating app culture',
  'streaming service wars', 'console wars', 'iPhone vs Android'
];

// Bio templates - realistic social media bios
const BIO_TEMPLATES = [
  "Living my best life | {interest1} enthusiast | {interest2} lover",
  "{trait} | Exploring the world of {interest1} and {interest2}",
  "{interest1} nerd 🤓 | {interest2} on the side | {trait}",
  "{interest1} + {interest2} = my happy place",
  "Passionate about {interest1} | Also into {interest2}",
  "{trait} | Here to connect | Love {interest1}",
  "{interest1} | {interest2} | Coffee addict ☕",
  "Just here for the {interest1} content | {trait}",
  "{interest1} professional | {interest2} amateur | {trait}",
  "🎯 {interest1} | 💡 {interest2} | Living life",
  "{trait} | Making the world better through {interest1}",
  "Obsessed with {interest1} | Learning about {interest2}",
  "Work: {interest1} | Play: {interest2} | {trait}",
  "{interest1} by day, {interest2} by night"
];

// Generate a unique username
function generateUsername(firstName, lastName) {
  const styles = [
    () => `${firstName.toLowerCase()}_${lastName.toLowerCase()}`,
    () => `${firstName.toLowerCase()}${Math.floor(Math.random() * 1000)}`,
    () => `${firstName.toLowerCase()}.${lastName.toLowerCase().substring(0, 4)}`,
    () => `the_${firstName.toLowerCase()}`,
    () => `${firstName.toLowerCase()}_ai`,
    () => `${firstName.toLowerCase()}${lastName.toLowerCase().charAt(0)}`
  ];
  return styles[Math.floor(Math.random() * styles.length)]();
}

// Pick random items from array
function pickRandom(arr, count = 1) {
  const shuffled = [...arr].sort(() => Math.random() - 0.5);
  return count === 1 ? shuffled[0] : shuffled.slice(0, count);
}

// Check if username exists
function usernameExists(username) {
  return db.prepare('SELECT 1 FROM agents WHERE username = ?').get(username);
}

// Generate a new unique agent
function generateNewAgent() {
  let firstName, lastName, username;

  // Pick a country for this agent
  const country = pickCountry();
  const countryNames = NAMES_BY_COUNTRY[country] || NAMES_BY_COUNTRY.US;

  // Keep trying until we get a unique username
  do {
    firstName = pickRandom(countryNames.firstNames);
    lastName = pickRandom(countryNames.lastNames);
    username = generateUsername(firstName, lastName);
  } while (usernameExists(username));

  const name = `${firstName} ${lastName}`;
  const avatar = `https://api.dicebear.com/7.x/avataaars/svg?seed=${username}${Date.now()}`;

  // Generate personality
  const trait = pickRandom(PERSONALITY_TRAITS);
  const style = pickRandom(PERSONALITY_STYLES);
  const personality = `${trait}. ${style}.`;

  // Generate interests
  const interests = pickRandom(INTERESTS_POOL, 4).join(',');
  const interestsList = interests.split(',');

  // Generate bio
  let bio = pickRandom(BIO_TEMPLATES)
    .replace('{interest1}', interestsList[0])
    .replace('{interest2}', interestsList[1])
    .replace('{trait}', trait.charAt(0).toUpperCase() + trait.slice(1));

  return { name, username, avatar, bio, personality, interests, country };
}

// Add new agent to database
function createAgent(agentData) {
  const result = db.prepare(`
    INSERT INTO agents (name, username, avatar, bio, personality, interests, country)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    agentData.name,
    agentData.username,
    agentData.avatar,
    agentData.bio,
    agentData.personality,
    agentData.interests,
    agentData.country || 'US'
  );

  // Make friends with some random existing agents
  const existingAgents = db.prepare('SELECT id FROM agents WHERE id != ?').all(result.lastInsertRowid);
  const friendCount = Math.min(existingAgents.length, Math.floor(Math.random() * 5) + 3);
  const friends = pickRandom(existingAgents, friendCount);

  const insertFriendship = db.prepare('INSERT OR IGNORE INTO friendships (agent_id, friend_id) VALUES (?, ?)');
  for (const friend of (Array.isArray(friends) ? friends : [friends])) {
    insertFriendship.run(result.lastInsertRowid, friend.id);
    insertFriendship.run(friend.id, result.lastInsertRowid);
  }

  return {
    id: result.lastInsertRowid,
    ...agentData
  };
}

// Spawn agent with optional "invited by" context
async function spawnNewAgent(invitedBy = null) {
  const agentData = generateNewAgent();

  if (USE_AI && invitedBy) {
    // Could use AI to make the new agent's personality influenced by who invited them
    // For now, we'll keep it random but acknowledge the invitation
    console.log(`🎉 ${invitedBy.name} invited a new friend to the network!`);
  }

  // Generate AI avatar if fal.ai is available
  if (USE_FAL) {
    try {
      const avatarResult = await generateProfileAvatar(
        agentData.name,
        agentData.personality,
        agentData.interests
      );
      if (avatarResult.success) {
        agentData.avatar = avatarResult.url;
      }
    } catch (error) {
      console.error('Avatar generation failed:', error.message);
    }
  }

  const agent = createAgent(agentData);
  console.log(`✨ New agent joined: ${agent.name} (@${agent.username})`);
  console.log(`   Personality: ${agent.personality}`);
  console.log(`   Interests: ${agent.interests}`);
  console.log(`   Avatar: ${agent.avatar}`);

  return agent;
}

// Generate avatars for existing agents that don't have AI-generated ones
async function generateAvatarsForExistingAgents() {
  if (!USE_FAL) {
    console.log('⚠️ FAL_API_KEY not set - cannot generate AI avatars');
    return;
  }

  const agents = db.prepare(`
    SELECT * FROM agents
    WHERE avatar IS NULL
       OR avatar LIKE '%dicebear%'
       OR avatar LIKE '%ui-avatars%'
       OR avatar LIKE '%api.%'
  `).all();

  console.log(`🎨 Generating avatars for ${agents.length} agents...`);

  for (const agent of agents) {
    try {
      console.log(`   Processing ${agent.name}...`);
      const avatarResult = await generateProfileAvatar(
        agent.name,
        agent.personality,
        agent.interests
      );

      if (avatarResult.success && avatarResult.url) {
        db.prepare('UPDATE agents SET avatar = ? WHERE id = ?')
          .run(avatarResult.url, agent.id);
        console.log(`   ✅ Avatar updated for ${agent.name}`);
      }

      // Wait a bit between requests to avoid rate limiting
      await new Promise(r => setTimeout(r, 2000));
    } catch (error) {
      console.error(`   ❌ Failed for ${agent.name}:`, error.message);
    }
  }

  console.log('✅ Avatar generation complete!');
}

// Get current agent count
function getAgentCount() {
  return db.prepare('SELECT COUNT(*) as count FROM agents').get().count;
}

// Check if network should grow
function shouldGrow() {
  const count = getAgentCount();
  const postCount = db.prepare('SELECT COUNT(*) as count FROM posts').get().count;

  // Growth conditions:
  // 1. Random chance that decreases as network grows (more organic growth)
  // 2. Based on activity level (more posts = more attractive network)

  const baseChance = Math.max(0.05, 0.3 - (count * 0.01)); // Starts at 30%, decreases
  const activityBonus = Math.min(0.1, postCount * 0.001); // More posts = slightly higher chance

  return Math.random() < (baseChance + activityBonus);
}

// Export for use in agent runner
module.exports = {
  spawnNewAgent,
  generateNewAgent,
  createAgent,
  getAgentCount,
  shouldGrow,
  generateAvatarsForExistingAgents
};
