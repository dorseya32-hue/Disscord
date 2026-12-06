import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  Crown,
  Hash,
  HeadphoneOff,
  Headphones,
  Menu,
  MessageSquare,
  Mic,
  MicOff,
  PhoneCall,
  Plus,
  Search,
  Settings,
  Shield,
  Trash2,
  UserPlus,
  Users,
  Video,
  Volume2,
  X,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { Avatar } from './components/Avatar';
import { ChatFeed } from './components/ChatFeed';
import {
  ChannelModal,
  InviteModal,
  ModApplicationModal,
  OwnerControlModal,
  ServerModal,
  UserSettingsModal,
} from './components/Modals';
import { ClanBadge, PrestigeBadge, ProfileCardModal } from './components/ProfileFlair';
import { VoiceStage } from './components/VoiceStage';
import {
  deleteChannel,
  ensureDefaultCommunityServer,
  ensureDmThread,
  ensureUserProfile,
  joinVoiceRoom,
  leaveVoiceRoom,
  updateVoiceParticipant,
} from './lib/disscordService';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import { soundEngine } from './lib/soundEngine';
import {
  ASSETS,
  OWNER_EMAIL,
  type Channel,
  type DmThread,
  type JoinedServer,
  type ModApplication,
  type Profile,
  type Server,
  type ServerMember,
  type ServerRole,
  type VoiceParticipant,
} from './types/disscord';

type WorkspaceMode = 'server' | 'dm';

