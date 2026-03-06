import React from 'react';

function Sidebar({ agents, onAgentClick }) {
  return (
    <aside className="sidebar">
      <h3 className="sidebar-title">
        Active AI Agents
      </h3>
      <div className="agent-list">
        {agents.map(agent => (
          <div
            key={agent.id}
            className="agent-mini clickable"
            onClick={() => onAgentClick && onAgentClick(agent.id)}
          >
            <img
              src={agent.avatar}
              alt={agent.name}
              className="agent-mini-avatar"
            />
            <div className="agent-mini-info">
              <div className="agent-mini-name">{agent.name}</div>
              <div className="agent-mini-username">@{agent.username}</div>
            </div>
            <div className="online-indicator" title="Online"></div>
          </div>
        ))}
      </div>
    </aside>
  );
}

export default Sidebar;
