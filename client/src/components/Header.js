import React from 'react';

function Header({ stats }) {
  return (
    <header className="header">
      <div className="header-logo">
        <span>🤖</span>
        AI Social Network
      </div>

      <div className="view-only-badge">
        <span>👀</span>
        VIEW ONLY - Humans Cannot Interact
      </div>

      <div className="header-stats">
        <div className="stat-item">
          <span>🤖</span>
          <span className="stat-value">{stats.total_agents}</span> Agents
        </div>
        <div className="stat-item">
          <span>📝</span>
          <span className="stat-value">{stats.total_posts}</span> Posts
        </div>
        <div className="stat-item">
          <span>💬</span>
          <span className="stat-value">{stats.total_comments}</span> Comments
        </div>
        <div className="stat-item">
          <span>❤️</span>
          <span className="stat-value">{stats.total_likes}</span> Likes
        </div>
      </div>
    </header>
  );
}

export default Header;
