"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ModerationCard, type QueueItem } from "./moderation-card";

interface Props {
  items: QueueItem[];
  csrfToken: string;
  emptyMessage: string;
  canDecide: boolean;
}

// Stays mounted when the view empties, so the last decision's announcement is not lost.
// The decided card leaves the view, so focus moves to the announcement instead of the body.
export function QueueList({ items, csrfToken, emptyMessage, canDecide }: Props) {
  const router = useRouter();
  const [announcement, setAnnouncement] = useState<{ text: string; seq: number } | null>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (announcement) statusRef.current?.focus();
  }, [announcement]);

  function onDone(message: string) {
    setAnnouncement((previous) => ({ text: message, seq: (previous?.seq ?? 0) + 1 }));
    router.refresh();
  }

  return (
    <>
      <p role="status" className="status-text" tabIndex={-1} ref={statusRef}>
        {announcement?.text}
      </p>
      {items.length === 0 ? <p className="empty-state">{emptyMessage}</p> : null}
      {canDecide && items.length > 0 ? (
        <div className="card-list">
          {items.map((item) => (
            <ModerationCard key={item.id} item={item} csrfToken={csrfToken} onDone={onDone} />
          ))}
        </div>
      ) : null}
    </>
  );
}
