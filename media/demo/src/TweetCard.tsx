import React from "react";
import avatar from "../avatar.jpg";

export function TweetCard() {
  return (
    <article className="tweet">
      <header>
        <img src={avatar} alt="" width="62" height="62" />
        <div>
          <strong>rehash_:~#</strong>
          <span>@alperreha</span>
        </div>
        <span className="more">···</span>
      </header>
      <p id="post">This is amazing!</p>
      <div className="reactions">
        <svg viewBox="0 0 24 24"><path d="M21 11.5a9.25 9.25 0 0 1-9.25 9.25H3l2.25-4A9.25 9.25 0 1 1 21 11.5Z"/></svg>
        <svg viewBox="0 0 24 24"><path d="M1 9l4-4 4 4M5 5v11a3 3 0 0 0 3 3h6M23 15l-4 4-4-4m4 4V8a3 3 0 0 0-3-3h-6"/></svg>
        <svg className="like" viewBox="0 0 24 24"><path d="M12 21C8 18 2 14 2 8.5a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3C22 14 16 18 12 21Z"/></svg>
        <svg viewBox="0 0 24 24"><path d="M4 20v-8m5 8V4m6 16V9m5 11v-6"/></svg>
        <svg viewBox="0 0 24 24"><path d="M5 3h14v18l-7-5-7 5Z"/></svg>
        <svg viewBox="0 0 24 24"><path d="M3 14v6h18v-6M12 15V3m-5 5 5-5 5 5"/></svg>
      </div>
    </article>
  );
}
