import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Message, MessageDeliveryStatus } from '../types/chat.types';
import { downloadMediaUrl } from '../../../utils/downloadMedia';
import { resolveMediaUrl } from '../../../utils/mediaUrl';
import { formatMessageTime } from '../../../utils/formatTime';
import { useToast } from '../../../stores/toastStore';
import '../../../styles/components/MessageBubble.scss';

interface MessageBubbleProps {
  message: Message;
  isOwn: boolean;
  peerId?: string;
  senderLabel?: string;
  onReply?: (message: Message, selectedSnippet?: string) => void;
  onForward?: (message: Message) => void;
  onDelete?: (message: Message, scope: 'me' | 'everyone') => void;
  onScrollToQuoted?: (messageId: string) => void;
}

const getDeliveryStatus = (message: Message, peerId?: string): MessageDeliveryStatus => {
  if (peerId && message.readBy.includes(peerId)) return 'read';
  if (peerId && message.deliveredTo.includes(peerId)) return 'delivered';
  return 'sent';
};

const DELETE_FOR_EVERYONE_MAX_MS = 24 * 60 * 60 * 1000;
const MENU_WIDTH = 168;
const MENU_GAP = 6;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

export const MessageBubble = ({
  message,
  isOwn,
  peerId,
  senderLabel,
  onReply,
  onForward,
  onDelete,
  onScrollToQuoted,
}: MessageBubbleProps) => {
  const { showToast } = useToast();
  const status = isOwn ? getDeliveryStatus(message, peerId) : null;
  const bubbleRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const canDeleteForEveryone =
    isOwn &&
    !message.deletedForEveryone &&
    Date.now() - new Date(message.createdAt).getTime() < DELETE_FOR_EVERYONE_MAX_MS;

  const isSharedImage =
    !message.deletedForEveryone &&
    (message.messageType === 'image' || message.messageType === 'gif');
  const canDownloadSharedImage = isSharedImage && !isOwn;

  const hasMenu = Boolean(onReply || onForward || onDelete || canDownloadSharedImage);

  const handleDownloadMedia = useCallback(async () => {
    const src = resolveMediaUrl(message.content);
    const fallback =
      message.messageType === 'gif'
        ? `pynkx-${message._id}.gif`
        : `pynkx-${message._id}.jpg`;
    try {
      await downloadMediaUrl(src, fallback);
      showToast('Download started', 'success');
    } catch {
      showToast('Could not download this image.', 'error');
    }
    setMenuOpen(false);
  }, [message._id, message.content, message.messageType, showToast]);

  const updateMenuPosition = useCallback(() => {
    const anchor = toggleRef.current ?? bubbleRef.current;
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    let left = rect.right - MENU_WIDTH;
    let top = rect.bottom + MENU_GAP;
    left = clamp(left, 8, window.innerWidth - MENU_WIDTH - 8);
    top = clamp(top, 8, window.innerHeight - 8);
    setMenuPos({ top, left });
  }, []);

  const openMenu = useCallback(() => {
    updateMenuPosition();
    setMenuOpen(true);
  }, [updateMenuPosition]);

  const openMenuAtPointer = useCallback((clientX: number, clientY: number) => {
    let left = clientX;
    let top = clientY;
    left = clamp(left, 8, window.innerWidth - MENU_WIDTH - 8);
    top = clamp(top, 8, window.innerHeight - 8);
    setMenuPos({ top, left });
    setMenuOpen(true);
  }, []);

  useLayoutEffect(() => {
    if (!menuOpen) return;
    updateMenuPosition();
  }, [menuOpen, updateMenuPosition]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (menuRef.current?.contains(target)) return;
      if (toggleRef.current?.contains(target)) return;
      setMenuOpen(false);
    };
    const onDismiss = () => setMenuOpen(false);
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('resize', onDismiss);
    window.addEventListener('scroll', onDismiss, true);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('resize', onDismiss);
      window.removeEventListener('scroll', onDismiss, true);
    };
  }, [menuOpen]);

  const getSelectedSnippet = (): string | undefined => {
    const selection = window.getSelection()?.toString().trim();
    if (!selection) return undefined;
    if (!bubbleRef.current?.contains(window.getSelection()?.anchorNode ?? null)) return undefined;
    return selection;
  };

  const handleReply = () => {
    const snippet = getSelectedSnippet() || message.content || 'Message';
    onReply?.(message, snippet);
    setMenuOpen(false);
  };

  const renderBody = () => {
    if (message.deletedForEveryone) {
      return (
        <p className="message-bubble__content message-bubble__content--deleted">
          This message was deleted
        </p>
      );
    }

    if (message.messageType === 'gif' || message.messageType === 'image') {
      const src = resolveMediaUrl(message.content);
      const downloadLabel = message.messageType === 'gif' ? 'Download GIF' : 'Download image';
      return (
        <div className="message-bubble__media-frame">
          <a
            href={src}
            target="_blank"
            rel="noopener noreferrer"
            className="message-bubble__media-link"
          >
            <img
              className={`message-bubble__media${message.messageType === 'gif' ? ' message-bubble__media--gif' : ''}`}
              src={src}
              alt={message.messageType === 'gif' ? 'GIF' : 'Image'}
              loading="lazy"
            />
          </a>
          <div className="message-bubble__media-actions">
            <a
              href={src}
              target="_blank"
              rel="noopener noreferrer"
              className="message-bubble__media-action"
            >
              Open
            </a>
            {canDownloadSharedImage && (
              <button
                type="button"
                className="message-bubble__media-action"
                onClick={() => void handleDownloadMedia()}
              >
                {downloadLabel}
              </button>
            )}
          </div>
        </div>
      );
    }

    if (message.messageType === 'video') {
      const src = resolveMediaUrl(message.content);
      return (
        <video className="message-bubble__video" src={src} controls playsInline preload="metadata">
          <track kind="captions" />
        </video>
      );
    }

    if (message.messageType === 'file') {
      const href = resolveMediaUrl(message.content);
      const label = message.fileName || 'Download file';
      return (
        <a className="message-bubble__file" href={href} target="_blank" rel="noopener noreferrer" download>
          <span className="message-bubble__file-icon" aria-hidden>
            📄
          </span>
          <span className="message-bubble__file-name">{label}</span>
        </a>
      );
    }

    if (message.messageType === 'sticker') {
      if (message.content.startsWith('http://') || message.content.startsWith('https://')) {
        return (
          <img
            className="message-bubble__sticker"
            src={message.content}
            alt="Sticker"
            loading="lazy"
          />
        );
      }
      return (
        <span className="message-bubble__sticker-emoji" role="img" aria-label="Sticker">
          {message.content}
        </span>
      );
    }

    return <p className="message-bubble__content">{message.content}</p>;
  };

  const menu =
    menuOpen && menuPos ? (
      <div
        ref={menuRef}
        className="message-bubble__menu"
        role="menu"
        style={{ top: menuPos.top, left: menuPos.left }}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        {onReply && (
          <button type="button" role="menuitem" onClick={handleReply}>
            Reply
          </button>
        )}
        {onForward && !message.deletedForEveryone && (
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onForward(message);
              setMenuOpen(false);
            }}
          >
            Share / Forward
          </button>
        )}
        {canDownloadSharedImage && (
          <button type="button" role="menuitem" onClick={() => void handleDownloadMedia()}>
            {message.messageType === 'gif' ? 'Download GIF' : 'Download image'}
          </button>
        )}
        {onDelete && (
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onDelete(message, 'me');
              setMenuOpen(false);
            }}
          >
            Delete for me
          </button>
        )}
        {onDelete && canDeleteForEveryone && (
          <button
            type="button"
            role="menuitem"
            className="message-bubble__menu-danger"
            onClick={() => {
              onDelete(message, 'everyone');
              setMenuOpen(false);
            }}
          >
            Delete for everyone
          </button>
        )}
      </div>
    ) : null;

  const isVisualMedia =
    !message.deletedForEveryone &&
    (message.messageType === 'image' || message.messageType === 'gif');

  const meta = (
    <div className="message-bubble__meta message-bubble__meta--below">
      <span className="message-bubble__time">{formatMessageTime(message.createdAt)}</span>
      {status && (
        <span
          className={`message-bubble__status message-bubble__status--${status}`}
          aria-label={`Message ${status}`}
        >
          {status === 'sent' ? '✓' : '✓✓'}
        </span>
      )}
    </div>
  );

  const bubble = (
    <div
      ref={bubbleRef}
      className={[
        'message-bubble',
        isOwn ? 'message-bubble--own' : 'message-bubble--peer',
        isVisualMedia ? 'message-bubble--media' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      onContextMenu={(e) => {
        if (!hasMenu) return;
        e.preventDefault();
        e.stopPropagation();
        openMenuAtPointer(e.clientX, e.clientY);
      }}
    >
      {message.replyTo && !message.deletedForEveryone && (
        <button
          type="button"
          className="message-bubble__quote"
          onClick={() => onScrollToQuoted?.(message.replyTo!.messageId)}
        >
          <span className="message-bubble__quote-snippet">{message.replyTo.snippet}</span>
        </button>
      )}

      {renderBody()}

      {hasMenu && (
        <button
          ref={toggleRef}
          type="button"
          className="message-bubble__menu-toggle"
          onClick={() => (menuOpen ? setMenuOpen(false) : openMenu())}
          aria-label="Message options"
          aria-expanded={menuOpen}
        >
          ⋮
        </button>
      )}

      {menu && createPortal(menu, document.body)}
    </div>
  );

  return (
    <div
      className={`message-row ${isOwn ? 'message-row--own' : 'message-row--peer'}`}
      id={`message-${message._id}`}
    >
      {!isOwn && senderLabel ? (
        <span className="message-bubble__sender">{senderLabel}</span>
      ) : null}
      <div
        className={`message-bubble-stack ${isOwn ? 'message-bubble-stack--own' : 'message-bubble-stack--peer'}`}
      >
        {bubble}
        {meta}
      </div>
    </div>
  );
};