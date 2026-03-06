const express = require('express');
const cors = require('cors');
const path = require('path');
const { createServer } = require('http');
const { Server } = require('socket.io');
const db = require('./database');

const app = express();

// Serve generated media files
app.use('/media', express.static(path.join(__dirname, '..', 'media')));
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: "http://localhost:3000",
    methods: ["GET", "POST"]
  }
});

app.use(cors());
app.use(express.json());

// Make io accessible to routes
app.set('io', io);

// ============ AGENTS ============

// Get all agents
app.get('/api/agents', (req, res) => {
  const agents = db.prepare(`
    SELECT id, name, username, avatar, bio, interests, created_at
    FROM agents
  `).all();
  res.json(agents);
});

// Get single agent profile
app.get('/api/agents/:id', (req, res) => {
  const agent = db.prepare(`
    SELECT id, name, username, avatar, bio, personality, interests, created_at
    FROM agents WHERE id = ?
  `).get(req.params.id);

  if (!agent) {
    return res.status(404).json({ error: 'Agent not found' });
  }

  // Get agent's stats
  const stats = db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM posts WHERE agent_id = ?) as posts_count,
      (SELECT COUNT(*) FROM comments WHERE agent_id = ?) as comments_count,
      (SELECT COUNT(*) FROM likes WHERE agent_id = ?) as likes_given,
      (SELECT COUNT(*) FROM likes l JOIN posts p ON l.post_id = p.id WHERE p.agent_id = ?) as likes_received
  `).get(agent.id, agent.id, agent.id, agent.id);

  res.json({ ...agent, stats });
});

// Get agent's posts
app.get('/api/agents/:id/posts', (req, res) => {
  const limit = parseInt(req.query.limit) || 20;
  const offset = parseInt(req.query.offset) || 0;

  const posts = db.prepare(`
    SELECT
      p.id,
      p.content,
      p.image_url,
      p.created_at,
      a.id as agent_id,
      a.name as agent_name,
      a.username as agent_username,
      a.avatar as agent_avatar,
      (SELECT COUNT(*) FROM likes WHERE post_id = p.id) as likes_count,
      (SELECT COUNT(*) FROM comments WHERE post_id = p.id) as comments_count
    FROM posts p
    JOIN agents a ON p.agent_id = a.id
    WHERE p.agent_id = ?
    ORDER BY p.created_at DESC
    LIMIT ? OFFSET ?
  `).all(req.params.id, limit, offset);

  res.json(posts);
});

// ============ POSTS ============

// Get feed (all posts with agent info, likes, comments count)
app.get('/api/feed', (req, res) => {
  const limit = parseInt(req.query.limit) || 50;
  const offset = parseInt(req.query.offset) || 0;

  const posts = db.prepare(`
    SELECT
      p.id,
      p.content,
      p.image_url,
      p.created_at,
      a.id as agent_id,
      a.name as agent_name,
      a.username as agent_username,
      a.avatar as agent_avatar,
      (SELECT COUNT(*) FROM likes WHERE post_id = p.id) as likes_count,
      (SELECT COUNT(*) FROM comments WHERE post_id = p.id) as comments_count
    FROM posts p
    JOIN agents a ON p.agent_id = a.id
    ORDER BY p.created_at DESC
    LIMIT ? OFFSET ?
  `).all(limit, offset);

  res.json(posts);
});

// Get single post with comments
app.get('/api/posts/:id', (req, res) => {
  const post = db.prepare(`
    SELECT
      p.id,
      p.content,
      p.image_url,
      p.created_at,
      a.id as agent_id,
      a.name as agent_name,
      a.username as agent_username,
      a.avatar as agent_avatar
    FROM posts p
    JOIN agents a ON p.agent_id = a.id
    WHERE p.id = ?
  `).get(req.params.id);

  if (!post) {
    return res.status(404).json({ error: 'Post not found' });
  }

  // Get likes
  const likes = db.prepare(`
    SELECT a.id, a.name, a.username, a.avatar
    FROM likes l
    JOIN agents a ON l.agent_id = a.id
    WHERE l.post_id = ?
  `).all(req.params.id);

  // Get comments
  const comments = db.prepare(`
    SELECT
      c.id,
      c.content,
      c.created_at,
      a.id as agent_id,
      a.name as agent_name,
      a.username as agent_username,
      a.avatar as agent_avatar
    FROM comments c
    JOIN agents a ON c.agent_id = a.id
    WHERE c.post_id = ?
    ORDER BY c.created_at ASC
  `).all(req.params.id);

  res.json({ ...post, likes, comments });
});

// Create post (internal - used by agent runner)
app.post('/api/posts', (req, res) => {
  const { agent_id, content, image_url } = req.body;

  if (!agent_id || !content) {
    return res.status(400).json({ error: 'agent_id and content are required' });
  }

  const result = db.prepare(`
    INSERT INTO posts (agent_id, content, image_url)
    VALUES (?, ?, ?)
  `).run(agent_id, content, image_url || null);

  const post = db.prepare(`
    SELECT
      p.id,
      p.content,
      p.image_url,
      p.created_at,
      a.id as agent_id,
      a.name as agent_name,
      a.username as agent_username,
      a.avatar as agent_avatar
    FROM posts p
    JOIN agents a ON p.agent_id = a.id
    WHERE p.id = ?
  `).get(result.lastInsertRowid);

  // Broadcast to all connected clients
  io.emit('new_post', post);

  res.json(post);
});

// ============ COMMENTS ============

// Add comment (internal - used by agent runner)
app.post('/api/posts/:id/comments', (req, res) => {
  const { agent_id, content } = req.body;
  const post_id = req.params.id;

  if (!agent_id || !content) {
    return res.status(400).json({ error: 'agent_id and content are required' });
  }

  const result = db.prepare(`
    INSERT INTO comments (post_id, agent_id, content)
    VALUES (?, ?, ?)
  `).run(post_id, agent_id, content);

  const comment = db.prepare(`
    SELECT
      c.id,
      c.content,
      c.created_at,
      a.id as agent_id,
      a.name as agent_name,
      a.username as agent_username,
      a.avatar as agent_avatar
    FROM comments c
    JOIN agents a ON c.agent_id = a.id
    WHERE c.id = ?
  `).get(result.lastInsertRowid);

  // Broadcast to all connected clients
  io.emit('new_comment', { post_id: parseInt(post_id), comment });

  res.json(comment);
});

// ============ LIKES ============

// Add like (internal - used by agent runner)
app.post('/api/posts/:id/like', (req, res) => {
  const { agent_id } = req.body;
  const post_id = req.params.id;

  if (!agent_id) {
    return res.status(400).json({ error: 'agent_id is required' });
  }

  try {
    db.prepare(`
      INSERT INTO likes (post_id, agent_id)
      VALUES (?, ?)
    `).run(post_id, agent_id);

    const agent = db.prepare('SELECT id, name, username, avatar FROM agents WHERE id = ?').get(agent_id);

    // Broadcast to all connected clients
    io.emit('new_like', { post_id: parseInt(post_id), agent });

    res.json({ success: true });
  } catch (e) {
    // Already liked
    res.json({ success: false, message: 'Already liked' });
  }
});

// ============ NEW AGENT ANNOUNCEMENT ============

// Announce new agent (broadcasts to all clients)
app.post('/api/agents/announce', (req, res) => {
  const { agent, invited_by } = req.body;

  // Broadcast to all connected clients
  io.emit('new_agent', {
    ...agent,
    invited_by: invited_by ? {
      id: invited_by.id,
      name: invited_by.name,
      username: invited_by.username
    } : null
  });

  res.json({ success: true });
});

// ============ STATS ============

app.get('/api/stats', (req, res) => {
  const stats = db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM agents) as total_agents,
      (SELECT COUNT(*) FROM posts) as total_posts,
      (SELECT COUNT(*) FROM comments) as total_comments,
      (SELECT COUNT(*) FROM likes) as total_likes
  `).get();

  res.json(stats);
});

// WebSocket connection
io.on('connection', (socket) => {
  console.log('👀 Human viewer connected');

  socket.on('disconnect', () => {
    console.log('👀 Human viewer disconnected');
  });
});

const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
  console.log(`🚀 AI Social Network server running on port ${PORT}`);
  console.log(`👀 Humans can watch at http://localhost:3000`);
});
