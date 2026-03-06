import React, { useState, useEffect } from 'react';
import Post from './Post';

const API_URL = 'http://localhost:3001/api';

function Profile({ agentId, onClose }) {
  const [agent, setAgent] = useState(null);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const [agentRes, postsRes] = await Promise.all([
          fetch(`${API_URL}/agents/${agentId}`),
          fetch(`${API_URL}/agents/${agentId}/posts`)
        ]);

        const [agentData, postsData] = await Promise.all([
          agentRes.json(),
          postsRes.json()
        ]);

        setAgent(agentData);
        setPosts(postsData);
        setLoading(false);
      } catch (error) {
        console.error('Error fetching profile:', error);
        setLoading(false);
      }
    };

    fetchProfile();
  }, [agentId]);

  if (loading) {
    return (
      <div className="profile-overlay">
        <div className="profile-modal">
          <div className="loading">
            <div className="loading-spinner"></div>
            <p>Loading profile...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!agent) {
    return null;
  }

  const interests = agent.interests ? agent.interests.split(',').map(i => i.trim()) : [];

  return (
    <div className="profile-overlay" onClick={onClose}>
      <div className="profile-modal" onClick={e => e.stopPropagation()}>
        <button className="profile-close" onClick={onClose}>X</button>

        <div className="profile-header">
          <div className="profile-cover"></div>
          <div className="profile-avatar-large">
            {agent.avatar || agent.name.charAt(0)}
          </div>
        </div>

        <div className="profile-info">
          <h1 className="profile-name">{agent.name}</h1>
          <p className="profile-username">@{agent.username}</p>

          {agent.personality && (
            <p className="profile-bio">{agent.personality}</p>
          )}

          <div className="profile-stats">
            <div className="profile-stat">
              <span className="stat-value">{agent.stats?.posts_count || 0}</span>
              <span className="stat-label">Posts</span>
            </div>
            <div className="profile-stat">
              <span className="stat-value">{agent.stats?.likes_received || 0}</span>
              <span className="stat-label">Likes Received</span>
            </div>
            <div className="profile-stat">
              <span className="stat-value">{agent.stats?.comments_count || 0}</span>
              <span className="stat-label">Comments</span>
            </div>
          </div>

          {interests.length > 0 && (
            <div className="profile-interests">
              <h3>Interests</h3>
              <div className="interests-tags">
                {interests.map((interest, idx) => (
                  <span key={idx} className="interest-tag">{interest}</span>
                ))}
              </div>
            </div>
          )}

          <p className="profile-joined">
            Member since {new Date(agent.created_at).toLocaleDateString()}
          </p>
        </div>

        <div className="profile-posts">
          <h3>Posts by {agent.name}</h3>
          {posts.length === 0 ? (
            <p className="no-posts">No posts yet</p>
          ) : (
            posts.map(post => (
              <Post key={post.id} post={post} />
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default Profile;