interface ActiveVoiceSession {
  voicePath: string;
  label: string;
  isDmCall: boolean;
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [bootstrapping, setBootstrapping] = useState(false);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);

  // Navigation state
  const [mode, setMode] = useState<WorkspaceMode>('server');
  const [activeServerId, setActiveServerId] = useState<string>('disscord-lounge');
  const [activeChannelId, setActiveChannelId] = useState<string>('general');
  const [activeDmThreadId, setActiveDmThreadId] = useState<string | null>(null);
  const [dmCallMode, setDmCallMode] = useState(false);

  // Responsive & panel toggles
  const [showMemberList, setShowMemberList] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [dmSearch, setDmSearch] = useState('');

  // Modals
  const [serverModalOpen, setServerModalOpen] = useState(false);
  const [channelModalType, setChannelModalType] = useState<'text' | 'voice' | null>(null);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [ownerModalOpen, setOwnerModalOpen] = useState(false);
  const [modModalOpen, setModModalOpen] = useState(false);
  const [inspectedProfile, setInspectedProfile] = useState<Profile | null>(null);

  // Firestore synced collections
  const [joinedServers, setJoinedServers] = useState<JoinedServer[]>([]);
  const [activeServer, setActiveServer] = useState<Server | null>(null);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [serverMemberDocs, setServerMemberDocs] = useState<ServerMember[]>([]);
  const [modApplications, setModApplications] = useState<ModApplication[]>([]);
  const [myModApplication, setMyModApplication] = useState<ModApplication | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [dmThreads, setDmThreads] = useState<DmThread[]>([]);

  // Voice & audio state
  const [voiceSession, setVoiceSession] = useState<ActiveVoiceSession | null>(null);
  const [viewedVoiceParticipants, setViewedVoiceParticipants] = useState<VoiceParticipant[]>([]);
  const [isMuted, setIsMuted] = useState(false);
  const [isDeafened, setIsDeafened] = useState(false);
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);

  const runBootstrap = useCallback(async (targetUser: User) => {
    setBootstrapping(true);
    setBootstrapError(null);
    try {
      const initialProfile = await ensureUserProfile(targetUser);
      const defaultServerId = await ensureDefaultCommunityServer(targetUser);
      setActiveServerId(defaultServerId);
      setProfile(initialProfile);
    } catch (err) {
      setBootstrapError(
        err instanceof Error ? err.message : 'Unable to connect to Disscord.'
      );
    } finally {
      setBootstrapping(false);
    }
  }, []);

  // Auth listener & initial profile/community setup
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        await runBootstrap(nextUser);
      } else {
        setProfile(null);
        setJoinedServers([]);
        setChannels([]);
        setVoiceSession(null);
        setBootstrapError(null);
      }
    });
    return unsubscribe;
  }, [runBootstrap]);

  const uid = user?.uid;

  // Profile, joined servers, community directory, DM threads listeners
  useEffect(() => {
    if (!authReady || !uid) return;

    const unsubProfile = onSnapshot(
      doc(db, 'profiles', uid),
      (snap) => {
        if (snap.exists()) setProfile(snap.data() as Profile);
      },
      (err) => handleFirestoreError(err, OperationType.GET, `profiles/${uid}`)
    );

    const joinedQuery = query(
      collection(db, 'profiles', uid, 'joinedServers'),
      limit(30)
    );
    const unsubJoined = onSnapshot(
      joinedQuery,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as JoinedServer);
        setJoinedServers(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `profiles/${uid}/joinedServers`)
    );

    const profilesQuery = query(collection(db, 'profiles'), limit(50));
    const unsubProfiles = onSnapshot(
      profilesQuery,
      (snap) => {
        setProfiles(snap.docs.map((d) => d.data() as Profile));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'profiles')
    );

    const dmQuery = query(
      collection(db, 'dmThreads'),
      where('participantIds', 'array-contains', uid),
      limit(30)
    );
    const unsubDms = onSnapshot(
      dmQuery,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as DmThread);
        setDmThreads(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'dmThreads')
    );

    return () => {
      unsubProfile();
      unsubJoined();
      unsubProfiles();
      unsubDms();
    };
  }, [authReady, uid]);

  // Active server, channels, and members listeners
  useEffect(() => {
    if (!authReady || !uid || !activeServerId || bootstrapping) return;

    const unsubServer = onSnapshot(
      doc(db, 'servers', activeServerId),
      (snap) => {
        setActiveServer(snap.exists() ? (snap.data() as Server) : null);
      },
      (err) => handleFirestoreError(err, OperationType.GET, `servers/${activeServerId}`)
    );

    const chQuery = query(
      collection(db, 'servers', activeServerId, 'channels'),
      orderBy('position', 'asc'),
      limit(40)
    );
    const unsubChannels = onSnapshot(
      chQuery,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as Channel);
        setChannels(list);
        if (list.length > 0 && !list.some((c) => c.id === activeChannelId)) {
          const firstText = list.find((c) => c.type === 'text') || list[0];
          setActiveChannelId(firstText.id);
        }
      },
      (err) =>
        handleFirestoreError(err, OperationType.LIST, `servers/${activeServerId}/channels`)
    );

    const memQuery = query(
      collection(db, 'servers', activeServerId, 'members'),
      limit(60)
    );
    const unsubMembers = onSnapshot(
      memQuery,
      (snap) => {
        setServerMemberDocs(snap.docs.map((d) => d.data() as ServerMember));
      },
      (err) =>
        handleFirestoreError(err, OperationType.LIST, `servers/${activeServerId}/members`)
    );

    return () => {
      unsubServer();
      unsubChannels();
      unsubMembers();
    };
  }, [authReady, uid, activeServerId, bootstrapping]);

  const activeChannel = useMemo(
    () => channels.find((c) => c.id === activeChannelId) || null,
    [channels, activeChannelId]
  );

  // Determine which voice room path is currently being viewed (either voice channel or DM call)
  const viewedVoicePath = useMemo(() => {
    if (mode === 'server' && activeChannel?.type === 'voice' && activeServerId) {
      return `servers/${activeServerId}/channels/${activeChannel.id}/voiceParticipants`;
    }
    if (mode === 'dm' && dmCallMode && activeDmThreadId) {
      return `dmThreads/${activeDmThreadId}/voiceParticipants`;
    }
    return null;
  }, [mode, activeChannel, activeServerId, dmCallMode, activeDmThreadId]);

  // Listen to participants in the currently viewed voice room
  useEffect(() => {
    if (!authReady || !uid || !viewedVoicePath) {
      setViewedVoiceParticipants([]);
      return;
    }

    const q = query(collection(db, viewedVoicePath), limit(30));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setViewedVoiceParticipants(snap.docs.map((d) => d.data() as VoiceParticipant));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, viewedVoicePath)
    );
    return unsub;
  }, [authReady, uid, viewedVoicePath]);

  // Clean up voice presence on tab close
  useEffect(() => {
    if (!voiceSession || !uid) return;
    const handleUnload = () => {
      leaveVoiceRoom(voiceSession.voicePath, uid).catch(() => {});
    };
    window.addEventListener('beforeunload', handleUnload);
    return () => window.removeEventListener('beforeunload', handleUnload);
  }, [voiceSession, uid]);

  const handleJoinVoice = useCallback(
    async (
      voicePath: string,
      label: string,
      isDmCall: boolean,
      startWithVideo = false
    ) => {
      if (!profile) return;
      if (voiceSession && voiceSession.voicePath !== voicePath) {
        await leaveVoiceRoom(voiceSession.voicePath, profile.uid);
      }
      const nextCam = startWithVideo ? true : isCameraOn;
      if (startWithVideo) {
        setIsCameraOn(true);
      }
      await joinVoiceRoom(voicePath, profile, {
        isMuted,
        isDeafened,
        isCameraOn: nextCam,
        isScreenSharing,
      });
      setVoiceSession({ voicePath, label, isDmCall });
      soundEngine.playVoiceJoin();
    },
    [profile, voiceSession, isMuted, isDeafened, isCameraOn, isScreenSharing]
  );

  const handleLeaveVoice = useCallback(async () => {
    if (!voiceSession || !profile) return;
    const path = voiceSession.voicePath;
    setVoiceSession(null);
    setIsCameraOn(false);
    setIsScreenSharing(false);
    soundEngine.playVoiceLeave();
    await leaveVoiceRoom(path, profile.uid);
  }, [voiceSession, profile]);

  const handleToggleMute = async () => {
    const next = !isMuted;
    setIsMuted(next);
    if (next) soundEngine.playMute();
    else soundEngine.playUnmute();
    if (voiceSession && profile) {
      await updateVoiceParticipant(voiceSession.voicePath, profile.uid, {
        isMuted: next,
      });
    }
  };

  const handleToggleDeafen = async () => {
    const next = !isDeafened;
    setIsDeafened(next);
    const nextMuted = next ? true : isMuted;
    if (next) {
      setIsMuted(true);
      soundEngine.playDeafen();
    } else {
      soundEngine.playUndeafen();
    }
    if (voiceSession && profile) {
      await updateVoiceParticipant(voiceSession.voicePath, profile.uid, {
        isDeafened: next,
        isMuted: nextMuted,
      });
    }
  };

  const handleToggleCamera = async () => {
    const next = !isCameraOn;
    setIsCameraOn(next);
    if (voiceSession && profile) {
      await updateVoiceParticipant(voiceSession.voicePath, profile.uid, {
        isCameraOn: next,
      });
    }
  };

  const handleToggleScreenShare = async () => {
    const next = !isScreenSharing;
    setIsScreenSharing(next);
    if (voiceSession && profile) {
      await updateVoiceParticipant(voiceSession.voicePath, profile.uid, {
        isScreenSharing: next,
      });
    }
  };

  const handleStartDm = async (
    targetProfile: Profile,
    callMode: 'none' | 'voice' | 'video' = 'none'
  ) => {
    if (!profile || targetProfile.uid === profile.uid) return;
    const threadId = await ensureDmThread(profile.uid, targetProfile.uid);
    const openCall = callMode !== 'none';
    setMode('dm');
    setActiveDmThreadId(threadId);
    setDmCallMode(openCall);
    setMobileDrawerOpen(false);
    if (openCall) {
      const voicePath = `dmThreads/${threadId}/voiceParticipants`;
      await handleJoinVoice(
        voicePath,
        `Call with ${targetProfile.displayName}`,
        true,
        callMode === 'video'
      );
    }
  };

  const profileMap = useMemo(() => {
    const map = new Map<string, Profile>();
    for (const p of profiles) map.set(p.uid, p);
    return map;
  }, [profiles]);

  const authorLevels = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of profiles) map.set(p.uid, p.level ?? 1);
    return map;
  }, [profiles]);

  const authorRoles = useMemo(() => {
    const map = new Map<string, ServerRole>();
    for (const m of serverMemberDocs) map.set(m.uid, m.role);
    return map;
  }, [serverMemberDocs]);

  const isAppOwner = Boolean(user?.email === OWNER_EMAIL);
  const currentMemberRole = profile ? authorRoles.get(profile.uid) : undefined;
  const isCurrentServerOwner =
    isAppOwner ||
    Boolean(profile && activeServer && activeServer.ownerId === profile.uid) ||
    currentMemberRole === 'owner';
  const isModerator = isCurrentServerOwner || currentMemberRole === 'mod';

  // Listen to mod applications (all applications for owner, own status for regular members)
  useEffect(() => {
    if (!authReady || !uid || !activeServerId || bootstrapping) {
      setModApplications([]);
      setMyModApplication(null);
      return;
    }

    if (isCurrentServerOwner) {
      const appsQuery = query(
        collection(db, 'servers', activeServerId, 'modApplications'),
        limit(50)
      );
      return onSnapshot(
        appsQuery,
        (snap) => {
          setModApplications(snap.docs.map((d) => d.data() as ModApplication));
        },
        (err) =>
          handleFirestoreError(
            err,
            OperationType.LIST,
            `servers/${activeServerId}/modApplications`
          )
      );
    }

    setModApplications([]);
    return onSnapshot(
      doc(db, 'servers', activeServerId, 'modApplications', uid),
      (snap) => {
        setMyModApplication(snap.exists() ? (snap.data() as ModApplication) : null);
      },
      (err) =>
        handleFirestoreError(
          err,
          OperationType.GET,
          `servers/${activeServerId}/modApplications/${uid}`
        )
    );
  }, [authReady, uid, activeServerId, isCurrentServerOwner, bootstrapping]);

  const serverMembers = useMemo(() => {
    const list = serverMemberDocs
      .map((m) => profileMap.get(m.uid))
      .filter((p): p is Profile => Boolean(p));
    if (profile && !list.some((p) => p.uid === profile.uid)) {
      list.unshift(profile);
    }
    return list;
  }, [serverMemberDocs, profileMap, profile]);

  const onlineMembers = useMemo(
    () => serverMembers.filter((m) => m.status !== 'offline'),
    [serverMembers]
  );
  const offlineMembers = useMemo(
    () => serverMembers.filter((m) => m.status === 'offline'),
    [serverMembers]
  );

  const activeDmThread = useMemo(
    () => dmThreads.find((t) => t.id === activeDmThreadId) || null,
    [dmThreads, activeDmThreadId]
  );

  const activeDmPeer = useMemo(() => {
    if (!activeDmThread || !profile) return null;
    const peerId =
      activeDmThread.participantA === profile.uid
        ? activeDmThread.participantB
        : activeDmThread.participantA;
    return profileMap.get(peerId) || null;
  }, [activeDmThread, profile, profileMap]);

  const filteredCommunityUsers = useMemo(() => {
    if (!profile) return [];
    const term = dmSearch.trim().toLowerCase();
    return profiles.filter((p) => {
      if (p.uid === profile.uid) return false;
      if (!term) return true;
      return (
        p.displayName.toLowerCase().includes(term) ||
        p.username.toLowerCase().includes(term)
      );
    });
  }, [profiles, profile, dmSearch]);

  if (!authReady || (user && bootstrapping && !profile)) {
    return (
      <div className="min-h-screen w-full bg-[#1E1F22] flex flex-col items-center justify-center gap-3 text-[#B5BAC1]">
        <img
          src={ASSETS.DISSCORD_EMBLEM}
          alt="Disscord"
          referrerPolicy="no-referrer"
          className="w-14 h-14 rounded-2xl animate-pulse"
        />
        <span className="text-sm font-medium">Connecting to Disscord...</span>
      </div>
    );
  }

  if (user && bootstrapError && !profile) {
    return (
      <div className="min-h-screen w-full bg-[#1E1F22] flex flex-col items-center justify-center gap-4 p-6 text-center text-[#B5BAC1]">
        <p className="text-sm text-[#F23F43] max-w-md">{bootstrapError}</p>
        <button
          type="button"
          onClick={() => runBootstrap(user)}
          className="px-4 py-2 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] text-sm font-medium text-white cursor-pointer"
        >
          Retry Connection
        </button>
      </div>
    );
  }

  if (!user || !profile) {
    return <AuthGate />;
  }

  const textChannels = channels.filter((c) => c.type === 'text');
  const voiceChannels = channels.filter((c) => c.type === 'voice');

  const isViewingConnectedVoice =
    Boolean(voiceSession) && voiceSession?.voicePath === viewedVoicePath;

  return (
    <div className="h-screen w-screen bg-[#1E1F22] text-[#F2F3F5] flex overflow-hidden select-none">
      {/* Mobile Sidebar Backdrop */}
      {mobileDrawerOpen && (
        <div
          onClick={() => setMobileDrawerOpen(false)}
          className="fixed inset-0 z-30 bg-black/60 md:hidden"
        />
      )}

      {/* Left Navigation Container (Server Rail + Channel/DM Sidebar) */}
      <div
        className={`fixed inset-y-0 left-0 z-40 flex transition-transform duration-150 md:static md:translate-x-0 ${
          mobileDrawerOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* 1. Server Rail (72px) */}
        <nav
          aria-label="Servers"
          className="w-[72px] bg-[#1E1F22] flex flex-col items-center py-3 gap-2 overflow-y-auto shrink-0"
        >
          {/* Home / Direct Messages Button */}
          <div className="relative flex items-center justify-center w-full">
            {mode === 'dm' && (
              <span className="absolute left-0 w-1 h-9 bg-white rounded-r-full" />
            )}
            <button
              type="button"
              onClick={() => {
                setMode('dm');
                setDmCallMode(false);
              }}
              title="Direct Messages"
              className={`w-12 h-12 overflow-hidden transition-all cursor-pointer flex items-center justify-center ${
                mode === 'dm'
                  ? 'rounded-2xl bg-[#5865F2]'
                  : 'rounded-3xl hover:rounded-2xl bg-[#313338] hover:bg-[#5865F2]'
              }`}
            >
              <img
                src={ASSETS.DISSCORD_EMBLEM}
                alt="Direct Messages"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </button>
          </div>

          <div className="w-8 h-[2px] bg-[#35363C] rounded-full my-0.5 shrink-0" />

          {/* Joined Servers */}
          {joinedServers.map((srv) => {
            const isActive = mode === 'server' && activeServerId === srv.serverId;
            const initials = srv.name
              .split(/\s+/)
              .map((w) => w[0])
              .join('')
              .slice(0, 2)
              .toUpperCase();

            return (
              <div
                key={srv.serverId}
                className="relative flex items-center justify-center w-full group"
              >
                {isActive && (
                  <span className="absolute left-0 w-1 h-9 bg-white rounded-r-full" />
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMode('server');
                    setActiveServerId(srv.serverId);
                    setDmCallMode(false);
                  }}
                  title={srv.name}
                  className={`w-12 h-12 overflow-hidden transition-all cursor-pointer flex items-center justify-center font-display font-semibold text-sm ${
                    isActive
                      ? 'rounded-2xl bg-[#5865F2] text-white'
                      : 'rounded-3xl hover:rounded-2xl bg-[#313338] hover:bg-[#5865F2] text-[#DBDEE1] hover:text-white'
                  }`}
                >
                  {srv.iconUrl ? (
                    <img
                      src={srv.iconUrl}
                      alt={srv.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{initials}</span>
                  )}
                </button>
              </div>
            );
          })}

          {/* Join (or Create for Owner) Server */}
          <button
            type="button"
            onClick={() => setServerModalOpen(true)}
            title={isAppOwner ? 'Add or Join a Server' : 'Join a Server'}
            className="w-12 h-12 rounded-3xl hover:rounded-2xl bg-[#313338] hover:bg-[#23A55A] text-[#23A55A] hover:text-white transition-all flex items-center justify-center cursor-pointer shrink-0"
          >
            <Plus className="w-5 h-5" />
          </button>
        </nav>

        {/* 2. Channel / DM Sidebar (240px) */}
        <aside className="w-60 bg-[#2B2D31] flex flex-col shrink-0 border-r border-black/20">
          {/* Sidebar Header */}
          <div className="h-12 px-4 flex items-center justify-between border-b border-black/25 shrink-0">
            {mode === 'server' ? (
              <>
                <h1 className="font-display text-sm font-bold text-white truncate">
                  {activeServer?.name || 'Loading...'}
                </h1>
                <div className="flex items-center gap-1 shrink-0">
                  {activeServer && isCurrentServerOwner && (
                    <button
                      type="button"
                      onClick={() => setOwnerModalOpen(true)}
                      title="Owner Controls"
                      className="relative p-1.5 rounded text-[#F0B232] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <Crown className="w-4 h-4" />
                      {modApplications.some((a) => a.status === 'pending') && (
                        <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#F23F43]" />
                      )}
                    </button>
                  )}
                  {activeServer && !isModerator && (
                    <button
                      type="button"
                      onClick={() => setModModalOpen(true)}
                      title="Apply for Moderator"
                      className="relative p-1.5 rounded text-[#B5BAC1] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <Shield className="w-4 h-4" />
                      {myModApplication?.status === 'pending' && (
                        <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#F0B232]" />
                      )}
                    </button>
                  )}
                  {activeServer && (
                    <button
                      type="button"
                      onClick={() => setInviteModalOpen(true)}
                      title="Invite People"
                      className="p-1.5 rounded text-[#B5BAC1] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setChannelModalType('text')}
                    title="Create Channel"
                    className="p-1.5 rounded text-[#B5BAC1] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </>
            ) : (
              <div className="flex items-center justify-between w-full">
                <h1 className="font-display text-sm font-bold text-white">Direct Messages</h1>
                <button
                  type="button"
                  onClick={() => setActiveDmThreadId(null)}
                  title="All Community Members"
                  className="p-1.5 rounded text-[#B5BAC1] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <Users className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Sidebar Scroll Area */}
          <div className="flex-1 overflow-y-auto px-2 py-3 space-y-5">
            {mode === 'server' ? (
              <>
                {/* Text Channels */}
                <div className="space-y-0.5">
                  <div className="flex items-center justify-between px-2 pb-1">
                    <span className="text-[11px] font-semibold text-[#949BA4] tracking-wide">
                      Text Channels
                    </span>
                    <button
                      type="button"
                      onClick={() => setChannelModalType('text')}
                      title="Add Text Channel"
                      className="text-[#949BA4] hover:text-white cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {textChannels.map((ch) => {
                    const selected = activeChannelId === ch.id;
                    return (
                      <div
                        key={ch.id}
                        className={`group flex items-center rounded-md transition-colors ${
                          selected
                            ? 'bg-[#404249] text-white font-medium'
                            : 'text-[#949BA4] hover:bg-[#35373C] hover:text-[#DBDEE1]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setActiveChannelId(ch.id);
                            setMobileDrawerOpen(false);
                          }}
                          className="flex-1 min-w-0 flex items-center gap-2 px-2 py-1.5 text-sm cursor-pointer text-left"
                        >
                          <Hash className="w-4 h-4 shrink-0 text-[#80848E]" />
                          <span className="truncate">{ch.name}</span>
                        </button>
                        {isModerator && channels.length > 1 && (
                          <button
                            type="button"
                            onClick={() => deleteChannel(activeServerId, ch.id)}
                            title={`Delete #${ch.name}`}
                            className="opacity-0 group-hover:opacity-100 p-1 mr-1 rounded text-[#949BA4] hover:text-[#F23F43] transition-opacity cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Voice Channels */}
                <div className="space-y-0.5">
                  <div className="flex items-center justify-between px-2 pb-1">
                    <span className="text-[11px] font-semibold text-[#949BA4] tracking-wide">
                      Voice Channels
                    </span>
                    <button
                      type="button"
                      onClick={() => setChannelModalType('voice')}
                      title="Add Voice Channel"
                      className="text-[#949BA4] hover:text-white cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {voiceChannels.map((ch) => {
                    const selected = activeChannelId === ch.id;
                    const chVoicePath = `servers/${activeServerId}/channels/${ch.id}/voiceParticipants`;
                    const inThisVoice = voiceSession?.voicePath === chVoicePath;
                    return (
                      <div key={ch.id} className="space-y-1">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveChannelId(ch.id);
                            setMobileDrawerOpen(false);
                            if (!inThisVoice) {
                              handleJoinVoice(chVoicePath, ch.name, false);
                            }
                          }}
                          className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-sm transition-colors cursor-pointer ${
                            selected || inThisVoice
                              ? 'bg-[#404249] text-white font-medium'
                              : 'text-[#949BA4] hover:bg-[#35373C] hover:text-[#DBDEE1]'
                          }`}
                        >
                          <Volume2
                            className={`w-4 h-4 shrink-0 ${
                              inThisVoice ? 'text-[#23A55A]' : 'text-[#80848E]'
                            }`}
                          />
                          <span className="truncate">{ch.name}</span>
                        </button>
                        {selected && viewedVoiceParticipants.length > 0 && (
                          <div className="pl-6 space-y-1">
                            {viewedVoiceParticipants.map((vp) => (
                              <div
                                key={vp.uid}
                                className="flex items-center gap-2 py-0.5 text-xs text-[#B5BAC1]"
                              >
                                <Avatar src={vp.avatarUrl} name={vp.displayName} size="xs" />
                                <span className="truncate flex-1">{vp.displayName}</span>
                                {vp.isMuted && <MicOff className="w-3 h-3 text-[#F23F43]" />}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              /* DM Sidebar */
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setActiveDmThreadId(null);
                    setDmCallMode(false);
                    setMobileDrawerOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-sm transition-colors cursor-pointer ${
                    !activeDmThreadId
                      ? 'bg-[#404249] text-white font-medium'
                      : 'text-[#949BA4] hover:bg-[#35373C] hover:text-[#DBDEE1]'
                  }`}
                >
                  <Users className="w-4 h-4 shrink-0" />
                  <span>Friends &amp; People</span>
                </button>

                <div className="pt-2 px-2 text-[11px] font-semibold text-[#949BA4]">
                  Conversations
                </div>

                {dmThreads.length === 0 ? (
                  <p className="px-2 text-xs text-[#80848E]">
                    Select any member to start a direct message.
                  </p>
                ) : (
                  dmThreads.map((t) => {
                    const peerId =
                      t.participantA === profile.uid ? t.participantB : t.participantA;
                    const peer = profileMap.get(peerId);
                    const selected = activeDmThreadId === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setActiveDmThreadId(t.id);
                          setDmCallMode(false);
                          setMobileDrawerOpen(false);
                        }}
                        className={`w-full flex items-center gap-2.5 px-2 py-1.5 rounded-md text-left transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#404249] text-white'
                            : 'text-[#949BA4] hover:bg-[#35373C] hover:text-[#DBDEE1]'
                        }`}
                      >
                        <Avatar
                          src={peer?.avatarUrl}
                          name={peer?.displayName || 'Member'}
                          size="sm"
                          status={peer?.status || 'offline'}
                          statusBg="border-[#2B2D31]"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium truncate">
                            {peer?.displayName || 'Member'}
                          </div>
                          <div className="text-[11px] text-[#80848E] truncate">
                            {t.lastMessagePreview}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Active Voice Connected Bar */}
          {voiceSession && (
            <div className="px-3 py-2 bg-[#232428] border-t border-white/10 flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#23A55A] truncate">
                  Voice Connected
                </div>
                <div className="text-[11px] text-[#B5BAC1] truncate">
                  {voiceSession.label}
                </div>
              </div>
              <button
                type="button"
                onClick={handleLeaveVoice}
                title="Disconnect Voice"
                className="p-1.5 rounded-md text-[#B5BAC1] hover:text-[#F23F43] hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Persistent User Dock */}
          <div className="h-[54px] px-2.5 bg-[#232428] border-t border-black/30 flex items-center justify-between gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setSettingsModalOpen(true)}
              className="flex items-center gap-2 min-w-0 p-1 rounded-md hover:bg-white/5 transition-colors text-left cursor-pointer"
            >
              <Avatar
                src={profile.avatarUrl}
                name={profile.displayName}
                size="sm"
                status={profile.status}
                statusBg="border-[#232428]"
                frame={profile.avatarFrame}
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate flex items-center gap-1">
                  <span className="truncate">{profile.displayName}</span>
                  {isAppOwner && <Crown className="w-3 h-3 text-[#F0B232] shrink-0" />}
                  <PrestigeBadge prestige={profile.prestige} />
                </div>
                <div className="text-[10px] font-mono text-[#949BA4] truncate flex items-center gap-1">
                  <span className="truncate">@{profile.username} · Lv {profile.level ?? 1}</span>
                  {profile.clanTag && (
                    <span className="text-[#B5BAC1]">[{profile.clanTag}]</span>
                  )}
                </div>
              </div>
            </button>

            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={handleToggleMute}
                title={isMuted ? 'Unmute' : 'Mute'}
                className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                  isMuted
                    ? 'text-[#F23F43] bg-[#F23F43]/15'
                    : 'text-[#B5BAC1] hover:text-white hover:bg-white/10'
                }`}
              >
                {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={handleToggleDeafen}
                title={isDeafened ? 'Undeafen' : 'Deafen'}
                className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                  isDeafened
                    ? 'text-[#F23F43] bg-[#F23F43]/15'
                    : 'text-[#B5BAC1] hover:text-white hover:bg-white/10'
                }`}
              >
                {isDeafened ? (
                  <HeadphoneOff className="w-4 h-4" />
                ) : (
                  <Headphones className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setSettingsModalOpen(true)}
                title="User Settings"
                className="p-1.5 rounded-md text-[#B5BAC1] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* 3. Main Content Stage */}
      <main className="flex-1 flex flex-col min-w-0 bg-[#313338]">
        {/* Top Bar */}
        <header className="h-12 px-4 border-b border-black/25 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open channels menu"
              className="p-1.5 rounded-md text-[#B5BAC1] hover:text-white hover:bg-white/10 md:hidden cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            {mode === 'server' && activeChannel ? (
              <div className="flex items-center gap-2 min-w-0">
                {activeChannel.type === 'voice' ? (
                  <Volume2 className="w-5 h-5 text-[#80848E] shrink-0" />
                ) : (
                  <Hash className="w-5 h-5 text-[#80848E] shrink-0" />
                )}
                <h2 className="font-display text-sm font-bold text-white whitespace-nowrap">
                  {activeChannel.name}
                </h2>
                {activeChannel.topic && (
                  <span className="hidden sm:inline text-xs text-[#949BA4] truncate border-l border-white/10 pl-3 ml-1">
                    {activeChannel.topic}
                  </span>
                )}
              </div>
            ) : mode === 'dm' && activeDmPeer ? (
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar
                  src={activeDmPeer.avatarUrl}
                  name={activeDmPeer.displayName}
                  size="xs"
                  status={activeDmPeer.status}
                  statusBg="border-[#313338]"
                />
                <h2 className="font-display text-sm font-bold text-white truncate">
                  {activeDmPeer.displayName}
                </h2>
                <span className="text-xs font-mono text-[#949BA4] hidden sm:inline">
                  @{activeDmPeer.username} · Private DM
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-[#80848E]" />
                <h2 className="font-display text-sm font-bold text-white whitespace-nowrap">
                  Private DMs &amp; Video Calls
                </h2>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {mode === 'dm' && activeDmThreadId && activeDmPeer && (
              dmCallMode ? (
                <button
                  type="button"
                  onClick={() => setDmCallMode(false)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-[#23A55A] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Back to Private Chat</span>
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setDmCallMode(true);
                      const vp = `dmThreads/${activeDmThreadId}/voiceParticipants`;
                      if (voiceSession?.voicePath !== vp) {
                        handleJoinVoice(vp, `Call with ${activeDmPeer.displayName}`, true, false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-[#383A40] hover:bg-[#404249] text-[#DBDEE1] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <PhoneCall className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Voice Call</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDmCallMode(true);
                      const vp = `dmThreads/${activeDmThreadId}/voiceParticipants`;
                      if (voiceSession?.voicePath !== vp) {
                        handleJoinVoice(vp, `Video Call with ${activeDmPeer.displayName}`, true, true);
                      } else if (!isCameraOn) {
                        handleToggleCamera();
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-[#5865F2] hover:bg-[#4752C4] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Video Chat</span>
                  </button>
                </div>
              )
            )}

            {mode === 'server' && (
              <button
                type="button"
                onClick={() => setShowMemberList((v) => !v)}
                title="Toggle Member List"
                className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                  showMemberList
                    ? 'text-white bg-white/10'
                    : 'text-[#B5BAC1] hover:text-white hover:bg-white/10'
                }`}
              >
                <Users className="w-5 h-5" />
              </button>
            )}
          </div>
        </header>

        {/* Main Viewport Content */}
        {mode === 'server' && activeChannel ? (
          activeChannel.type === 'voice' ? (
            <VoiceStage
              roomName={activeChannel.name}
              participants={viewedVoiceParticipants}
              currentUser={profile}
              isConnected={isViewingConnectedVoice}
              isMuted={isMuted}
              isDeafened={isDeafened}
              isCameraOn={isCameraOn}
              isScreenSharing={isScreenSharing}
              onJoin={() =>
                handleJoinVoice(
                  `servers/${activeServerId}/channels/${activeChannel.id}/voiceParticipants`,
                  activeChannel.name,
                  false
                )
              }
              onLeave={handleLeaveVoice}
              onToggleMute={handleToggleMute}
              onToggleDeafen={handleToggleDeafen}
              onToggleCamera={handleToggleCamera}
              onToggleScreenShare={handleToggleScreenShare}
            />
          ) : (
            <ChatFeed
              messagesPath={`servers/${activeServerId}/channels/${activeChannel.id}/messages`}
              channelTitle={`#${activeChannel.name}`}
              channelSubtitle={activeChannel.topic}
              currentUser={profile}
              authorLevels={authorLevels}
              authorRoles={authorRoles}
              authorProfiles={profileMap}
              onSelectAuthor={(p) => setInspectedProfile(p)}
              canDeleteAll={isModerator}
              isDeafened={isDeafened}
              isSpamExempt={isAppOwner}
            />
          )
        ) : mode === 'dm' && activeDmThreadId && activeDmPeer ? (
          dmCallMode ? (
            <VoiceStage
              roomName={`Call with ${activeDmPeer.displayName}`}
              participants={viewedVoiceParticipants}
              currentUser={profile}
              isConnected={isViewingConnectedVoice}
              isMuted={isMuted}
              isDeafened={isDeafened}
              isCameraOn={isCameraOn}
              isScreenSharing={isScreenSharing}
              isDmCall
              onJoin={() =>
                handleJoinVoice(
                  `dmThreads/${activeDmThreadId}/voiceParticipants`,
                  `Call with ${activeDmPeer.displayName}`,
                  true
                )
              }
              onLeave={() => {
                handleLeaveVoice();
                setDmCallMode(false);
              }}
              onToggleMute={handleToggleMute}
              onToggleDeafen={handleToggleDeafen}
              onToggleCamera={handleToggleCamera}
              onToggleScreenShare={handleToggleScreenShare}
            />
          ) : (
            <ChatFeed
              messagesPath={`dmThreads/${activeDmThreadId}/messages`}
              dmThreadPath={`dmThreads/${activeDmThreadId}`}
              channelTitle={`@${activeDmPeer.displayName}`}
              channelSubtitle={`Private 1-on-1 DM with @${activeDmPeer.username}`}
              currentUser={profile}
              authorLevels={authorLevels}
              authorProfiles={profileMap}
              onSelectAuthor={(p) => setInspectedProfile(p)}
              isDeafened={isDeafened}
              isSpamExempt={isAppOwner}
            />
          )
        ) : (
          /* Community Directory (DM Home Landing) */
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            <div className="max-w-3xl space-y-4">
              <div className="relative">
                <Search className="w-4 h-4 text-[#949BA4] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={dmSearch}
                  onChange={(e) => setDmSearch(e.target.value)}
                  placeholder="Search people by display name or @username..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#1E1F22] text-sm text-white placeholder-[#949BA4] border border-white/10 focus:outline-none focus:border-[#5865F2]"
                />
              </div>

              <div className="space-y-1">
                <div className="px-2 pb-2 text-xs font-semibold text-[#949BA4]">
                  Registered Members · {filteredCommunityUsers.length}
                </div>
                {filteredCommunityUsers.length === 0 ? (
                  <div className="p-8 rounded-xl bg-[#2B2D31] text-center space-y-2">
                    <p className="text-sm font-medium text-white">No other members found yet</p>
                    <p className="text-xs text-[#949BA4]">
                      Invite friends or open Disscord in another browser account to chat and call live.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-white/5 border border-white/10 rounded-xl bg-[#2B2D31] overflow-hidden">
                    {filteredCommunityUsers.map((member) => (
                      <div
                        key={member.uid}
                        className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-[#35373C] transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar
                            src={member.avatarUrl}
                            name={member.displayName}
                            size="md"
                            status={member.status}
                            statusBg="border-[#2B2D31]"
                            frame={member.avatarFrame}
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-white truncate flex items-center gap-1.5">
                              <span className="truncate">{member.displayName}</span>
                              <ClanBadge tag={member.clanTag} color={member.clanColor} />
                              <PrestigeBadge prestige={member.prestige} />
                            </div>
                            <div className="text-xs text-[#949BA4] truncate">
                              <span className="font-mono">@{member.username} · Lv {member.level ?? 1}</span>
                              {member.bio ? ` · ${member.bio}` : ''}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleStartDm(member, 'none')}
                            title="Private Message"
                            className="p-2 rounded-full bg-[#1E1F22] hover:bg-[#5865F2] text-[#B5BAC1] hover:text-white transition-colors cursor-pointer"
                          >
                            <MessageSquare className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStartDm(member, 'voice')}
                            title="Private Voice Call"
                            className="p-2 rounded-full bg-[#1E1F22] hover:bg-[#23A55A] text-[#B5BAC1] hover:text-white transition-colors cursor-pointer"
                          >
                            <PhoneCall className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStartDm(member, 'video')}
                            title="Private Video Chat"
                            className="p-2 rounded-full bg-[#1E1F22] hover:bg-[#5865F2] text-[#B5BAC1] hover:text-white transition-colors cursor-pointer"
                          >
                            <Video className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* 4. Right Member List (240px) */}
      {mode === 'server' && showMemberList && (
        <aside className="hidden lg:flex w-60 bg-[#2B2D31] border-l border-black/20 flex-col shrink-0 overflow-y-auto px-3 py-4 space-y-5">
          <div className="space-y-1">
            <div className="px-2 pb-1 text-[11px] font-semibold text-[#949BA4]">
              Online — {onlineMembers.length}
            </div>
            {onlineMembers.map((m) => {
              const role = authorRoles.get(m.uid);
              return (
                <button
                  key={m.uid}
                  type="button"
                  onClick={() => setInspectedProfile(m)}
                  className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-md hover:bg-[#35373C] transition-colors text-left cursor-pointer"
                >
                  <Avatar
                    src={m.avatarUrl}
                    name={m.displayName}
                    size="sm"
                    status={m.status}
                    statusBg="border-[#2B2D31]"
                    frame={m.avatarFrame}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-[#DBDEE1] truncate flex items-center justify-between gap-1">
                      <span className="truncate flex items-center gap-1 min-w-0">
                        <span className="truncate">
                          {m.displayName}
                          {role === 'owner' || m.uid === activeServer?.ownerId ? ' ★' : ''}
                        </span>
                        <ClanBadge tag={m.clanTag} color={m.clanColor} />
                        <PrestigeBadge prestige={m.prestige} />
                      </span>
                      <span className="text-[10px] font-mono text-[#949BA4] shrink-0">
                        Lv {m.level ?? 1}
                      </span>
                    </div>
                    {(m.profileTitle || m.bio) && (
                      <div className="text-[11px] text-[#949BA4] truncate">
                        {m.profileTitle || m.bio}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {offlineMembers.length > 0 && (
            <div className="space-y-1">
              <div className="px-2 pb-1 text-[11px] font-semibold text-[#949BA4]">
                Offline — {offlineMembers.length}
              </div>
              {offlineMembers.map((m) => (
                <button
                  key={m.uid}
                  type="button"
                  onClick={() => setInspectedProfile(m)}
                  className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-md hover:bg-[#35373C] transition-colors text-left opacity-60 hover:opacity-100 cursor-pointer"
                >
                  <Avatar
                    src={m.avatarUrl}
                    name={m.displayName}
                    size="sm"
                    status="offline"
                    statusBg="border-[#2B2D31]"
                    frame={m.avatarFrame}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-[#949BA4] truncate flex items-center justify-between gap-1">
                      <span className="truncate flex items-center gap-1 min-w-0">
                        <span className="truncate">{m.displayName}</span>
                        <ClanBadge tag={m.clanTag} color={m.clanColor} />
                        <PrestigeBadge prestige={m.prestige} />
                      </span>
                      <span className="text-[10px] font-mono shrink-0">Lv {m.level ?? 1}</span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </aside>
      )}

      {/* Modals */}
      {serverModalOpen && (
        <ServerModal
          uid={profile.uid}
          isAppOwner={isAppOwner}
          onClose={() => setServerModalOpen(false)}
          onSuccess={(newId) => {
            setMode('server');
            setActiveServerId(newId);
          }}
        />
      )}

      {channelModalType && activeServerId && (
        <ChannelModal
          serverId={activeServerId}
          uid={profile.uid}
          nextPosition={channels.length}
          initialType={channelModalType}
          onClose={() => setChannelModalType(null)}
          onCreated={(chId) => setActiveChannelId(chId)}
        />
      )}

      {inviteModalOpen && activeServer && (
        <InviteModal server={activeServer} onClose={() => setInviteModalOpen(false)} />
      )}

      {settingsModalOpen && (
        <UserSettingsModal
          profile={profile}
          isAppOwner={isAppOwner}
          onClose={() => setSettingsModalOpen(false)}
        />
      )}

      {ownerModalOpen && activeServer && (
        <OwnerControlModal
          server={activeServer}
          channels={channels}
          members={serverMemberDocs}
          modApplications={modApplications}
          profiles={profileMap}
          currentUid={profile.uid}
          isAppOwner={isAppOwner}
          onClose={() => setOwnerModalOpen(false)}
        />
      )}

      {modModalOpen && activeServer && (
        <ModApplicationModal
          serverId={activeServer.id}
          serverName={activeServer.name}
          profile={profile}
          existingApp={myModApplication}
          onClose={() => setModModalOpen(false)}
        />
      )}

      {inspectedProfile && (
        <ProfileCardModal
          target={inspectedProfile}
          role={authorRoles.get(inspectedProfile.uid)}
          isSelf={inspectedProfile.uid === profile.uid}
          onClose={() => setInspectedProfile(null)}
          onEditProfile={() => setSettingsModalOpen(true)}
          onStartDm={(callMode) => handleStartDm(inspectedProfile, callMode)}
        />
      )}
    </div>
  );
}
