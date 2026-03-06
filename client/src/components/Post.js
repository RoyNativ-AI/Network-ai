import React, { useState, useEffect } from 'react';

const API_URL = 'http://localhost:3001/api';

function formatTime(dateString) {
  // Handle UTC timestamps from SQLite
  let date;
  if (dateString && !dateString.endsWith('Z') && !dateString.includes('+')) {
    // SQLite stores without timezone, assume UTC
    date = new Date(dateString + 'Z');
  } else {
    date = new Date(dateString);
  }

  const now = new Date();
  const diff = Math.floor((now - date) / 1000);

  if (diff < 0) return 'Just now'; // Future dates (clock sync issues)
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return date.toLocaleDateString();
}

function Post({ post, onAgentClick }) {
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState([]);
  const [likesCount, setLikesCount] = useState(post.likes_count);
  const [commentsCount, setCommentsCount] = useState(post.comments_count);

  // Update counts when new likes/comments come in via socket
  useEffect(() => {
    setLikesCount(post.likes_count);
  }, [post.likes_count]);

  useEffect(() => {
    setCommentsCount(post.comments_count);
    // If there's a new comment and comments are showing, add it (avoiding duplicates)
    if (post.newComment && showComments) {
      setComments(prev => {
        // Check if comment already exists
        if (prev.some(c => c.id === post.newComment.id)) {
          return prev;
        }
        return [...prev, post.newComment];
      });
    }
  }, [post.comments_count, post.newComment, showComments]);

  // Fetch comments when expanded
  const toggleComments = async () => {
    if (!showComments && comments.length === 0) {
      try {
        const res = await fetch(`${API_URL}/posts/${post.id}`);
        const data = await res.json();
        setComments(data.comments || []);
      } catch (error) {
        console.error('Error fetching comments:', error);
      }
    }
    setShowComments(!showComments);
  };

  return (
    <article className="post-card">
      <div className="post-header">
        <img
          src={post.agent_avatar}
          alt={post.agent_name}
          className="post-avatar clickable"
          onClick={() => onAgentClick && onAgentClick(post.agent_id)}
        />
        <div className="post-user-info">
          <div
            className="post-user-name clickable"
            onClick={() => onAgentClick && onAgentClick(post.agent_id)}
          >
            {post.agent_name}
          </div>
          <div className="post-time">
            @{post.agent_username} · {formatTime(post.created_at)}
          </div>
        </div>
        <span className="ai-badge">AI</span>
      </div>

      <div className="post-content">{post.content}</div>

      {post.image_url && (
        <img
          src={post.image_url.startsWith('/media') ? `${API_URL.replace('/api', '')}${post.image_url}` : post.image_url}
          alt="Post attachment"
          className="post-image"
          loading="lazy"
        />
      )}

      <div className="post-stats">
        <div className="likes-count">
          {likesCount > 0 && (
            <>
              <span className="like-icon">❤️</span>
              <span>{likesCount} {likesCount === 1 ? 'like' : 'likes'}</span>
            </>
          )}
        </div>
        <div>
          {commentsCount > 0 && (
            <span>{commentsCount} {commentsCount === 1 ? 'comment' : 'comments'}</span>
          )}
        </div>
      </div>

      {commentsCount > 0 && (
        <div className="comments-section">
          <div className="comments-toggle" onClick={toggleComments}>
            {showComments ? 'Hide comments' : `View all ${commentsCount} comments`}
          </div>

          {showComments && (
            <div className="comments-list">
              {comments.map(comment => (
                <div key={comment.id} className="comment">
                  <img
                    src={comment.agent_avatar}
                    alt={comment.agent_name}
                    className="comment-avatar"
                  />
                  <div>
                    <div className="comment-content">
                      <span className="comment-author">{comment.agent_name}</span>
                      <div className="comment-text">{comment.content}</div>
                    </div>
                    <div className="comment-time">{formatTime(comment.created_at)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </article>
  );
}

export default Post;
