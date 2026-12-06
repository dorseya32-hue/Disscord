import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  ASSETS,
  AVATAR_FRAMES,
  BANNER_THEMES,
  calcLevel,
  CLAN_PRESETS,
  CLAN_TAG_REGEX,
  CUSTOM_CLAN_UNLOCK_LEVEL,
  INVITE_REGEX,
  LIMITS,
  OWNER_EMAIL,
  PRESTIGE_TIERS,
  PROFILE_TITLE_UNLOCK_LEVEL,
  USERNAME_REGEX,
  XP_PER_LEVEL,
  XP_PER_MESSAGE,
  type AvatarFrameId,
  type BannerThemeId,
  type Channel,
  type ClanColorId,
  type ModApplication,
  type Profile,
  type ServerRole,
  type UserStatus,
} from '../types/disscord';
import { db, handleFirestoreError, OperationType } from './firebase';

function sanitizeId(raw: string, maxLen = 128): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, maxLen) || 'item';
}

function sanitizeUsername(user: User): string {
  const raw =
    user.email?.split('@')[0] ||
    user.displayName?.toLowerCase().replace(/\s+/g, '_') ||
    'member';
  const cleaned = raw.replace(/[^a-zA-Z0-9_.]/g, '').slice(0, LIMITS.USERNAME_MAX);
  return cleaned.length >= LIMITS.USERNAME_MIN
    ? cleaned
    : `user_${cleaned}`.slice(0, LIMITS.USERNAME_MAX);
}

function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function buildPremadeChannels(ownerUid: string): Array<Omit<Channel, 'createdAt'>> {
  return [
    {
      id: 'general',
      name: 'general',
      type: 'text',
      topic: 'Main hangout for everyone in Disscord Lounge.',
      position: 0,
      createdBy: ownerUid,
    },
    {
      id: 'general-2',
      name: 'general-2',
      type: 'text',
      topic: 'Second main chat when #general gets busy.',
      position: 1,
      createdBy: ownerUid,
    },
    {
      id: 'memes',
      name: 'memes',
      type: 'text',
      topic: 'Jokes, screenshots, and late-night chaos.',
      position: 2,
      createdBy: ownerUid,
    },
    {
      id: 'gaming',
      name: 'gaming',
      type: 'text',
      topic: 'Squad up, LFG, and game talk.',
      position: 3,
      createdBy: ownerUid,
    },
    {
      id: 'clips',
      name: 'clips',
      type: 'text',
      topic: 'Highlight reels and memorable quotes.',
      position: 4,
      createdBy: ownerUid,
    },
    {
      id: 'lounge-voice',
      name: 'Lounge',
      type: 'voice',
      topic: 'Drop in for voice or video chat.',
      position: 5,
      createdBy: ownerUid,
    },
    {
      id: 'gaming-voice',
      name: 'Gaming VC',
      type: 'voice',
      topic: 'Voice comms and watch parties.',
      position: 6,
      createdBy: ownerUid,
    },
    {
      id: 'study-stage',
      name: 'Study Room',
      type: 'voice',
      topic: 'Quiet co-working and screen shares.',
      position: 7,
      createdBy: ownerUid,
    },
  ];
}

