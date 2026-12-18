import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { User } from '../types/chat.types';
import { Avatar } from '../../../components/Avatar';
import '../../../styles/components/CreateGroupModal.scss';

interface AddGroupMembersModalProps {
  open: boolean;
  groupName: string;
  currentUserId: string;
  existingMemberIds: string[];
  people: User[];
  isSubmitting?: boolean;
  onClose: () => void;
  onAdd: (userIds: string[]) => void;
}

export const AddGroupMembersModal = ({
  open,
  groupName,
  currentUserId,
  existingMemberIds,
  people,
  isSubmitting = false,
  onClose,
  onAdd,
}: AddGroupMembersModalProps) => {
  const titleId = useId();
  const searchRef = useRef<HTMLInputElement>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [memberSearch, setMemberSearch] = useState('');

  const memberIdSet = useMemo(
    () => new Set(existingMemberIds.map((id) => String(id))),
    [existingMemberIds],
  );

  const candidates = useMemo(
    () =>
      people
        .filter((p) => String(p._id) !== String(currentUserId) && !memberIdSet.has(String(p._id)))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [people, currentUserId, memberIdSet],
  );

  const filteredCandidates = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return candidates;
    return candidates.filter(
      (p) => p.name.toLowerCase().includes(q) || p.username.toLowerCase().includes(q),
    );
  }, [candidates, memberSearch]);

  useEffect(() => {
    if (!open) return;
    setMemberSearch('');
    setSelectedIds(new Set());
    const frame = window.requestAnimationFrame(() => searchRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const toggleMember = (userId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedIds.size === 0) return;
    onAdd([...selectedIds]);
  };

  return createPortal(
    <div
      className="create-group-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <button
        type="button"
        className="create-group-modal__backdrop"
        aria-label="Close"
        onClick={onClose}
      />
      <form className="create-group-modal__panel" onSubmit={handleSubmit}>
        <h2 id={titleId} className="create-group-modal__title">
          Add people
        </h2>
        <p className="create-group-modal__subtitle">
          Invite someone to <strong>{groupName}</strong>
        </p>

        <label className="create-group-modal__members-label">
          People ({selectedIds.size} selected)
        </label>
        <input
          ref={searchRef}
          type="search"
          className="create-group-modal__search"
          placeholder="Search people..."
          value={memberSearch}
          onChange={(e) => setMemberSearch(e.target.value)}
          autoComplete="off"
        />
        <ul className="create-group-modal__members" role="listbox" aria-multiselectable="true">
          {filteredCandidates.length === 0 ? (
            <li className="create-group-modal__members-empty">
              {candidates.length === 0
                ? 'Everyone available is already in this group'
                : 'No matching people'}
            </li>
          ) : (
            filteredCandidates.map((person) => {
              const checked = selectedIds.has(person._id);
              return (
                <li key={person._id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={checked}
                    className={`create-group-modal__member${checked ? ' create-group-modal__member--selected' : ''}`}
                    onClick={() => toggleMember(person._id)}
                  >
                    <span
                      className={`create-group-modal__check${checked ? ' create-group-modal__check--on' : ''}`}
                      aria-hidden
                    />
                    <Avatar
                      name={person.name}
                      src={person.profilePicture}
                      size="sm"
                      isOnline={person.isOnline}
                      showStatus
                    />
                    <span className="create-group-modal__member-meta">
                      <span className="create-group-modal__member-name">{person.name}</span>
                      <span className="create-group-modal__member-user">@{person.username}</span>
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>

        <div className="create-group-modal__actions">
          <button
            type="button"
            className="create-group-modal__btn create-group-modal__btn--ghost"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="create-group-modal__btn create-group-modal__btn--primary"
            disabled={selectedIds.size === 0 || isSubmitting}
          >
            {isSubmitting
              ? 'Adding...'
              : selectedIds.size === 0
                ? 'Add to group'
                : `Add ${selectedIds.size} to group`}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
};