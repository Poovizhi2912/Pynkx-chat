import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '../../../hooks/useTheme';
import type { Conversation, User } from '../types/chat.types';
import { Avatar } from '../../../components/Avatar';
import { LoadingSpinner } from '../../../components/LoadingSpinner';
import { ConversationList } from './ConversationList';
import { ConversationItem } from './ConversationItem';
import { AddGroupMembersModal } from './AddGroupMembersModal';
import { CreateGroupModal } from './CreateGroupModal';
import {
  SidebarPersonContextMenu,
  type SidebarPersonContextMenuState,
} from './SidebarPersonContextMenu';
import { UserSearch } from './UserSearch';
import {
  getHiddenUserIds,
  getPinnedUserIds,
  getSidebarPeopleFilter,
  hideUserFromSidebar,
  pinUser,
  setSidebarPeopleFilter,
  unpinUser,
  type SidebarPeopleFilter,
} from '../../../utils/sidebarPreferences';
import { useChatStore } from '../../../stores/chatStore';
import { isGroupConversation, resolveContactGroup } from '../utils/conversationDisplay';
import '../../../styles/components/Sidebar.scss';
import {
  AppIcon,
  DarkThemeIcon,
  LightThemeIcon,
  PinIcon,
  SettingsIcon,
  UserAddIcon,
} from '../../../assets/ExportIcons';

interface SidebarProps {
  currentUser: User;
  conversations: Conversation[];
  activeConversationId: string | null;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSelectConversation: (conversation: Conversation) => void;
  searchResults?: User[];
  isSearchingUsers?: boolean;
  directoryUsers?: User[];
  isLoadingDirectory?: boolean;
  onRefreshDirectory?: () => void;
  onStartChat?: (user: User) => void;
  isLoading?: boolean;
}