export async function ensureUserProfile(user: User): Promise<Profile> {
  const profileRef = doc(db, 'profiles', user.uid);
  try {
    const snap = await getDoc(profileRef);
    if (snap.exists()) {
      const existing = snap.data() as Profile;
      const needsLevelInit = typeof existing.xp !== 'number' || typeof existing.level !== 'number';
      if (existing.status === 'offline' || needsLevelInit) {
        const xp = typeof existing.xp === 'number' ? existing.xp : 0;
        const level = calcLevel(xp);
        await updateDoc(profileRef, {
          status: existing.status === 'offline' ? 'online' : existing.status,
          xp,
          level,
          updatedAt: serverTimestamp(),
        });
        return {
          ...existing,
          status: existing.status === 'offline' ? 'online' : existing.status,
          xp,
          level,
        };
      }
      return existing;
    }

    const displayName =
      (user.displayName || 'New Member').trim().slice(0, LIMITS.DISPLAY_NAME_MAX) || 'Member';
    const username = sanitizeUsername(user);
    const avatarUrl =
      user.photoURL && user.photoURL.length <= LIMITS.AVATAR_URL_MAX
        ? user.photoURL
        : ASSETS.PRESET_AVATARS[0].url;

    const newProfile: Profile = {
      uid: user.uid,
      displayName,
      username,
      avatarUrl,
      status: 'online',
      bio: '',
      xp: 0,
      level: 1,
    };

    await setDoc(profileRef, {
      ...newProfile,
      updatedAt: serverTimestamp(),
    });
    return newProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `profiles/${user.uid}`);
  }
}

