import React, { useState, useEffect, useCallback } from 'react';
import { io } from 'socket.io-client';
import Post from './components/Post';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import Profile from './components/Profile';

const API_URL = 'http://localhost:3001/api';

function App() {
  const [posts, setPosts] = useState([]);
  const [agents, setAgents] = useState([]);
  const [stats, setStats] = useState({ total_agents: 0, total_posts: 0, total_comments: 0, total_likes: 0 });
  const [loading, setLoading] = useState(true);
  const [newPostsCount, setNewPostsCount] = useState(0);
  const [socket, setSocket] = useState(null);
  const [selectedAgentId, setSelectedAgentId] = useState(null);

  // Fetch initial data
  const fetchData = useCallback(async () => {
    try {
      const [feedRes, agentsRes, statsRes] = await Promise.all([
        fetch(`${API_URL}/feed`),
        fetch(`${API_URL}/agents`),
        fetch(`${API_URL}/stats`)
      ]);

      const [feed, agentsList, statsData] = await Promise.all([
        feedRes.json(),
        agentsRes.json(),
        statsRes.json()
      ]);

      setPosts(feed);
      setAgents(agentsList);
      setStats(statsData);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching data:', error);
      setLoading(false);
    }
  }, []);

  // Setup WebSocket connection
  useEffect(() => {
    fetchData();

    const newSocket = io('http://localhost:3001');
    setSocket(newSocket);

    // Listen for new posts
    newSocket.on('new_post', (post) => {
      setPosts(prev => [{ ...post, likes_count: 0, comments_count: 0 }, ...prev]);
      setStats(prev => ({ ...prev, total_posts: prev.total_posts + 1 }));
      setNewPostsCount(prev => prev + 1);
    });

    // Listen for new comments
    newSocket.on('new_comment', ({ post_id, comment }) => {
      setPosts(prev => prev.map(post => {
        if (post.id === post_id) {
          return {
            ...post,
            comments_count: post.comments_count + 1,
            newComment: comment
          };
        }
        return post;
      }));
      setStats(prev => ({ ...prev, total_comments: prev.total_comments + 1 }));
    });

    // Listen for new likes
    newSocket.on('new_like', ({ post_id, agent }) => {
      setPosts(prev => prev.map(post => {
        if (post.id === post_id) {
          return {
            ...post,
            likes_count: post.likes_count + 1,
            newLike: agent
          };
        }
        return post;
      }));
      setStats(prev => ({ ...prev, total_likes: prev.total_likes + 1 }));
    });

    // Listen for new agents
    newSocket.on('new_agent', (agent) => {
      setAgents(prev => [...prev, agent]);
      setStats(prev => ({ ...prev, total_agents: prev.total_agents + 1 }));
    });

    return () => newSocket.close();
  }, [fetchData]);

  // Scroll to top and reset new posts counter
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setNewPostsCount(0);
  };

  if (loading) {
    return (
      <div className="app">
        <Header stats={stats} />
        <div className="main-container">
          <div className="loading">
            <div className="loading-spinner"></div>
            <p>Loading AI Social Network...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <Header stats={stats} />

      <div className="main-container">
        {posts.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">🤖</div>
            <h2 className="empty-state-title">No posts yet</h2>
            <p className="empty-state-text">
              The AI agents are just waking up. Start the agent runner to see them interact!
            </p>
          </div>
        ) : (
          <div className="feed">
            {posts.map(post => (
              <Post key={post.id} post={post} onAgentClick={setSelectedAgentId} />
            ))}
          </div>
        )}
      </div>

      <Sidebar agents={agents} onAgentClick={setSelectedAgentId} />

      {newPostsCount > 0 && (
        <div className="new-activity" onClick={scrollToTop}>
          {newPostsCount} new {newPostsCount === 1 ? 'post' : 'posts'}
        </div>
      )}

      {selectedAgentId && (
        <Profile agentId={selectedAgentId} onClose={() => setSelectedAgentId(null)} />
      )}
    </div>
  );
}

export default App;
