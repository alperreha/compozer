import { useState } from "react";

export function TwitterCard() {
  const [liked, setLiked] = useState(false);
  const likes = liked ? 45 : 44;
  const handleLike = () => setLiked((current) => !current);

  return (
    <article className="tweet-card">
      <div className="avatar" aria-hidden="true">AR</div>
      <div className="tweet-content">
        <header className="tweet-author">
          <strong>Alper Reha</strong>
          <span>@alperreha · just now</span>
        </header>
        <p>
          Try selecting the Like button. Your note will include the component name, file and line number.
        </p>
        <div className="tweet-actions">
          <button type="button" aria-label="Reply"><span>◯</span> 12</button>
          <button type="button" aria-label="Repost"><span>↻</span> 7</button>
          <button type="button" className={liked ? "liked" : ""} aria-label="Like" onClick={handleLike}>
            <span>{liked ? "♥" : "♡"}</span> {likes}
          </button>
          <button type="button" aria-label="Views"><span>⌁</span> 1.2K</button>
        </div>
      </div>
    </article>
  );
}