export async function ensureDefaultCommunityServer(user: User): Promise<string> {
  const serverId = 'disscord-lounge';
  const serverRef = doc(db, 'servers', serverId);
  const isOwnerUser = user.email === OWNER_EMAIL;

  try {
    const serverSnap = await getDoc(serverRef);
    if (!serverSnap.exists()) {
      if (!isOwnerUser) {
        return serverId;
      }
      const batch = writeBatch(db);
      const inviteCode = 'LOUNGE';

      batch.set(serverRef, {
        id: serverId,
        name: 'Disscord Lounge',
        iconUrl: ASSETS.LOUNGE_ICON,
        ownerId: user.uid,
        inviteCode,
        isPublic: true,
        createdAt: serverTimestamp(),
      });

      batch.set(doc(db, 'invites', inviteCode), {
        code: inviteCode,
        serverId,
        serverName: 'Disscord Lounge',
        iconUrl: ASSETS.LOUNGE_ICON,
        createdBy: user.uid,
      });

      batch.set(doc(db, 'servers', serverId, 'members', user.uid), {
        uid: user.uid,
        role: 'owner',
        inviteCode,
        joinedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'profiles', user.uid, 'joinedServers', serverId), {
        serverId,
        name: 'Disscord Lounge',
        iconUrl: ASSETS.LOUNGE_ICON,
        joinedAt: serverTimestamp(),
      });

      for (const ch of buildPremadeChannels(user.uid)) {
        batch.set(doc(db, 'servers', serverId, 'channels', ch.id), {
          ...ch,
          createdAt: serverTimestamp(),
        });
      }

      await batch.commit();
      return serverId;
    }

    const data = serverSnap.data();
    const memberRef = doc(db, 'servers', serverId, 'members', user.uid);
    const joinedRef = doc(db, 'profiles', user.uid, 'joinedServers', serverId);
    const [memberSnap, joinedSnap] = await Promise.all([
      getDoc(memberRef),
      getDoc(joinedRef),
    ]);

    if (!memberSnap.exists() || !joinedSnap.exists()) {
      const batch = writeBatch(db);
      if (!memberSnap.exists()) {
        batch.set(memberRef, {
          uid: user.uid,
          role: isOwnerUser ? 'owner' : 'member',
          inviteCode: data.inviteCode || 'LOUNGE',
          joinedAt: serverTimestamp(),
        });
      }
      if (!joinedSnap.exists()) {
        batch.set(joinedRef, {
          serverId,
          name: data.name || 'Disscord Lounge',
          iconUrl: data.iconUrl || ASSETS.LOUNGE_ICON,
          joinedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }

    if (isOwnerUser) {
      const batch = writeBatch(db);
      let hasWrites = false;

      if (data.ownerId !== user.uid) {
        batch.update(serverRef, { ownerId: user.uid });
        hasWrites = true;
      }
      if (memberSnap.exists() && memberSnap.data().role !== 'owner') {
        batch.update(memberRef, { role: 'owner' });
        hasWrites = true;
      }

      const existingChannelsSnap = await getDocs(
        collection(db, 'servers', serverId, 'channels')
      );
      const existingIds = new Set(existingChannelsSnap.docs.map((d) => d.id));
      for (const ch of buildPremadeChannels(user.uid)) {
        if (!existingIds.has(ch.id)) {
          batch.set(doc(db, 'servers', serverId, 'channels', ch.id), {
            ...ch,
            createdAt: serverTimestamp(),
          });
          hasWrites = true;
        }
      }

      if (hasWrites) {
        await batch.commit();
      }
    }

    return serverId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `servers/${serverId}`);
  }
}

export async function seedPremadeChannels(serverId: string, ownerUid: string): Promise<number> {
  try {
    const existingChannelsSnap = await getDocs(
      collection(db, 'servers', serverId, 'channels')
    );
    const existingIds = new Set(existingChannelsSnap.docs.map((d) => d.id));
    const batch = writeBatch(db);
    let added = 0;

    for (const ch of buildPremadeChannels(ownerUid)) {
      if (!existingIds.has(ch.id)) {
        batch.set(doc(db, 'servers', serverId, 'channels', ch.id), {
          ...ch,
          createdAt: serverTimestamp(),
        });
        added++;
      }
    }

    if (added > 0) {
      await batch.commit();
    }
    return added;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `servers/${serverId}/channels`);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: {
    displayName: string;
    username: string;
    avatarUrl: string;
    status: UserStatus;
    bio: string;
    prestige?: number;
    clanTag?: string;
    clanColor?: ClanColorId;
    avatarFrame?: AvatarFrameId;
    bannerTheme?: BannerThemeId;
    profileTitle?: string;
  },
  options?: { userLevel?: number; isOwner?: boolean }
): Promise<void> {
  const displayName = updates.displayName.trim().slice(0, LIMITS.DISPLAY_NAME_MAX);
  const username = updates.username.trim().slice(0, LIMITS.USERNAME_MAX);
  const avatarUrl = updates.avatarUrl.trim().slice(0, LIMITS.AVATAR_URL_MAX);
  const bio = updates.bio.trim().slice(0, LIMITS.BIO_MAX);

  if (!displayName) throw new Error('Display name is required.');
  if (username.length < LIMITS.USERNAME_MIN || !USERNAME_REGEX.test(username)) {
    throw new Error(
      'Username must be 2-32 characters using letters, numbers, underscores, or dots.'
    );
  }

  const lvl = options?.userLevel ?? 1;
  const isOwner = Boolean(options?.isOwner);

  const prestige = Math.max(0, Math.min(5, Math.floor(updates.prestige ?? 0)));
  const clanTag = (updates.clanTag ?? '').trim().toUpperCase().slice(0, LIMITS.CLAN_TAG_MAX);
  const clanColor: ClanColorId = updates.clanColor ?? 'none';
  const avatarFrame: AvatarFrameId = updates.avatarFrame ?? 'none';
  const bannerTheme: BannerThemeId = updates.bannerTheme ?? 'slate';
  const profileTitle = (updates.profileTitle ?? '').trim().slice(0, LIMITS.PROFILE_TITLE_MAX);

  if (clanTag && !CLAN_TAG_REGEX.test(clanTag)) {
    throw new Error('Clan tag must be 2-5 uppercase letters or numbers.');
  }

  if (!isOwner) {
    const pTier = PRESTIGE_TIERS.find((p) => p.tier === prestige);
    if (pTier && lvl < pTier.minLevel) {
      throw new Error(`Prestige ${pTier.label} unlocks at Level ${pTier.minLevel}.`);
    }
    if (clanTag) {
      const preset = CLAN_PRESETS.find((c) => c.tag === clanTag);
      const reqLvl = preset ? preset.minLevel : CUSTOM_CLAN_UNLOCK_LEVEL;
      if (lvl < reqLvl) {
        throw new Error(`Clan [${clanTag}] unlocks at Level ${reqLvl}.`);
      }
    }
    const frameObj = AVATAR_FRAMES.find((f) => f.id === avatarFrame);
    if (frameObj && lvl < frameObj.minLevel) {
      throw new Error(`${frameObj.label} frame unlocks at Level ${frameObj.minLevel}.`);
    }
    const bannerObj = BANNER_THEMES.find((b) => b.id === bannerTheme);
    if (bannerObj && lvl < bannerObj.minLevel) {
      throw new Error(`${bannerObj.label} banner unlocks at Level ${bannerObj.minLevel}.`);
    }
    if (profileTitle && lvl < PROFILE_TITLE_UNLOCK_LEVEL) {
      throw new Error(`Profile titles unlock at Level ${PROFILE_TITLE_UNLOCK_LEVEL}.`);
    }
  }

  const profileRef = doc(db, 'profiles', uid);
  try {
    await updateDoc(profileRef, {
      displayName,
      username,
      avatarUrl,
      status: updates.status,
      bio,
      prestige,
      clanTag,
      clanColor: clanTag ? clanColor : 'none',
      avatarFrame,
      bannerTheme,
      profileTitle,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `profiles/${uid}`);
  }
}

export async function setUserLevelXp(
  targetUid: string,
  levelInput: number,
  xpInput?: number
): Promise<void> {
  const safeLevel = Math.max(1, Math.min(LIMITS.MAX_LEVEL, Math.floor(levelInput)));
  const safeXp =
    typeof xpInput === 'number'
      ? Math.max(0, Math.min(LIMITS.MAX_XP, Math.floor(xpInput)))
      : (safeLevel - 1) * XP_PER_LEVEL;

  const profileRef = doc(db, 'profiles', targetUid);
  try {
    await updateDoc(profileRef, {
      level: calcLevel(safeXp),
      xp: safeXp,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `profiles/${targetUid}`);
  }
}

export async function createServer(
  uid: string,
  nameInput: string,
  iconUrlInput: string,
  isPublic: boolean
): Promise<string> {
  const name = nameInput.trim().slice(0, LIMITS.SERVER_NAME_MAX);
  if (!name) throw new Error('Server name is required.');
  const iconUrl = iconUrlInput.trim().slice(0, LIMITS.AVATAR_URL_MAX);

  const serverRef = doc(collection(db, 'servers'));
  const serverId = serverRef.id;
  const inviteCode = generateInviteCode();

  try {
    const batch = writeBatch(db);
    batch.set(serverRef, {
      id: serverId,
      name,
      iconUrl,
      ownerId: uid,
      inviteCode,
      isPublic,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'invites', inviteCode), {
      code: inviteCode,
      serverId,
      serverName: name,
      iconUrl,
      createdBy: uid,
    });
    batch.set(doc(db, 'servers', serverId, 'members', uid), {
      uid,
      role: 'owner',
      inviteCode,
      joinedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'profiles', uid, 'joinedServers', serverId), {
      serverId,
      name,
      iconUrl,
      joinedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'servers', serverId, 'channels', 'general'), {
      id: 'general',
      name: 'general',
      type: 'text',
      topic: `Welcome to ${name}`.slice(0, LIMITS.TOPIC_MAX),
      position: 0,
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'servers', serverId, 'channels', 'general-2'), {
      id: 'general-2',
      name: 'general-2',
      type: 'text',
      topic: 'Secondary chat channel.',
      position: 1,
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'servers', serverId, 'channels', 'voice-lounge'), {
      id: 'voice-lounge',
      name: 'General Voice',
      type: 'voice',
      topic: 'Voice and video hangout.',
      position: 2,
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return serverId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `servers/${serverId}`);
  }
}

export async function updateServerSettings(
  serverId: string,
  updates: { name: string; iconUrl: string; isPublic: boolean }
): Promise<void> {
  const name = updates.name.trim().slice(0, LIMITS.SERVER_NAME_MAX);
  if (!name) throw new Error('Server name is required.');
  const iconUrl = updates.iconUrl.trim().slice(0, LIMITS.AVATAR_URL_MAX);

  try {
    await updateDoc(doc(db, 'servers', serverId), {
      name,
      iconUrl,
      isPublic: updates.isPublic,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `servers/${serverId}`);
  }
}

export async function joinServerByInvite(uid: string, rawCode: string): Promise<string> {
  const code = rawCode.trim().toUpperCase();
  if (
    code.length < LIMITS.INVITE_MIN ||
    code.length > LIMITS.INVITE_MAX ||
    !INVITE_REGEX.test(code)
  ) {
    throw new Error('Enter a valid 4-16 character invite code.');
  }

  try {
    const inviteSnap = await getDoc(doc(db, 'invites', code));
    if (!inviteSnap.exists()) {
      throw new Error('Invite code not found.');
    }
    const invite = inviteSnap.data() as {
      serverId: string;
      serverName: string;
      iconUrl: string;
    };
    const batch = writeBatch(db);
    batch.set(doc(db, 'servers', invite.serverId, 'members', uid), {
      uid,
      role: 'member',
      inviteCode: code,
      joinedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'profiles', uid, 'joinedServers', invite.serverId), {
      serverId: invite.serverId,
      name: invite.serverName,
      iconUrl: invite.iconUrl || '',
      joinedAt: serverTimestamp(),
    });
    await batch.commit();
    return invite.serverId;
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message === 'Invite code not found.' || error.message.startsWith('Enter a valid'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `invites/${code}`);
  }
}

export async function createChannel(
  serverId: string,
  uid: string,
  rawName: string,
  type: 'text' | 'voice',
  topicInput: string,
  position: number
): Promise<string> {
  const cleanName =
    type === 'text'
      ? rawName
          .trim()
          .toLowerCase()
          .replace(/\s+/g, '-')
          .replace(/[^a-z0-9-_]/g, '')
          .slice(0, LIMITS.CHANNEL_NAME_MAX)
      : rawName.trim().slice(0, LIMITS.CHANNEL_NAME_MAX);

  if (!cleanName) throw new Error('Channel name is required.');
  const topic = topicInput.trim().slice(0, LIMITS.TOPIC_MAX);

  const chRef = doc(collection(db, 'servers', serverId, 'channels'));
  try {
    await setDoc(chRef, {
      id: chRef.id,
      name: cleanName,
      type,
      topic,
      position,
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    return chRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `servers/${serverId}/channels/${chRef.id}`);
  }
}

export async function deleteChannel(serverId: string, channelId: string): Promise<void> {
  const chPath = `servers/${serverId}/channels/${channelId}`;
  try {
    await deleteDoc(doc(db, chPath));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, chPath);
  }
}

export async function updateMemberRole(
  serverId: string,
  targetUid: string,
  role: ServerRole
): Promise<void> {
  const memberPath = `servers/${serverId}/members/${targetUid}`;
  try {
    await updateDoc(doc(db, memberPath), { role });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, memberPath);
  }
}

export async function kickMember(serverId: string, targetUid: string): Promise<void> {
  const memberPath = `servers/${serverId}/members/${targetUid}`;
  try {
    await deleteDoc(doc(db, memberPath));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, memberPath);
  }
}

export async function sendMessage(
  messagesCollectionPath: string,
  profile: Profile,
  rawContent: string,
  dmThreadPath?: string
): Promise<void> {
  const content = rawContent.trim().slice(0, LIMITS.MESSAGE_MAX);
  if (!content) return;

  const msgRef = doc(collection(db, messagesCollectionPath));
  const nextXp = Math.min(LIMITS.MAX_XP, (profile.xp ?? 0) + XP_PER_MESSAGE);
  const nextLevel = calcLevel(nextXp);

  try {
    const batch = writeBatch(db);
    batch.set(msgRef, {
      id: msgRef.id,
      authorId: profile.uid,
      authorName: profile.displayName.slice(0, LIMITS.DISPLAY_NAME_MAX),
      authorAvatar: profile.avatarUrl.slice(0, LIMITS.AVATAR_URL_MAX),
      content,
      reactions: {},
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'profiles', profile.uid), {
      xp: nextXp,
      level: nextLevel,
      updatedAt: serverTimestamp(),
    });
    if (dmThreadPath) {
      batch.update(doc(db, dmThreadPath), {
        lastMessagePreview: content.slice(0, 120),
        lastMessageAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${messagesCollectionPath}/${msgRef.id}`);
  }
}

export async function editMessage(
  messagesCollectionPath: string,
  messageId: string,
  rawContent: string,
  profile: Profile
): Promise<void> {
  const content = rawContent.trim().slice(0, LIMITS.MESSAGE_MAX);
  if (!content) return;
  const msgPath = `${messagesCollectionPath}/${messageId}`;
  try {
    await updateDoc(doc(db, msgPath), {
      content,
      authorName: profile.displayName.slice(0, LIMITS.DISPLAY_NAME_MAX),
      authorAvatar: profile.avatarUrl.slice(0, LIMITS.AVATAR_URL_MAX),
      editedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, msgPath);
  }
}

export async function deleteMessage(
  messagesCollectionPath: string,
  messageId: string
): Promise<void> {
  const msgPath = `${messagesCollectionPath}/${messageId}`;
  try {
    await deleteDoc(doc(db, msgPath));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, msgPath);
  }
}

export async function toggleReaction(
  messagesCollectionPath: string,
  messageId: string,
  emoji: string,
  uid: string,
  currentReactions: Record<string, string[]>
): Promise<void> {
  const nextReactions: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(currentReactions || {})) {
    nextReactions[k] = Array.isArray(v) ? [...v] : [];
  }

  const list = nextReactions[emoji] || [];
  if (list.includes(uid)) {
    const filtered = list.filter((id) => id !== uid);
    if (filtered.length === 0) {
      delete nextReactions[emoji];
    } else {
      nextReactions[emoji] = filtered;
    }
  } else {
    if (Object.keys(nextReactions).length >= LIMITS.MAX_REACTIONS && !nextReactions[emoji]) {
      return;
    }
    nextReactions[emoji] = [...list, uid];
  }

  const msgPath = `${messagesCollectionPath}/${messageId}`;
  try {
    await updateDoc(doc(db, msgPath), {
      reactions: nextReactions,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, msgPath);
  }
}

export function getDmThreadId(uidA: string, uidB: string): string {
  const [a, b] = [sanitizeId(uidA), sanitizeId(uidB)].sort();
  return `${a}_${b}`;
}

export async function ensureDmThread(currentUid: string, targetUid: string): Promise<string> {
  const [participantA, participantB] = [currentUid, targetUid].sort();
  const threadId = getDmThreadId(currentUid, targetUid);
  const threadRef = doc(db, 'dmThreads', threadId);

  try {
    const snap = await getDoc(threadRef);
    if (!snap.exists()) {
      await setDoc(threadRef, {
        id: threadId,
        participantA,
        participantB,
        participantIds: [participantA, participantB],
        lastMessagePreview: 'Started a direct message thread',
        lastMessageAt: serverTimestamp(),
      });
    }
    return threadId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `dmThreads/${threadId}`);
  }
}

export async function joinVoiceRoom(
  voiceCollectionPath: string,
  profile: Profile,
  state: { isMuted: boolean; isDeafened: boolean; isCameraOn: boolean; isScreenSharing: boolean }
): Promise<void> {
  const participantPath = `${voiceCollectionPath}/${profile.uid}`;
  try {
    await setDoc(doc(db, participantPath), {
      uid: profile.uid,
      displayName: profile.displayName.slice(0, LIMITS.DISPLAY_NAME_MAX),
      avatarUrl: profile.avatarUrl.slice(0, LIMITS.AVATAR_URL_MAX),
      isMuted: state.isMuted,
      isDeafened: state.isDeafened,
      isCameraOn: state.isCameraOn,
      isScreenSharing: state.isScreenSharing,
      joinedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, participantPath);
  }
}

export async function updateVoiceParticipant(
  voiceCollectionPath: string,
  uid: string,
  partial: Partial<{
    displayName: string;
    avatarUrl: string;
    isMuted: boolean;
    isDeafened: boolean;
    isCameraOn: boolean;
    isScreenSharing: boolean;
  }>
): Promise<void> {
  const participantPath = `${voiceCollectionPath}/${uid}`;
  try {
    await updateDoc(doc(db, participantPath), partial);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, participantPath);
  }
}

export async function leaveVoiceRoom(voiceCollectionPath: string, uid: string): Promise<void> {
  const participantPath = `${voiceCollectionPath}/${uid}`;
  try {
    await deleteDoc(doc(db, participantPath));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, participantPath);
  }
}

export async function submitModApplication(
  serverId: string,
  profile: Profile,
  rawReason: string,
  rawExperience: string
): Promise<void> {
  const reason = rawReason.trim().slice(0, LIMITS.MOD_REASON_MAX);
  const experience = rawExperience.trim().slice(0, LIMITS.MOD_EXPERIENCE_MAX);
  if (reason.length < LIMITS.MOD_REASON_MIN) {
    throw new Error(`Please write at least ${LIMITS.MOD_REASON_MIN} characters explaining why you want to moderate.`);
  }

  const appPath = `servers/${serverId}/modApplications/${profile.uid}`;
  const appRef = doc(db, appPath);

  try {
    const existingSnap = await getDoc(appRef);
    if (existingSnap.exists()) {
      const existing = existingSnap.data() as ModApplication;
      if (existing.status === 'pending') {
        throw new Error('Your moderator application is already pending review.');
      }
      if (existing.status === 'accepted') {
        throw new Error('Your moderator application was already accepted.');
      }
      await updateDoc(appRef, {
        displayName: profile.displayName.slice(0, LIMITS.DISPLAY_NAME_MAX),
        username: profile.username.slice(0, LIMITS.USERNAME_MAX),
        avatarUrl: profile.avatarUrl.slice(0, LIMITS.AVATAR_URL_MAX),
        reason,
        experience,
        status: 'pending',
        createdAt: serverTimestamp(),
      });
      return;
    }

    await setDoc(appRef, {
      uid: profile.uid,
      displayName: profile.displayName.slice(0, LIMITS.DISPLAY_NAME_MAX),
      username: profile.username.slice(0, LIMITS.USERNAME_MAX),
      avatarUrl: profile.avatarUrl.slice(0, LIMITS.AVATAR_URL_MAX),
      reason,
      experience,
      status: 'pending',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('pending review') || error.message.includes('already accepted'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, appPath);
  }
}

export async function reviewModApplication(
  serverId: string,
  targetUid: string,
  decision: 'accepted' | 'rejected'
): Promise<void> {
  const appPath = `servers/${serverId}/modApplications/${targetUid}`;
  const appRef = doc(db, appPath);
  try {
    if (decision === 'accepted') {
      const memberRef = doc(db, 'servers', serverId, 'members', targetUid);
      const memberSnap = await getDoc(memberRef);
      const batch = writeBatch(db);
      batch.update(appRef, {
        status: 'accepted',
        reviewedAt: serverTimestamp(),
      });
      if (memberSnap.exists()) {
        batch.update(memberRef, { role: 'mod' });
      }
      await batch.commit();
    } else {
      await updateDoc(appRef, {
        status: 'rejected',
        reviewedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, appPath);
  }
}
