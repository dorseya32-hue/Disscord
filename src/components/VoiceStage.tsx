import { useEffect, useRef, useState } from 'react';
import {
  HeadphoneOff,
  Headphones,
  Mic,
  MicOff,
  Monitor,
  PhoneCall,
  PhoneOff,
  Video,
  VideoOff,
} from 'lucide-react';
import { soundEngine } from '../lib/soundEngine';
import type { Profile, VoiceParticipant } from '../types/disscord';
import { Avatar } from './Avatar';

interface VoiceStageProps {
  roomName: string;
  participants: VoiceParticipant[];
  currentUser: Profile;
  isConnected: boolean;
  isMuted: boolean;
  isDeafened: boolean;
  isCameraOn: boolean;
  isScreenSharing: boolean;
  isDmCall?: boolean;
  onJoin: () => void;
  onLeave: () => void;
  onToggleMute: () => void;
  onToggleDeafen: () => void;
  onToggleCamera: () => void;
  onToggleScreenShare: () => void;
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function VoiceStage({
  roomName,
  participants,
  currentUser,
  isConnected,
  isMuted,
  isDeafened,
  isCameraOn,
  isScreenSharing,
  isDmCall = false,
  onJoin,
  onLeave,
  onToggleMute,
  onToggleDeafen,
  onToggleCamera,
  onToggleScreenShare,
}: VoiceStageProps) {
  const [elapsed, setElapsed] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [ringing, setRinging] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Elapsed call timer
  useEffect(() => {
    if (!isConnected) {
      setElapsed(0);
      return;
    }
    const timer = window.setInterval(() => setElapsed((prev) => prev + 1), 1000);
    return () => window.clearInterval(timer);
  }, [isConnected]);

  // Camera & mic preview stream with clean teardown
  useEffect(() => {
    let active = true;
    let audioCtx: AudioContext | null = null;
    let rafId = 0;

    async function setupMedia() {
      if (!isConnected || (!isCameraOn && isMuted)) {
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
        }
        setIsSpeaking(false);
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: isCameraOn,
          audio: !isMuted,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
        }
        streamRef.current = stream;
        setMediaNotice(null);

        if (isCameraOn && videoRef.current) {
          videoRef.current.srcObject = stream;
        }

        if (!isMuted && stream.getAudioTracks().length > 0) {
          const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          if (AudioCtx) {
            audioCtx = new AudioCtx();
            const source = audioCtx.createMediaStreamSource(stream);
            const analyser = audioCtx.createAnalyser();
            analyser.fftSize = 256;
            source.connect(analyser);
            const data = new Uint8Array(analyser.frequencyBinCount);
            const checkLevel = () => {
              analyser.getByteFrequencyData(data);
              const avg = data.reduce((sum, val) => sum + val, 0) / data.length;
              setIsSpeaking(avg > 14);
              rafId = window.requestAnimationFrame(checkLevel);
            };
            checkLevel();
          }
        } else {
          setIsSpeaking(false);
        }
      } catch {
        if (active) {
          setMediaNotice('Camera or mic permission unavailable — using simulated avatar presence.');
          setIsSpeaking(false);
        }
      }
    }

    setupMedia();

    return () => {
      active = false;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (audioCtx) audioCtx.close().catch(() => {});
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [isConnected, isCameraOn, isMuted]);

  const handleRingFriend = () => {
    if (ringing) return;
    setRinging(true);
    soundEngine.playCallRingPulse();
    setTimeout(() => setRinging(false), 1800);
  };

  return (
    <div className="flex-1 flex flex-col bg-[#111214] min-h-0">
      {/* Stage Top Summary */}
      <div className="px-6 py-4 flex items-center justify-between border-b border-white/10 shrink-0">
        <div>
          <h2 className="font-display text-base font-semibold text-white">{roomName}</h2>
          <p className="text-xs text-[#949BA4]">
            {participants.length} {participants.length === 1 ? 'participant' : 'participants'} in call
            {isConnected && (
              <>
                <span aria-hidden="true"> · </span>
                <span className="font-mono text-[#23A55A]">{formatDuration(elapsed)}</span>
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isDmCall && isConnected && (
            <button
              type="button"
              onClick={handleRingFriend}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2B2D31] hover:bg-[#383A40] text-xs font-medium text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              <PhoneCall className="w-3.5 h-3.5 text-[#23A55A]" />
              <span>{ringing ? 'Ringing...' : 'Ring'}</span>
            </button>
          )}
          {!isConnected && (
            <button
              type="button"
              onClick={onJoin}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#23A55A] hover:bg-[#1E8E4C] text-xs font-semibold text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              Join Voice Call
            </button>
          )}
        </div>
      </div>

      {mediaNotice && (
        <div className="mx-6 mt-4 px-3.5 py-2 rounded-lg bg-[#2B2D31] border border-white/10 text-xs text-[#B5BAC1]">
          {mediaNotice}
        </div>
      )}

      {/* Participant Grid */}
      <div className="flex-1 p-6 overflow-y-auto flex items-center justify-center">
        {participants.length === 0 ? (
          <div className="max-w-sm text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-[#2B2D31] border border-white/10 mx-auto flex items-center justify-center">
              <Headphones className="w-8 h-8 text-[#949BA4]" />
            </div>
            <div className="space-y-1">
              <h3 className="font-display text-lg font-semibold text-white">
                No one is in {roomName} yet
              </h3>
              <p className="text-sm text-[#949BA4]">
                Join the voice room to test your microphone, toggle your camera, or invite friends to hop on.
              </p>
            </div>
            <button
              type="button"
              onClick={onJoin}
              className="px-5 py-2.5 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] text-sm font-medium text-white transition-colors cursor-pointer"
            >
              Join {roomName}
            </button>
          </div>
        ) : (
          <div className="w-full max-w-5xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {participants.map((p) => {
              const isSelf = p.uid === currentUser.uid;
              const speakingNow = isSelf && isSpeaking && !p.isMuted;

              return (
                <div
                  key={p.uid}
                  className={`relative aspect-video rounded-xl bg-[#1E1F22] overflow-hidden flex flex-col items-center justify-center transition-all ${
                    speakingNow
                      ? 'ring-2 ring-[#23A55A]'
                      : 'border border-white/10'
                  }`}
                >
                  {isSelf && p.isCameraOn && !mediaNotice ? (
                    <video
                      ref={videoRef}
                      autoPlay
                      muted
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  ) : p.isScreenSharing ? (
                    <div className="w-full h-full bg-[#2B2D31] flex flex-col items-center justify-center gap-2 p-4">
                      <Monitor className="w-9 h-9 text-[#5865F2]" />
                      <span className="text-xs font-medium text-white">
                        {p.displayName} is sharing screen
                      </span>
                    </div>
                  ) : (
                    <Avatar src={p.avatarUrl} name={p.displayName} size="xl" />
                  )}

                  {/* Bottom participant nameplate */}
                  <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 via-black/40 to-transparent flex items-center justify-between">
                    <span className="text-xs font-medium text-white truncate">
                      {p.displayName}
                      {isSelf ? ' (You)' : ''}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {p.isDeafened && (
                        <span
                          title="Deafened"
                          className="p-1 rounded bg-[#F23F43]/90 text-white"
                        >
                          <HeadphoneOff className="w-3 h-3" />
                        </span>
                      )}
                      {p.isMuted && (
                        <span
                          title="Muted"
                          className="p-1 rounded bg-[#F23F43]/90 text-white"
                        >
                          <MicOff className="w-3 h-3" />
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Call Controls */}
      {isConnected && (
        <div className="px-6 py-4 border-t border-white/10 bg-[#1E1F22] flex items-center justify-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onToggleMute}
            title={isMuted ? 'Unmute' : 'Mute'}
            className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              isMuted
                ? 'bg-[#F23F43] text-white'
                : 'bg-[#2B2D31] hover:bg-[#383A40] text-white'
            }`}
          >
            {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={onToggleDeafen}
            title={isDeafened ? 'Undeafen' : 'Deafen'}
            className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              isDeafened
                ? 'bg-[#F23F43] text-white'
                : 'bg-[#2B2D31] hover:bg-[#383A40] text-white'
            }`}
          >
            {isDeafened ? <HeadphoneOff className="w-5 h-5" /> : <Headphones className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={onToggleCamera}
            title={isCameraOn ? 'Turn Off Camera' : 'Turn On Camera'}
            className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              isCameraOn
                ? 'bg-white text-[#1E1F22]'
                : 'bg-[#2B2D31] hover:bg-[#383A40] text-white'
            }`}
          >
            {isCameraOn ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={onToggleScreenShare}
            title={isScreenSharing ? 'Stop Sharing' : 'Simulate Screen Share'}
            className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              isScreenSharing
                ? 'bg-[#23A55A] text-white'
                : 'bg-[#2B2D31] hover:bg-[#383A40] text-white'
            }`}
          >
            <Monitor className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={onLeave}
            title="Disconnect"
            className="w-14 h-12 rounded-full bg-[#F23F43] hover:bg-[#D83438] text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <PhoneOff className="w-5 h-5" />
          </button>
        </div>
      )}
    </div>
  );
}
