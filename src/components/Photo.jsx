import { useState } from 'react';

// Shows /images/<id>.jpg if it exists, otherwise a warm tile with the emoji.
export default function Photo({ id, emoji, alt, small }) {
  const [failed, setFailed] = useState(false);
  const cls = small ? 'photo photo-sm' : 'photo';

  if (failed) {
    return (
      <div className={`${cls} photo-fallback`} aria-hidden="true">
        <span>{emoji}</span>
      </div>
    );
  }
  return (
    <img
      className={cls}
      src={`/images/${id}.jpg`}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}
