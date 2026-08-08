import { useState } from "react";

export function TwitterCard() {
  const [liked, setLiked] = useState(false);
  const [likes, setLikes] = useState(44);

  const handleLike = () => {
    setLiked((current) => {
      const nextLiked = !current;
      setLikes((count) => count + (nextLiked ? 1 : -1));
      return nextLiked;
    });
  };

  return (
    <article className="tweet-card">
      <div className="avatar" aria-hidden="true">AR</div>
      <div className="tweet-content">
        <header className="tweet-author">
          <strong>Alper Reha</strong>
          <span>@alperreha · şimdi</span>
        </header>
        <p>
          Bir UI yorumu yalnızca metin olmamalı. Hangi component, hangi dosya ve hangi satır
          olduğunu da bilmeli.
        </p>
        <div className="tweet-actions">
          <button type="button" aria-label="Yanıtla"><span>◯</span> 12</button>
          <button type="button" aria-label="Yeniden paylaş"><span>↻</span> 7</button>
          <button type="button" className={liked ? "liked" : ""} aria-label="Beğen" onClick={handleLike}>
            <span>{liked ? "♥" : "♡"}</span> {likes}
          </button>
          <button type="button" aria-label="Görüntülenme"><span>⌁</span> 1.2K</button>
        </div>
      </div>
    </article>
  );
}