const sortPeople = (people: User[], pinnedIds: string[]) => {
  const pinIndex = new Map(pinnedIds.map((id, i) => [id, i]));
  return [...people].sort((a, b) => {
    const aPin = pinIndex.has(a._id) ? pinIndex.get(a._id)! : Number.MAX_SAFE_INTEGER;
    const bPin = pinIndex.has(b._id) ? pinIndex.get(b._id)! : Number.MAX_SAFE_INTEGER;
    if (aPin !== bPin) return aPin - bPin;
    if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
};

export const Sidebar = ({
  currentUser,
  conversations,
  activeConversationId,
  searchQuery,
  onSearchChange,
  onSelectConversation,
  searchResults = [],
  isSearchingUsers = false,
  directoryUsers = [],
  isLoadingDirectory = false,
  onRefreshDirectory,
  onStartChat,
  isLoading = false,
}: SidebarProps) => {
  const { theme, toggleTheme } = useTheme();
  console.log('theme', theme);
  const hasSearch = searchQuery.trim().length > 0;
  const [prefsVersion, bumpPrefs] = useState(0);
  const [peopleFilter, setPeopleFilter] = useState<SidebarPeopleFilter>(() =>
    getSidebarPeopleFilter(),
  );
  const [personContextMenu, setPersonContextMenu] =
    useState<SidebarPersonContextMenuState | null>(null);
  const [createGroupModal, setCreateGroupModal] = useState<{ seedMemberId?: string } | null>(null);
  const [addPeopleConversationId, setAddPeopleConversationId] = useState<string | null>(null);
  const [isAddingGroupMembers, setIsAddingGroupMembers] = useState(false);

  const pinnedIds = useMemo(() => {
    void prefsVersion;
    return getPinnedUserIds();
  }, [prefsVersion]);

  const hiddenIds = useMemo(() => {
    void prefsVersion;
    return new Set(getHiddenUserIds());
  }, [prefsVersion]);

  const contactGroups = useChatStore((s) => s.contactGroups);
  const isLoadingGroups = useChatStore((s) => s.isLoadingGroups);
  const createContactGroup = useChatStore((s) => s.createContactGroup);
  const addMemberToContactGroup = useChatStore((s) => s.addMemberToContactGroup);
  const addMembersToContactGroup = useChatStore((s) => s.addMembersToContactGroup);
  const loadConversations = useChatStore((s) => s.loadConversations);

  const usersById = useMemo(() => {
    const map = new Map<string, User>();
    for (const person of directoryUsers) map.set(person._id, person);
    for (const person of searchResults) map.set(person._id, person);
    for (const conv of conversations) {
      for (const participant of conv.participants) {
        if (!map.has(participant._id)) map.set(participant._id, participant);
      }
    }
    return map;
  }, [conversations, directoryUsers, searchResults]);

  const refreshPrefs = useCallback(() => {
    bumpPrefs((v) => v + 1);
    onRefreshDirectory?.();
  }, [onRefreshDirectory]);

  const directoryVisible = useMemo(
    () =>
      sortPeople(
        directoryUsers.filter((p) => p._id !== currentUser._id && !hiddenIds.has(p._id)),
        pinnedIds,
      ),
    [directoryUsers, currentUser._id, hiddenIds, pinnedIds],
  );

  const recentVisible = useMemo(() => {
    const pinIndex = new Map(pinnedIds.map((id, i) => [id, i]));
    const recencyOrder = new Map<string, number>();
    const sortedConvs = [...conversations].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );

    sortedConvs.forEach((conv, index) => {
      if (isGroupConversation(conv)) return;
      const peer = conv.participants.find((p) => p._id !== currentUser._id);
      if (peer && !recencyOrder.has(peer._id)) {
        recencyOrder.set(peer._id, index);
      }
    });

    const peers: User[] = [];
    const seen = new Set<string>();
    for (const conv of sortedConvs) {
      if (isGroupConversation(conv)) continue;
      const peer = conv.participants.find((p) => p._id !== currentUser._id);
      if (!peer || seen.has(peer._id)) continue;
      seen.add(peer._id);
      peers.push(peer);
    }

    return peers.sort((a, b) => {
      const aPin = pinIndex.has(a._id) ? pinIndex.get(a._id)! : Number.MAX_SAFE_INTEGER;
      const bPin = pinIndex.has(b._id) ? pinIndex.get(b._id)! : Number.MAX_SAFE_INTEGER;
      if (aPin !== bPin) return aPin - bPin;
      return (recencyOrder.get(a._id) ?? 0) - (recencyOrder.get(b._id) ?? 0);
    });
  }, [conversations, currentUser._id, pinnedIds]);

  const searchVisible = useMemo(
    () => sortPeople(searchResults, pinnedIds),
    [searchResults, pinnedIds],
  );

  const conversationByPeerId = useMemo(() => {
    const map = new Map<string, Conversation>();
    for (const conv of conversations) {
      if (isGroupConversation(conv)) continue;
      const peer = conv.participants.find((p) => p._id !== currentUser._id);
      if (peer) map.set(peer._id, conv);
    }
    return map;
  }, [conversations, currentUser._id]);

  /** In All/search: peers with a chat appear once (conversations list, or People if pinned). */
  const peopleToShow = useMemo(() => {
    const base = hasSearch
      ? searchVisible
      : peopleFilter === 'recent'
        ? recentVisible
        : directoryVisible;

    const withoutConversationDupes =
      peopleFilter === 'recent'
        ? base
        : base.filter((person) => {
            if (!conversationByPeerId.has(person._id)) return true;
            return pinnedIds.includes(person._id);
          });

    const seen = new Set<string>();
    return withoutConversationDupes.filter((person) => {
      if (seen.has(person._id)) return false;
      seen.add(person._id);
      return true;
    });
  }, [
    conversationByPeerId,
    directoryVisible,
    hasSearch,
    peopleFilter,
    pinnedIds,
    recentVisible,
    searchVisible,
  ]);

  const peopleLoading = hasSearch ? isSearchingUsers : isLoadingDirectory;

  const recentConversations = useMemo(() => {
    const pinIndex = new Map(pinnedIds.map((id, i) => [id, i]));
    const sorted = [...conversations].filter((conv) => {
      if (isGroupConversation(conv)) return false;
      const peer = conv.participants.find((p) => p._id !== currentUser._id);
      return Boolean(peer);
    });
    sorted.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    return [...sorted].sort((a, b) => {
      const peerA = a.participants.find((p) => p._id !== currentUser._id);
      const peerB = b.participants.find((p) => p._id !== currentUser._id);
      const aPin = peerA && pinIndex.has(peerA._id) ? pinIndex.get(peerA._id)! : Number.MAX_SAFE_INTEGER;
      const bPin = peerB && pinIndex.has(peerB._id) ? pinIndex.get(peerB._id)! : Number.MAX_SAFE_INTEGER;
      if (aPin !== bPin) return aPin - bPin;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }, [conversations, currentUser._id, pinnedIds]);

  const conversationsForList = useMemo(() => {
    if (peopleFilter === 'recent' || peopleFilter === 'groups') return [];

    const pinned = new Set(pinnedIds);
    const seenPeerIds = new Set<string>();

    return conversations.filter((conv) => {
      if (isGroupConversation(conv)) return true;
      const peer = conv.participants.find((p) => p._id !== currentUser._id);
      if (!peer) return false;
      if (pinned.has(peer._id)) return false;
      if (seenPeerIds.has(peer._id)) return false;
      seenPeerIds.add(peer._id);
      return true;
    });
  }, [conversations, currentUser._id, peopleFilter, pinnedIds]);

  const peopleForGroupPicker = useMemo(() => {
    const map = new Map<string, User>();
    for (const person of directoryUsers) map.set(String(person._id), person);
    for (const conv of conversations) {
      for (const person of conv.participants) {
        if (person._id !== currentUser._id) map.set(String(person._id), person);
      }
    }
    for (const person of searchResults) {
      if (person._id !== currentUser._id) map.set(String(person._id), person);
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [conversations, currentUser._id, directoryUsers, searchResults]);

  const groupConversations = useMemo(() => {
    const byId = new Map(conversations.map((c) => [c._id, c]));
    const fromConvList = conversations.filter(isGroupConversation);
    const fromGroups = contactGroups
      .map((g) => (g.conversationId ? byId.get(g.conversationId) : undefined))
      .filter((c): c is Conversation => Boolean(c));
    const seen = new Set<string>();
    return [...fromGroups, ...fromConvList].filter((c) => {
      if (seen.has(c._id)) return false;
      seen.add(c._id);
      return true;
    });
  }, [contactGroups, conversations]);

  const activeGroupConversation = useMemo(
    () => groupConversations.find((conv) => conv._id === activeConversationId) ?? null,
    [groupConversations, activeConversationId],
  );

  const addPeopleConversation = useMemo(() => {
    if (!addPeopleConversationId) return null;
    return groupConversations.find((conv) => conv._id === addPeopleConversationId) ?? null;
  }, [addPeopleConversationId, groupConversations]);

  const addPeopleTarget = useMemo(() => {
    const conv = addPeopleConversation ?? activeGroupConversation;
    if (!conv) return null;
    const resolved = resolveContactGroup(conv, contactGroups);
    if (resolved) {
      return {
        groupId: resolved._id,
        groupName: resolved.name,
        memberIds: resolved.members.map((m) => m._id),
      };
    }
    return {
      groupId: conv.groupId || conv._id,
      groupName: conv.name?.trim() || 'Group',
      memberIds: conv.participants.map((p) => p._id),
    };
  }, [addPeopleConversation, activeGroupConversation, contactGroups]);

  const showConversationList = hasSearch || peopleFilter === 'all';

  const showRecentAsConversations = peopleFilter === 'recent' && !hasSearch;
  const showGroupsView = peopleFilter === 'groups' && !hasSearch;

  const handlePeopleFilterChange = (filter: SidebarPeopleFilter) => {
    setPeopleFilter(filter);
    setSidebarPeopleFilter(filter);
  };

  const openPersonContextMenu = useCallback((event: React.MouseEvent, person: User) => {
    event.preventDefault();
    event.stopPropagation();
    setPersonContextMenu({
      personId: person._id,
      x: event.clientX,
      y: event.clientY,
    });
  }, []);

  const contextMenuPerson = useMemo(() => {
    if (!personContextMenu) return undefined;
    const { personId } = personContextMenu;
    const fromLists =
      peopleToShow.find((p) => p._id === personId) ??
      recentVisible.find((p) => p._id === personId);
    if (fromLists) return fromLists;
    for (const conv of conversations) {
      const peer = conv.participants.find((p) => p._id === personId);
      if (peer) return peer;
    }
    return usersById.get(personId);
  }, [
    conversations,
    peopleToShow,
    personContextMenu,
    recentVisible,
    usersById,
  ]);

  const renderPersonActions = (person: User) => {
    const isPinned = pinnedIds.includes(person._id);
    return (
      <div className="sidebar__person-actions">
        <button
          type="button"
          className={`sidebar__person-icon-btn${isPinned ? ' sidebar__person-icon-btn--active' : ''}`}
          title={isPinned ? 'Unpin' : 'Pin to sidebar'}
          aria-label={isPinned ? 'Unpin user' : 'Pin user'}
          onClick={(e) => {
            e.stopPropagation();
            if (isPinned) unpinUser(person._id);
            else pinUser(person._id);
            refreshPrefs();
          }}
          onContextMenu={(e) => e.stopPropagation()}
        >
          <PinIcon />
        </button>
      </div>
    );
  };

  return (
    <aside className="sidebar">
      <header className="sidebar__header">
        <div className="sidebar__brand">
          <AppIcon iconColor={theme === 'light' ? '#ffffff' : '#171119'} />
          <h1 className="sidebar__title">PYNKX</h1>
        </div>

        <div className="sidebar__actions">
          <button
            type="button"
            className="sidebar__icon-btn"
            onClick={toggleTheme}
            title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            aria-label="Toggle theme"
          >
            {theme === 'light' ? <LightThemeIcon /> : <DarkThemeIcon />}
          </button>
          <Link to="/settings" className="sidebar__icon-btn" title="Settings" aria-label="Settings">
            <SettingsIcon />
          </Link>
        </div>
      </header>

      <div className="sidebar__search">
        <div className="sidebar__search-field">
          <UserSearch value={searchQuery} onChange={onSearchChange} />
        </div>
        {onStartChat && !hasSearch && (
          <div
            className="sidebar__people-filter"
            role="group"
            aria-label="People list filter"
          >
            <button
              type="button"
              className={`sidebar__people-filter-btn${peopleFilter === 'recent' ? ' sidebar__people-filter-btn--active' : ''
                }`}
              onClick={() => handlePeopleFilterChange('recent')}
              aria-pressed={peopleFilter === 'recent'}
              title="Show people you have chatted with recently"
            >
              Recent
            </button>
            <button
              type="button"
              className={`sidebar__people-filter-btn${peopleFilter === 'all' ? ' sidebar__people-filter-btn--active' : ''
                }`}
              onClick={() => handlePeopleFilterChange('all')}
              aria-pressed={peopleFilter === 'all'}
              title="Show all people"
            >
              All
            </button>
            <button
              type="button"
              className={`sidebar__people-filter-btn${peopleFilter === 'groups' ? ' sidebar__people-filter-btn--active' : ''
                }`}
              onClick={() => handlePeopleFilterChange('groups')}
              aria-pressed={peopleFilter === 'groups'}
              title="Show contact groups"
            >
              Groups
            </button>
          </div>
        )}
        {onStartChat && !hasSearch && peopleFilter === 'groups' && (
          <button
            type="button"
            className="sidebar__create-group-btn"
            onClick={() => setCreateGroupModal({})}
          >
            <UserAddIcon />
            <span>Create New Group</span>
          </button>
        )}
      </div>

      <div className="sidebar__body">
      {onStartChat && (
        <div
          className={`sidebar__people sidebar__people--directory${
            showRecentAsConversations || showGroupsView ? ' sidebar__people--recent' : ''
          }`}
        >
          {hasSearch && <div className="sidebar__section-title">Search results</div>}
          {peopleLoading ? (
            <div className="sidebar__people-state">
              <LoadingSpinner size="sm" label={hasSearch ? 'Searching users...' : 'Loading people...'} />
            </div>
          ) : showGroupsView && isLoadingGroups ? (
            <div className="sidebar__people-state">
              <LoadingSpinner size="sm" label="Loading groups..." />
            </div>
          ) : showGroupsView && groupConversations.length === 0 ? (
            <div className="sidebar__people-state">
              No groups yet — tap Create New Group above to get started
            </div>
          ) : showRecentAsConversations && recentConversations.length === 0 ? (
            <div className="sidebar__people-state">
              No recent chats yet — switch to All or start a conversation
            </div>
          ) : !showRecentAsConversations && !showGroupsView && peopleToShow.length === 0 ? (
            <div className="sidebar__people-state">
              {hasSearch
                ? 'No matching users found'
                : 'No users to show — try search or refresh later'}
            </div>
          ) : showGroupsView ? (
            <>
              {groupConversations.length > 0 && (
                <div className="sidebar__groups-toolbar">
                  <span className="sidebar__groups-toolbar-label">Your groups</span>
                  <button
                    type="button"
                    className="sidebar__groups-add-btn"
                    disabled={!activeGroupConversation}
                    title={
                      activeGroupConversation
                        ? 'Add people to the selected group'
                        : 'Select a group first'
                    }
                    onClick={() => {
                      if (activeGroupConversation) {
                        setAddPeopleConversationId(activeGroupConversation._id);
                      }
                    }}
                  >
                    Add people
                  </button>
                </div>
              )}
              <div className="sidebar__people-list sidebar__people-list--chats">
                {groupConversations.map((conv) => (
                  <div key={conv._id} className="sidebar__group-row">
                    <ConversationItem
                      conversation={conv}
                      currentUserId={currentUser._id}
                      isActive={conv._id === activeConversationId}
                      onSelect={onSelectConversation}
                    />
                    <button
                      type="button"
                      className="sidebar__person-icon-btn sidebar__person-icon-btn--accent"
                      title={`Add people to ${conv.name || 'group'}`}
                      aria-label={`Add people to ${conv.name || 'group'}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectConversation(conv);
                        setAddPeopleConversationId(conv._id);
                      }}
                    >
                      +
                    </button>
                  </div>
                ))}
              </div>
            </>
          ) : showRecentAsConversations ? (
            <div className="sidebar__people-list sidebar__people-list--chats">
              {recentConversations.map((conv) => (
                <ConversationItem
                  key={conv._id}
                  conversation={conv}
                  currentUserId={currentUser._id}
                  isActive={conv._id === activeConversationId}
                  onSelect={onSelectConversation}
                  onPeerContextMenu={openPersonContextMenu}
                />
              ))}
            </div>
          ) : (
            <div className="sidebar__people-list">
              {peopleToShow.map((person) => {
                const pinnedConv = pinnedIds.includes(person._id)
                  ? conversationByPeerId.get(person._id)
                  : undefined;
                if (pinnedConv) {
                  return (
                    <div
                      key={person._id}
                      className="sidebar__person-row sidebar__person-row--conversation"
                    >
                      <ConversationItem
                        conversation={pinnedConv}
                        currentUserId={currentUser._id}
                        isActive={pinnedConv._id === activeConversationId}
                        onSelect={onSelectConversation}
                        onPeerContextMenu={openPersonContextMenu}
                      />
                      {renderPersonActions(person)}
                    </div>
                  );
                }
                return (
                  <div
                    key={person._id}
                    className="sidebar__person-item"
                    onClick={() => onStartChat(person)}
                    onContextMenu={(e) => openPersonContextMenu(e, person)}
                  >
                    <Avatar
                      name={person.name}
                      src={person.profilePicture}
                      size="sm"
                      isOnline={person.isOnline}
                      showStatus
                    />
                    <div className="sidebar__person-meta">
                      <span className="sidebar__person-name">
                        {person.name}
                        {pinnedIds.includes(person._id) ? (
                          <span className="sidebar__pin-badge" title="Pinned">
                            {' '}
                            · pinned
                          </span>
                        ) : null}
                      </span>
                      <span className="sidebar__person-username">@{person.username}</span>
                    </div>
                    {renderPersonActions(person)}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {showConversationList && (
        <ConversationList
          conversations={conversationsForList}
          currentUserId={currentUser._id}
          activeConversationId={activeConversationId}
          isLoading={isLoading}
          onSelectConversation={onSelectConversation}
        />
      )}
      </div>

      {contextMenuPerson && personContextMenu && (
        <SidebarPersonContextMenu
          state={personContextMenu}
          groups={contactGroups}
          isPinned={pinnedIds.includes(contextMenuPerson._id)}
          canHideFromPeople={!hasSearch && peopleFilter === 'all'}
          onClose={() => setPersonContextMenu(null)}
          onTogglePin={() => {
            if (pinnedIds.includes(contextMenuPerson._id)) unpinUser(contextMenuPerson._id);
            else pinUser(contextMenuPerson._id);
            refreshPrefs();
          }}
          onHideFromPeople={() => {
            hideUserFromSidebar(contextMenuPerson._id);
            refreshPrefs();
          }}
          onAddToGroup={(groupId) => {
            void addMemberToContactGroup(groupId, contextMenuPerson._id);
            handlePeopleFilterChange('groups');
          }}
          onRequestCreateGroup={() =>
            setCreateGroupModal({ seedMemberId: contextMenuPerson._id })
          }
        />
      )}

      <AddGroupMembersModal
        open={addPeopleConversationId !== null && addPeopleTarget !== null}
        groupName={addPeopleTarget?.groupName ?? 'Group'}
        currentUserId={currentUser._id}
        existingMemberIds={addPeopleTarget?.memberIds ?? []}
        people={peopleForGroupPicker}
        isSubmitting={isAddingGroupMembers}
        onClose={() => setAddPeopleConversationId(null)}
        onAdd={(userIds) => {
          if (!addPeopleTarget) return;
          void (async () => {
            setIsAddingGroupMembers(true);
            try {
              await addMembersToContactGroup(addPeopleTarget.groupId, userIds);
              setAddPeopleConversationId(null);
            } finally {
              setIsAddingGroupMembers(false);
            }
          })();
        }}
      />

      <CreateGroupModal
        open={createGroupModal !== null}
        currentUserId={currentUser._id}
        people={peopleForGroupPicker}
        initialMemberIds={
          createGroupModal?.seedMemberId ? [createGroupModal.seedMemberId] : []
        }
        onClose={() => setCreateGroupModal(null)}
        onCreate={(name, memberIds) => {
          void (async () => {
            const group = await createContactGroup(name, memberIds);
            handlePeopleFilterChange('groups');
            setCreateGroupModal(null);
            await loadConversations();
            if (group?.conversationId) {
              const conv = useChatStore
                .getState()
                .conversations.find((c) => c._id === group.conversationId);
              if (conv) onSelectConversation(conv);
            }
          })();
        }}
      />

      <footer className="sidebar__footer">
        <Link to="/profile" className="sidebar__user-link">
          <Avatar
            name={currentUser.name}
            src={currentUser.profilePicture}
            size="sm"
            isOnline={currentUser.isOnline}
            showStatus
          />
          <div className="sidebar__user-meta">
            <span className="sidebar__user-name">{currentUser.name}</span>
            <span className="sidebar__user-sub">@{currentUser.username}</span>
          </div>
        </Link>
      </footer>
    </aside>
  );
};